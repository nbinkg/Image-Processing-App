import assert from "node:assert/strict";
import test from "node:test";
import { resolveFactory } from "../app/src/recipes.js";
import {
  graph,
  layer,
  resetOperator,
  validate,
  operatorFlags,
} from "../app/src/graph.js";
import { mixSampler } from "../app/src/spatial.js";
import { reopen } from "./operators/contract.js";
import { render } from "../app/src/render.js";
import { decodeMix } from "../scripts/capture/mixStock.js";
import { chart128 } from "../scripts/capture/mix128.js";
import { png, sha } from "../scripts/capture/paper.js";
test("disc wrap changes only crossing pixel pairs, including vertical, with no mutation of saved v4", () => {
  const data = new Uint8ClampedArray(4 * 8 * 8);
  for (let i = 0; i < 64; i++) data.set([i, 128, 255 - i, 255], 4 * i);
  const scan = { data, width: 8, height: 8 };
  for (const [w, h] of [
    [8, 8],
    [8, 6],
    [6, 8],
  ]) {
    const opts = {
      Fit: "Tile",
      Zoom: w === h ? 1.6 : 1.55,
      filterTiles: true,
      mipUnorm: true,
    };
    const old = mixSampler(scan, w, h, opts),
      next = mixSampler(scan, w, h, { ...opts, quadWrap: true });
    const last = mixSampler(scan, 1, 1, { ...opts, Zoom: 1 })(0.5, 0.5);
    let changed = 0;
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const a = old(x + 0.5, y + 0.5),
          b = next(x + 0.5, y + 0.5);
        // Eight pixels at 1.6 repeats: centres 4.5 and 5.5 straddle wrap.
        // Six pixels at 1.55 repeats: wrap is between 3.5 and 4.5, in separate pairs.
        if (
          Math.min(w, h) === 8 &&
          ([4, 5].includes(x) || [4, 5].includes(y))
        ) {
          assert.deepEqual(Array.from(b), Array.from(last));
          changed += a[0] !== b[0];
        } else assert.deepEqual(Array.from(a), Array.from(b));
      }
    if (w === h) assert.ok(changed > 0);
  }
});
test("Type Distress I uses the measured scan on fresh v5, v4 reopens with original chart bytes", async () => {
  const l = resolveFactory("preset:type distress i").node.layers.find(
    (l) => l.id === 65,
  );
  const hash =
      "b2a6c43138f15c9d751e39a9ea13779c90c528ffc85fab23feade5157b5840a4",
    key = "stock:sha256:" + hash;
  assert.deepEqual(
    [
      l.slot,
      l.params.Scan,
      l.params.Fit,
      l.params.Zoom,
      l.params.Strength,
      l.params.TextureInfluence,
      l.params.HighlightBoost,
      l.operatorVersion,
    ],
    ["sa3ac21c67c9d", key, "Tile", 1.3, 0.126, 1, 0, 5],
  );
  assert.equal(layer(65, l.params).operatorVersion, 5);
  assert.equal(layer(65, { ...l.params, Fit: "Fill" }).operatorVersion, 4);
  assert.equal(operatorFlags(l).quadWrap, true);
  const chart = png(chart128(), 480, 320),
    assets = { [key]: await decodeMix(hash) };
  for (const operatorVersion of [4, 5]) {
    const g = graph([{ ...l, operatorVersion }]);
    validate(g);
    assert.deepEqual(reopen(g), g);
    const reset = resetOperator(structuredClone(g.layers[0]));
    assert.deepEqual(
      [reset.params.Scan, reset.operatorVersion, reset.params.RadiusBasis],
      [key, operatorVersion, "Height"],
    );
    validate(graph([reset]));
    const output = render(chart, g, null, assets).data;
    if (operatorVersion === 5)
      assert.equal(
        sha(output.subarray(0, 480 * 216 * 4)),
        "402ecbf3db1678209b2905490aecff3a7b9f28263e3ff08105df5c6d81d7ac7d",
      );
    if (operatorVersion === 4)
      assert.equal(
        sha(output),
        "e8acf7cbe24a6dcecced89d12ded2aaad4b534ee90a8be6a76e29637a00bba9a",
      );
  }
});
