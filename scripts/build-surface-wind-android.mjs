import {execFileSync} from "node:child_process";
import {cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from "node:fs";
import {tmpdir} from "node:os";
import {join, resolve} from "node:path";
import {fileURLToPath} from "node:url";

const repo = fileURLToPath(new URL("..", import.meta.url));
const output = process.argv[2];
if (!output) throw new Error("Usage: node scripts/build-surface-wind-android.mjs <assets-dir>");
const work = mkdtempSync(join(tmpdir(), "surface-wind-v312-"));
let html;
try {
  for (const dir of ["scripts", "wind-wave-1km-v32"]) {
    cpSync(join(repo, dir), join(work, dir), {recursive: true});
  }
  for (const version of [33, 34, 35, 36, 37, 38, 39, 310, 311, 312]) {
    execFileSync(process.execPath, ["scripts/build-wind-wave-v" + version + ".mjs"], {
      cwd: work, stdio: "inherit"
    });
  }
  html = readFileSync(join(work, "wind-wave-learned-surface-v312/index.html"), "utf8");
} finally {
  rmSync(work, {recursive: true, force: true});
}

function replace(before, after) {
  const index = html.indexOf(before);
  if (index < 0 || html.indexOf(before, index + before.length) >= 0) {
    throw new Error("Expected a single V3.12 anchor: " + before.slice(0, 100));
  }
  html = html.slice(0, index) + after + html.slice(index + before.length);
}

replace("<head>", `<head>
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src 'self' blob: https://tile.openstreetmap.org; connect-src 'self' https://api.open-meteo.com https://marine-api.open-meteo.com https://msearch.gsi.go.jp https://cyberjapandata.gsi.go.jp; base-uri 'none'; form-action 'none'">
<meta name="referrer" content="strict-origin-when-cross-origin">`);
replace("<title>OKA Learned Surface Wind v3.12</title>", "<title>OKA Surface Wind V4.0 QA</title>");
replace('<h1>OKA Learned Surface Wind <span class="versionBadge">v3.12</span></h1>',
  '<h1>OKA Surface Wind <span class="versionBadge">V4.0 QA</span></h1>');
replace('</style>', `#areaStatus{display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;background:#101d26}
#areaStatus #status{white-space:normal}
#confirmArea{min-height:44px;margin:2px 5px;padding:4px 8px;font-size:12px}
#confirmArea:disabled{display:none}
body.mapFocus #areaStatus{display:none}
#providerInfo{max-height:none;font-size:11px}
#providerInfo a{color:#8ed2ff}
.providerCopy{max-height:8rem;overflow:auto}
</style>`);
replace('<div id="status">起動しています…</div>', `<div id="areaStatus">
  <div id="status" role="status">起動しています…</div>
  <button type="button" id="confirmArea" disabled>範囲決定</button>
</div>`);
replace("地図を指で動かす → 離すと更新", "地図を移動 → 範囲決定で予報を更新");
replace('<div class="attrib">© OpenStreetMap contributors</div>',
  '<div class="attrib">© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a></div>');
replace('</section>\n\n<div id="learnBackdrop"></div>', `<details class="note" id="providerInfo">
  <summary>データ提供元・現在地の取り扱い</summary>
  <div class="providerCopy">
  <p>予報・海況は <a href="https://open-meteo.com/">Open-Meteo</a>。標高は
    <a href="https://maps.gsi.go.jp/development/ichiran.html">国土地理院の地理院タイル</a>。
    地図は OpenStreetMap contributors。</p>
  <p>現在地はボタンを押してAndroidで許可したときだけ取得します。地図の表示範囲は地図提供元に、
    決定した地点の座標は予報提供元に、入力した地名は国土地理院の検索サービスに送られます。
    地点と実測学習データは端末内に保存され、Androidのアプリのストレージ消去で削除できます。</p>
  <p>予報は参考情報です。作業の可否や安全の判断には使わず、現地の観測と公的な警報を確認してください。</p>
  </div>
</details>
</section>

<div id="learnBackdrop"></div>`);
replace('let windSamples=[];', `let windSamples=[];
const AREA_STORAGE = "oka-surface-wind-v4-area";
const AREA_PENDING = "範囲が変更されました。範囲決定を押してください";
let areaDirty = false;

function saveView() {
  try { localStorage.setItem(AREA_STORAGE, JSON.stringify({center, placeName, zoom, dirty: areaDirty})); }
  catch (_) { /* Storage can be unavailable. The current view still works. */ }
}
function restoreView() {
  try {
    const value = JSON.parse(localStorage.getItem(AREA_STORAGE));
    if (!value || !value.center || !Number.isFinite(value.center.lat) ||
        !Number.isFinite(value.center.lng) || Math.abs(value.center.lat) > 85.05 ||
        Math.abs(value.center.lng) > 180 || !Number.isInteger(value.zoom) ||
        value.zoom < 8 || value.zoom > 17 || typeof value.placeName !== "string") return;
    center = value.center;
    placeName = value.placeName;
    zoom = value.zoom;
    areaDirty = value.dirty === true;
  } catch (_) { /* Keep the default view if the stored state is invalid. */ }
}
function markAreaDirty() {
  areaDirty = true;
  invalidateLiveRequests();
  forecastLoading = false;
  tideLoading = false;
  loading = false;
  clearTimeout(refreshTimer);
  invalidateForecast();
  closeForecastPanel();
  closeTidePanel();
  tideData = null;
  currentSea = {wind:null, gust:null, wave:null, period:null, updatedAt:null};
  windSamples = [];
  $("wind").textContent = "-- m/s";
  $("windDir").textContent = "--";
  $("gust").textContent = "--";
  $("wave").textContent = "-- m";
  $("period").textContent = "周期 -- s";
  $("compareSummary").textContent = "";
  $("place").textContent = placeName + "　(" + rangeLabel() + ")";
  $("confirmArea").disabled = false;
  clearError();
  saveView();
  setStatus(AREA_PENDING);
}`);
replace("async function loadForecast(){", "async function loadForecast(){\n  if(areaDirty){setStatus(AREA_PENDING);return;}");
replace("async function loadTidePanel(){", "async function loadTidePanel(){\n  if(areaDirty){setStatus(AREA_PENDING);return;}");
replace("function openLearningPanel(){", "function openLearningPanel(){\n  if(areaDirty){setStatus(AREA_PENDING);return;}");
replace("async function refreshSelectedForecast(){", "async function refreshSelectedForecast(){\n  if(areaDirty){setStatus(AREA_PENDING);return;}");
replace("async function refreshData(){", "async function refreshData(){\n  if(areaDirty){setStatus(AREA_PENDING);return;}");
replace("function scheduleRefresh(){", "function scheduleRefresh(){\n  if(areaDirty)return;");
replace("async function buildCenterSurfaceForecast(hourly,precisionMeta=[]){",
  "async function buildCenterSurfaceForecast(hourly,precisionMeta,req){\n  const point={...center};");
replace("{lat:center.lat,lng:center.lng},\n        {speed:1,dir}", "point,\n        {speed:1,dir}");
replace("  surfaceForecastValues=speeds.map", "  if(req!==forecastRequestSeq)return;\n  surfaceForecastValues=speeds.map");
replace("const learned=learnedCorrection({lat:center.lat,lng:center.lng},rawDir,rawSpeed);",
  "const learned=learnedCorrection(point,rawDir,rawSpeed);");
replace("buildCenterSurfaceForecast(hourly,forecastRows[0]&&forecastRows[0].precision_meta||[]);",
  "buildCenterSurfaceForecast(hourly,forecastRows[0]&&forecastRows[0].precision_meta||[],req);");
replace(`  placeName=name||("地図中心 "+center.lat.toFixed(5)+","+center.lng.toFixed(5));
  renderMap();
  scheduleRefresh();`, `  placeName=name||("地図中心 "+center.lat.toFixed(5)+","+center.lng.toFixed(5));
  markAreaDirty();
  renderMap();`);
replace(`    $("place").textContent="地図で選択した地点　("+rangeLabel()+")";
    renderMap();
    scheduleRefresh();`, `    markAreaDirty();
    renderMap();`);
for (const direction of ["In", "Out"]) {
  const update = direction === "In" ? "Math.min(17,zoom+1)" : "Math.max(8,zoom-1)";
  replace(`$("zoom${direction}").addEventListener("click",()=>{
  invalidateLiveRequests();
  zoom=${update};
  invalidateForecast(!!selectedForecastTime);
  closeForecastPanel();
  renderMap();
  scheduleRefresh();
});`, `$("zoom${direction}").addEventListener("click",()=>{
  const nextZoom=${update};
  if(nextZoom===zoom)return;
  zoom=nextZoom;
  markAreaDirty();
  renderMap();
});`);
}
replace('$("forecastBtn").addEventListener("click",()=>{',
  '$("forecastBtn").addEventListener("click",()=>{\n  if(areaDirty){setStatus(AREA_PENDING);return;}');
replace("    {enableHighAccuracy:true,timeout:12000,maximumAge:30000}",
  "    {enableHighAccuracy:false,timeout:12000,maximumAge:30000}");
replace('window.addEventListener("offline",()=>setStatus("📴 オフライン：最後の表示を保持"));',
  'window.addEventListener("offline",()=>setStatus(areaDirty?AREA_PENDING:"📴 オフライン：最後の表示を保持"));');
replace('  setStatus("🌐 再接続：更新します");',
  '  if(areaDirty){setStatus(AREA_PENDING);return;}\n  setStatus("🌐 再接続：更新します");');
replace(`updateModelUI();
updateCompareButton();
renderMap();
refreshData();`, `$("confirmArea").addEventListener("click",()=>{
  if(!areaDirty)return;
  areaDirty=false;
  $("confirmArea").disabled=true;
  saveView();
  refreshData();
});
restoreView();
updateModelUI();
updateCompareButton();
if(areaDirty)markAreaDirty();
renderMap();
if(!areaDirty)refreshData();`);

// The public Nominatim service asks applications to avoid submitting personal data.
// Keep coordinate and GSI place searches, with no fallback that forwards the query.
const geocoderStart = html.indexOf("async function nominatimSearch");
const geocoderEnd = html.indexOf("async function geocode", geocoderStart);
if (geocoderStart < 0 || geocoderEnd < 0) throw new Error("V3.12 geocoder missing");
html = html.slice(0, geocoderStart) + html.slice(geocoderEnd);
replace('  for(const x of qs){try{const n=await nominatimSearch(x);if(n)return n}catch(_){}}\n', "");
replace('placeholder="住所・地名（例：小浜市堅海）"', 'placeholder="地名・座標（例：小浜市堅海）"');
replace('  const minX=Math.floor(left/TILE)-1, maxX=Math.floor((left+w)/TILE)+1;',
  '  const minX=Math.floor(left/TILE), maxX=Math.floor((left+w-1)/TILE);');
replace('  const minY=Math.floor(top/TILE)-1, maxY=Math.floor((top+h)/TILE)+1;',
  '  const minY=Math.floor(top/TILE), maxY=Math.floor((top+h-1)/TILE);');
replace('    舞鶴・敦賀の気象庁', '    公式潮位表を同梱した場合、舞鶴・敦賀の気象庁');

mkdirSync(resolve(output), {recursive: true});
writeFileSync(join(resolve(output), "index.html"), html);
console.log("Built reconstructed V4.0 Android asset from the V3.12 source.");
