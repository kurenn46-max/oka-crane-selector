import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {chromium} from "playwright";

const html = readFileSync(process.argv[2], "utf8");
const origin = "https://appassets.androidplatform.net";
const pageUrl = origin + "/assets/index.html";
const browser = await chromium.launch({headless: true});
try {
  const page = await browser.newPage({viewport: {width: 390, height: 844}, isMobile: true, timezoneId: "Asia/Tokyo"});
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  let requests = 0;
  let pending;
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
    if (url.hostname !== "api.open-meteo.com") return route.abort();
    requests++;
    if (pending) await pending;
    const lats = url.searchParams.get("latitude").split(",");
    const lons = url.searchParams.get("longitude").split(",");
    const rows = lats.map((lat, i) => ({
      latitude: Number(lat),
      longitude: Number(lons[i]),
      current: {wind_speed_10m: 4.2, wind_direction_10m: 300, wind_gusts_10m: 6.1},
      hourly: {time: ["2026-11-28T09:00"], wind_speed_10m: [4.2],
        wind_direction_10m: [300], wind_gusts_10m: [6.1]}
    }));
    return route.fulfill({
      contentType: "application/json",
      headers: {"access-control-allow-origin": origin},
      body: JSON.stringify(rows.length === 1 ? rows[0] : rows)
    });
  });
  const hasStatus = text => page.waitForFunction(t =>
    document.querySelector("#status").textContent.includes(t), text);
  await page.goto(pageUrl);
  await hasStatus("✅");
  assert.equal(await page.locator("#wind").textContent(), "4.2 m/s");
  assert.ok(await page.locator("#areaApply").isDisabled());
  console.log("PASS: new view loads the wind cards");

  // Move while a current-area request is in flight.
  let release;
  pending = new Promise(resolve => { release = resolve; });
  const requested = page.waitForRequest(r => r.url().startsWith("https://api.open-meteo.com/v1/forecast"));
  await page.locator("#refreshBtn").click();
  await requested;
  await page.locator("#zoomIn").click();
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
  console.log("PASS: the original radius and screen-area settings survive reload");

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
} finally {
  await browser.close();
}
