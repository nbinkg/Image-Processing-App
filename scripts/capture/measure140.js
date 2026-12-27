// Offline CAP140. --solo stops before reading the four CAP139 native outputs.
import fs from "node:fs";
import assert from "node:assert/strict";
import { encode } from "fast-png";
import { sha, png } from "./paper.js";
import { assertReceipt } from "./series.js";
import { outcome } from "./evaluate.js";
import { layer, graph } from "../../app/src/graph.js";
import { catalog } from "../../app/src/recipes.js";
import { render } from "../../app/src/render.js";
import { hex, trial, samples, stats } from "./wheel140.js";
const dir = ".private/cap140/",
  solo = process.argv.includes("--solo");
const json = (f) => JSON.parse(fs.readFileSync(f));
const prior = json("qa/v101/ledger139.json"),
  map = json("qa/v101/mapping.json");
const chart = prior.cases[0].input;
const tags = ["half", "full"];
const neutral = [
  100,
  0,
  0,
  0,
  1,
  ...Array(5).fill([0, 0, 0, 1]).flat(),
  -4,
  0,
  1.2,
  2,
  1,
  false,
  1,
];
const entries = tags.map((tag, i) => ({
  tag,
  input: chart,
  cut: 216,
  raw: Object.assign([...neutral], { 1: (i + 1) / 2, 2: 175 }),
}));
const lock = solo ? null : json("qa/v101/ledger140.json");
if (lock)
  for (const [file, h] of Object.entries(lock.freeze.files))
    assert.equal(sha(fs.readFileSync(file)), h, file);
const results = [],
  rows = [],
  ramp = [];
for (const e of solo ? entries : [...entries, ...prior.cases]) {
  const { tag, raw, cut, input } = e;
  const spec = e.slot ? map.find((z) => z.slot === e.slot) : null;
  const { dir: root, check } = await import(
    "./pink131.js?batch=grade" + (e.slot ? "139" : "140") + "-" + tag
  );
  const { cases } = json(root + "/manifest.json");
  assert.equal(cases.length, 1);
  const [row] = cases,
    s = row.readback,
    j = spec?.ui ?? 0,
    panel = s.panels[j];
  const { width, height, excludedXYXY } = row.size;
  assert.equal(width, 480);
  assert.equal(height, cut === 216 ? 320 : 640);
  assert.equal(row.input.crop, "full");
  assert.equal(row.input.sha256, input);
  assert.deepEqual(excludedXYXY, [0, cut, width, height]);
  assert.equal(row.status, "COMPLETE");
  const get = (f) => {
    const b = fs.readFileSync(root + "/" + f.file);
    assert.equal(sha(b), f.sha256);
    return b;
  };
  const bytes = get(row.output);
  assertReceipt(row, bytes, check);
  const im = png(bytes, width, height),
    src = png(get(row.input), width, height);
  assert.equal(sha(im.data), row.output.rgba);
  assert.deepEqual(row.target.ids, [j]);
  assert.equal(s.layerState[j].name, "color grading");
  assert.equal(s.layerState[j].eye, "Hide layer");
  assert.equal(panel.controls[0].text, "Blend\nNormal");
  assert.equal(s.maskCount, 0);
  assert.deepEqual(
    panel.controls.flatMap((c) =>
      c.inputs
        .filter((i) => i.type === "number" || i.type === "checkbox")
        .map((i) => (i.type === "number" ? +i.value : panel.checks[0])),
    ),
    raw,
  );
  if (e.slot) {
    assert.equal(row.output.sha256, e.output);
    assert.deepEqual(
      Object.assign(
        spec.fields.map((f) => f.value),
        { 4: e.sat },
      ),
      raw,
    );
  } else if (lock) assert.equal(row.output.sha256, lock.freeze.native[tag]);
  const [, r, h] = raw;
  const old = spec
    ? structuredClone(
        catalog
          .find((z) => z.ref === spec.ref)
          .node.layers.find((l) => l.slot === e.slot),
      )
    : layer(0, { Tint: hex(r, h) });
  old.params.Saturation = raw[4];
  assert.equal(old.params.Tint, hex(r, h));
  assert.equal(old.operatorVersion, undefined);
  const v2 = { ...old, operatorVersion: 2 };
  const images = [im, ...[old, v2].map((l) => render(src, graph([l])))];
  images.push(trial(src, v2, images[2], r, h));
  const metrics = images.map((b) => ({
    rgba: sha(b.data),
    mae: outcome(im, b, cut).mae,
  }));
  if (spec) {
    assert.deepEqual(
      metrics.slice(1, 3).map((b) => b.mae),
      e.mae,
    );
  } else {
    assert.equal(metrics[1].rgba, metrics[2].rgba);
    if (lock) assert.equal(metrics[3].rgba, lock.freeze.trial[tag]);
    const sets = images.map(samples);
    ramp.push(sets);
    fs.writeFileSync(dir + tag + "-ramp.json", JSON.stringify(sets));
  }
  const report = {
    tag,
    raw,
    input,
    cut,
    output: row.output.sha256,
    path: root + "/" + row.input.file,
    state: row.expectedState,
    frame: s.frame,
    seed: s.seed,
    old,
    trial: v2,
    metrics,
  };
  results.push(report);
  rows.push({ images, cut });
  console.log(
    tag,
    metrics.map((m) => m.mae),
  );
}
const diagnostic = ramp.map((sets) =>
  sets.map((s) => ({
    unclipped: stats(s.filter((t) => t.free)),
    common: stats(s.filter((t) => sets.every((a) => a[t.x].free))),
    bands: [0, 64, 128, 192].map((a) =>
      stats(s.filter((t) => t.free && t.x >= a && t.x < a + 64)),
    ),
  })),
);
const paired = ramp[0].map((s, k) => {
  const subset = s.filter((t) => t.free && ramp[1][k][t.x].free);
  const half = stats(subset),
    full = stats(subset.map((t) => ramp[1][k][t.x]));
  return {
    half,
    full,
    ratio: half.n ? full.C / half.C : null,
    deltaHue: half.n ? full.h - half.h : null,
  };
});
console.log(
  paired.map(({ half, full, ratio }) => [half.n, half.h, full.h, ratio]),
);
const save = (key, data) =>
  fs.writeFileSync(dir + key + ".json", JSON.stringify(data, null, 2));
save("diagnostic", { diagnostic, paired });
save(solo ? "solo" : "results", results);
const width = 480 * 4,
  height = rows.reduce((n, x) => n + x.cut + 4, 0) - 4,
  data = new Uint8Array(width * height * 4).fill(255);
let y0 = 0;
for (const { images, cut } of rows) {
  for (const [j, b] of images.entries())
    for (let y = 0; y < cut; y++)
      data.set(
        b.data.subarray(y * 1920, (y + 1) * 1920),
        4 * ((y + y0) * width + 480 * j),
      );
  y0 += cut + 4;
}
fs.writeFileSync(
  dir + (solo ? "solo" : "compare") + ".png",
  encode({ width, height, data }),
);
