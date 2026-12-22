import { chromium } from "playwright";
import assert from "node:assert/strict";
import fs from "node:fs";
import { layer, graph, pack, group } from "../app/src/graph.js";
import { report, hash } from "../scripts/case.js";
const browser = await chromium.launch({
  channel: process.env.CHANNEL || "chrome",
});
try {
  const p = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await p.context().setOffline(true);
  p.setDefaultTimeout(12000);
  const c = (sel) => p.locator(sel).first().click(),
    ready = () =>
      p.waitForFunction(
        () =>
          document.getElementById("size").textContent &&
          document.getElementById("activity").hidden,
      );
  const upload = async (sel, input) => {
    let q = p.waitForEvent("filechooser");
    await c(sel);
    await (await q).setFiles(input);
  };
  const save = async (sel) => {
    let q = p.waitForEvent("download");
    await c(sel);
    return fs.readFileSync(await (await q).path());
  };
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  await p.goto(new URL("../Raster.html", import.meta.url).href);
  await ready();
  await upload("#replace", "samples/orbital.png");
  await p.waitForFunction(
    () => document.querySelector("#filename").textContent === "orbital.png",
  );
  await c("#clear");
  await c("[data-tool=explore]");
  await c("#effects");
  await c("[data-key=e7]");
  await ready();
  const track = p.locator('[data-interval="OutputBlack,OutputWhite"]');
  await track.scrollIntoViewIfNeeded();
  const b = await track.boundingBox();
  await p.mouse.move(b.x + 1, b.y + 2);
  await p.mouse.down();
  await p.mouse.move(b.x + b.width * 0.23, b.y + 2, { steps: 10 });
  await p.mouse.up();
  await ready();
  const black = 'input[type=number][data-field="params.OutputBlack"]';
  const v = Number(await p.inputValue(black));
  assert.ok(v > 45 && v < 70);
  await c("#undo");
  assert.equal(+(await p.inputValue(black)), 0);
  await c("#clear");
  await c("[data-key=e0]");
  await ready();
  const model = 'select[data-field="params.Model"]';
  await p.focus(model);
  await p.keyboard.press("ArrowDown");
  await p.keyboard.press("Escape");
  assert.equal(await p.inputValue(model), "Oklab");
  await p.focus(model);
  await p.keyboard.press("ArrowDown");
  await p.keyboard.press("Enter");
  assert.equal(await p.inputValue(model), "Classic");
  await c("#undo");
  assert.equal(await p.inputValue(model), "Oklab");
  const rows = [];
  for (const n of [249, 250, 8]) {
    await c("#clear");
    let nodes = Array.from({ length: n }, () =>
      layer(3, {}, { enabled: false }),
    );
    if (n === 8) {
      nodes = [layer(3)];
      for (let j = 0; j < 8; j++) nodes = [group("nest", nodes)];
    }
    const g = graph(nodes);
    const input = {
      name: "limit.project.json",
      mimeType: "application/json",
      buffer: Buffer.from(
        JSON.stringify(
          pack(g, {
            name: "orbital.png",
            data:
              "data:image/png;base64," +
              fs.readFileSync("samples/orbital.png").toString("base64"),
          }),
        ),
      ),
    };
    await upload("#open", input);
    await p.waitForSelector('[data-path="0"]');
    await ready();
    const saved = await save("#savepreset");
    assert.equal(JSON.parse(saved).layers.length, n === 8 ? 1 : n);
    await c("#clear");
    await upload("#loadpreset", {
      ...input,
      name: "limit.preset.json",
      buffer: saved,
    });
    await p.waitForSelector('[data-path="0"]');
    await ready();
    const out = await save("#save");
    const final = JSON.parse(out);
    assert.equal(final.layers.length, n === 250 ? 250 : 1);
    if (n === 249) assert.equal(final.layers[0].layers.length, 249);
    await c("#clear");
    await upload("#open", { ...input, buffer: out });
    await p.waitForSelector('[data-path="0"]');
    await ready();
    assert.deepEqual(JSON.parse(await save("#save")).layers, final.layers);
    rows.push({ n, rootCount: final.layers.length, sha: hash(out) });
  }
  assert.deepEqual(errors, []);
  report("limits.json", {
    chrome: browser.version(),
    rangeValue: v,
    options: "Escape and Enter + Undo",
    rows,
  });
  console.log("PASS range, option restore and commit, 249/250 and depth 8");
} finally {
  await browser.close();
}
