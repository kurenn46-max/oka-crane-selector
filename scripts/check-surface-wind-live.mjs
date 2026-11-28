import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import vm from "node:vm";

const asset = new URL("../android-v4/app/src/main/assets/forecast-data.js", import.meta.url);
const forecast = vm.runInNewContext(readFileSync(asset, "utf8") + "\nOkaForecast;", {
  fetch, AbortController, setTimeout, clearTimeout
});
const point = {lat:36, lng:135.5};
const [winds, wave] = await Promise.all([
  forecast.wind([point], "ifs"), forecast.wave(point)
]);
const wind = winds[0];
const speed = wind.current.wind_speed_10m;
const gust = wind.current.wind_gusts_10m;
const height = wave?.current.wave_height;
assert.ok([speed, gust, height].every(x=>Number.isFinite(x) && x >= 0));
console.log(JSON.stringify({
  site:point, windMps:speed, gustMps:gust, waveM:height,
  windInit:wind.initTime, windValid:wind.current.time, waveValid:wave.current.time,
  windCell:[wind.latitude,wind.longitude], waveCell:[wave.latitude,wave.longitude]
}, null, 2));
