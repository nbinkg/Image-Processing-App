// Serial Chrome test on the self-contained HTML. No external navigation.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { chromium } from "playwright";
import { encode, decode } from "fast-png";
import {
  graph,
  pack,
  unpack,
  layer,
  resetOperator,
} from "../../app/src/graph.js";
import { render } from "../../app/src/render.js";
import { fixture, sha } from "./contract.js";

const browser = await chromium.launch({
  channel: process.env.CHANNEL || "chrome",
});
try {
  const p = await browser.newPage({
    viewport: { width: 1440, height: 900 },
    acceptDownloads: true,
  });
  p.setDefaultTimeout(12000);
  p.on("dialog", (d) => d.accept());
  await p.context().setOffline(true);
  const ready = () =>
    p.waitForFunction(
      () =>
        document.querySelector("#activity")?.hidden &&
        document.querySelector("#frame").dataset.resolution === "full",
    );
  const download = async (button) => {
    const event = p.waitForEvent("download");
    await p.click(button);
    const d = await event;
    const bytes = readFileSync(await d.path());
    await d.delete();
    return bytes;
  };
  const open = async (doc) => {
    const next = p.waitForEvent("filechooser");
    await p.click("#open");
    await (
      await next
    ).setFiles({
      name: "asset.project.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(doc)),
    });
    await p.waitForFunction(
      (n) => document.querySelector("#filename").textContent === n,
      doc.source.name,
    );
    await ready();
  };
  const src = fixture(48, 35, 2),
    scan = fixture(13, 9, 0);
  const source = (name, img) => ({
    name,
    data:
      "data:image/png;base64," + Buffer.from(encode(img)).toString("base64"),
  });
  await p.goto(new URL("../../Raster.html", import.meta.url).href);
  await ready();
  const verify = async (doc, id) => {
    await ready();
    const saved = JSON.parse(await download("#save"));
    assert.deepEqual(unpack(saved).g, unpack(doc).g);
    assert.deepEqual(saved.assets ?? {}, doc.assets ?? {});
    const preview = await p
      .locator("#result")
      .evaluate((c) => [
        ...c.getContext("2d").getImageData(0, 0, c.width, c.height).data,
      ]);
    await p.click("#export");
    const png = decode(await download("#go"));
    assert.deepEqual([png.width, png.height], [48, 35]);
    assert.deepEqual([...png.data], preview);
    // Sprite is rasterized by the platform canvas. Do not compare font/Canvas backends.
    if (id !== 43)
      assert.equal(
        sha(png.data),
        sha(render(src, unpack(doc).g, null, { sheet: scan }).data),
      );
    return sha(png.data);
  };
  for (const [id, params] of [
    [43, { Shape: "Sprite", Pitch: 7 }],
    [44, { Map: "Scan" }],
    [59, { Map: "Scan" }],
    [65, { Map: "Scan" }],
    [
      75,
      { Source: "Scan", Rotation: 90, Fit: "Tile", InternalBlend: "Screen" },
    ],
    [61, { Brightness: 0.09 }],
    [76, { Size: 0.5, Amount: 1.25 }],
    [70, { Samples: 3, Strength: 0.41 }],
  ]) {
    const external = !!(params.Map || params.Source || params.Shape);
    const l = layer(
      id,
      { ...params, ...(external ? { Scan: "sheet" } : {}) },
      { uid: "test-" + id },
    );
    if (id === 61 || id === 76) l.operatorVersion = 2;
    if (id === 70) delete l.operatorVersion;
    const doc = pack(graph([l]), source("test-" + id + ".png", src));
    if (external) doc.assets = { sheet: source("sheet", scan) };
    await open(doc);
    const result = await verify(doc, id);
    if (!external) {
      await p.click("[data-op=reset]");
      const reset = structuredClone(doc);
      resetOperator(reset.layers[0]);
      assert.notEqual(await verify(reset, id), result);
      await p.click("#undo");
      assert.equal(await verify(doc, id), result);
    }
    console.log(id, result, external ? "embedded asset" : "old/reset/undo");
  }
} finally {
  await browser.close();
}
