// Read private matched exports, retaining the original watermark. Compare
// only the receipt ROI. See capture177.md for the baseline checkout path.
import fs from "node:fs";
import assert from "node:assert/strict";
import { encode } from "fast-png";
import { get } from "../../scripts/capture/closure170.js";
import { sha } from "../../scripts/capture/paper.js";
import { graph, layer } from "../../app/src/graph.js";
import { render } from "../../app/src/render.js";
import { layer as prior } from "../../.private/cap177/app/src/graph.js";
import { render as before } from "../../.private/cap177/app/src/render.js";
const dir = ".private/cap177/",
  t = performance.now(),
  refs = [],
  scores = [];
function metrics(n, data, cut) {
  let e = 0,
    max = 0,
    changed = 0,
    overTwo = 0;
  for (let i = 0; i < cut * 1920; i += 4) {
    let peak = 0;
    for (let j = i; j < i + 3; j++) {
      const z = Math.abs(n[j] - data[j]);
      peak = Math.max(peak, z);
      e += z;
    }
    if (peak) changed++;
    if (peak > 2) overTwo++;
    max = Math.max(max, peak);
    assert.equal(n[i + 3], data[i + 3]);
  }
  return { mae: e / (1440 * cut), max, changed, overTwo };
}
function sheet(arrays, h, f) {
  const width = 480 * arrays.length,
    data = new Uint8Array(width * h * 4);
  arrays.forEach((a, k) => {
    for (let y = 0; y < h; y++)
      data.set(a.subarray(y * 1920, (y + 1) * 1920), 4 * width * y + 1920 * k);
  });
  fs.writeFileSync(dir + f + ".png", encode({ data, width, height: h }));
}
import { specs } from "../../app/src/spec.js";
// Strength predictions use the measured endpoint for diagnosis only.
import {
  linear,
  oklab,
  rgbLinear,
  encodeRGB,
  triple,
} from "../../scripts/capture/color161.js";
import { zoneWeights } from "../../app/src/tone.js";
const m = await get("grade174-shadow", "shadow", refs),
  h = await get("grade177-shadow", "shadow", refs);
assert.equal(m.r.input.sha256, h.r.input.sha256);
for (const [r, strength] of [
  [m.r, 1],
  [h.r, 0.5],
]) {
  const panel = r.readback.panels[0];
  assert.deepEqual(panel.numbers, [
    100,
    ...[0, 0, 1, 0, 0, 0].flatMap((n) => [n * 0.3, n * 175, 0, 1]),
    -3,
    -0.5,
    1.2,
    2,
    0.5,
    strength,
    0,
    0,
  ]);
  assert.deepEqual(panel.toggles, [false]);
  assert.equal(r.readback.maskCount, 0);
}
let d = m.src.data,
  angle = (175 * Math.PI) / 180;
const stats = {},
  predicted = d.slice();
function log(tag, a, b) {
  let r = (stats[tag] ??= { n: 0, sum: 0, max: 0 });
  for (let k = 0; k < 3; k++) {
    let t = Math.abs(a[k] - b[k]);
    r.n++;
    r.sum += t;
    r.max = Math.max(r.max, t);
  }
}
for (let i = 0; i < 1920 * m.cut; i += 4) {
  const x = triple(d, i),
    y = triple(m.native, i),
    z = triple(h.native, i),
    [R, G, B] = x.map((v) => linear[v]);
  predicted.set(encodeRGB(x.map((c, k) => (linear[c] + linear[y[k]]) / 2)), i);
  const ev = Math.log2(
    Math.max(
      0.000001,
      Math.round((0.2126 * R + 0.7152 * G + 0.0722 * B) * 2048) / 2048,
    ) / 0.18,
  );
  const w = zoneWeights(ev, {
    BlackShadow: -3,
    ShadowLight: -0.5,
    LightHighlight: 1.2,
    HighlightSpecular: 2,
    Falloff: 1,
  })[1];
  if (w < 0.01) continue;
  const [L, a, b] = oklab(x),
    wheel = (k) =>
      rgbLinear(
        L,
        a + 0.045 * k * Math.cos(angle) * w,
        b + 0.045 * k * Math.sin(angle) * w,
      );
  const clip = wheel(1).some((v) => v < 0 || v > 1);
  const tag = clip ? "clip" : "interior";
  log(
    tag + " linear post",
    z,
    encodeRGB(x.map((c, k) => (linear[c] + linear[y[k]]) / 2)),
  );
  log(
    tag + " encoded",
    z,
    x.map((c, k) => Math.round((c + y[k]) / 2)),
  );
  log(
    tag + " pre",
    z,
    encodeRGB(wheel(1).map((v, k) => (v + linear[x[k]]) / 2)),
  );
  log(tag + " half", z, encodeRGB(wheel(0.5)));
}
sheet([h.native, predicted], h.cut, "grade177-transfer");
for (let [id, k] of [
  ["hue177-oklab100", 0.7],
  ["hue169-D", 1.3],
]) {
  let {
    src,
    native: n,
    cut,
    r,
  } = await get(id, k === 0.7 ? "solo" : "D", refs);
  const p = Object.values(r.readback.panels)[0];
  assert.equal(
    r.input.sha256,
    "2e1e362cb8f8c8c0343b6cdf41ed440c64b0014110555355a7cea8ca5694054f",
  );
  assert.deepEqual(p.radio, ["1"]);
  assert.deepEqual(p.numbers, [100, 0, 0, 1, 0, 0]);
  assert.deepEqual(
    p.points,
    [50, 100 - k * 50, 50].flatMap((y) => [
      ["0%", y + "%"],
      ["100%", y + "%"],
    ]),
  );
  let out = render(
      src,
      graph([
        layer(1, {
          Model: "OKLab",
          HueSoftness: 0,
          LumaSoftness: 0,
          HueVsSaturation: [
            [0, k * 50],
            [100, k * 50],
          ],
        }),
      ]),
    ).data,
    red = false;
  sheet([n, out], cut, id);
  for (let i = 0; i < cut * 1920; i += 4) {
    const x = triple(src.data, i),
      [l, a, b] = oklab(x),
      col = rgbLinear(l, a * k, b * k),
      pred = encodeRGB(col),
      y = triple(n, i);
    const tag = id + (col.some((v) => v < 0 || v > 1) ? " outside" : " inside");
    log(tag, y, pred);
    log(id + " current", y, triple(out, i));
    if (x.join() === "255,0,0" && !red) {
      console.log(id, "red native, pred, now", y, pred, triple(out, i));
      red = true;
    }
  }
}
for (let [k, v] of Object.entries(stats))
  console.log(k, v.n / 3, (v.sum / v.n).toFixed(4), v.max);
const panels = (name) => JSON.parse(fs.readFileSync(dir + name + ".json"));
const mono = panels("Monochrome"),
  hue = panels("Hue");
for (const [id, cases] of [
  [
    4,
    [
      "4-add",
      "4-both",
      "4-photo",
      "hue148-blue",
      "tone147-blue",
      "hue148-bronze",
    ],
  ],
  [5, ["5-keep", "5-photo", "balance153-add"]],
  [13, ["13-1", "13-2", "13-3", "13-4", "13-6", "13-zero", "13-photo"]],
  [14, ["tone146-cotton"]],
])
  for (const name of cases) {
    const tag = /^\d/.test(name) ? "control177-" + name : name;
    const { src, native, cut, r } = await get(tag, "solo", refs);
    const panel = Object.values(r.readback.panels)[0],
      vals = panel.numbers,
      tgl = panel.toggles;
    assert.equal(vals[0], 100);
    let params;
    if (id === 4) {
      params = {
        Hue: vals[1],
        Saturation: vals[2],
        InvertColors: tgl[0],
        PreserveLightness: tgl[1],
      };
      if (name === "4-add") {
        assert.deepEqual(hue.numbers, vals);
        assert.deepEqual(hue.toggles, tgl);
        assert.deepEqual(params, layer(id).params);
      }
    } else if (id === 5)
      params = {
        Red: vals[1],
        Green: vals[2],
        Blue: vals[3],
        Gamma: vals[4],
        KeepLuma: tgl[0],
        Zone: "All",
      };
    else if (id === 13) {
      const InkBlend = specs[13].controls.InkBlend.options.find(
        (x) => Number(x[0]) === vals[8],
      );
      assert.ok(InkBlend);
      params = {
        InkBlend,
        Ink: panel.controls[11].inputs[0].value,
        Threshold: vals[1],
        BlendStrength: vals[7],
        Mode: "Source Fill",
      };
    } else {
      assert.deepEqual(mono.numbers, vals);
      assert.deepEqual(mono.toggles, tgl);
      for (const o of [mono, panel])
        assert.ok(
          o.controls.some((c) => c.inputs.some((i) => i.value === "#ffffff")),
        );
      assert.deepEqual(layer(14).params, {
        Red: vals[1],
        Green: vals[2],
        Blue: vals[3],
        Normalize: tgl[0],
        Tint: "#ffffff",
      });
      params = {};
    }
    const old = { ...params };
    // Missing modes in CAP176. Compare its Source Fill, not a matched blend.
    delete old.InkBlend;
    delete old.BlendStrength;
    const a = before(src, graph([prior(id, old)])).data,
      b = render(src, graph([layer(id, params)])).data;
    sheet([native, a, b], cut, tag);
    const row = {
      tag,
      params,
      cut,
      previous: metrics(native, a, cut),
      current: metrics(native, b, cut),
      rgba: sha(b),
    };
    console.log(
      tag,
      row.previous.mae.toFixed(3),
      row.current.mae.toFixed(4),
      row.current.max,
    );
    assert.ok(row.current.max <= 1, tag);
    scores.push(row);
  }
fs.writeFileSync(
  dir + "replay.json",
  JSON.stringify({ refs, stats, scores, ms: performance.now() - t }, null, 2),
);
