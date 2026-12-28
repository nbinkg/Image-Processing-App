// Exact native solo receipts from existing Scan branches. Keep Faded full,
// Smudged solo and other protected stacks in receipts162 instead of re-exporting.
import assert from "node:assert/strict";
import fs from "node:fs";
import { graph } from "../app/src/graph.js";
import { resolveFactory } from "../app/src/recipes.js";
import { render } from "../app/src/render.js";
import { sha, png, digest } from "../scripts/capture/paper.js";
import { assertReceipt } from "../scripts/capture/series.js";
import { decodeMix } from "../scripts/capture/mixStock.js";
const root = ".private/cap163/",
  read = (f) => fs.readFileSync(f),
  rows = [],
  scans = {},
  t = performance.now();
const base =
  await import("../.private/cap163/3fa1386c250c9117ae25bdcd4ba74012cf45c64f/app/src/recipes.js");
const prior =
  await import("../.private/cap163/3fa1386c250c9117ae25bdcd4ba74012cf45c64f/app/src/render.js");
for (const batch of [
  "pair135-12",
  "mix142-11",
  "hard155-57",
  "hard155-91",
  "mix142-83",
  "gate149-photo",
]) {
  const { dir, check } = await import(
    "../scripts/capture/pink131.js?batch=" + batch
  );
  const raw = read(dir + "/manifest.json");
  for (const r of JSON.parse(raw).cases) {
    const file = (m) => {
      const b = read(dir + "/" + m.file);
      assert.equal(sha(b), m.sha256);
      return b;
    };
    const { width: w, height: h } = r.input,
      cut = h === 320 ? 216 : 500;
    const s = r.readback;
    const [i] = r.target.ids;
    assert.equal(r.status, "COMPLETE");
    assert.equal(r.input.crop, "full");
    assert.equal(r.target.ids.length, 1);
    assert.deepEqual(r.output.excludedXYXY, [0, cut, 480, h]);
    const bytes = file(r.output);
    assertReceipt(r, bytes, check);
    const src = png(file(r.input), w, h),
      native = png(bytes, w, h);
    assert.equal(sha(native.data), r.output.rgba);
    const ref = "preset:" + s.layerState[0].name,
      pick = (fn) => fn(ref).node.layers.at(-i);
    const n = pick(resolveFactory),
      p = n.params,
      a = s.assets[i],
      panel = s.panels[i];
    assert.deepEqual(n, pick(base.resolveFactory));
    assert.deepEqual(
      [n.id, n.enabled, n.opacity, n.blend, n.masks, p.Source, p.Scan],
      [75, true, 1, "Normal", [], "Scan", "stock:sha256:" + a.sha],
    );
    assert.deepEqual(
      [panel.file, panel.numbers.slice(0, 4), panel.radio],
      [
        a.url,
        [100, p.Mix, p.Zoom, p.Rotation],
        [String(["Fill", "Stretch", "Tile"].indexOf(p.Fit))],
      ],
    );
    const scan = (scans[p.Scan] ??= await decodeMix(a.sha));
    const g = graph([n]),
      run = (fn) => fn(src, g, null, scans).data;
    const out = run(render);
    assert.equal(sha(run(prior.render)), sha(out));
    let abs = 0,
      max = 0;
    for (let j = 0; j < cut * w * 4; j++) {
      const d = Math.abs(out[j] - native.data[j]);
      if (j % 4 === 3) assert.equal(d, 0);
      else {
        abs += d;
        max = Math.max(max, d);
      }
    }
    rows.push({
      batch,
      id: r.id,
      slot: n.slot,
      manifest: sha(raw),
      source: r.input.sha256,
      native: r.output.sha256,
      decoded: r.output.rgba,
      frame: s.frame,
      state: r.expectedState,
      graph: digest(g),
      revision: n.operatorVersion,
      asset: a.sha,
      rgba: sha(out),
      cut,
      mae: abs / (cut * w * 3),
      max,
    });
    console.log(batch, r.id, n.slot, rows.at(-1).mae.toFixed(5));
  }
}
assert.equal(rows.length, 12);
fs.writeFileSync(
  root + "stock-replay.json",
  JSON.stringify({ rows, ms: performance.now() - t }, null, 2),
);
