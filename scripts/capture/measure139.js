// Offline only. Inputs, native PNG and UI readbacks stay in the private archive.
import fs from "node:fs";
import assert from "node:assert/strict";
import { encode } from "fast-png";
import { sha, png } from "./paper.js";
import { assertReceipt } from "./series.js";
import { outcome } from "./evaluate.js";
import { graph } from "../../app/src/graph.js";
import { catalog } from "../../app/src/recipes.js";
import { render } from "../../app/src/render.js";
const base = ".private/cap139/";
const json = (f) => JSON.parse(fs.readFileSync(f));
const historical = json("qa/v101/mapping.json");
const lock = json("qa/v101/ledger139.json");
for (const [k, h] of Object.entries(lock.freeze.files))
  assert.equal(sha(fs.readFileSync("app/src/" + k + ".js")), h);
const results = [],
  rows = [];
function metric(native, b, cut) {
  let chroma = 0,
    peak = 0;
  for (let i = 0; i < b.width * cut * 4; i += 4) {
    const r = b.data[i],
      g = b.data[i + 1],
      v = b.data[i + 2];
    const d = Math.max(r, g, v) - Math.min(r, g, v);
    chroma += d;
    peak = Math.max(peak, d);
  }
  const bands = [];
  if (b.width === 480 && b.height === 320)
    for (const [start, end] of [
      [0, 64],
      [64, 160],
      [160, 256],
    ]) {
      let sum = 0;
      for (let x = start; x < end; x++)
        for (let c = 0; c < 3; c++) {
          const i = (112 + x) * 4 + c;
          sum += Math.abs(native.data[i] - b.data[i]);
        }
      bands.push(sum / ((end - start) * 3));
    }
  return {
    rgba: sha(b.data),
    mae: outcome(native, b, cut).mae,
    meanChannelSpread: chroma / (b.width * cut),
    peak,
    bands,
  };
}
for (const entry of lock.cases) {
  const { tag, slot } = entry;
  const { dir, check } = await import("./pink131.js?batch=grade139-" + tag);
  const { cases } = json(dir + "/manifest.json");
  assert.equal(cases.length, 1);
  const [r] = cases,
    {
      width: w,
      height: h,
      excludedXYXY: [, cut],
    } = r.size;
  const file = (info) => {
    const b = fs.readFileSync(dir + "/" + info.file);
    assert.equal(sha(b), info.sha256);
    return b;
  };
  assert.equal(r.status, "COMPLETE");
  assert.equal(r.input.crop, "full");
  assert.equal(r.input.sha256, entry.input);
  assert.equal(r.output.sha256, entry.output);
  assert.deepEqual(r.size.excludedXYXY, [0, entry.cut, w, h]);
  const bytes = file(r.output);
  assertReceipt(r, bytes, check);
  const im = png(bytes, w, h),
    src = png(file(r.input), w, h);
  assert.equal(sha(im.data), r.output.rgba);
  const spec = historical.find((z) => z.slot === slot),
    id = spec.ui;
  const a = r.readback.panels[id],
    raw = a.controls.flatMap((c) =>
      c.inputs
        .filter((i) => i.type === "number" || i.type === "checkbox")
        .map((i) => (i.type === "number" ? +i.value : a.checks[0])),
    );
  const values = spec.fields.map((f) => f.value);
  values[4] = entry.sat;
  assert.deepEqual(raw, values);
  assert.equal(a.controls[0].text, "Blend\nNormal");
  assert.equal(raw[0], 100);
  assert.equal(r.readback.layerState[id].name, "color grading");
  assert.deepEqual(r.target.ids, [id]);
  const old = structuredClone(
    catalog
      .find((z) => z.ref === spec.ref)
      .node.layers.find((z) => z.slot === slot),
  );
  assert.ok(
    old.enabled &&
      !old.archived &&
      old.opacity === 1 &&
      old.blend === "Normal" &&
      !old.masks.length &&
      !old.operatorVersion,
  );
  old.params.Saturation = raw[4];
  const trial = { ...old, operatorVersion: 2 };
  const imgs = [im, ...[old, trial].map((l) => render(src, graph([l])))];
  const metrics = imgs.map((b) => metric(im, b, cut));
  if (lock.freeze.cases[tag])
    assert.equal(metrics[2].rgba, lock.freeze.cases[tag]);
  rows.push({ imgs, cut });
  results.push({
    ...entry,
    raw,
    old,
    trial,
    metrics,
    path: dir + "/" + r.input.file,
  });
  console.log(
    tag,
    metrics.map((m) => m.mae),
    metrics.map((m) => m.bands.map((x) => +x.toFixed(2))),
  );
}
const width = 1440,
  height = rows.reduce((s, r) => s + r.cut + 4, 0),
  data = new Uint8Array(width * height * 4).fill(255);
let top = 0;
for (const { imgs, cut } of rows) {
  for (const [j, b] of imgs.entries()) {
    assert.equal(b.width, 480);
    for (let y = 0; y < cut; y++)
      data.set(
        b.data.subarray(y * 1920, (y + 1) * 1920),
        4 * ((top + y) * width + j * 480),
      );
  }
  top += cut + 4;
}
fs.writeFileSync(base + "compare.png", encode({ data, width, height }));
fs.writeFileSync(base + "results.json", JSON.stringify(results, null, 2));
