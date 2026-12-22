import { chromium } from "playwright";
const before = process.argv.includes("--before"),
  browser = await chromium.launch({ channel: process.env.CHANNEL || "chrome" });
try {
  const p = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await p.context().setOffline(true);
  await p.goto(
    new URL(
      "../" + (before ? ".private/base06/" : "") + "Raster.html",
      import.meta.url,
    ).href,
  );
  await p.waitForFunction(
    () =>
      document.querySelector("#size").textContent &&
      document.querySelector("#activity").hidden,
  );
  await p.click("#effects");
  for (const id of [30, 2, 11, 35, 58, 60, 52]) {
    await p.click("#clear");
    await p.click("[data-key=e" + id + "]");
    await p.waitForFunction(() => document.querySelector("#activity").hidden);
    await p
      .locator("#inspector")
      .screenshot({
        path: "qa/v10/panels/" + id + (before ? "-before" : "-after") + ".png",
      });
  }
} finally {
  await browser.close();
}
