// Optional QA only. CAP169 measured the pair on the first 400 rows.
import fs from "node:fs";
import assert from "node:assert/strict";
import { get } from "./closure170.js";
import { tone, hue, mix } from "../../app/src/tone.js";
import { clamp, lum } from "../../app/src/core.js";
import { resolveFactory } from "../../app/src/recipes.js";
import { sha } from "./paper.js";

const refs = [],
  batch = "stock167-full-15";
const a = await get(batch, "15-prefix6-photo", refs);
const b = await get(batch, "15-prefix7-photo", refs);
const pins = JSON.parse(fs.readFileSync("qa/v101/ledger169.json")).capture.refs;
for (const ref of refs)
  assert.deepEqual(
    ref,
    pins.find((r) => r.id === ref.id && r.batch === batch),
  );
assert.deepEqual(a.r.input, b.r.input);
assert.deepEqual(b.r.target.ids, [...a.r.target.ids, 4]);
for (const i of a.r.target.ids)
  assert.deepEqual(a.r.readback.panels[i], b.r.readback.panels[i]);
const panel = b.r.readback.panels[4];
const l = resolveFactory("preset:riso print").node.layers[6];
const p = l.params;
assert.deepEqual(
  [l.id, p.Model, panel.radio, panel.numbers.slice(0, 4)],
  [1, "HSV", ["0"], [100, p.HueSoftness, p.LumaSoftness, p.Amount]],
);
const points = panel.points.map(([x, y]) => [
  parseFloat(x),
  100 - parseFloat(y),
]);
const controls = ["HueVsHue", "HueVsSaturation", "HueVsLight"];
const observed = structuredClone(p);
for (const name of controls) observed[name] = points.splice(0, p[name].length);
assert.equal(points.length, 0);
const d = a.native.slice(0, 480 * 400 * 4),
  target = b.native.slice(0, d.length);
const clip = (x) => clamp(x, 255);
const hypotheses = {
  even: (x) => new Uint8ClampedArray([x])[0],
  halfUp: (x) => Math.round(clip(x)),
  clippedFloat: clip,
  float: (x) => x,
};
function compare(params) {
  // composeTone copies its input. Float64 input retains the unrounded HSV target.
  const raw = tone(1, Float64Array.from(d), 480, 400, {
    ...params,
    Amount: 1,
    HueSoftness: 0,
    LumaSoftness: 0,
  });
  const js = tone(1, d, 480, 400, params);
  const out = {};
  for (const [label, pre] of Object.entries(hypotheses)) {
    const result = d.slice();
    let sum = 0,
      max = 0,
      over5 = 0,
      changed = 0,
      outside = 0,
      neutral = 0;
    for (let i = 0; i < d.length; i += 4) {
      const t = lum(d, i) / 255;
      const u = hue(d[i], d[i + 1], d[i + 2]);
      const f =
        params.Amount *
        (1 - params.LumaSoftness * Math.abs(2 * t - 1)) *
        (1 - params.HueSoftness * Math.abs(2 * u - 1));
      let peak = 0;
      for (let j = i; j < i + 3; j++) {
        const x = pre(raw[j]);
        result[j] = mix(d[j], x, f);
        const e = Math.abs(target[j] - result[j]);
        peak = Math.max(peak, e);
        sum += e;
        outside += raw[j] !== clip(raw[j]);
        changed += result[j] !== js[j];
        if (d[i] === d[i + 1] && d[i + 1] === d[i + 2])
          neutral += result[j] !== js[j];
        assert.equal(mix(d[j], x, 0), d[j]);
      }
      over5 += peak > 5;
      max = Math.max(max, peak);
    }
    if (label === "float") assert.equal(sha(js), sha(result));
    out[label] = {
      mae: sum / (480 * 400 * 3),
      max,
      over5,
      changed,
      neutral,
      outside,
    };
  }
  return out;
}
const identity = structuredClone(p);
for (const k of controls)
  identity[k] = [
    [0, 50],
    [100, 50],
  ];
const gray = Uint8ClampedArray.from({ length: 256 * 4 }, (_, i) =>
  i % 4 === 3 ? 255 : i >> 2,
);
for (const Amount of [0, p.Amount, 1])
  assert.deepEqual(tone(1, gray, 256, 1, { ...identity, Amount }), gray);
const full = { ...p, Amount: 1, HueSoftness: 0, LumaSoftness: 0 };
const raw = tone(1, Float64Array.from(d), 480, 400, full);
assert.deepEqual(Uint8ClampedArray.from(raw), tone(1, d, 480, 400, full));
const ties = raw.reduce(
  (n, x) => n + (clip(x) % 1 === 0.5 && Math.floor(x) % 2 === 0),
  0,
);
const proof = {
  refs,
  roi: [0, 0, 480, 400],
  amount: p.Amount,
  fullTies: ties,
  grayIdentity: 256,
  stored: compare(p),
  readback: compare(observed),
};
fs.writeFileSync(".private/cap172/hue.json", JSON.stringify(proof, null, 2));
console.log(proof.stored, proof.readback);
