import { chromium } from "playwright";
import fs from "node:fs";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 900 },
  });
  await page.context().setOffline(true);
  await page.goto(new URL("../Raster.html", import.meta.url).href);
  const ready = () =>
    page.waitForFunction(
      () =>
        document.querySelector("#size").textContent &&
        document.querySelector("#activity").hidden,
    );
  await ready();
  const file = page.waitForEvent("filechooser");
  await page.click("#open");
  await (
    await file
  ).setFiles(
    "effect-still-codex-handoff-v2-qa/inputs/effect-calibration-v1.png",
  );
  await page.waitForFunction(() =>
    document.querySelector("#size").textContent.startsWith("512"),
  );
  await ready();
  const rows = [];
  for (let n of [1, 5]) {
    await page.click("#clear");
    await ready();
    await page.click("[data-key=p" + n + "]");
    await ready();
    await page.click('[data-path="0.3"] [data-op=select]');
    let slider = page.locator('[type=range][data-field="params.Stroke"]');
    await slider.focus();
    await page.evaluate(() => {
      document.addEventListener("keydown", () => {
        window.t0 = performance.now();
      });
    });
    let ms = [];
    for (let key of ["ArrowRight", "ArrowLeft", "ArrowRight", "ArrowLeft"]) {
      await slider.press(key);
      await ready();
      ms.push(
        await page.evaluate(
          () =>
            new Promise((resolve) =>
              requestAnimationFrame(() =>
                requestAnimationFrame(() =>
                  resolve(performance.now() - window.t0),
                ),
              ),
            ),
        ),
      );
    }
    rows.push({ preset: n, ms });
  }
  console.log(rows);
  fs.writeFileSync(
    "qa/latency.json",
    JSON.stringify({ chrome: browser.version(), rows }, null, 2),
  );
  await page.goto(new URL("../qa/index.html", import.meta.url).href);
  assert.equal(await page.locator("tbody tr").count(), 219);
  await page.selectOption("#m", "đo chart");
  assert.equal(await page.innerText("#count"), "2");
} finally {
  await browser.close();
}
