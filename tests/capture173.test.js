import assert from "node:assert/strict";
import test from "node:test";
import {
  layer,
  graph,
  resetOperator,
  operatorFlags,
} from "../app/src/graph.js";
import { resolveFactory } from "../app/src/recipes.js";
import { render } from "../app/src/render.js";
import { supports } from "../app/src/pilot.js";
import { reopen } from "./operators/contract.js";
import { scanKeys } from "../app/src/mixStock.js";

const pastel = resolveFactory("preset:pastel").node;
const [disc] = pastel.layers;
const key =
  "stock:sha256:d0328a92cba2820c79ec091e91068a8123f28020e4b3b477984dc9e1432fa4e0";
test("CAP173 Tile scan admission, edits, historical and mixed eligibility", () => {
  const p = disc.params;
  assert.deepEqual(
    [
      disc.slot,
      disc.operatorVersion,
      p.Scan,
      p.Fit,
      p.Zoom,
      p.Strength,
      p.HighlightBoost,
      p.TextureInfluence,
      p.RadiusBasis,
      p.MapCurve,
    ],
    [
      "s108252eb76d4",
      6,
      key,
      "Tile",
      1,
      0.054,
      0.6,
      0.9,
      "Height",
      [
        [59.38, 1.79],
        [67.41, 100],
      ],
    ],
  );
  assert.deepEqual(scanKeys(graph([pastel])), [key]);
  assert.equal(layer(65, p).operatorVersion, 6);
  assert.equal(layer(65, p, { archived: true }).operatorVersion, undefined);
  assert.equal(layer(65, { ...p, Fit: "Fill" }).operatorVersion, undefined);
  const old = layer(
    65,
    { Map: "Scratches", Scale: 36, Seed: 8028 },
    { material: "ma9d80abc5712", slot: disc.slot },
  );
  assert.deepEqual(reopen(graph([old])), graph([old]));
  for (const version of [4, 5, 6]) {
    const node = { ...structuredClone(disc), operatorVersion: version };
    node.params.Strength = 0.1;
    assert.deepEqual(reopen(graph([node])), graph([node]));
    assert.equal(!!operatorFlags(node).spiralDisc, version === 6);
    const reset = resetOperator(node);
    assert.deepEqual(
      [reset.operatorVersion, reset.params.Scan, reset.params.RadiusBasis],
      [version, key, "Height"],
    );
    assert.deepEqual(reopen(graph([reset])), graph([reset]));
  }
  const dims = { width: 480, height: 640, max: 4096 };
  for (const n of [layer(5), disc, layer(6)]) {
    assert.equal(!!supports(n, dims), n.id !== 65);
    assert.equal(supports(n, { ...dims, opaque: false }), null);
  }
});
test("CAP173 phase-independent thin lines retain opposite signed shoulders with Boost", () => {
  const w = 37,
    h = 320,
    data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const v = x === 9 || x === 26 || y === 131 || y === 150 ? 255 : 0;
      data.set([v, v, v, 255], 4 * (y * w + x));
    }
  const assets = {
    [key]: {
      width: 1,
      height: 1,
      data: Uint8ClampedArray.of(100, 100, 100, 255),
    },
  };
  for (const [boost, v, horizontal] of [
    [0, [5, 81, 107, 113, 107, 81, 6], [6, 81, 107, 113, 106, 82, 5]],
    [0.6, [5, 135, 165, 168, 171, 124, 6], [6, 129, 157, 167, 164, 140, 5]],
  ]) {
    const n = layer(65, {
      ...disc.params,
      HighlightBoost: boost,
      TextureInfluence: 0,
    });
    const out = render(
      { width: w, height: h, data },
      graph([n]),
      null,
      assets,
    ).data;
    for (const [pos, step, expected] of [
      [w * 32 + 9, 1, v],
      [w * 37 + 26, 1, v],
      [w * 131 + 18, w, horizontal],
      [w * 150 + 17, w, horizontal],
    ]) {
      expected.forEach((level, j) => {
        const i = 4 * (pos + (j - 3) * step);
        assert.ok(
          Math.abs(out[i] - level) <= 1,
          "native shoulder " + j + " got " + out[i],
        );
        assert.deepEqual([...out.slice(i + 1, i + 4)], [out[i], out[i], 255]);
      });
    }
  }
});
