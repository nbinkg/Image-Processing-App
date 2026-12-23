import { chromium } from "playwright";
import assert from "node:assert/strict";
import { report } from "../scripts/case.js";
const browser = await chromium.launch({
  channel: process.env.CHANNEL || "chrome",
});
const rows = [];
try {
  const p = await browser.newPage({ hasTouch: true });
  await p.context().setOffline(true);
  p.setDefaultTimeout(6000);
  await p.goto(new URL("../Raster.html", import.meta.url).href);
  const ready = () =>
    p.waitForFunction(
      () =>
        document.querySelector("#activity").hidden &&
        document.querySelector("#size").textContent,
    );
  await ready();
  const file = p.waitForEvent("filechooser");
  await p.click("#replace");
  await (await file).setFiles("samples/orbital.png");
  await ready();
  await p.click("#effects");
  for (const id of [30, 2, 11, 35, 58, 60, 52, 0, 75]) {
    await p.setViewportSize({ width: 1440, height: 900 });
    await p.click("#clear");
    await p.click("[data-key=e" + id + "]");
    await ready();
    for (const [width, height] of [
      [1440, 900],
      [1280, 720],
      [390, 844],
    ]) {
      await p.setViewportSize({ width, height });
      if (width < 980) await p.tap('[data-path="0"] [data-op=select]');
      await p.waitForSelector("#inspector");
      const info = await p.evaluate(() => {
        const panel = document.querySelector("#inspector"),
          bounds = panel.getBoundingClientRect();
        return {
          width: bounds.width,
          height: bounds.height,
          visible: [...panel.querySelectorAll("[data-contract]")]
            .filter(
              (e) =>
                e.offsetWidth && e.getBoundingClientRect().top < bounds.bottom,
            )
            .map((e) => e.dataset.contract),
          overflow: panel.scrollWidth - panel.clientWidth,
          inert: panel.parentElement.inert,
        };
      });
      rows.push({ id, viewport: width, viewportHeight: height, ...info });
      if (width === 390 && [2, 30, 35].includes(id))
        await p
          .locator("#inspector")
          .screenshot({ path: "qa/v101/panels/" + id + "-mobile.png" });
    }
  }
  report("viewports.json", rows);
  console.log(
    rows
      .filter((r) => r.inert || r.overflow > 1 || !r.visible.length)
      .map((r) => [r.id, r.width, r.overflow, r.inert, r.visible]),
  );
  assert.ok(rows.every((r) => r.overflow <= 1 && !r.inert && r.visible.length));
} finally {
  await browser.close();
}
