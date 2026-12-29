import assert from "node:assert/strict";
import test from "node:test";
import { catalog } from "../app/src/recipes.js";
import { graph, layer, resetOperator } from "../app/src/graph.js";
import { render } from "../app/src/render.js";
import { scanKeys } from "../app/src/mixStock.js";
import { scanPass } from "../app/src/scanPass.js";
import { decodeMix } from "../scripts/capture/mixStock.js";
import { sha, png } from "../scripts/capture/paper.js";
import { chart128 } from "../scripts/capture/mix128.js";
import { reopen } from "./operators/contract.js";

// CAP166 chart outputs are full local RGBA. Native ROI comparisons live in the ledger.
const references = [
  [
    "s3e3b3838ce54",
    4,
    "e93dde3aa178f600065dda269392e6845523b4a50393fe45cf3d6a7223fd17ea",
  ],
  [
    "s38304f0343e4",
    3,
    "7b78823d13779f35c687b3458f1ad910500d136d0f2afa4a12f1dbd3b07d1b14",
  ],
  [
    "se8a5d6a0c0b5",
    6,
    "6dacb1f7f8fd23a55a27c34cc232ac9d6c57fd2fc3a6959bb5d3d5f96cb57d6d",
  ],
  [
    "sc12ed8dd4336",
    4,
    "fd8bdeccba30e2978c6b21344e8a3c77910744958917b04da37cdc1002643e1f",
  ],
  [
    "s295f26f0fde5",
    3,
    "779bc2feb1cc336a168f3c12168106acebd9c74c616b3ec0b915499bcaff8c19",
  ],
  [
    "sfe64fc39cff8",
    6,
    "fe28f926a9df7c9e56fb67445493c1841f8b1bfa4c3b0e572a28054ef049f553",
  ],
  [
    "sc69b80c4f877",
    4,
    "397e7f207c4c7815d7a6141a61bd521ba8718edb0a9d6d78e611e27e2c50df71",
  ],
  [
    "s1e4c90fa61a6",
    6,
    "88f63a63ca55b863f0b9991ea34b18a7dabd4cbd6fc9d10eeb909f3a9c475fa3",
  ],
];
const nodes = catalog.flatMap((p) => p.node.layers);
const find = (slot) => nodes.find((l) => l.slot === slot);
test("CAP166 stock mapping matches frozen chart candidates and leaves other states alone", async () => {
  const ops = references.map(([s]) => find(s));
  const keys = scanKeys(graph(ops));
  assert.equal(keys.length, 5);
  for (const key of keys) {
    const scan = await decodeMix(key.slice(13));
    for (const [slot, v, rgba] of references) {
      const l = find(slot);
      if (l.params.Scan !== key) continue;
      const g = graph([l]);
      assert.equal(l.operatorVersion, v);
      assert.equal(layer(l.id, l.params).operatorVersion, v);
      assert.equal(l.material, undefined);
      assert.deepEqual(reopen(g), g);
      const r = resetOperator(structuredClone(l));
      assert.deepEqual([r.operatorVersion, r.params.Scan], [v, key]);
      const assets = { [key]: scan };
      assert.equal(scanPass(l, 480, 320, assets), null);
      assert.equal(
        sha(render(png(chart128(), 480, 320), g, null, assets).data),
        rgba,
        slot,
      );
    }
  }
  for (const l of ops) assert.ok(keys.includes(l.params.Scan));
  for (const s of [
    "s840c02ca8d26",
    "s2a033a8a88a6",
    "s810f8370a42d",
    "sf390e396e38a",
    "s43243017c5b4",
  ]) {
    assert.equal(find(s).material, undefined);
    assert.equal(find(s).params.Source, "Scan");
  }
  const disc = find("s108252eb76d4");
  assert.equal(disc.material, undefined);
  assert.equal(disc.operatorVersion, 6);
  assert.equal(disc.params.Scan, find("s7f326426295c").params.Scan);
  assert.equal(find("s433fcbadf01b").operatorVersion, 4);
});
test("CAP166 displacement, texture and source ramps use independent controls", () => {
  const params = (slot) => find(slot).params;
  const thin = params("s38304f0343e4"),
    paper = params("se8a5d6a0c0b5"),
    crease = params("s295f26f0fde5"),
    neon = params("s1e4c90fa61a6");
  assert.equal(thin.Scan, paper.Scan);
  assert.equal(crease.Scan, neon.Scan);
  assert.equal(crease.Scan, params("sfe64fc39cff8").Scan);
  assert.deepEqual(
    [thin.Amount, thin.MapBlur, thin.MapCurve[1]],
    [1.08, 2.7, [51.79, 57.14]],
  );
  assert.deepEqual(
    [crease.Amount, crease.MapBlur, crease.MapCurve[1]],
    [0.18, 1.6, [32.14, 56.25]],
  );
  assert.deepEqual(
    [paper.UnderHigh, paper.UnderShoulder, paper.Shoulder],
    [0.7455, 0.38395, 0],
  );
  assert.deepEqual(
    [neon.Fit, neon.Rotation, neon.Zoom, neon.High, neon.UnderLow],
    ["Tile", -90, 0.63, 0.9598, 0.1875],
  );
  assert.equal(params("sc69b80c4f877").SourceLowSoftness, 0.5);
});
