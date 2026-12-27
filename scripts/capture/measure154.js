// Offline replay. Derive the matrix exclusively from A, then verify
// its pre-B digest before opening B. Never extrapolate it to unequal K.
import assert from "node:assert/strict";
import fs from "node:fs";
import { createCanvas, ImageData } from "@napi-rs/canvas";
import { graph, layer } from "../../app/src/graph.js";
import { render } from "../../app/src/render.js";
import { png, sha } from "./paper.js";
import { assertReceipt } from "./series.js";
import { chart154, measureSlopes, predict, bands } from "./temperature154.js";
const start = performance.now(),
  d = ".private/cap154/",
  read = (f) => fs.readFileSync(f),
  json = (f) => JSON.parse(read(f));
const freeze = json(d + "freeze.json"),
  aba = json(d + "aba.json");
assert.equal(
  sha(read(d + "freeze.json")),
  "8bb89e6be597b4799943f0204f993f5b1f40279525bc3c2c35aabea0a6cb5e6c",
);
assert.equal(sha(read("scripts/capture/temperature154.js")), freeze.source);
assert.equal(sha(chart154()), freeze.input);
assert.deepEqual(aba.A, aba.A2);
assert.deepEqual(aba.B, aba.B2);
// Check the normal UI state, including both number/range widgets.
const restored = structuredClone(aba.B);
for (const panel of [restored.a, restored.s]) {
  const gamma = panel.controls[4];
  assert.equal(gamma.label, "gamma");
  for (const [i, input] of gamma.inputs.entries()) {
    assert.equal(+input.value, 2.2);
    input.value = aba.A.a.controls[4].inputs[i].value;
  }
}
restored.a.numbers[3] = 1;
assert.deepEqual(restored.s, aba.A.s);
assert.deepEqual(restored.a, aba.A.a);
const legacy = json("qa/v101/ledger152.json"),
  street = legacy.slots.s7818d05a082f;
const width = 480,
  h = 216,
  stride = 4 * width;
function diff(native, other, y = 0, end = h) {
  let changed = 0,
    sum = 0,
    max = 0;
  const bias = [0, 0, 0];
  for (let i = y * stride; i < end * stride; i += 4) {
    let delta = 0;
    for (let k = 0; k < 3; k++) {
      const v = native[i + k] - other[i + k];
      delta = Math.max(delta, Math.abs(v));
      sum += Math.abs(v);
      bias[k] += v;
    }
    assert.equal(other[i + 3], native[i + 3]);
    max = Math.max(max, delta);
    changed += delta > 0;
  }
  const n = width * (end - y);
  return { n, mae: sum / (3 * n), max, changed, bias: bias.map((v) => v / n) };
}
async function load(batch, q, index = 0) {
  const { dir, check } = await import("./pink131.js?batch=" + batch);
  const path = dir + "/manifest.json",
    manifest = json(path);
  assert.equal(manifest.cases.length, 1);
  const r = manifest.cases[0],
    s = r.readback,
    p = s.panels[index],
    file = (m) => {
      const b = read(dir + "/" + m.file);
      assert.equal(sha(b), m.sha256);
      return b;
    };
  const bytes = file(r.output);
  assertReceipt(r, bytes, check);
  assert.deepEqual(
    [r.status, r.input.crop, r.size.excludedXYXY, r.target.ids, s.maskCount],
    ["COMPLETE", "full", [0, 216, 480, 320], [index], 0],
  );
  assert.equal(s.layerState[index].name, "color temperature");
  assert.deepEqual(
    s.layerState.filter((l) => l.eye === "Hide layer"),
    [s.layerState[index]],
  );
  assert.deepEqual(
    [p.controls[0].text, p.numbers.slice(0, 4), p.toggles, p.radio],
    ["Blend\nNormal", [100, ...q], [], []],
  );
  assert.deepEqual(
    p.controls.slice(2).map((c) => c.label),
    street.native.map((c) => c.label),
  );
  const input = png(file(r.input), 480, 320),
    native = png(bytes, 480, 320).data;
  assert.equal(sha(native), r.output.rgba);
  const [DarkKelvin, HighlightKelvin, Gamma] = q;
  const params = { DarkKelvin, HighlightKelvin, Gamma, Warmth: 0, Tint: 0 };
  const current = render(input, graph([layer(9, params)])).data;
  const summary = {
    batch,
    receipt: sha(read(path)),
    state: r.expectedState,
    started: r.attempts[0].started,
    source: r.input.sha256,
    output: r.output.sha256,
    preview: s.preview,
    frame: s.frame,
    seed: s.seed,
    params,
    current: diff(native, current),
    currentRGBA: sha(current),
    nativeROI: sha(native.slice(0, stride * h)),
  };
  if (index) {
    assert.deepEqual(
      [
        summary.source,
        summary.state,
        summary.output,
        sha(current.slice(0, stride * h)),
      ],
      [
        legacy.chart.sha,
        street.metrics.state,
        street.metrics.output,
        street.metrics.mapped.roiSHA,
      ],
    );
  } else {
    assert.equal(summary.source, freeze.input);
    const live = Gamma === 1 ? aba.A : aba.B;
    assert.deepEqual(live.a, p);
    assert.deepEqual(live.previews, [s.preview, s.preview, s.preview]);
  }
  return { native, src: input.data, current, summary };
}
const a = await load("temperature154-a", [8156, 8156, 1]);
assert.equal(a.summary.output, freeze.fitNative);
const fit = measureSlopes(a.native);
assert.deepEqual(fit.M, freeze.M);
assert.deepEqual(fit.slopes, freeze.slopes);
const encoded = predict(a.src, fit.M, 1),
  power = predict(a.src, fit.M, 2.2);
assert.equal(sha(power.slice(0, h * stride)), freeze.power);
assert.equal(sha(encoded.slice(0, h * stride)), freeze.encoded);
const b = await load("temperature154-b", freeze.B);
assert.deepEqual(b.src, a.src);
assert.ok(
  Date.parse(a.summary.started) < Date.parse(freeze.time) &&
    Date.parse(freeze.time) < Date.parse(b.summary.started),
);
const y = await load("tone152-street", [6153, 6878, 2.35], 5);
const rgb = (data, x, y) =>
  Array.from(data.slice(stride * y + 4 * x, stride * y + 4 * x + 3));
const patch = (row, x, y) =>
  [row.src, row.native, row.current].map((data) => rgb(data, x, y));
const sheet = createCanvas(1440, 3 * (h + 32)),
  ctx = sheet.getContext("2d");
ctx.fillStyle = "#19191b";
ctx.fillRect(0, 0, sheet.width, sheet.height);
ctx.fillStyle = "white";
ctx.font = "15px sans-serif";
for (const [i, row] of [a, b, y].entries()) {
  const { summary: s, native } = row;
  const model = [encoded, power, null][i];
  if (model) {
    s.encoded = diff(native, encoded);
    s.power = diff(native, model);
    s.groups = Object.fromEntries(
      bands.map(([name, start, end]) => [
        name,
        diff(native, model, start, end),
      ]),
    );
    s.patches = [72, 96].flatMap((y) =>
      Array.from({ length: 12 }, (_, j) => patch(row, 20 + j * 40, y)),
    );
    s.localSteps = Array.from({ length: 12 }, (_, j) =>
      [8, 112, 128, 144, 247].map((x) => rgb(native, (x - 8) * 2, 5 * j + 2)),
    );
  }
  s.grays = [0, 16, 32, 64, 128, 192, 224, 255].map((x) => patch(row, x, 170));
  const label = [
    "A  8156 K / gamma 1",
    "B  8156 K / gamma 2.20",
    "Y2K  6153 / 6878 K / gamma 2.35",
  ][i];
  for (const [j, data] of [native, row.current, model ?? row.src].entries()) {
    const top = i * (h + 32);
    ctx.fillText(
      [
        label + "    Effect.app",
        "Raster #9 / matched controls",
        model
          ? "Frozen model / encoded = power"
          : "Input only / no unequal-K model",
      ][j],
      j * 480 + 8,
      top + 20,
    );
    ctx.putImageData(
      new ImageData(new Uint8ClampedArray(data.slice(0, h * stride)), 480, h),
      480 * j,
      top + 32,
    );
  }
  console.log(label, s.current, s.power);
}
const sums = [0, 1, 5].map((i) => rgb(y.native, 24 + 48 * i, 60));
assert.deepEqual(
  sums.map((c) => c[2]),
  [21, 35, 39],
);
const result = {
  A: a.summary,
  B: b.summary,
  Y2K: { ...y.summary, redGreenYellow: sums },
  fit,
};
fs.writeFileSync(d + "profiles.json", JSON.stringify(result, null, 2));
fs.writeFileSync(d + "compare.png", sheet.toBuffer("image/png"));
console.log(b.summary.groups, "ms", performance.now() - start);
