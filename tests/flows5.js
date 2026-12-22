import { chromium } from "playwright";
import { report } from "../scripts/case.js";
import fs from "node:fs";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: process.env.CHANNEL || "chrome",
});
try {
  const p = await browser.newPage({ viewport: { width: 1400, height: 900 } });
  await p.context().setOffline(true);
  p.setDefaultTimeout(6500);
  const c = (s) => p.locator(s).first().click(),
    k = (s) => p.keyboard.press(s),
    file = async (s, input) => {
      let q = p.waitForEvent("filechooser");
      await c(s);
      await (await q).setFiles(input);
    },
    ready = () =>
      p.waitForFunction(
        () =>
          document.getElementById("activity").hidden &&
          document.getElementById("frame").dataset.resolution === "full",
      ),
    focus = () =>
      p.evaluate(() => [
        document.activeElement.dataset.op,
        document.activeElement.closest(".layer")?.dataset.mi,
      ]),
    enter = async (s) => {
      await p.locator(s).first().focus();
      await k("Enter");
    };
  const results = [];
  const pass = (t) => {
    results.push(t);
    console.log("PASS", t);
  };
  await p.goto(new URL("../Raster.html", import.meta.url).href);
  await ready();
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  const hash = async () => {
    await ready();
    return p.locator("#result").evaluate((c) => c.toDataURL());
  };
  const download = async (sel) => {
    let q = p.waitForEvent("download");
    await c(sel);
    return fs.readFileSync(await (await q).path());
  };
  const project = async () => JSON.parse(await download("#save"));
  const fx = async (id) => {
    await c("[data-tool=explore]");
    await c("#effects");
    await c("[data-key=e" + id + "]");
    await ready();
  };
  const select = async (path) =>
    c('[data-path="' + path + '"] [data-op=select]');
  const set = async (sel, n) => {
    await p.fill(sel, String(n));
    await k("Enter");
    await ready();
  };
  await file("#replace", "samples/orbital.png");
  await p.waitForFunction(
    () => document.querySelector("#filename").textContent === "orbital.png",
  );
  const base = await hash();
  await fx(0);
  assert.ok(base === (await hash()));
  for (const tab of ["Shadow", "Light", "Highlight", "Specular", "Black"]) {
    await p.click('[data-tab="' + tab + '"]');
    assert.equal(await p.locator(".wheel").count(), 2);
  }
  await p.locator("[data-pad=Tint]").click({ position: { x: 20, y: 34 } });
  assert.ok(base !== (await hash()));
  await c("#undo");
  assert.ok(base === (await hash()));
  pass("Neutral Add, six wheels and Undo");
  await c("#clear");
  await fx(2);
  await c('[data-op="point:params.Master"]');
  const ax = '[data-point="params.Master:1:0"]';
  await p.fill(ax, "48");
  await k("Tab");
  assert.equal(
    await p.evaluate(() => document.activeElement.dataset.point),
    "params.Master:1:1",
  );
  const knot = p.locator('[data-knot="1"]').first();
  await knot.scrollIntoViewIfNeeded();
  let b = await knot.boundingBox();
  const before = await hash();
  await p.mouse.move(b.x + 3, b.y + 3);
  await p.mouse.down();
  await p.mouse.move(b.x + 8, b.y - 21, { steps: 4 });
  await k("Escape");
  await p.mouse.up();
  assert.ok(before === (await hash()));
  await c("#undo");
  assert.ok((await p.inputValue(ax)) !== "48");
  pass("Curve point X to Y Tab and Escape without extra Undo");
  await c("#clear");
  await fx(11);
  const mid = () =>
    p.locator("[data-mid]").evaluateAll((a) => a.map((b) => b.title));
  const orig = await mid();
  assert.equal(orig.length, 2);
  await c('[data-mid="0"]');
  const alt = await mid();
  assert.notEqual(orig[0], alt[0]);
  assert.equal(orig[1], alt[1]);
  await c("#undo");
  assert.deepEqual(await mid(), orig);
  pass("Midpoint click isolated to one segment, single Undo");
  await c("#clear");
  await fx(3);
  const ev = 'input[type=number][data-field="params.Exposure"]';
  await c("#bookmark");
  await p.fill("#lookName", "B");
  await c("#storeLook");
  await c("#clear");
  const addB = () => c("[data-key^=u]");
  await addB();
  await select("0.0");
  await set(ev, 0.5);
  await addB();
  await select("1.0");
  await set(ev, 2);
  const data = await project();
  assert.equal(data.layers[0].originPresetId, data.layers[1].originPresetId);
  assert.notEqual(data.layers[0].uid, data.layers[1].uid);
  await p.reload();
  await ready();
  await file("#open", {
    name: "B.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(data)),
  });
  await select("0.0");
  await c("[data-tool=mine]");
  await c('[data-save="0"]');
  await c("#storeLook");
  await addB();
  await select("2.0");
  assert.equal(+(await p.inputValue(ev)), 0.5);
  const applied = await project();
  assert.equal(applied.layers[2].originRevision, 2);
  assert.equal(applied.layers[1].layers[0].params.Exposure, 2);
  pass("B1 +0.5 B2 +2.0, reload and update B1 by origin then revision 2");
  await c("#clear");
  await fx(75);
  await fx(75);
  await select(0);
  const q = p.waitForEvent("filechooser");
  await p.selectOption('[data-field="params.Source"]', "Scan");
  const picker = await q;
  await select(1);
  await picker.setFiles("samples/atlas3.png");
  await p.waitForTimeout(500);
  await ready();
  const asset = await project();
  assert.ok(asset.layers[0].params.Scan);
  assert.ok(!asset.layers[1].params.Scan);
  await c("#undo");
  assert.ok(!(await project()).layers[0].params.Scan);
  pass("Picker A, selection B before file acceptance, asset only A, Undo");
  await c("#crop");
  await p.selectOption("#ratio", "4:5");
  await c("#swap");
  assert.equal(await p.inputValue("#ratio"), "5:4");
  await p.fill("#crop2", "75");
  await k("Tab");
  assert.ok(Math.abs(+(await p.inputValue("#crop3")) - 60) <= 1);
  await c("#swap");
  assert.equal(await p.inputValue("#ratio"), "4:5");
  await c("#cancelcrop");
  pass("4:5 reciprocal, locked width then swap back");
  await c("#new");
  await c("#startNew");
  await file(
    "#import",
    ["orbital", "offset", "alpha", "atlas3"].map(
      (n) => "samples/" + n + ".png",
    ),
  );
  await p.waitForSelector('.mediaCard[data-i="3"]');
  const show = (i) => p.locator('[data-i="' + i + '"] [data-media=show]');
  await show(0).click();
  await show(3).click({ modifiers: ["Shift"] });
  assert.equal(await p.locator(".picked").count(), 4);
  await show(1).click();
  assert.equal(await p.locator(".picked").count(), 0);
  await show(0).click();
  for (const j of [3, 1]) await show(j).click({ modifiers: ["ControlOrMeta"] });
  assert.equal(await p.locator(".picked").count(), 3);
  await c("#runSelected");
  const { unzipSync } = await import("fflate");
  const names = Object.keys(unzipSync(await download("#go")));
  assert.deepEqual(
    names.map((n) => n.match(/orbital|atlas3|offset/)?.[0]),
    ["orbital", "atlas3", "offset"],
  );
  pass("Shift range and clear, Mod A/D/B ZIP order");
  assert.deepEqual(errors, []);
  report("flows5.json", { results, chrome: browser.version() });
} finally {
  await browser.close();
}
