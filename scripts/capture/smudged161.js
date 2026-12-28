// Offline receipt replay. Verify the integrated layer against pre-capture pixels,
// including the two v6 controls. No capture or network access in this path.
import { resolveFactory } from "../../app/src/recipes.js";
import assert from "node:assert/strict";
import { graph } from "../../app/src/graph.js";
import { decodeMix } from "./mixStock.js";
import { sha } from "./paper.js";
import { render } from "../../app/src/render.js";
import { receipt, save, sheet, dir, read, json, errors } from "./color161.js";
const f = json(dir + "freeze.json"),
  c = f.cases[61],
  scan = await decodeMix(f.hash),
  assets = { [c.candidate.params.Scan]: scan };
assert.equal(sha(scan.data), f.decoded);
const start = performance.now();
const integrated = resolveFactory("preset:smudged scan").node.layers.find(
  (l) => l.slot === c.slot,
);
assert.equal(integrated.operatorVersion, 7);
const visible = ({ Scale, Seed, ...params }) => params; // procedural-only fields
assert.deepEqual(visible(integrated.params), visible(c.candidate.params));
const rows = [],
  metrics = {};
for (const tag of ["chart", "photo"]) {
  const { r, meta, native, src, cut, panel } = await receipt(
    "smudged161-61",
    "61-ui1-" + tag,
  );
  assert.equal(
    sha(read(dir + "freeze.json")),
    "52e9a09d6f597aa2b4676cd3b38b2453a34853a34ad096a086e3e5ed261fc9e4",
  );
  assert.ok(Date.parse(f.time) < Date.parse(r.attempts[0].started));
  assert.equal(r.input.sha256, c[tag].input);
  assert.deepEqual(panel.points, [
    ["0%", "100%"],
    ["27.1%", "57.94%"],
    ["60.28%", "46.73%"],
    ["100%", "0%"],
    ["0%", "100%"],
    ["100%", "100%"],
    ["0%", "100%"],
    ["78.3%", "1.92%"],
  ]);
  assert.deepEqual(
    [panel.radio, panel.numbers, panel.toggles, panel.controls[4].text],
    [
      ["1"],
      [100, 1, 1.23, 0, 0.05, 0.1, 1, 0, 0],
      [false, false],
      "Blend mode\nScreen",
    ],
  );
  assert.equal(r.readback.assets[1].sha, f.hash);
  const aba = json(".private/capture/smudged161-61/" + tag + "-aba.json");
  assert.deepEqual(aba.probes[0], aba.probes[2]);
  assert.notEqual(aba.probes[0].previews[0], aba.probes[1].previews[0]);
  for (const probe of aba.probes) {
    assert.equal(probe.previews.length, 3);
    assert.equal(new Set(probe.previews).size, 1);
  }
  assert.equal(aba.extra.key, "#00c745");
  assert.match(aba.extra.sections[1][0], /Gray/);
  assert.match(aba.extra.sections[3][0], /None/);
  assert.equal(r.readback.preview, aba.probes[0].previews[0]);
  const m = (metrics[tag] = {
      meta,
      aba: aba.probes.map((row) => row.previews[0]),
      errors: {},
    }),
    img = {};
  for (const n of ["before", "stock", "gate", "candidate"]) {
    const d = (img[n] = render(
      src,
      graph([n === "candidate" ? integrated : c[n]]),
      null,
      assets,
    ).data);
    assert.equal(sha(d), c[tag][n]);
    m.errors[n] = errors(native, d, cut);
    console.log(tag, n, m.errors[n].mae, m.errors[n].max);
  }
  rows.push({
    images: [native, img.before, img.stock, img.gate, img.candidate],
    cut,
  });
}
save("smudged", { ...metrics, ms: performance.now() - start });
sheet("smudged-full", rows);
sheet(
  "smudged",
  rows.map(({ images: a, cut }) => ({ images: [a[0], a[1], a[4]], cut })),
);
