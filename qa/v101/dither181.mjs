// CAP181. Reuse only identity-locked PNGs. No browser or capture needed.
import fs from "node:fs";
import assert from "node:assert/strict";
import { encode } from "fast-png";
import { sha, png } from "../../scripts/capture/paper.js";
import { identity } from "../../scripts/capture/profiler.js";
import { decodeMix } from "../../scripts/capture/mixStock.js";
import { ditherSettings } from "../../app/src/dither.js";
import { graph, layer } from "../../app/src/graph.js";
import { render } from "../../app/src/render.js";
import { resolveFactory } from "../../app/src/recipes.js";
const root = ".private/cap181/dither-proof/";
fs.mkdirSync(root, { recursive: true });
const json = (f) => JSON.parse(fs.readFileSync(f)),
  t0 = performance.now(),
  rows = [];
const load = (dir, f) => {
  const raw = fs.readFileSync(dir + f.file);
  assert.equal(sha(raw), f.sha256);
  const image = png(raw, f.width, f.height, true);
  if (f.rgba) assert.equal(sha(image.data), f.rgba);
  return image;
};
function proof(name, row, src, ref, nodes, assets = {}, locked) {
  assert.equal(row.status, "COMPLETE");
  const { width: w, height: h } = src,
    cut = row.size.excludedXYXY[1];
  assert.deepEqual(row.size.excludedXYXY, [0, cut, w, h]);
  const previous = structuredClone(nodes);
  for (const n of previous) if (n.id === 30) n.operatorVersion = 5;
  const run = (a) => render(src, graph(a), null, assets).data;
  const old = run(previous),
    candidate = run(nodes);
  if (locked) assert.equal(sha(old), locked, name);
  const score = (pixels) => {
    let sum = 0,
      flips = 0,
      max = 0;
    for (let j = 0; j < cut * w * 4; j += 4) {
      let diff = 0;
      for (let k = 0; k < 3; k++) {
        let e = Math.abs(ref.data[j + k] - pixels[j + k]);
        sum += e;
        diff = Math.max(diff, e);
      }
      assert.equal(ref.data[j + 3], pixels[j + 3]);
      if (diff) flips++;
      max = Math.max(max, diff);
    }
    return {
      rgba: sha(pixels),
      flips,
      max,
      mae: +(sum / (cut * w * 3)).toFixed(6),
    };
  };
  const before = score(old),
    after = score(candidate);
  rows.push({
    name,
    w,
    h,
    cut,
    sourceRGBA: sha(src.data),
    state: row.expectedState,
    native: row.output.sha256,
    before,
    after,
  });
  const data = new Uint8Array(w * cut * 12);
  for (const [j, f] of [ref.data, old, candidate].entries())
    for (let y = 0; y < cut; y++)
      data.set(f.subarray(4 * w * y, 4 * w * (y + 1)), 4 * w * (3 * y + j));
  fs.writeFileSync(
    root + name + ".png",
    encode({ width: w * 3, height: cut, data }),
  );
  console.log(
    name,
    before.flips,
    after.flips,
    before.mae,
    after.mae,
    after.max,
  );
}
const lines = fs
  .readFileSync("qa/v101/dither117.csv", "utf8")
  .trim()
  .split("\n")
  .map((r) => r.split(","));
for (const [name, ids] of Object.entries({
  "117-quant": ["dots0", "dots"],
  "115-field": ["dots"],
  "117-blind": ["dots", "game", "oblique", "add", "a8"],
  "115-screen": ["game", "p21"],
})) {
  const dir = ".private/capture/dither" + name + "/",
    data = json(dir + "manifest.json"),
    src = load(dir, data.input);
  for (const id of ids) {
    const key = "dither" + name + "-" + id,
      row = data.cases.find((r) => r.id === id),
      t = row.target;
    const rec = lines.find((r) => r[0] === key),
      col = (k) => rec[lines[0].indexOf(k)];
    assert.deepEqual(
      [data.input.sha256, identity(row), row.output.sha256],
      [col("input"), col("state"), col("native")],
    );
    const params = ditherSettings(
      {
        Palette: t.edit ? "Custom" : t.palette,
        Swatches: t.edit ? t.swatches : [],
        Scale: t.step,
        Strength: t.strength,
        Colors: t.colors,
        Gamma: t.gamma,
      },
      t,
    );
    proof(
      key,
      row,
      src,
      load(dir, row.output),
      [layer(30, params)],
      {},
      col("after_rgba"),
    );
  }
}
const dir = ".private/capture/faded143/",
  m = json(dir + "manifest.json"),
  cap = json("qa/v101/ledger143.json");
const [pre, post, full] = m.cases;
for (const r of m.cases) {
  const c = cap.native.records.find((t) => t.id === r.id);
  assert.deepEqual(
    [r.status, r.input.sha256, r.expectedState, r.output.sha256],
    ["COMPLETE", cap.input.sha256, c.state, c.sha],
  );
}
const { layers } = resolveFactory("preset:faded copy").node;
const old = structuredClone(layers);
old[2].operatorVersion = 5;
assert.deepEqual(old, cap.graph.layers);
proof("faded143-solo", post, load(dir, pre.output), load(dir, post.output), [
  layers[2],
]);
const assets = {};
for (const l of layers)
  if (l.id === 75)
    assets[l.params.Scan] = await decodeMix(l.params.Scan.split(":").at(-1));
proof(
  "faded143-full",
  full,
  load(dir, full.input),
  load(dir, full.output),
  layers,
  assets,
  cap.compared.find((c) => c.tag === "full").rgba,
);
fs.writeFileSync(
  root + "evidence.json",
  JSON.stringify({ ms: performance.now() - t0, rows }, null, 2) + "\n",
);
