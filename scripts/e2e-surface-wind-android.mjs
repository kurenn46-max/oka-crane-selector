import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {chromium} from "playwright";

const html = readFileSync(process.argv[2], "utf8");
const provider = readFileSync(process.argv[3], "utf8");
const hour = 3600000;
const start = Math.floor(Date.now() / (6*hour)) * 6 * hour;
const times = Array.from({length:63}, (_,i) => new Date(start + i*3*hour).toISOString().replace(".000Z","Z"));
const origin = "https://appassets.androidplatform.net";
const pageUrl = origin + "/assets/index.html";
const browser = await chromium.launch({headless: true, executablePath: process.env.CHROMIUM_PATH});
try {
  const page = await browser.newPage({viewport: {width: 390, height: 844}, isMobile: true, timezoneId: "Asia/Tokyo"});
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  let requests = 0;
  let pending;
  let erddapUnavailable = false;
  let fallbackUsed = false;
  const seenProducts = new Set();
  await page.route("**/*", async route => {
    const url = new URL(route.request().url());
    if (url.href === pageUrl) {
      return route.fulfill({contentType: "text/html", body: html});
    }
    if (url.hostname === "www.data.jma.go.jp") {
      assert.match(url.pathname, /\/suisan\/txt\/\d{4}\/MZ\.txt$/);
      const dateCode = new Date(Date.now() + 9 * 3600000).toISOString().slice(2, 10).replace(/-/g, "");
      const day = "100".repeat(24) + dateCode + "MZ" +
        "0600150" + "9999999".repeat(3) + "1800050" + "9999999".repeat(3);
      return route.fulfill({
        contentType: "text/plain",
        headers: {"access-control-allow-origin": origin},
        body: day + "\n"
      });
    }
    if (url.href === origin + "/assets/forecast-data.js") {
      return route.fulfill({contentType: "application/javascript", body: provider});
    }
    const cors = {"access-control-allow-origin": origin};
    if (url.hostname === "pae-paha.pacioos.hawaii.edu") {
      fallbackUsed = true;
      const header='time,latitude[unit="degrees_north"],longitude[unit="degrees_east"],vertCoord[unit="meters"],Thgt[unit="meters"],Tper[unit="second"]';
      return route.fulfill({contentType:"text/plain",headers:cors,
        body:[header,...times.map(time=>[time,35.5,135.5,0,1.7,6.3].join(","))].join("\n")});
    }
    if (url.hostname === "upwell.pfeg.noaa.gov") {
      if(erddapUnavailable)return route.fulfill({status:503,headers:cors});
      return route.fulfill({json:{table:{
        columnNames:["time","depth","latitude","longitude","Thgt","Tper"],
        rows:times.map(time=>[time,0,35.5,135.5,1.6,6.2])
      }},headers:cors});
    }
    if (url.hostname === "cyberjapandata.gsi.go.jp") return route.fulfill({status:404, headers:cors});
    if (url.hostname !== "api.dynamical.org") return route.abort();
    if (route.request().method() === "OPTIONS") {
      return route.fulfill({status:204, headers:{...cors,"access-control-allow-methods":"POST","access-control-allow-headers":"content-type"}});
    }
    requests++;
    if (pending) await pending;
    const {queries} = route.request().postDataJSON();
    assert.ok(queries.length <= 10);
    assert.ok(new Set(queries.map(q=>JSON.stringify(q.location))).size === queries.length);
    const results = queries.map(({dataProductId, location}) => {
      seenProducts.add(dataProductId);
      const ifs = dataProductId.startsWith("ecmwf-ifs");
      const data = {
        wind_u_10m:times.map(()=>ifs?-4.2:-4.6),
        wind_v_10m:times.map(()=>0),
        wind_gust_10m:times.map(()=>6.1)
      };
      return {
        dataProduct:{id:dataProductId},point:{selected:location,requested:location},
        forecasts:[{initTime:times[0],validTimes:times,
          ...(ifs?{ensembleMembers:[{member:0,data}]}:{data})}]
      };
    });
    return route.fulfill({json:{results},headers:cors});
  });
  const hasStatus = text => page.waitForFunction(t =>
    document.querySelector("#status").textContent.includes(t), text);
  await page.goto(pageUrl);
  await hasStatus("✅");
  assert.equal(await page.locator("#wind").textContent(), "4.2 m/s");
  assert.equal(await page.locator("#gust").textContent(), "6.1 m/s");
  assert.equal(await page.locator("#wave").textContent(), "1.6 m");
  assert.match(await page.locator("#status").textContent(),
    /予報 \d+\/\d+ \d{2}時 \/ 発表 \d+\/\d+ \d{2}時/);
  assert.ok(await page.locator("#areaApply").isDisabled());
  console.log("PASS: the three forecast cards show wind, gust and wave");

  // A confirmed forecast must remain geographically visible while browsing.
  const markers = page.locator("#windLayer .marker");
  assert.ok(await markers.count() > 0);
  const beforeNavigation = requests;
  await page.locator("#zoomOut").click();
  await hasStatus("地図は前回取得データ");
  assert.ok(await markers.count() > 0);
  assert.match(await page.locator("#mapForecastHint").textContent(), /前回取得/);
  assert.equal(await markers.first().evaluate(n=>n.style.opacity), "0.65");
  await page.locator("#zoomIn").click();
  assert.ok(await markers.count() > 0);
  const mapBox = await page.locator("#mapWrap").boundingBox();
  assert.ok(mapBox);
  await page.mouse.move(mapBox.x + mapBox.width/2, mapBox.y + mapBox.height/2);
  await page.mouse.down();
  await page.mouse.move(mapBox.x + mapBox.width/2 + 24, mapBox.y + mapBox.height/2 + 12, {steps:4});
  await page.mouse.up();
  await hasStatus("地図は前回取得データ");
  assert.ok(await markers.count() > 0);
  assert.equal(requests, beforeNavigation);
  assert.equal(await page.locator("#wind").textContent(), "-- m/s");
  const positions = await markers.evaluateAll(nodes => nodes.map(n => [parseFloat(n.style.left),parseFloat(n.style.top)]));
  for(let i=0;i<positions.length;i++)for(let j=0;j<i;j++)
    assert.ok(Math.abs(positions[i][0]-positions[j][0])>=100 || Math.abs(positions[i][1]-positions[j][1])>=64);
  await hasStatus("✅");
  assert.ok(await page.locator("#areaApply").isDisabled());
  console.log("PASS: pan and zoom retain markers and automatically refresh after navigation");

  // Retained samples must stay stale until a matching successful refresh.
  // Expire the provider's 30-minute in-memory cache without changing production behavior.
  // A zoom alone can reuse all snapped grid cells and issue no HTTP request.
  await page.clock.setFixedTime(new Date(Date.now() + 31 * 60000));
  await page.locator("#zoomOut").click();
  await hasStatus("地図は前回取得データ");
  let releaseFreshness;
  pending = new Promise(resolve => { releaseFreshness = resolve; });
  const freshnessRequest = page.waitForRequest(r => r.url() === "https://api.dynamical.org/v1/forecasts" && r.method() === "POST");
  try {
    await freshnessRequest;
    assert.ok(await markers.count() > 0);
    assert.equal(await markers.first().evaluate(n=>n.style.opacity), "0.65");
    assert.match(await page.locator("#mapForecastHint").textContent(), /前回取得/);
  } finally {
    releaseFreshness();
    pending = null;
  }
  await hasStatus("✅");
  assert.equal(await markers.first().evaluate(n=>n.style.opacity), "");
  await page.clock.setFixedTime(new Date());
  console.log("PASS: retained samples stay stale until successful refresh");

  // Move while a current-area request is in flight.
  let release;
  pending = new Promise(resolve => { release = resolve; });
  const requested = page.waitForRequest(r => r.url() === "https://api.dynamical.org/v1/forecasts" && r.method() === "POST");
  await page.reload({waitUntil:"domcontentloaded"});
  await requested;
  await page.locator("#zoomIn").click();
  await page.locator("#areaMode").selectOption("screen");
  await hasStatus("範囲決定を押してください");
  release();
  pending = null;
  await page.waitForLoadState("networkidle");
  assert.equal(await page.locator("#wind").textContent(), "-- m/s");
  console.log("PASS: late wind response cannot repopulate the changed area");

  const before = requests;
  await page.locator("#forecastBtn").click();
  assert.equal(await page.locator("#forecastPanel.open").count(), 0);
  await page.locator("#tideBtn").click();
  assert.equal(await page.locator("#tidePanel.open").count(), 0);
  await page.reload();
  await hasStatus("範囲決定を押してください");
  assert.equal(requests, before);
  assert.ok(await page.locator("#areaApply").isEnabled());
  console.log("PASS: dirty area survives reload without weather calls");

  await page.locator("#areaApply").click();
  await hasStatus("✅");
  assert.ok(requests > before);
  assert.ok(await page.locator("#areaApply").isDisabled());
  await page.locator("#forecastBtn").click();
  await page.waitForSelector("#forecastList .hourCard");
  console.log("PASS: confirming the area restores wind and forecast interactions");

  await page.locator("#forecastClose").click();
  await page.locator("#compareBtn").click();
  await page.waitForFunction(() => document.getElementById("compareSummary").textContent.includes("3モデル比較："));
  assert.equal(seenProducts.size,3);
  console.log("PASS: three model forecasts are compared at the same time");

  await page.locator("#areaMode").selectOption("circle");
  await page.locator("#areaRadius").fill("3");
  await page.locator("#areaRadius").press("Tab");
  await page.locator("#areaApply").click();
  await hasStatus("半径3km 9表示点");
  await page.locator("#areaRadius").fill("20");
  await page.locator("#areaRadius").press("Tab");
  await page.locator("#areaApply").click();
  await hasStatus("半径20km 49表示点");
  console.log("PASS: location density adjusts to the confirmed radius");
  await page.locator("#areaRadius").fill("12");
  await page.locator("#areaMode").selectOption("screen");
  await hasStatus("範囲決定を押してください");
  await page.reload();
  await hasStatus("範囲決定を押してください");
  assert.equal(await page.locator("#areaMode").inputValue(), "screen");
  assert.equal(await page.locator("#areaRadius").inputValue(), "12");
  assert.ok(await page.locator("#areaRadius").isDisabled());
  await page.locator("#areaApply").click();
  await hasStatus("✅");
  await hasStatus("画面範囲");
  console.log("PASS: radius and screen area settings survive reload and take effect");

  await page.locator("#query").fill("35.4833,135.3833");
  await page.locator("#searchForm button").click();
  await hasStatus("範囲決定を押してください");
  await page.locator("#areaApply").click();
  await hasStatus("✅");
  await page.locator("#tideBtn").click();
  await page.waitForFunction(() => document.querySelector("#tidePlace").textContent.includes("気象庁 舞鶴"));
  await page.locator("#tideChart").waitFor({state: "visible"});
  assert.deepEqual(errors, []);
  console.log("PASS: JMA tide table remains available from the packaged origin");

  await page.locator("#tideClose").click();
  await page.locator("#precisionBtn").click();
  await page.waitForFunction(() => /^≈[0-9]/.test(document.getElementById("wind").textContent), null, {timeout:45000});
  await page.locator("#learnBtn").click();
  await page.locator("#learnSpeed").fill("3.2");
  await page.locator("#learnSave").click();
  await page.waitForFunction(() => {
    const data=JSON.parse(localStorage.getItem("oka_surface_learning_v38") || "null");
    const last=data?.observations?.at(-1);
    return last && Object.keys(last.models || {}).length===3;
  }, null, {timeout:45000});
  assert.deepEqual(errors, []);
  console.log("PASS: precision surface wind and three-model observation learning work");

  erddapUnavailable = true;
  await page.reload();
  await hasStatus("✅");
  assert.equal(await page.locator("#wave").textContent(), "1.7 m");
  assert.ok(fallbackUsed);
  console.log("PASS: PacIOOS fallback restores wave heights during CoastWatch downtime");
} finally {
  await browser.close();
}
