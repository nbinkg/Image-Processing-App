// Read private matched exports, retaining the original watermark. Compare
// only the receipt ROI. See capture175.md for the baseline checkout path.
import fs from "node:fs";
import assert from "node:assert/strict";
import { encode } from "fast-png";
import { get } from "../../scripts/capture/closure170.js";
import { predict } from "../../scripts/capture/temperature154.js";
import { sha } from "../../scripts/capture/paper.js";
import { graph, layer } from "../../app/src/graph.js";
import { render } from "../../app/src/render.js";
import { layer as prior } from "../../.private/cap175/app/src/graph.js";
import { render as before } from "../../.private/cap175/app/src/render.js";
import forecast from "./forecast175.json" with { type: "json" };
const dir = ".private/cap175/",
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
for (const ref of forecast.refs) {
  await get(ref.batch, ref.id, refs);
  assert.deepEqual(ref, refs.at(-1));
}
const batches = [
  [174, 12, "add shadow"],
  [
    175,
    12,
    "n1 n3 n8 shadow mid high edges repeat vintage camera acid scan photo3 photo8 photo1",
  ],
  [174, 10, "add signed map edge edgefull partial photo"],
  [175, 10, "unit center"],
  [175, 9, "prediction"],
];
for (const [cap, id, list] of batches)
  for (const k of list.split(" ")) {
    const batch = "adjust" + cap + "-" + id + "-" + k;
    const { native: n, r, src, cut } = await get(batch, "solo", refs);
    const {
      numbers: [opacity, a, b, c, d, e, f, g],
      toggles: [Reverse, Edges],
      controls,
    } = r.readback.panels[0];
    assert.equal(opacity, 100);
    assert.equal(controls[0].text, "Blend\nNormal");
    const params =
      id === 12
        ? {
            Reverse,
            ShadowOffset: a,
            MidtoneOffset: b,
            HighlightOffset: c,
            Gradient: String(d),
            Phase: e,
            Repeat: f,
            Edges,
            EdgeRange: g,
          }
        : id === 10
          ? { Contrast: a, Pivot: b, OutputMapping: c, Gamma: d }
          : { DarkKelvin: a, HighlightKelvin: b, Gamma: c, Warmth: 0, Tint: 0 };
    const l = layer(id, params),
      old = prior(id, id === 12 ? { Phase: e, Repeat: f } : params);
    const historical = before(src, graph([old])).data;
    assert.equal(sha(render(src, graph([old])).data), sha(historical));
    const out =
      id === 9
        ? predict(src.data, forecast.M, 1)
        : render(src, graph([l])).data;
    if (id === 9) {
      assert.deepEqual([a, b, c], [8156, 5000, 1]);
      assert.equal(sha(out), forecast.hash);
      assert.equal(refs.at(-1).input, refs[0].input);
    }
    const row = {
      batch,
      params,
      before: metrics(n, historical, cut),
      after: metrics(n, out, cut),
      hash: sha(out),
    };
    scores.push(row);
    console.log(
      batch,
      row.before.mae.toFixed(4),
      row.after.mae.toFixed(4),
      row.after.max,
      row.after.changed,
      row.after.overTwo,
    );
    if (id === 10) assert.equal(row.after.max, 0);
    if (id === 12) assert.ok(row.after.max <= 9 && row.after.overTwo <= 12);
    if (
      k.includes("photo") ||
      [
        "edgefull",
        "vintage",
        "prediction",
        "scan",
        "acid",
        "camera",
        "add",
        "repeat",
      ].includes(k)
    )
      sheet([n, historical, out], cut, batch);
  }
fs.writeFileSync(
  dir + "scores.json",
  JSON.stringify({ refs, scores, ms: performance.now() - t }, null, 2),
);
