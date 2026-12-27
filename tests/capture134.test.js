import test from "node:test";
import assert from "node:assert/strict";
import {
  graph,
  layer,
  operatorFlags,
  resetOperator,
} from "../app/src/graph.js";
import { scanKeys } from "../app/src/mixStock.js";
import { render } from "../app/src/render.js";
import { resolveFactory } from "../app/src/recipes.js";
import { fixture, reopen } from "./operators/contract.js";

const key =
  "stock:sha256:9eb7d4f16b39938c2545dc892960419ba57463359615889e965b8f8c64929e7d";
const preset = resolveFactory("preset:crumpled paper").node;
const [warp, overlay] = preset.layers;
test("125-ui2 uses the inverted map in source coordinates with blur before XY", () => {
  assert.equal(warp.slot, "sa7e8409e4a14");
  const { Map, MapCurve, MapBlur, Amount, Angle } = warp.params;
  assert.deepEqual(
    [Map, MapCurve, MapBlur, Amount, Angle],
    [
      "Scan",
      [
        [0, 75],
        [100, 0],
      ],
      3.8,
      0.22,
      0,
    ],
  );
  assert.deepEqual(operatorFlags(warp), {
    scanXY: true,
    filteredScan: true,
    mapBlur: 3.8,
  });
  const src = fixture(64, 48, 0);
  const run = (v) => {
    const map = fixture(2, 2, 0);
    for (let i = 0; i < 16; i += 4) map.data.fill(v, i, i + 3);
    return render(src, graph([warp]), null, { [key]: map }).data[
      4 * (24 * 64 + 32)
    ];
  };
  const center = src.data[4 * (24 * 64 + 32)];
  assert.ok(run(0) > center && run(255) < center);
});
test("125-ui1 uses one registered scan, distinct revisions, normal wrappers and internal Overlay", () => {
  assert.deepEqual(scanKeys(graph([preset])), [key]);
  assert.equal(overlay.slot, "sd21234c4be32");
  const { Source, InternalBlend, Rotation, Mix, KeyEnabled, Matte } =
    overlay.params;
  assert.deepEqual(
    [Source, InternalBlend, Rotation, Mix, KeyEnabled, Matte],
    ["Scan", "Overlay", 0, 1, false, false],
  );
  for (const [l, id, v] of [
    [warp, 44, 3],
    [overlay, 75, 4],
  ]) {
    assert.equal(l.id, id);
    assert.deepEqual(
      [l.params.Scan, l.params.Fit, l.params.Zoom],
      [key, "Fill", 1],
    );
    assert.deepEqual(
      [l.enabled, l.blend, l.opacity, l.masks, !!l.archived, l.material],
      [true, "Normal", 1, [], false, undefined],
    );
    assert.equal(l.operatorVersion, v);
    assert.equal(layer(id, l.params).operatorVersion, v);
    assert.equal(resetOperator(structuredClone(l)).operatorVersion, v);
  }
  const src = fixture(7, 7, 0),
    tex = fixture(7, 7, 0);
  tex.data.fill(255);
  for (let i = 0; i < tex.data.length; i += 4) tex.data.fill(192, i, i + 3);
  const out = render(src, graph([overlay]), null, { [key]: tex }).data;
  assert.equal(out[4], Math.round((2 * src.data[4] * 192) / 255));
  assert.deepEqual(reopen(graph([preset])), graph([preset]));
});
