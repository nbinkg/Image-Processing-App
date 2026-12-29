// Read private matched exports, retaining the original watermark. Compare
// only the receipt ROI. See capture176.md for the baseline checkout path.
import fs from "node:fs";
import assert from "node:assert/strict";
import { encode } from "fast-png";
import { get } from "../../scripts/capture/closure170.js";
import { sha } from "../../scripts/capture/paper.js";
import { graph, layer } from "../../app/src/graph.js";
import { render } from "../../app/src/render.js";
import { layer as prior } from "../../.private/cap176/app/src/graph.js";
import { render as before } from "../../.private/cap176/app/src/render.js";
import forecast from "./forecast176.json" with { type: "json" };
const dir = ".private/cap176/",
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
// Four diagnostic hypotheses, compared against spatial means, not single
// quantized pixels. No production change to the zone or wheel paths.
function strengthProfile(src, n, k) {
  const lin = (x) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4);
  const enc = (x) =>
    255 * (x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055);
  const errors = [0, 0, 0, 0];
  let mid;
  for (let x = 0; x < 256; x++) {
    let mean = 0;
    for (let y = 0; y < 64; y++) {
      const i = (x + y * 480) * 4;
      assert.equal(src.data[i], x);
      mean += n[i] / 64;
    }
    const p = lin(x / 255),
      b = Math.min(1, p * 2);
    const predictions = [
      x + (enc(b) - x) * k,
      enc(p + (b - p) * k),
      enc(Math.min(1, p * 2 ** k)),
      enc(Math.min(1, p * (1 + k))),
    ];
    predictions.forEach((v, i) => (errors[i] += Math.abs(mean - v) / 256));
    if (x === 128) mid = { mean, predictions };
  }
  return { mid, grayMAE: errors };
}
const batches = [
  [12, "adjust174-12-", "add shadow"],
  [
    12,
    "adjust175-12-",
    "n1 n3 n8 shadow mid high edges repeat vintage camera acid scan photo3 photo8 photo1",
  ],
  [12, "adjust176-12-", "n0 n2 n4 n5 n6 n7 n9 photo6"],
  [
    9,
    "temperature",
    "154-a 154-b 161-a 161-photo 169-reverse 169-changed 174-reverse",
  ],
  [9, "adjust175-9-", "bridge prediction"],
  [9, "adjust176-9-", "endpoint limits photo add"],
  [0, "grade176-", "0 1 50 100"],
];
for (const [id, prefix, keys] of batches)
  for (const key of keys.split(" ")) {
    const batch = prefix + key;
    const { native: n, src, r, cut } = await get(batch, "solo", refs);
    const fresh = prefix.includes("176");
    const { numbers, toggles, controls } = r.readback.panels[0];
    assert.equal(controls[0].text, "Blend\nNormal");
    const [opacity, a, b, c, d, e, f, g] = numbers;
    assert.equal(opacity, 100);
    if (fresh) {
      const root = ".private/capture/" + batch + "/";
      const { A, A2 } = JSON.parse(fs.readFileSync(root + "aba.json"));
      assert.ok(A);
      assert.deepEqual(A, A2);
      refs.at(-1).captureMs = JSON.parse(
        fs.readFileSync(root + "elapsed.json"),
      );
    }
    const params =
      id === 12
        ? {
            Reverse: toggles[0],
            Edges: toggles[1],
            ShadowOffset: a,
            MidtoneOffset: b,
            HighlightOffset: c,
            Gradient: String(d),
            Phase: e,
            Repeat: f,
            EdgeRange: g,
          }
        : id === 9
          ? { DarkKelvin: a, HighlightKelvin: b, Gamma: c, Warmth: 0, Tint: 0 }
          : { Exposure: 1, Strength: Number(key) / 100 };
    if (id === 0) {
      assert.deepEqual(numbers, [
        100,
        0,
        0,
        1,
        1,
        ...Array(5).fill([0, 0, 0, 1]).flat(),
        -4,
        0,
        1.2,
        2,
        1,
        params.Strength,
        0,
        0,
      ]);
      assert.deepEqual(toggles, [false]);
    }
    const out = render(src, graph([layer(id, params)])).data;
    const hash = sha(out);
    if (id === 9 && fresh) {
      const locked = forecast.list.find((x) => x.key === key);
      assert.deepEqual(
        [a, b, c, refs.at(-1).input, hash],
        [locked.a, locked.b, locked.g, locked.input, locked.predicted],
      );
    }
    const row = { batch, id, params, hash, after: metrics(n, out, cut) };
    let columns = [n];
    if (!(id === 12 && fresh)) {
      const old = graph([prior(id, params)]);
      const historical = before(src, old).data;
      assert.equal(sha(render(src, old).data), sha(historical));
      if (id !== 9) assert.equal(hash, sha(historical));
      row.before = metrics(n, historical, cut);
      if (id === 9) columns.push(historical);
    }
    if (id === 0) row.strength = strengthProfile(src, n, params.Strength);
    if (fresh || key === "prediction" || key === "161-photo")
      sheet([...columns, out], cut, batch);
    scores.push(row);
    console.log(
      batch,
      row.before?.mae.toFixed(4),
      row.after.mae.toFixed(4),
      row.after.max,
      row.after.overTwo,
    );
  }
const elapsed = performance.now() - t;
fs.writeFileSync(
  dir + "replay.json",
  JSON.stringify({ refs, scores, elapsed }, null, 2),
);
console.log(refs.length, elapsed);
