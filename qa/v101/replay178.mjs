import { get } from "../../scripts/capture/closure170.js";
import {
  linear,
  oklab,
  rgbLinear,
  encodeRGB,
  triple,
} from "../../scripts/capture/color161.js";
import { zoneWeights } from "../../app/src/tone.js";
import { sha } from "../../scripts/capture/paper.js";
import { encode } from "fast-png";
import fs from "node:fs";
import assert from "node:assert/strict";
import { layer, graph } from "../../app/src/graph.js";
import { render } from "../../app/src/render.js";
import { wheelHex } from "../../app/src/tone.js";
import { layer as prior } from "../../.private/cap178/app/src/graph.js";
import { render as before } from "../../.private/cap178/app/src/render.js";
const dir = ".private/cap178/",
  start = performance.now(),
  refs = [],
  scores = {};
function gamut(t, upper) {
  const Y = 0.2126 * t[0] + 0.7152 * t[1] + 0.0722 * t[2],
    k = Math.max(0, -Math.min(...t));
  const q =
    k > 0 && Y > 0
      ? t.map((c) => ((c + k) * Y) / (Y + k))
      : k > 0
        ? [0, 0, 0]
        : t;
  const mx = Math.max(...q);
  return upper && mx > 1 && Y >= 0 && Y < 1
    ? q.map((c) => Y + ((c - Y) * (1 - Y)) / (mx - Y))
    : q;
}
const batches = [
  "grade140-half",
  "grade140-full",
  "hue169-D",
  "hue169-C",
  "grade169-shadow",
  "grade170-shadow",
  "grade170-blind",
  "grade174-shadow",
  "grade177-shadow",
  "hue177-oklab100",
  "hue178-chart",
  "grade178-global",
  "grade178-highlight",
];
if (process.argv.includes("--photos"))
  batches.push("hue178-photo", "grade178-photo");
batches.push(
  "grade139-fight",
  "grade139-heat",
  "grade139-sat0",
  "grade139-satPhoto",
);
function board(batch, cut, ...arr) {
  const width = 480 * arr.length,
    data = new Uint8Array(cut * width * 4);
  arr.forEach((a, j) => {
    for (let y = 0; y < cut; y++)
      data.set(a.subarray(1920 * y, 1920 * (y + 1)), (width * y + 480 * j) * 4);
  });
  fs.writeFileSync(dir + batch + ".png", encode({ width, height: cut, data }));
}
const rows = [],
  ramp = [];
function score(m, key, a, b) {
  const g = (m[key] ??= { n: 0, err: 0, max: 0, over2: 0 });
  const d = a.map((v, i) => Math.abs(v - b[i]));
  g.n++;
  g.err += d[0] + d[1] + d[2];
  g.max = Math.max(g.max, ...d);
  if (Math.max(...d) > 2) g.over2++;
}
for (let batch of batches) {
  const hue = batch.startsWith("hue"),
    name = batch.split("-")[1];
  const { src, native, cut, r } = await get(
    batch,
    batch.includes("178")
      ? "solo"
      : name === "blind"
        ? "shadow"
        : batch.startsWith("hue177")
          ? "solo"
          : name,
    refs,
  );
  const panel = Object.values(r.readback.panels)[0],
    n = panel.numbers;
  assert.equal(r.readback.maskCount, 0);
  assert.equal(n[0], 100);
  const ch = hue
    ? panel.points.filter((_, i) => !(i % 2)).map((v) => 100 - parseFloat(v[1]))
    : null;
  if (hue) {
    assert.deepEqual(panel.radio, ["1"]);
    assert.deepEqual(n.slice(1, 4), [0, 0, 1]);
  }
  const z = {
    BlackShadow: n[25],
    ShadowLight: n[26],
    LightHighlight: n[27],
    HighlightSpecular: n[28],
    Falloff: 2 * n[29],
  };
  const params = hue
    ? { Model: "OKLab", HueSoftness: n[1], LumaSoftness: n[2], Amount: n[3] }
    : { ...z, Falloff: n[29], Strength: n[30] };
  if (hue) {
    assert.deepEqual(n.slice(1, 4), [0, 0, 1]);
    for (const [j, key] of [
      "HueVsHue",
      "HueVsSaturation",
      "HueVsLight",
    ].entries()) {
      params[key] = [
        [0, ch[j]],
        [100, ch[j]],
      ];
      assert.deepEqual(panel.points.slice(2 * j, 2 * j + 2), [
        ["0%", 100 - ch[j] + "%"],
        ["100%", 100 - ch[j] + "%"],
      ]);
    }
  } else {
    for (const [i, key] of [
      "Tint",
      "Blacks",
      "Shadows",
      "Mids",
      "Highlights",
      "Specular",
    ].entries()) {
      const m = i * 4 + 1;
      params[key] = wheelHex(n[m + 1], n[m]);
      params[i ? key + "EV" : "Exposure"] = n[m + 2];
      params[i ? key + "Sat" : "Saturation"] = n[m + 3];
    }
  }
  const id = hue ? 1 : 0,
    old = before(src, graph([prior(id, params)])).data,
    current = render(src, graph([layer(id, params)])).data;
  if (name === "photo") {
    const frozen = JSON.parse(fs.readFileSync(dir + "frozen.json")).rows.find(
      (x) => x.operator === id,
    );
    assert.equal(frozen.input, r.input.sha256);
    assert.deepEqual(layer(id, params).params, frozen.params);
    assert.equal(sha(current), frozen.rgba);
  }
  const metrics = {};
  for (let i = 0; i < cut * 1920; i += 4) {
    assert.equal(current[i + 3], native[i + 3]);
    for (let [key, a] of [
      ["previous", old],
      ["current", current],
    ])
      score(metrics, key, triple(a, i), triple(native, i));
  }
  for (const m of Object.values(metrics))
    m.mae = +(m.err / (3 * m.n)).toFixed(5);
  rows.push({ batch, params, metrics });
  console.log(
    batch,
    ...Object.values(metrics).map((x) => [x.mae, x.max, x.over2].join("/")),
  );
  board(batch, cut, native, old, current);
  if (batch.startsWith("grade139")) continue;
  if (batch === "grade178-highlight")
    for (let i = 1; i < 256; i++) {
      const value = native[i * 4];
      if (!value) continue;
      const ev = Math.log2(
        Math.max(1e-6, Math.round(linear[i] * 2048) / 2048) / 0.18,
      );
      ramp.push([
        i,
        value,
        -Math.log2(linear[value] / linear[i]),
        zoneWeights(ev, params)[3],
        zoneWeights(ev, z)[3],
      ]);
    }
  const stats = (scores[batch] = {});
  for (let i = 0; i < cut * 1920; i += 4) {
    const x = triple(src.data, i),
      y = triple(native, i),
      l = x.map((c) => linear[c]),
      Y = 0.2126 * l[0] + 0.7152 * l[1] + 0.0722 * l[2];
    let [L, a, b] = oklab(x);
    if (hue) {
      const C = (Math.hypot(a, b) * ch[1]) / 50,
        H = Math.atan2(b, a) + ((ch[0] - 50) * Math.PI) / 50;
      a = C * Math.cos(H);
      b = C * Math.sin(H);
    } else {
      const w = zoneWeights(
        Math.log2(Math.max(1e-6, Math.round(Y * 2048) / 2048) / 0.18),
        z,
      );
      const m = 0.15 * (n[1] + n[9] * w[1]),
        H = ((n[1] ? n[2] : n[10]) * Math.PI) / 180;
      a += m * Math.cos(H);
      b += m * Math.sin(H);
      let gain = 2 ** ((n[19] * w[3]) / 3);
      L *= gain;
      a *= gain;
      b *= gain;
    }
    const t = rgbLinear(L, a, b),
      neg = Math.min(...t) < -1e-7,
      high = Math.max(...t) > 1.0000001;
    const tag = neg ? (high ? "both" : "neg") : high ? "upper" : "inside";
    for (const [model, v] of [
      ["clip", t],
      ["lower", gamut(t, false)],
      ["two", gamut(t, true)],
    ]) {
      const pred = encodeRGB(
        !hue && n[30] !== 1
          ? v.map((c, k) => l[k] + (Math.min(1, Math.max(0, c)) - l[k]) * n[30])
          : v,
      );
      const bucket = (stats[model] ??= {});
      score(bucket, "all", pred, y);
      score(bucket, tag, pred, y);
      if (Y < 0.01) score(bucket, "dark", pred, y);
      if (Math.max(...gamut(t, false)) > 1) score(bucket, "qHigh", pred, y);
    }
  }
  for (let v of Object.values(stats))
    for (let m of Object.values(v)) {
      m.mae = +(m.err / (3 * m.n)).toFixed(5);
    }
}
fs.writeFileSync(
  dir + "profile.json",
  JSON.stringify(
    { refs, scores, rows, ramp, ms: performance.now() - start },
    null,
    2,
  ),
);
