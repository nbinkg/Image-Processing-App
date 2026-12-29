import assert from "node:assert/strict";
import test from "node:test";
import { resolveFactory } from "../app/src/recipes.js";
import { graph, layer, resetOperator } from "../app/src/graph.js";
import { render } from "../app/src/render.js";
import { scanKeys, factoryScan, fibreScan } from "../app/src/mixStock.js";
import { decodeMix } from "../scripts/capture/mixStock.js";
import { sha, png } from "../scripts/capture/paper.js";
import { chart128 } from "../scripts/capture/mix128.js";
import { reopen } from "./operators/contract.js";

test("CAP165 three scan bindings keep independent source and texture ramps", async () => {
  const hash =
      "d0328a92cba2820c79ec091e91068a8123f28020e4b3b477984dc9e1432fa4e0",
    key = "stock:sha256:" + hash,
    scan = await decodeMix(hash),
    src = png(chart128(), 480, 320),
    group = (name) => resolveFactory("preset:" + name).node,
    pencil = group("pencil drawing"),
    pastel = group("pastel"),
    slots = [pencil.layers.at(-2), pastel.layers.at(-3), pastel.layers.at(-2)];
  assert.equal(
    sha(scan.data),
    "53ba3db0256c2a54c53b3d9c7c3812e57cdfc541b17f9909705e519c917d39fa",
  );
  assert.deepEqual(scanKeys(graph([pencil, pastel])), [fibreScan, key]);
  assert.deepEqual(scanKeys(graph([{ ...pastel, enabled: false }])), []);
  assert.deepEqual(scanKeys(graph([pastel])), [key]);
  assert.deepEqual(
    slots.map(({ params: p, operatorVersion }) => [
      operatorVersion,
      p.Fit,
      p.InternalBlend,
      p.Mix,
      p.High,
      p.Shoulder,
      p.UnderLow,
      p.UnderShoulder,
    ]),
    [
      [4, "Fill", "Screen", 1, 1, 0, 0.7188, 0.44645],
      [6, "Fill", "Overlay", 0.52, 0.7902, 0.5, 0, 0],
      [6, "Tile", "Hard Light", 0.79, 0.875, 0.5, 0.5804, 0.5],
    ],
  );
  // Full local chart RGBA, independent of the native watermark ROI.
  const frozen = [
    "173317706aea1dc9e7b023cfdc77a7c362f3ed9f111649ebb4d3a9376228fac0",
    "f548ae15d1cece7a77ccddf770b7588e4cd8119da632d40d7c5f08d2ccbb9592",
    "6bc267f73bd4998e677148d4da7b461324e745e0c49388138c472efb7fd3d29d",
  ];
  for (const [i, l] of slots.entries()) {
    assert.equal(l.params.Scan, key);
    assert.equal(l.material, undefined);
    assert.equal(layer(75, l.params).operatorVersion, l.operatorVersion);
    const g = graph([l]);
    assert.deepEqual(reopen(g), g);
    assert.equal(resetOperator(structuredClone(l)).params.Scan, key);
    assert.equal(sha(render(src, g, null, { [key]: scan }).data), frozen[i]);
    for (const flag of ["archived", "legacy9", "legacy10"]) {
      const old = { ...l, [flag]: true, params: { Source: "Scratches" } };
      assert.equal(factoryScan(old), old);
    }
  }
  // Same asset as Pencil Drawing, independently verified Tile at 0:00.5.
  const bubble = group("bubble type").layers.at(-3);
  assert.deepEqual(
    [bubble.slot, bubble.operatorVersion, bubble.material, bubble.params.Scan,
      bubble.params.Fit, bubble.params.Zoom, bubble.params.InternalBlend, bubble.params.Mix],
    ["s1fbb66507630", 4, undefined, key, "Tile", 1, "Screen", 1],
  );
  // CAP173 now shares this JPEG with the blur. A saved CAP165 graph
  // still refers to the old procedural plate, even with the same slot.
  const blur = pastel.layers.at(-4);
  assert.deepEqual(
    [blur.slot, blur.id, blur.operatorVersion, blur.material, blur.params.Scan,
      blur.params.Fit, blur.params.Zoom],
    ["s108252eb76d4", 65, 6, undefined, key, "Tile", 1],
  );
  const prior = layer(65, { Map: "Scratches", Scale: 36, Seed: 8028 },
    { slot: blur.slot, material: "ma9d80abc5712" });
  const saved = reopen(graph([prior]));
  assert.deepEqual(saved.layers[0], prior);
  assert.equal(saved.layers[0].material, "ma9d80abc5712");
  assert.deepEqual(scanKeys(saved), []);
});
