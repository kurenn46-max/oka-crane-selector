"use strict";

const OkaForecast = (() => {
  const WIND_URL = "https://api.dynamical.org/v1/forecasts";
  const WAVE_URL = "https://upwell.pfeg.noaa.gov/erddap/griddap/ww3_global.json";
  const PACIOOS = "https://pae-paha.pacioos.hawaii.edu/thredds/ncss/grid/ww3_global/WaveWatch_III_Global_Wave_Model_best.ncd";
  const HOUR = 3600000;
  const WIND_TTL = 30 * 60000;
  const WAVE_TTL = 30 * 60000;
  const MAX_WAVE_DISTANCE = 80;
  const windCache = new Map(), waveCache = new Map(), pendingWind = new Map();
  const models = {
    ifs: {id:"ecmwf-ifs-ens-forecast-15-day-0-25-degree", gust:"wind_gust_10m"},
    gfs: {id:"noaa-gfs-forecast"},
    aifs: {id:"ecmwf-aifs-single-forecast"}
  };
  let windQueue = Promise.resolve(), windRetryAt = 0, waveGridRetryAt = 0;

  async function request(url, options, provider, format="json") {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 30000);
    try {
      const response = await fetch(url, {...options, signal:controller.signal});
      if (!response.ok) {
        if (provider === "風" && [429, 503].includes(response.status)) {
          const header = response.headers.get("Retry-After");
          const seconds = /^[0-9]+$/.test(header || "") ? Number(header) : Math.max(30,(Date.parse(header)-Date.now())/1000 || 0);
          windRetryAt = Math.max(windRetryAt, Date.now() + seconds * 1000);
        }
        throw new Error(provider + "配信 HTTP " + response.status);
      }
      return format === "csv" ? await response.text() : await response.json();
    } finally {
      clearTimeout(timer);
    }
  }

  function cacheSet(cache, key, value, life, limit) {
    if (cache.has(key)) cache.delete(key);
    cache.set(key, {value, expires:Date.now() + life});
    if (cache.size > limit) cache.delete(cache.keys().next().value);
  }

  function validDate(time) {
    return typeof time === "string" && Number.isFinite(Date.parse(time));
  }

  function nearestTime(times, target, tolerance) {
    const targetMs = typeof target === "number" ? target : Date.parse(target);
    let index = -1, distance = tolerance;
    times.forEach((value, i) => {
      const diff = Math.abs(Date.parse(value) - targetMs);
      if (diff < distance) { index = i; distance = diff; }
    });
    return index;
  }

  function snap(p) {
    const lat = Math.round(p.lat * 4) / 4;
    const lng = ((Math.round(p.lng * 4) / 4 + 540) % 360) - 180;
    return {latitude:lat, longitude:lng};
  }

  function makeWind(result, model) {
    const run = result?.forecasts?.[0];
    const data = run?.data || run?.ensembleMembers?.find(value => value.member === 0)?.data;
    const snap = result?.point?.selected;
    if (result?.dataProduct?.id !== model.id || !validDate(run?.initTime) ||
        !Array.isArray(run?.validTimes) || !Array.isArray(data?.wind_u_10m) ||
        !Array.isArray(data?.wind_v_10m) || !Number.isFinite(snap?.latitude) ||
        !Number.isFinite(snap?.longitude)) {
      throw new Error("風予報の応答形式が不正です");
    }
    if (Date.parse(run.initTime) < Date.now() - 36 * HOUR) {
      throw new Error("風予報の更新が36時間以上前です");
    }
    const time = [], wind_speed_10m = [], wind_direction_10m = [], wind_gusts_10m = [];
    run.validTimes.forEach((t, i) => {
      const u = data.wind_u_10m[i], v = data.wind_v_10m[i];
      if (!validDate(t) || !Number.isFinite(u) || !Number.isFinite(v)) return;
      const gust = data[model.gust]?.[i];
      time.push(new Date(t).toISOString());
      wind_speed_10m.push(Math.hypot(u, v));
      wind_direction_10m.push((Math.atan2(-u, -v) * 180 / Math.PI + 360) % 360);
      wind_gusts_10m.push(Number.isFinite(gust) && gust >= 0 ? gust : null);
    });
    if (!time.length) throw new Error("風予報データに有効な時刻がありません");
    return {latitude:snap.latitude, longitude:snap.longitude, initTime:run.initTime,
      hourly:{time, wind_speed_10m, wind_direction_10m, wind_gusts_10m}};
  }

  async function windBatch(model, unique) {
    if (Date.now() < windRetryAt) throw new Error("風配信の混雑が解消してから再取得してください");
    const variables = ["wind_u_10m", "wind_v_10m"];
    if (model.gust) variables.push(model.gust);
    const queries = unique.map(location => ({
      dataProductId:model.id, location, variables, maxLeadTimeHours:216
    }));
    const body = await request(WIND_URL, {
      method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify({queries})
    }, "風");
    if (body?.results?.length !== unique.length) throw new Error("風予報の地点数が一致しません");
    return body.results.map((result, index) => {
      const requested = unique[index], returned = result?.point?.requested;
      if (requested.latitude !== returned?.latitude || requested.longitude !== returned?.longitude) {
        throw new Error("風予報の地点が一致しません");
      }
      return makeWind(result, model);
    });
  }

  async function loadWind(points, key) {
    const model = models[key];
    if (!model) throw new Error("未知の風予報モデルです");
    const coords = points.map(snap);
    const keys = coords.map(p => [key, p.latitude, p.longitude].join(":"));
    const needed = new Map();
    keys.forEach((k, i) => {
      if (!(windCache.get(k)?.expires > Date.now()) && !pendingWind.has(k)) needed.set(k, coords[i]);
    });
    const entries = [...needed];
    // Larger IFS ensemble responses include every member even though we display only control.
    const batchSize = model.gust ? 4 : 10;
    for (let offset = 0; offset < entries.length; offset += batchSize) {
      const batch = entries.slice(offset, offset + batchSize);
      const load = windQueue.then(() => windBatch(model, batch.map(([,point]) => point)));
      windQueue = load.catch(() => {});
      batch.forEach(([k], i) => {
        pendingWind.set(k, load.then(rows => {
          const row = rows[i];
          cacheSet(windCache, k, row, WIND_TTL, 120);
          return row;
        }).finally(() => pendingWind.delete(k)));
      });
    }
    return Promise.all(keys.map(k => pendingWind.get(k) || windCache.get(k).value));
  }

  function windSlice(row, mode, target, hours) {
    const source = row.hourly;
    const time = source.time;
    let indices;
    if (mode === "forecast") {
      const to = Date.now() + hours * HOUR;
      indices = time.map((t,i) => i).filter(i => Date.parse(time[i]) >= Date.now() - 3 * HOUR && Date.parse(time[i]) <= to);
    } else {
      const index = mode === "exact"
        ? time.findIndex(t => Date.parse(t) === Date.parse(target))
        : nearestTime(time, target, 3.1 * HOUR);
      indices = index < 0 ? [] : [index];
    }
    const hourly = Object.fromEntries(Object.entries(source).map(([name, values]) =>
      [name, indices.map(i => values[i])]));
    const current = Object.fromEntries(Object.entries(hourly).map(([name, values]) => [name, values[0]]));
    return {...row, current, hourly};
  }

  async function wind(points, key, mode="current", target=Date.now(), hours=168) {
    const rows = (await loadWind(points, key)).map(row => windSlice(row, mode, target, hours));
    if (mode !== "exact" && !Number.isFinite(rows[0]?.current.wind_speed_10m)) {
      throw new Error("指定の時刻に有効な風予報がありません");
    }
    return rows;
  }

  function distanceKm(a, b) {
    const radians = value => value * Math.PI / 180;
    const x = Math.sin(radians(b.lat-a.lat)/2)**2 +
      Math.cos(radians(a.lat))*Math.cos(radians(b.lat))*Math.sin(radians(b.lng-a.lng)/2)**2;
    return 6371 * 2 * Math.asin(Math.sqrt(Math.min(1,x)));
  }

  async function readWaveGrid(point) {
    const lat = Math.round(point.lat*2)/2, lng = (Math.round(point.lng*2)/2+360)%360;
    if (lat > 77.5 || lat < -77.5) return [];
    const lonRanges = lng - 1 < 0
      ? [[0, lng + 1], [360 + lng - 1, 359.5]]
      : lng + 1 > 359.5
      ? [[lng - 1,359.5],[0,lng + 1 - 360]]
      : [[lng-1,lng+1]];
    const from = new Date(Math.floor((Date.now() - 4 * HOUR) / HOUR) * HOUR).toISOString().slice(0,19) + "Z";
    const parts = await Promise.all(lonRanges.filter(([west,east]) => west <= east).map(async ([west,east]) => {
      const scope = "[(" + from + "):3:(last)][(0)][(" + Math.max(-77.5,lat-1) +
        "):1:(" + Math.min(77.5,lat+1) + ")][(" + west + "):1:(" + east + ")]";
      const data = await request(WAVE_URL + "?" + encodeURIComponent("Thgt" + scope + ",Tper" + scope), {}, "波");
      if (data?.table?.columnNames?.join(",") !== "time,depth,latitude,longitude,Thgt,Tper" ||
          !Array.isArray(data.table.rows)) throw new Error("波予報の応答形式が不正です");
      return data.table.rows;
    }));
    return parts.flat();
  }

  async function readWavePoint(point) {
    const lat = Math.round(point.lat*2)/2, lng = Math.round(point.lng*2)/2;
    const cells = [[0,0],[.5,0],[-.5,0],[0,.5],[0,-.5],[.5,.5],[.5,-.5],[-.5,.5],[-.5,-.5]]
      .map(([a,b])=>({lat:lat+a,lng:(lng+b+360)%360}))
      .filter(p=>Math.abs(p.lat)<=77.5 && distanceKm(point,p)<=MAX_WAVE_DISTANCE)
      .sort((a,b)=>distanceKm(point,a)-distanceKm(point,b)).slice(0,5);
    const from = Math.floor((Date.now() - 4*HOUR) / HOUR) * HOUR;
    for (const cell of cells) {
      const url = new URL(PACIOOS);
      url.searchParams.append("var","Thgt");
      url.searchParams.append("var","Tper");
      url.searchParams.set("latitude",cell.lat);
      url.searchParams.set("longitude",cell.lng);
      url.searchParams.set("time_start",new Date(from).toISOString());
      url.searchParams.set("time_end",new Date(from+120*HOUR).toISOString());
      url.searchParams.set("accept","csv");
      const [header,...lines] = (await request(url, {}, "PacIOOS 波", "csv")).trim().split(/\r?\n/);
      if (header.split(",").map(item=>item.split("[")[0]).join(",") !==
          "time,latitude,longitude,vertCoord,Thgt,Tper") {
        throw new Error("PacIOOS 波予報の応答形式が不正です");
      }
      const number = value => value?.trim() ? Number(value) : NaN;
      const rows = lines.map(line => {
        const [t,y,x,depth,height,period] = line.split(",");
        return [t,number(depth),number(y),number(x),number(height),number(period)];
      }).filter(row => validDate(row[0]) && Number.isFinite(row[4]) && row[4]>=0);
      if (rows.length) return rows;
    }
    return [];
  }

  async function readWave(point) {
    if (Date.now() >= waveGridRetryAt) {
      try { return await readWaveGrid(point); }
      catch (error) {
        waveGridRetryAt = Date.now() + WAVE_TTL;
        try { return await readWavePoint(point); }
        catch (fallback) {
          throw new Error(error.message + " / " + fallback.message);
        }
      }
    }
    return readWavePoint(point);
  }

  async function wave(point, mode="current", target=Date.now()) {
    const key = [Math.round(point.lat*2),Math.round(point.lng*2)].join(":");
    let entry = waveCache.get(key);
    if (!(entry?.expires > Date.now())) {
      const value = readWave(point);
      cacheSet(waveCache, key, value, WAVE_TTL, 12);
      entry = waveCache.get(key);
      value.catch(() => { if (waveCache.get(key)?.value === value) waveCache.delete(key); });
    }
    const rows = await entry.value;
    const byCell = new Map();
    for (const [time,,lat,lng,height,period] of rows) {
      if (!validDate(time) || ![lat,lng,height].every(Number.isFinite) || height < 0) continue;
      const id = lat+","+lng;
      if (!byCell.has(id)) byCell.set(id, {lat,lng,distance:distanceKm(point,{lat,lng}),values:[]});
      byCell.get(id).values.push({time,height,period:Number.isFinite(period) && period > 0 ? period : null});
    }
    const cell = [...byCell.values()].sort((a,b) => a.distance-b.distance).find(candidate =>
      candidate.distance <= MAX_WAVE_DISTANCE &&
      (mode === "forecast" || nearestTime(candidate.values.map(row => row.time),target,3.1*HOUR) >= 0));
    if (!cell) return null;
    const list = cell.values;
    const i = nearestTime(list.map(row => row.time),target,3.1*HOUR);
    const values = mode === "forecast" ? list : [list[i]];
    return {latitude:cell.lat,longitude:cell.lng,
      current:i < 0 ? {} : {time:list[i].time,wave_height:list[i].height,wave_period:list[i].period},
      hourly:{time:values.map(row => row.time),wave_height:values.map(row => row.height),
        wave_period:values.map(row => row.period)}};
  }

  return {wind, wave, nearestTime, MAX_WAVE_DISTANCE};
})();
