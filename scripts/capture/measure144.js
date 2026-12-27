// Screen-only stability and signal diagnostics. No export or kernel selection.
import fs from "node:fs";
import assert from "node:assert/strict";
import { createCanvas, ImageData } from "@napi-rs/canvas";
import { sha, digest, png } from "./paper.js";
import { chart144 } from "./chart144.js";
import { graph } from "../../app/src/graph.js";
import { render } from "../../app/src/render.js";
import { catalog } from "../../app/src/recipes.js";
const start = performance.now(),
  home = ".private/capture/vhs144/",
  out = ".private/cap144/";
const read = (f) => JSON.parse(fs.readFileSync(f));
const m = read(home + "aba.json"),
  local = read(out + "screen.json");
const consumers = catalog.flatMap((r) =>
  r.node.layers
    .filter((l) => l.id === 28 && l.enabled)
    .map((l) => ({ ref: r.ref, slot: l.slot })),
);
assert.equal(consumers.length, 9);
const base = catalog
  .find((r) => r.ref === "preset:messy desktop")
  .node.layers.find((l) => l.id === 28);
assert.equal(base.slot, "s8c3c22f9e947");
const keys =
  "Resolution Distortion Fringing Wobble Crease Tracking VerticalJump Sparkle Flicker Noise Saturation ColorShift ColorBlend Softness ColorDelay Sharpening".split(
    " ",
  );
assert.equal(m.input, sha(chart144()));
assert.equal(m.input, sha(fs.readFileSync(home + "raster-holdout.png")));
const readScreen = (path, hash) => {
  const bytes = fs.readFileSync(path);
  assert.equal(sha(bytes), hash);
  return png(bytes, 481, 320).data;
};
assert.deepEqual(
  m.rows.map((r) => r.value),
  [2, 8, 2],
);
assert.deepEqual(m.rows[0].state, m.rows[2].state);
const src = png(chart144(), 480, 320);
const states = m.rows.map(({ key, value, state, observations, box }) => {
  const op = structuredClone(base);
  op.params.ColorDelay = value;
  assert.deepEqual(state.dimensions, [480, 320]);
  assert.equal(state.frame, m.rows[0].state.frame);
  assert.deepEqual(box, m.rows[0].box);
  assert.equal(state.controls[0].text, "Blend\nNormal");
  assert.equal(state.maskCount, 0);
  assert.deepEqual(
    state.layerState.map((x) => x.eye),
    ["Hide group", "Hide layer", "Show layer", "Show layer", "Show layer"],
  );
  assert.deepEqual(
    state.controls.slice(1).map((c) => +c.inputs[0].value),
    [100, ...keys.map((k) => op.params[k])],
  );
  assert.equal(observations.length, 5);
  const frames = observations.map((r) => {
    assert.equal(r.state, digest(state));
    return readScreen(home + r.path, r.preview);
  });
  const rec = local.find((x) => x.delay === value);
  const raw = render(src, graph([op]));
  assert.equal(sha(raw.data), rec.rgba);
  const still = readScreen(out + "screen" + value + ".png", rec.preview);
  return { key, frames, still, rgba: rec.rgba };
});
const roi = (img) => img.subarray(0, 481 * 216 * 4);
const unique = (frames) => new Set(frames.map((f) => sha(roi(f)))).size;
const delta = (a, b) => {
  let count = 0,
    peak = 0,
    first = Infinity,
    last = -1;
  for (let y = 0; y < 216; y++)
    for (let x = 1; x < 480; x++) {
      const i = 4 * (481 * y + x);
      const v = Math.max(
        ...[0, 1, 2].map((c) => Math.abs(a[i + c] - b[i + c])),
      );
      if (v) {
        count++;
        peak = Math.max(peak, v);
        first = Math.min(first, y);
        last = y;
      }
    }
  return { count, peak, first, last };
};
const average = (frames) =>
  Float64Array.from(
    roi(frames[0]),
    (_, i) => frames.reduce((v, f) => v + f[i], 0) / frames.length,
  );
const native = states.map((s) => average(s.frames));
const raster = states.map((s) => s.still);
const round = (x) => +x.toFixed(4);
const range = (a, b) => Array.from({ length: b - a }, (_, k) => a + k);
function signal(d, x, y) {
  const i = 4 * (481 * y + x),
    r = d[i],
    g = d[i + 1],
    b = d[i + 2],
    Y = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return [r, g, b, Y, r - Y, b - Y];
}
const slices = {
  step: [224, 257, 8, 24],
  ramp: [16, 464, 36, 44],
  redGreen76: [224, 272, 52, 60],
  redGreen130: [224, 272, 68, 76],
  redGray76: [224, 272, 84, 92],
  muted: [224, 272, 100, 108],
  reverse: [224, 272, 116, 124],
  lines: [12, 460, 132, 140],
  colorLines: [12, 460, 148, 156],
  bars: [8, 472, 172, 204],
};
function diff(a, b, [x0, x1, y0, y1]) {
  const mean = Array(6).fill(0),
    max = mean.slice();
  for (let y = y0; y < y1; y++)
    for (let x = x0; x < x1; x++) {
      const v = signal(a, x, y),
        u = signal(b, x, y);
      for (let i = 0; i < 6; i++) {
        const d = Math.abs(v[i] - u[i]);
        mean[i] += d;
        max[i] = Math.max(max[i], d);
      }
    }
  return {
    mae: mean.map((v) => round(v / ((x1 - x0) * (y1 - y0)))),
    peak: max.map(round),
  };
}
const structure = (a) => ({
  step: range(232, 249).map((x) => round(signal(a, x, 16)[0])),
  lines: [60, 121, 182, 300, 361, 422].map((x) =>
    range(x - 7, x + 9).map((u) => round(signal(a, u, 136)[0])),
  ),
});
const response = {};
for (const [k, bounds] of Object.entries(slices)) {
  response[k] = {
    absoluteA: diff(native[0], raster[0], bounds),
    absoluteB: diff(native[1], raster[1], bounds),
    nativeAB: diff(native[0], native[1], bounds),
    nativeAA: diff(native[0], native[2], bounds),
    rasterAB: diff(raster[0], raster[1], bounds),
  };
}
// A difference footprint, not a measurement of the optical offset.
// Pool all five frames at each position and subtract the two A means.
function footprint(series, y) {
  const xs = range(224, 272);
  const rg = series.map((frame) =>
    xs.map((x) =>
      range(y - 4, y + 4).reduce((sum, row) => {
        const [r, g] = signal(frame, x, row);
        return sum + (r - g) / 8;
      }, 0),
    ),
  );
  const response = xs.map((x, i) => rg[1][i] - (rg[0][i] + rg[2][i]) / 2);
  const peak = Math.max(...response.map(Math.abs));
  const aboveHalf = xs.filter((x, i) => Math.abs(response[i]) >= peak / 2);
  return {
    from: xs[0],
    peak: round(peak),
    aboveHalf,
    values: response.map(round),
  };
}
const chroma = [88, 104, 120].map((y) => ({
  y,
  native: footprint(native, y),
  raster: footprint(raster, y),
}));
const stableGray = [...Object.entries(slices)]
  .filter(([name]) => ["step", "ramp", "lines", "bars"].includes(name))
  .map(([name, rect]) => [
    name,
    Math.max(
      ...states.flatMap((s) =>
        s.frames.map((f) => diff(f, states[0].frames[0], rect).peak[3]),
      ),
    ),
  ]);
const summary = {
  chroma,
  stableGray,
  input: m.input,
  frame: m.rows[0].state.frame,
  controls: keys,
  params: base.params,
  consumers,
  evidence: "PREVIEW_ONLY",
  stable: m.stable,
  distinct: unique(states.flatMap((s) => s.frames)),
  perState: states.map((s) => ({
    key: s.key,
    distinct: unique(s.frames),
    raster: s.rgba,
    relativeToFirst: s.frames.slice(1).map((f) => delta(s.frames[0], f)),
  })),
  native: structure(native[0]),
  raster: structure(raster[0]),
  slices,
  channels: ["R", "G", "B", "Y709", "R-Y", "B-Y"],
  response,
};
const canvas = createCanvas(986, 3 * 256),
  ctx = canvas.getContext("2d");
ctx.fillStyle = "#1d1d20";
ctx.fillRect(0, 0, 986, 768);
ctx.fillStyle = "#fff";
ctx.font = "14px sans-serif";
for (const [i, s] of states.entries()) {
  const y = i * 256,
    label = s.key + "   Delay " + m.rows[i].value;
  ctx.fillText(label + "   /   Effect.app preview 1 of 5", 8, y + 21);
  ctx.fillText(label + "   /   Raster preview", 498, y + 21);
  for (const [j, data] of [s.frames[0], s.still].entries())
    ctx.putImageData(
      new ImageData(data, 481, 320),
      8 + j * 490,
      y + 30,
      0,
      0,
      480,
      216,
    );
}
fs.writeFileSync(out + "preview.png", canvas.toBuffer("image/png"));
summary.ms = performance.now() - start;
fs.writeFileSync(out + "results.json", JSON.stringify(summary, null, 2));
console.log(summary.distinct, summary.ms);
for (const [k, r] of Object.entries(response))
  console.log(
    k,
    "absolute A",
    r.absoluteA.mae.join("/"),
    "native AB",
    r.nativeAB.mae.join("/"),
    "AA",
    r.nativeAA.mae.join("/"),
    "Raster AB",
    r.rasterAB.mae.join("/"),
  );
