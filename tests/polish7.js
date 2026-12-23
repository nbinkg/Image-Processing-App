import { chromium } from "playwright";
import { report } from "../scripts/case.js";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: process.env.CHANNEL || "chrome",
});
try {
  const page = await browser.newPage({
    hasTouch: true,
    viewport: { width: 1440, height: 900 },
  });
  await page.context().setOffline(true);
  page.setDefaultTimeout(10000);
  const ready = () =>
    page.waitForFunction(
      () =>
        document.querySelector("#frame").dataset.resolution === "full" &&
        document.querySelector("#activity").hidden,
    );
  await page.goto(new URL("../Raster.html", import.meta.url).href);
  await ready();
  const input = page.waitForEvent("filechooser");
  await page.click("#replace");
  await (await input).setFiles("samples/orbital.png");
  await ready();
  const go = (s) => page.locator(s).first().click(),
    key = (k) => page.keyboard.press(k);
  const focus = () =>
    page.evaluate(() => ({ ...document.activeElement.dataset }));
  await go("#effects");
  const add = async (id) => {
    await go("#clear");
    await go("[data-key=e" + id + "]");
    await ready();
  };
  await add(2);
  await page.locator('[data-knot="0"]').first().focus();
  await key("Tab");
  assert.equal((await focus()).knot, "1");
  await key("Enter");
  assert.equal((await focus()).point, "params.Master:1:0");
  await add(11);
  assert.equal(await page.locator('[data-field="params.Pivot"]').count(), 0);
  await page.locator('[data-stop="0"]').focus();
  await key("Tab");
  assert.equal((await focus()).stop, "1");
  assert.equal(
    await page.locator(".stop:not([hidden])").getAttribute("data-index"),
    "1",
  );
  assert.equal(
    +(await page.locator('[data-stop="1"]').getAttribute("aria-valuenow")),
    +(await page.inputValue('.stop:not([hidden]) [data-prop="at"]')),
  );
  await add(30);
  await page
    .locator('input[type=number][data-field="params.Colors"]')
    .fill("12");
  await key("Enter");
  await ready();
  assert.equal(await page.locator("[data-swatch]").count(), 12);

  await go(".gallery summary");
  await page.mouse.move(0, 0);
  const choice = page
    .locator('[data-choice="Palette"]')
    .filter({ hasText: "Custom" })
    .first();
  await choice.focus();
  await key("Enter");
  await ready();
  assert.ok(await choice.isVisible());
  assert.equal((await focus()).choice, "Palette");
  assert.equal(await page.locator('[data-field="params.Colors"]').count(), 0);
  assert.equal(await page.locator("[data-swatch]").count(), 12);
  await go("[data-op=dropColor]");
  await ready();
  assert.equal(await page.locator("[data-swatch]").count(), 11);
  assert.ok(await choice.isVisible());
  const size = async (width) => {
    await page.setViewportSize({ width, height: 850 });
    await page.waitForTimeout(200);
  };
  await size(390);
  await page.tap('[data-path="0"] [data-op=select]');
  const wrapper = () =>
    page.locator('details[data-section$=".wrapper"]').count();
  assert.equal(await wrapper(), 1);
  await size(1440);
  assert.equal(await wrapper(), 0);
  await size(390);
  assert.equal(await wrapper(), 1);
  if (await page.isVisible("#backLayers")) await go("#backLayers");
  await go("[data-tool=explore]");
  await go("#presets");
  await go("[data-key=p1]");
  await ready();
  await size(1440);
  await ready();
  assert.equal(await page.locator("#picker:visible").count(), 0);
  assert.equal(await page.locator('[data-path="1"]').count(), 0);
  report("polish7.json", {
    chrome: browser.version(),
    checks: [
      "curve Tab → Enter",
      "gradient active stop and ARIA",
      "one ramp",
      "keyboard gallery open and focus",
      "wrapper 390/1440/390",
      "cancel uncommitted trial on desktop",
    ],
  });
  console.log("PASS focus, stop, gallery, resize and trial");
} finally {
  await browser.close();
}
