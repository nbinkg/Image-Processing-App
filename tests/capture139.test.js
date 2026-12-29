import test from "node:test";
import assert from "node:assert/strict";
import {
  layer,
  graph,
  operatorFlags,
  resetOperator,
} from "../app/src/graph.js";
import { render } from "../app/src/render.js";
import { catalog } from "../app/src/recipes.js";
import { fixture, reopen } from "./operators/contract.js";
import { expectedDownload } from "../scripts/capture/download.js";
const cap177 = (params) => layer(0, params, { operatorVersion: 3 });
const trial = (params) => layer(0, params, { operatorVersion: 2 });
const src = fixture(48, 32, 1);
test("CAP139 saturation at zero neutralizes source and all six tints while preserving alpha", () => {
  const p = {
    Tint: "#01ffea",
    Blacks: "#ff0040",
    Shadows: "#31fc68",
    Mids: "#31cd18",
    Highlights: "#31ab34",
    Specular: "#ffc438",
    Saturation: 0,
  };
  const a = render(src, graph([trial(p)])).data;
  const b = render(src, graph([cap177(p)])).data;
  assert.notDeepEqual(a, b);
  for (let i = 0; i < a.length; i += 4) {
    assert.equal(a[i], a[i + 1]);
    assert.equal(a[i + 1], a[i + 2]);
    assert.equal(a[i + 3], src.data[i + 3]);
  }
});
test("CAP139 scales the combined chroma continuously and preserves saturation one", () => {
  const input = {
    width: 1,
    height: 1,
    data: new Uint8ClampedArray([128, 128, 128, 255]),
  };
  const p = { Tint: "#6d9b78", Mids: "#8d8473" };
  const go = (n) => render(input, graph([n])).data;
  const spread = (s) => {
    const [r, g, b] = go(trial({ ...p, Saturation: s }));
    return Math.max(r, g, b) - Math.min(r, g, b);
  };
  assert.ok(spread(0) < spread(0.5) && spread(0.5) < spread(1));
  assert.deepEqual(go(trial(p)), go(cap177(p)));
});
test("CAP139 experimental marker survives save, respects legacy and is not selected by Add, Reset or factory", () => {
  const n = trial({ Saturation: 0, Tint: "#01ffea" });
  assert.equal(operatorFlags(n).saturateGrade, true);
  assert.equal(operatorFlags({ ...n, archived: true }), null);
  assert.ok(!operatorFlags({ ...n, legacy9: true }).saturateGrade);
  assert.deepEqual(reopen(graph([n])).layers[0], n);
  assert.equal(resetOperator(n).operatorVersion, 5);
  assert.equal(layer(0).operatorVersion, 5);
  const rows = catalog.filter((r) =>
    r.node.layers.some((l) => l.id === 0 && l.enabled),
  );
  assert.equal(rows.length, 25);
  for (const r of rows)
    for (const l of r.node.layers)
      if (l.id === 0) assert.equal(l.operatorVersion, 5);
});
test("CAP139 Chrome timestamp suffix stays restricted to QA stems and complete PNG", () => {
  const f = "raster-holdout-effectapp - 2026-12-27T142423.122.png";
  assert.ok(expectedDownload(f));
  for (const s of [
    f + ".crdownload",
    f.replace("holdout", "other"),
    f.replace("142423", "14"),
  ])
    assert.ok(!expectedDownload(s));
});

test("CAP140 raw Global wheel stays out of saved graphs and Archived grading", () => {
  const params = { Tint: "#01ffea", Saturation: 0 };
  const normal = cap177(params);
  const archived = { ...trial(params), archived: true };
  const pixels = (node) => render(src, reopen(graph([node]))).data;
  assert.deepEqual(pixels(archived), pixels(normal));
  assert.notDeepEqual(pixels(archived), pixels(trial(params)));
  assert.throws(() =>
    render(
      src,
      graph([{ ...normal, params: { ...normal.params, globalAB: [0, 0] } }]),
    ),
  );
});
