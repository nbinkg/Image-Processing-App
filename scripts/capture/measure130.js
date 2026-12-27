// Local CAP130 replay only. Never export, overwrite CAP129, or ingest a
// watermarked prefix without a guard band for sampling across the ROI.
import fs from "node:fs";
import assert from "node:assert/strict";
import { createCanvas, ImageData } from "@napi-rs/canvas";
import { encode } from "fast-png";
import { plan130 } from "./displace130.js";
import { png, sha } from "./paper.js";
import { runPath } from "./session.js";
import { decodeMix } from "./mixStock.js";
import { graph } from "../../app/src/graph.js";
import { render } from "../../app/src/render.js";
import { resolveFactory } from "../../app/src/recipes.js";
import { displacementPaper as key } from "../../app/src/mixStock.js";
import { resolveFactory as baseline } from "../../.private/cap130/head/app/src/recipes.js";
import { render as oldRender } from "../../.private/cap130/head/app/src/render.js";
const dir = ".private/cap130/",
  ref = "preset:paper towel print",
  node = resolveFactory(ref).node,
  prior = baseline(ref).node;
const assets = { [key]: await decodeMix(key.slice(13)) };
function read(root, f) {
  const b = fs.readFileSync(root + "/" + f.file);
  assert.equal(sha(b), f.sha256);
  const im = png(b, f.width, f.height);
  if (f.rgba) assert.equal(sha(im.data), f.rgba);
  return im;
}
const refs = {},
  metrics = [],
  rows = [];
let panels;
for (const id of ["mix129-towel", "mix129-towel-pair"]) {
  const root = runPath(id),
    m = JSON.parse(fs.readFileSync(root + "/manifest.json"));
  for (const c of m.cases) {
    assert.equal(c.status, "COMPLETE");
    assert.equal(c.readback.asset, key);
    panels ??= c.readback.panels;
    assert.deepEqual(c.readback.panels, panels);
    assert.deepEqual(
      c.readback.layerState.slice(1).map((l) => l.eye === "Hide layer"),
      Array.from({ length: 5 }, (_, i) => i >= 5 - c.target.n),
    );
    assert.equal(
      m.input.sha256,
      "a1f78585624b48bcdd81d5406ee54c0ea59634ae614858505bdab4f5b292a307",
    );
    refs[c.id] = {
      src: read(root, m.input),
      im: read(root, c.output),
      cut: c.output.excludedXYXY[1],
    };
  }
}
assert.deepEqual(panels[1].numbers, [100, 1, 0, 0.36]);
assert.deepEqual(panels[1].radio, ["0", "0"]);
assert.deepEqual(panels[1].points, [
  ["0%", "55.36%"],
  ["100%", "41.96%"],
]);
function measure(im, r, cut) {
  const counts = new Uint32Array(256);
  let sum = 0,
    peak = 0,
    changed = 0,
    n = im.width * cut;
  assert.equal(im.width, r.width);
  assert.equal(im.height, r.height);
  for (let i = 0; i < 4 * n; i += 4) {
    let max = 0;
    for (let k = 0; k < 3; k++) {
      const d = Math.abs(im.data[i + k] - r.data[i + k]);
      sum += d;
      max = Math.max(d, max);
    }
    assert.equal(im.data[i + 3], r.data[i + 3]);
    counts[max]++;
    peak = Math.max(peak, max);
    if (max > 3) changed++;
  }
  let p99 = 0,
    left = 0.99 * n;
  while ((left -= counts[p99]) > 0) p99++;
  return {
    mae: +(sum / (3 * n)).toFixed(5),
    p99,
    peak,
    above3: changed,
    pixels: n,
    rgba: sha(r.data),
  };
}
function compare(tag, src, native, cut, layers, display = true) {
  const images = [native],
    row = { tag, cut, input: sha(src.data), native: sha(native.data) };
  for (const [name, make, r] of [
    ["before", prior, oldRender],
    ["after", node, render],
  ]) {
    const g = graph(layers(make, name));
    const im = r(src, g, null, assets);
    images.push(im);
    row[name] = { ...measure(native, im, cut), graph: g };
    fs.writeFileSync(dir + tag + "-" + name + ".png", encode(im));
  }
  metrics.push(row);
  if (display) rows.push({ tag, images, cut });
  console.log(
    tag,
    row.before.mae,
    row.after.mae,
    "p99",
    row.after.p99,
    "peak",
    row.after.peak,
    "pixels >3",
    row.after.above3,
  );
}
for (const id of ["base", "grid", "small", "portrait", "photo"]) {
  const { data, root } = plan130(id);
  for (const c of data.cases) {
    assert.equal(c.status, "COMPLETE");
    const src = read(root, data.input),
      im = read(root, c.output),
      cut = c.output.excludedXYXY[1];
    compare(
      id + "-" + c.id,
      src,
      im,
      cut,
      (n, name) => {
        if (id === "base") return [];
        const l = structuredClone(n.layers[1]);
        // No equivalent for the old Amount in px. Keep the factory baseline,
        // except for the neutral control, which is zero on both sides.
        if (name === "after" || !c.target.amount)
          l.params.Amount = c.target.amount;
        return [l];
      },
      id !== "base",
    );
  }
}
// Hold displacement fixed to the native diagnostic field. At 1:1 an
// identity map with a byte-valued scan reads the same index back. The
// diagnostic never enters production, the preset, or the saved outputs.
const debug = plan130("map"),
  grid = plan130("grid");
const map = read(debug.root, debug.data.cases[0].output);
assert.equal(debug.data.input.sha256, grid.data.input.sha256);
const probes = [];
for (const c of grid.data.cases) {
  const im = read(grid.root, c.output),
    src = read(grid.root, c.input);
  const l = structuredClone(node.layers[1]);
  Object.assign(l.params, {
    Scan: "diagnostic",
    MapCurve: [
      [0, 0],
      [100, 100],
    ],
    Amount: c.target.amount,
  });
  const result = render(src, graph([l]), null, { diagnostic: map });
  const cut = 200,
    differences = measure(im, result, cut);
  assert.ok(differences.peak <= 1);
  // Ignore sawtooth discontinuities and softened edges, separately
  // estimate the native backward displacement in source pixels.
  let dx = 0,
    dy = 0,
    n = 0;
  for (let y = 14; y < cut; y++)
    for (let x = 16; x < im.width - 16; x++) {
      const r = (x + 7) % 31,
        g = (y + 17) % 42;
      if (Math.min(r, 30 - r, g, 41 - g) < 6) continue;
      const i = 4 * (y * im.width + x);
      dx += (im.data[i] - src.data[i]) / 8;
      dy += (im.data[i + 1] - src.data[i + 1]) / 6;
      n++;
    }
  probes.push({
    debugSHA: debug.data.cases[0].output.sha256,
    amount: c.target.amount,
    cut,
    differences,
    dx: dx / n,
    dy: dy / n,
    n,
  });
}
fs.writeFileSync(dir + "debug.json", JSON.stringify(probes, null, 2));
const { blur, warp, pair, full } = refs;
// Normalized max y = .5*.036*320 = 5.76px, plus filter and axial taps.
// Leave 16 rows for both renderers including the old four-pixel warp.
compare("same-input-44", blur.im, warp.im, blur.cut - 16, (n) => [n.layers[1]]);
for (const [tag, count] of [
  ["blur", 1],
  ["warp", 2],
  ["pair", 4],
  ["full", 5],
]) {
  const { src, im, cut } = refs[tag];
  compare(
    tag,
    src,
    im,
    cut,
    (n) => [{ ...n, layers: n.layers.slice(0, count) }],
    tag === "full",
  );
}
compare(
  "same-input-mixes",
  warp.im,
  pair.im,
  pair.cut,
  (n) => n.layers.slice(2, 4),
  false,
);
compare("same-input-curves", pair.im, full.im, full.cut, (n) =>
  n.layers.slice(4),
);
fs.writeFileSync(dir + "results.json", JSON.stringify(metrics, null, 2));
const board = createCanvas(1488, 64 + rows.reduce((n, r) => n + r.cut + 40, 0)),
  ctx = board.getContext("2d");
ctx.fillStyle = "#18191b";
ctx.fillRect(0, 0, board.width, board.height);
ctx.fillStyle = "white";
ctx.font = "20px sans-serif";
[
  "Effect.app  /  native",
  "CAP129   Cotton   4 px (0 in zero tests)",
  "Raster  /  CAP130",
].forEach((t, i) => ctx.fillText(t, 12 + 492 * i, 35));
ctx.font = "15px sans-serif";
let top = 55;
for (const { tag, images, cut } of rows) {
  const label = tag.replace(/-a(\d+)$/, (_, a) => "    Amount " + a / 100);
  ctx.fillText(
    label + "    •    x 0–" + (images[0].width - 1) + "   y 0–" + (cut - 1),
    12,
    top + 20,
  );
  for (let i = 0; i < 3; i++) {
    const { width, height, data } = images[i];
    ctx.putImageData(
      new ImageData(new Uint8ClampedArray(data), width, height),
      12 + i * 492,
      top + 30,
      0,
      0,
      width,
      cut,
    );
  }
  top += cut + 40;
}
fs.writeFileSync(dir + "compare.png", board.toBuffer("image/png"));
