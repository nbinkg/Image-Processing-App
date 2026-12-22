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
  await file(
    "#import",
    ["orbital", "offset", "alpha", "atlas3"].map(
      (n) => "samples/" + n + ".png",
    ),
  );
  await p.waitForSelector('.mediaCard[data-i="3"]');
  const show = (i) => '[data-i="' + i + '"] [data-media=show]';
  for (let [i, j] of [
    [0, 3],
    [3, 0],
  ]) {
    await c(show(i));
    await p.locator(show(j)).click({ modifiers: ["Shift"] });
    assert.equal(await p.locator(".picked").count(), 4);
    if (i === 0) await k("Escape");
    else await p.locator("#tray").click({ position: { x: 2, y: 2 } });
    assert.equal(await p.locator(".picked").count(), 0);
  }
  pass("Media A-D and D-A, Escape and empty space");
  await c("[data-tool=explore]");
  await c("#effects");
  await c("[data-key=e3]");
  await c("#bookmark");
  await p.fill("#lookName", "B");
  await c("#storeLook");
  await c("#clear");
  await c("[data-tool=explore]");
  await c("#effects");
  await c("[data-key=e10]");
  await c("[data-tool=mine]");
  await c("[data-key^=u]");
  await c('[data-path="1.0"] [data-op=select]');
  const input = 'input[type=number][data-field="params.Exposure"]';
  await p.fill(input, "0.63");
  await k("Enter");
  await c('[data-save="0"]');
  await c("#storeLook");
  await c('[data-copy="0"]');
  await c("#clear");
  await c("[data-key^=u]");
  assert.equal(await p.locator("[data-path]").count(), 2);
  await c('[data-path="0.0"] [data-op=select]');
  assert.equal(+(await p.inputValue(input)), 0.63);
  assert.equal(await p.locator("[data-copy]").count(), 2);
  pass("Update B excludes A, no extra wrapper, Duplicate");
  for (let op of ["fold", "fold", "eye", "eye"]) {
    await enter('[data-path="0"] [data-op=' + op + "]");
    assert.equal((await focus())[0], op);
  }
  await c('[data-path="0.0"] [data-op=select]');
  await c("[data-op=mask]");
  await c("#menu button");
  await enter(".maskRow [data-op=more]");
  await k("Escape");
  assert.deepEqual(await focus(), ["more", "0"]);
  pass("Fold, eye, Escape on mask menu");
  p.on("dialog", (d) => d.accept());
  let g = JSON.parse(fs.readFileSync("samples/Echo-v4.project.json"));
  delete g.source.data;
  await file("#open", {
    name: "lost.project.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(g)),
  });
  await file("#relink", "samples/atlas3.png");
  await p.waitForSelector('.maskRow.chosen[data-mi="0"]');
  await p.waitForSelector("[data-handle=Move]");
  pass("Relink restores mask selection");
  await c("#clear");
  await p.setViewportSize({ width: 390, height: 844 });
  for (const finish of ["discard", "commit"]) {
    await c("[data-tool=explore]");
    await c("#effects");
    await c("[data-key=e3]");
    await ready();
    let before = await p.inputValue(input);
    await c("[data-key=e3]");
    await ready();
    if ((await p.inputValue(input)) === before) await c("[data-key=e3]");
    assert.notEqual(await p.inputValue(input), before);
    await c("#" + finish);
    if (finish === "commit") {
      assert.equal(await p.locator("[data-path]").count(), 1);
      await p.locator("#undo").evaluate((e) => e.click());
    }
    assert.equal(await p.locator("[data-path]").count(), 0);
  }
  pass("Mobile repeated effect, cancel and single undo");
  report("flows.json", results);
} finally {
  await browser.close();
}
