// Local offline replay. A capture is never made by this command.
import "./preload.js";
import fs from "node:fs";
import assert from "node:assert/strict";
import { createCanvas, ImageData } from "@napi-rs/canvas";
import { graph } from "../../app/src/graph.js";
import { render } from "../../app/src/render.js";
import { resolveFactory } from "../../app/src/recipes.js";
import { series125 } from "./portra125.js";
import { assertReceipt } from "./series.js";
import { sha, digest, png } from "./paper.js";
import { values } from "./print120.js";
import { outcome } from "./evaluate.js";
import { lock } from "../lock.js";
const root = ".private/cap125/",
  json = (f) => JSON.parse(fs.readFileSync(f));
const prior = json(".private/cap124/results.json");
assert.ok(prior.engine.startsWith("6180eccba79d"));
const candidate = process.argv.includes("--trial");
const records = {},
  metrics = {},
  timing = {};
function read(name, m = json(".private/capture/" + name + "/manifest.json")) {
  const dir = ".private/capture/" + name + "/",
    file = (f) => {
      const bytes = fs.readFileSync(dir + f.file);
      assert.equal(sha(bytes), f.sha256);
      return bytes;
    };
  const { input } = m,
    out = { input: png(file(input), input.width, input.height, true) };
  if (m.aba) {
    assert.equal(m.aba.state[0], m.aba.state[2]);
    assert.equal(m.aba.preview[0], m.aba.preview[2]);
    assert.notEqual(m.aba.preview[0], m.aba.preview[1]);
  }
  for (const [i, r] of m.cases.entries()) {
    assert.equal(r.status, "COMPLETE");
    const bytes = file(r.output);
    if (name.startsWith("teal")) {
      assertReceipt(r, bytes, (s, t) => {
        assert.equal(s.controls[0].text, "Blend\nNormal");
        assert.equal(+s.controls[1].inputs[0].value, 100);
        assert.equal(s.maskCount, 0);
        assert.deepEqual(values(s), t.values);
        const expected = structuredClone(
          json("qa/v101/panels125.json")["teal and peach"].order,
        );
        if (name === "teal124") expected[2].eye = "Show layer";
        if (!t.full) expected[1].eye = "Show layer";
        assert.deepEqual(s.layerState, expected);
      });
    } else {
      assert.equal(r.expectedState, m.aba.state[i]);
      assert.equal(r.readback.frame, m.cases[0].readback.frame);
    }
    out[r.id] = png(bytes, input.width, input.height, true);
    records[name + "/" + r.id] = {
      input: input.sha256,
      output: r.output.sha256,
      size: r.size,
      frame: r.readback.frame,
      seed: r.readback.seed,
      state: r.expectedState,
    };
  }
  return out;
}
const on = read("teal123"),
  off = read("teal124");
const group = (k) => read("portra125-" + k, series125(k).data);
const chart = group("chart"),
  half = group("half");
for (const f of [off.input, chart.input])
  assert.equal(sha(f.data), sha(on.input.data));
assert.equal(sha(chart.zero.data), sha(off.before.data));
const layers = prior.rows.teal123teal.results[0].graph.layers,
  old = layers[3];
function revision(name) {
  const op = resolveFactory("preset:" + name).node.layers.find(
    (l) => l.id === 20,
  );
  if (candidate) {
    op.operatorVersion = 2;
    op.params.GrainStock = "Kodak Portra 800";
    op.params.RelativeScale = false;
  }
  assert.equal(op.operatorVersion, 2);
  return op;
}
const op = revision("teal and peach");
const V = (src, ls, ctx) => render(src, graph(ls), null, {}, null, ctx);
function residual(a, b, box) {
  const [x, y, X, Y] = box,
    w = a.width,
    lag = [0, 0, 0],
    channel = [0, 0, 0];
  let n = 0,
    power = 0,
    chroma = 0,
    sum = 0;
  for (let j = y; j < Y; j++) {
    let last = 0,
      prev = 0;
    for (let k = x; k < X; k++) {
      const i = 4 * (j * w + k),
        r = a.data[i] - b.data[i],
        g = a.data[i + 1] - b.data[i + 1],
        d = a.data[i + 2] - b.data[i + 2],
        v = 0.2126 * r + 0.7152 * g + 0.0722 * d;
      n++;
      power += v * v;
      chroma += (r - g) ** 2;
      sum += v;
      channel[0] += r * r;
      channel[1] += g * g;
      channel[2] += d * d;
      lag[0] += v * last;
      lag[1] += v * prev;
      prev = last;
      last = v;
      if (j > y) {
        const t = i - 4 * w;
        lag[2] +=
          v *
          (0.2126 * (a.data[t] - b.data[t]) +
            0.7152 * (a.data[t + 1] - b.data[t + 1]) +
            0.0722 * (a.data[t + 2] - b.data[t + 2]));
      }
    }
  }
  return {
    box,
    rms: Math.sqrt(power / n),
    rg: Math.sqrt(chroma / n),
    rgb: channel.map((v) => Math.sqrt(v / n)),
    bias: sum / n,
    lag: lag.map((v) => (power ? v / power : 0)),
  };
}
const sheets = [];
function compare(name, src, native, base, latest, cut, roi, patches) {
  const frames = [native, base, latest],
    r = (metrics[name] = {
      hashes: frames.map((f) => sha(f.data)),
      cut,
      output: [base, latest].map((f) => outcome(native, f, cut)),
      residuals: patches.map((b) => frames.map((f) => residual(f, src, b))),
    });
  sheets.push({ name, frames, roi });
  console.log(
    name,
    r.output.map((x) => x.mae.toFixed(3)),
    r.residuals.map((row) => row.map((v) => v.rms.toFixed(2)).join("/")),
  );
}
const patches = [
  [68, 70, 118, 179],
  [258, 70, 308, 179],
  [390, 70, 440, 179],
];
function compareSolo(name, src, native, trial, cut, roi, boxes = patches) {
  const before = structuredClone(trial);
  delete before.operatorVersion;
  Object.assign(before.params, { RelativeScale: true, GrainStock: "Raster" });
  compare(
    name,
    src,
    native,
    V(src, [before]),
    V(src, [trial]),
    cut,
    roi,
    boxes,
  );
}
compareSolo(
  "Teal / grain only  0.48",
  off.before,
  on.before,
  op,
  400,
  [50, 87, 390, 95],
);
assert.equal(
  metrics["Teal / grain only  0.48"].hashes[1],
  prior.rows.filmSolo.results[0].hash,
);
const change = (Amount) => ({ ...op, params: { ...op.params, Amount } });
assert.equal(sha(V(off.before, [change(0)]).data), sha(chart.zero.data));
compareSolo(
  "Teal / grain only  1.00",
  chart.zero,
  chart.max,
  change(1),
  400,
  [32, 153, 390, 148],
);
compareSolo(
  "Teal / 256 px  0.48",
  half.off,
  half.on,
  op,
  176,
  [0, 22, 256, 131],
  patches.map((box) => box.map((x) => x >> 1)),
);
const trialStack = [...layers.slice(0, 3), op, layers[4]];
if (!candidate)
  assert.deepEqual(
    trialStack,
    resolveFactory("preset:teal and peach").node.layers,
  );
for (const [name, k, count] of [
  ["Teal / before Paper", "before", 4],
  ["Teal / full factory", "teal", 5],
]) {
  const a = V(on.input, layers.slice(0, count)),
    b = V(on.input, trialStack.slice(0, count));
  assert.equal(sha(a.data), prior.rows["teal123" + k].results[0].hash);
  assert.equal(sha(on[k].data), prior.rows["teal123" + k].native);
  assert.equal(sha(off[k].data), prior.rows["teal124" + k].native);
  compare(name, null, on[k], a, b, 416, [40, 130, 390, 165], []);
}
const photo = group("photo");
assert.equal(outcome(photo.input, photo.off, 500).miss, 0);
compareSolo(
  "Thermal Scan / isolated Portra 800  1.00, interval 0",
  photo.off,
  photo.on,
  revision("thermal scan"),
  500,
  [32, 32, 390, 272],
  [
    [0, 0, 480, 500],
    [100, 92, 310, 190],
    [130, 270, 400, 450],
  ],
);
const sheet = createCanvas(
    1210,
    48 + sheets.reduce((s, t) => s + t.roi[3] + 40, 0),
  ),
  ctx = sheet.getContext("2d");
ctx.fillStyle = "#171717";
ctx.fillRect(0, 0, sheet.width, sheet.height);
ctx.fillStyle = "white";
ctx.font = "bold 17px Helvetica";
for (const [i, label] of [
  "Effect.app",
  "Raster CAP124",
  "Raster CAP125",
].entries())
  ctx.fillText(label, 10 + 400 * i, 25);
let top = 42;
for (const {
  name,
  frames,
  roi: [x, y, w, h],
} of sheets) {
  ctx.font = "14px Helvetica";
  ctx.fillText(name, 10, top + 14);
  for (const [i, f] of frames.entries()) {
    assert.ok(x + w <= f.width && y + h <= metrics[name].cut);
    const data = new Uint8ClampedArray(w * h * 4);
    for (let j = 0; j < h; j++) {
      const ix = ((y + j) * f.width + x) * 4;
      data.set(f.data.subarray(ix, ix + w * 4), j * w * 4);
    }
    ctx.putImageData(new ImageData(data, w, h), 10 + 400 * i, top + 23);
  }
  top += h + 40;
}
const tag = candidate ? "trial" : "review";
fs.writeFileSync(root + tag + ".png", sheet.toBuffer("image/png"));
for (const [key, ls] of Object.entries({
  prefix: layers.slice(0, 3),
  old: [old],
  fresh: [op],
  full: trialStack,
})) {
  const samples = [];
  for (let i = -1; i < 7; i++) {
    const profile = [],
      start = performance.now(),
      result = V(key === "old" || key === "fresh" ? off.before : on.input, ls, {
        profile,
      }),
      ms = performance.now() - start;
    if (i >= 0) samples.push({ ms, profile, hash: sha(result.data) });
  }
  assert.equal(new Set(samples.map((v) => v.hash)).size, 1);
  const med = (f) => samples.map(f).sort((a, b) => a - b)[3];
  timing[key] = {
    p50: med((s) => s.ms),
    stages: ls.map((l, j) => [l.id, med((s) => s.profile[j].ms)]),
    samples,
  };
  console.log(key, timing[key].p50, timing[key].stages);
}
fs.writeFileSync(
  root + tag + ".json",
  JSON.stringify(
    { engine: digest(lock.engine), records, metrics, timing, trialStack },
    null,
    2,
  ),
);
