// Offline proof for the Faded Copy prefix intervention. No new captures.
import fs from "node:fs";
import assert from "node:assert/strict";
import { encode } from "fast-png";
import { createCanvas, ImageData } from "@napi-rs/canvas";
import { graph } from "../../app/src/graph.js";
import { resolveFactory } from "../../app/src/recipes.js";
import { render } from "../../app/src/render.js";
import { png, sha } from "./paper.js";
import { assertReceipt } from "./series.js";
import { dir, check } from "./pink131.js?batch=faded143";
import "./preload.js";
import { calibratedSampler } from "../../app/src/dither.js";

// L-infinity distance in code values from the decision plane separating
// the two observed swatches, after gamma and threshold in Raster's metric.
// The plane need not be the native implementation or even its tie rule.
function margins(src, native, out, cut, p) {
  const f = calibratedSampler(p.Pattern),
    W = [0.299, 0.587, 0.114],
    colors = p.Swatches.map((c) =>
      c
        .slice(1)
        .match(/../g)
        .map((x) => parseInt(x, 16)),
    ),
    dist = [],
    counts = {},
    phases = Array(64).fill(0);
  let second = 0;
  for (let j = 0; j < src.width * cut; j++) {
    const i = j * 4;
    if ([0, 1, 2].every((k) => native.data[i + k] === out.data[i + k]))
      continue;
    const x = j % src.width,
      y = Math.floor(j / src.width),
      offset = ((f(x, y) - 0.5) * p.Strength) / 10;
    phases[(x % 8) + 8 * (y % 8)]++;
    const t = W.map(
      (_, k) => 255 * ((src.data[i + k] / 255) ** (1 / p.Gamma) + offset),
    );
    const score = (ink) =>
      W.reduce((s, w, k) => s + w * (ink[k] - t[k]) ** 2, 0);
    const find = (img) =>
      colors.find((c) => c.every((v, k) => v === img.data[i + k]));
    const a = find(native),
      b = find(out);
    if (!a || !b) throw Error("not in palette");
    const delta = score(a) - score(b);
    if (delta < -1e-7) throw Error("unexpected quantizer");
    const d =
      delta / (2 * W.reduce((s, w, k) => s + w * Math.abs(a[k] - b[k]), 0));
    dist.push(d);
    if (colors.filter((c) => score(c) < score(a)).length === 1) second++;
    const key = colors.indexOf(a) + "-" + colors.indexOf(b);
    counts[key] = (counts[key] || 0) + 1;
  }
  dist.sort((a, b) => a - b);
  return {
    n: dist.length,
    second,
    max: dist.at(-1),
    median: dist[Math.floor(dist.length / 2)],
    p95: dist[Math.floor(0.95 * dist.length)],
    withinHalf: dist.filter((d) => d <= 0.5).length,
    phases,
    counts,
  };
}
const start = performance.now(),
  root = ".private/cap143/",
  old = ".private/capture/mix142-11/";
fs.mkdirSync(root, { recursive: true });
const json = (f) => JSON.parse(fs.readFileSync(f));
const m = json(dir + "/towel.json"),
  prev = json(old + "towel.json");
for (const key of [
  "input",
  "frame",
  "layerState",
  "assets",
  "dimensions",
  "panels",
])
  assert.deepEqual(m[key], prev[key]);
// Replay the historical v5 graph, independently of current factory upgrades.
const node = structuredClone(resolveFactory("preset:faded copy").node),

  op = node.layers[2],
  p = op.params;
op.operatorVersion = 5;
assert.deepEqual(
  node.layers.map((l) => l.id),
  [72, 75, 30, 75],
);
assert.deepEqual(
  [
    op.slot,
    op.operatorVersion,
    p.Pattern,
    p.Distance,
    p.Scale,
    p.Strength,
    p.Gamma,
    p.Palette,
    p.Colors,
    p.Invert,
  ],
  [
    "se32d58c67d11",
    5,
    "Clustered print",
    "Perceptual",
    1,
    2,
    0.6,
    "Crystals",
    18,
    false,
  ],
);
assert.deepEqual(m.panels[2].numbers, [100, 21, 18, 1, 2, 0.6, 1, 0, 0]);
const inks = (s) =>
  s.controls[4].inputs.filter((x) => x.type === "color").map((x) => x.value);
assert.deepEqual(inks(m.panels[2]), p.Swatches);
assert.equal(m.panels[2].controls[3].text, "Color Palette\nCrystals");
for (let i = 1; i <= 4; i++) {
  const l = node.layers[4 - i],
    a = m.panels[i];
  assert.deepEqual(
    [a.controls[0].text, a.numbers[0], l.enabled, l.opacity, l.blend, l.masks],
    ["Blend\nNormal", 100, true, 1, "Normal", []],
  );
  if (l.id === 75)
    assert.equal(l.params.Scan, "stock:sha256:" + m.assets[i].sha);
}
const read = (folder, file, w, h) => {
  const bytes = fs.readFileSync(folder + "/" + file.file);
  assert.equal(sha(bytes), file.sha256);
  const image = png(bytes, w, h);
  if (file.rgba) assert.equal(sha(image.data), file.rgba);
  return image;
};
const src = read(dir, m.input, 480, 640),
  rows = json(dir + "/manifest.json").cases;
assert.deepEqual(
  rows.map((r) => r.id),
  ["pre", "post", "full"],
);
const checked = (folder, row, verify) => {
  assert.equal(row.status, "COMPLETE");
  assertReceipt(row, fs.readFileSync(folder + "/" + row.output.file), verify);
  const { width, height } = row.size;
  assert.deepEqual(row.output.excludedXYXY, row.size.excludedXYXY);
  return read(folder, row.output, width, height);
};
const [pre, post, full] = rows.map((r, k) => {
  assert.deepEqual(r.input, m.input);
  assert.deepEqual(r.target.ids, [4, 3, 2, 1].slice(0, k + 2));
  assert.deepEqual(r.size.excludedXYXY, [0, 500, 480, 640]);
  const path = old + "photo-prefix" + (2 + k);
  assert.equal(r.readback.preview, sha(fs.readFileSync(path + ".png")));
  assert.equal(r.readback.preview, json(path + ".json").preview);
  return checked(dir, r, check);
});
const diff = (a, b, i) =>
  Math.max(...[0, 1, 2].map((k) => Math.abs(a.data[i + k] - b.data[i + k])));
function metric(a, b, cut) {
  let flipped = 0,
    max = 0,
    sum = 0,
    over1 = 0;
  for (let i = 0; i < a.width * cut * 4; i += 4) {
    assert.equal(a.data[i + 3], b.data[i + 3]);
    const d = diff(a, b, i);
    if (!d) continue;
    flipped++;
    if (d > 1) over1++;
    max = Math.max(max, d);
    for (let k = 0; k < 3; k++) sum += Math.abs(a.data[i + k] - b.data[i + k]);
  }
  return {
    pixels: a.width * cut,
    flipped,
    max,
    over1,
    mae: +(sum / (3 * a.width * cut)).toFixed(6),
  };
}
const control = [];
for (const key of ["115-field", "117-quant", "117-blind"]) {
  const folder = ".private/capture/dither" + key;
  for (const row of json(folder + "/manifest.json").cases.filter((x) =>
    ["dots", "dots0"].includes(x.id),
  )) {
    const t = row.target,
      {
        width: w,
        height: h,
        excludedXYXY: [, cut],
      } = row.size;
    assert.deepEqual(
      [t.palette, t.colors, t.pattern, t.distance, t.step, t.gamma, t.strength],
      ["Crystals", 18, 21, 1, 1, 0.6, row.id === "dots" ? 2 : 0],
    );
    assert.deepEqual(inks(row.readback), p.Swatches);
    const image = read(folder, row.input, w, h),
      ref = checked(folder, row);
    const l = structuredClone(op);
    l.params.Strength = t.strength;
    const local = render(image, graph([l]));
    control.push({
      key: key + "-" + row.id,
      input: row.input.sha256,
      native: row.output.sha256,
      cut,
      ...metric(ref, local, cut),
      boundary: margins(image, ref, local, cut, l.params),
    });
  }
}
assert.equal(control.length, 4);
const prefix = (n) => graph([{ ...node, layers: node.layers.slice(0, n) }]);
const cases = [
  ["pre", pre, src, prefix(2)],
  ["post", post, src, prefix(3)],
  ["exactInput", post, pre, graph([op])],
  ["full", full, src, prefix(4)],
];
const out = [],
  canvas = createCanvas(976, 4 * 536),
  ctx = canvas.getContext("2d");
ctx.fillStyle = "#19191c";
ctx.fillRect(0, 0, canvas.width, canvas.height);
ctx.font = "15px sans-serif";
ctx.fillStyle = "#fff";
const summary = cases.map(([tag, ref, image, g], k) => {
  const local = render(image, g);
  out.push(local);
  const y = k * 536;
  ctx.fillText(
    [
      "Before Dither",
      "Through Dither",
      "Dither on native input",
      "Full Faded Copy",
    ][k] + "    /    Effect.app",
    0,
    y + 23,
  );
  ctx.fillText("Raster   /   " + tag, 496, y + 23);
  for (const [i, img] of [ref, local].entries())
    ctx.putImageData(
      new ImageData(img.data, 480, 640),
      496 * i,
      y + 32,
      0,
      0,
      480,
      500,
    );
  return {
    tag,
    rgba: sha(local.data),
    nativeRGBA: sha(ref.data),
    ...metric(ref, local, 500),
  };
});
const [before, after, exact, final] = out;
const split = {
  fixedByInput: 0,
  fixedByMaxRGBDelta: {},
  fullOverOneXorPostMismatch: 0,
  stillDifferentAtSameRGB: 0,
  stillDifferentAtChangedRGB: 0,
  introduced: 0,
};
for (let i = 0; i < 480 * 500 * 4; i += 4) {
  const a = diff(after, post, i),
    b = diff(exact, post, i);
  // Are all substantial final mismatches already present after quantization?
  if (diff(full, final, i) > 1 !== a > 0) split.fullOverOneXorPostMismatch++;
  if (a && !b) {
    split.fixedByInput++;
    const delta = diff(pre, before, i);
    assert.ok(delta > 0);
    const bins = split.fixedByMaxRGBDelta;
    bins[delta] = (bins[delta] ?? 0) + 1;
  }
  if (!a && b) split.introduced++;
  if (a && b)
    split[
      diff(pre, before, i)
        ? "stillDifferentAtChangedRGB"
        : "stillDifferentAtSameRGB"
    ]++;
}
const proof = {
  input: m.input,
  graph: node,
  summary,
  split,
  boundary: margins(pre, post, exact, 500, p),
  control,
};
fs.writeFileSync(root + "compare.png", canvas.toBuffer("image/png"));
for (const mode of ["offline", "web"]) {
  const file = root + mode + ".json";
  if (!fs.existsSync(file)) continue;
  const receipt = json(file);
  for (const [k, [tag, ref]] of cases.entries()) {
    const bytes = fs.readFileSync(root + mode + "-" + tag + ".png"),
      img = png(bytes, 480, 640);
    assert.equal(sha(img.data), summary[k].rgba);
    assert.equal(receipt[tag], summary[k].rgba);
    if (tag === "full") {
      const width = 976,
        height = 500,
        data = new Uint8Array(width * height * 4).fill(255);
      for (let y = 0; y < height; y++)
        for (const [j, r] of [ref, img].entries())
          data.set(
            r.data.subarray(1920 * y, 1920 * (y + 1)),
            4 * (y * width + j * 496),
          );
      fs.writeFileSync(
        root + mode + "-pair.png",
        encode({ width, height, data }),
      );
    }
  }
}
proof.elapsedMs = performance.now() - start;
fs.writeFileSync(root + "results.json", JSON.stringify(proof, null, 2));
console.table(summary.map(({ rgba, nativeRGBA, ...rest }) => rest));
console.log(split, proof.elapsedMs);
