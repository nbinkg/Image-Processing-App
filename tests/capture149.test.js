import assert from "node:assert/strict";
import test from "node:test";
import {
  graph,
  layer,
  operatorFlags,
  resetOperator,
  validate,
} from "../app/src/graph.js";
import { catalog, resolveFactory } from "../app/src/recipes.js";
import { render } from "../app/src/render.js";
import { reopen } from "./operators/contract.js";

const gray = (x) => ({
  width: 1,
  height: 1,
  data: new Uint8ClampedArray([x, x, x, 255]),
});
const contour = () =>
  resolveFactory("preset:contour lines").node.layers.find(
    (l) => l.slot === "s97b0f3ed0421",
  );

test("CAP149 explicit source width at x=0 softens black and near-black without changing the texture gate", () => {
  const sample = (v, x, opts, under = 200) => {
    const n = layer(
      75,
      {
        Source: "Scan",
        Scan: "image",
        InternalBlend: "Normal",
        Mix: 1,
        Low: 0,
        High: 0.9595,
        Shoulder: 0.5,
        UnderLow: 0.0405,
        UnderShoulder: 0.42595,
        ...opts,
      },
      { operatorVersion: v },
    );
    return render(gray(x), graph([n]), null, { image: gray(under) }).data[0];
  };
  for (const v of [4, 6]) {
    assert.equal(sample(v, 0, {}), 200);
    assert.equal(sample(v, 0, { SourceLowSoftness: 0 }), 200);
    for (const [w, points] of [
      [0.4815, [0.5, 0.69104, 0.77826, 0.85553, 1]],
      [0.25, [0.5, 0.84485, 0.95799, 1, 1]],
    ]) {
      const opt = { SourceLowSoftness: w };
      [0, 16, 24, 32, 64].forEach((x, i) =>
        assert.equal(sample(v, x, opt), Math.round(x + (200 - x) * points[i])),
      );
      assert.equal(sample(v, 0, { ...opt, UnderShoulder: 0 }, 8), 0);
      assert.equal(sample(v, 0, { ...opt, UnderLow: 0 }, 80), 40);
      assert.equal(sample(v, 252, opt), sample(v, 252, {}));
      assert.equal(
        sample(v, 16, { ...opt, Low: 0.3 }),
        sample(v, 16, { Low: 0.3 }),
      );
    }
  }
});
test("CAP149 through CAP168 only measured slots opt in, older graphs retain their gate and material", () => {
  const op = contour(),
    p = op.params;
  assert.equal(op.operatorVersion, 4);
  assert.equal(operatorFlags(op).stockScan, true);
  assert.equal(
    p.Scan,
    "stock:sha256:8b6557e2c4897ff90a744125f91c6e9e6afd9fa2e5de9996907fc9748790c845",
  );
  assert.deepEqual(
    [
      p.Fit,
      p.InternalBlend,
      p.Zoom,
      p.Mix,
      p.Low,
      p.SourceLowSoftness,
      p.High,
      p.Shoulder,
      p.UnderLow,
      p.UnderShoulder,
      p.UnderHigh,
    ],
    ["Tile", "Screen", 1, 0.32, 0, 0.4815, 0.9595, 0.5, 0.0405, 0.42595, 1],
  );
  assert.equal(op.material, undefined);
  assert.deepEqual(reopen(graph([op])).layers[0], op);
  const opted = catalog.flatMap((r) =>
    r.node.layers
      .filter((l) => l.params?.SourceLowSoftness != null)
      .map((l) => [l.slot, l.operatorVersion, l.params.SourceLowSoftness]),
  );
  assert.deepEqual(opted, [
    ["sc69b80c4f877", 4, 0.5], // Riso Print 15-ui8
    ["s43243017c5b4", 6, 0.5],
    ["s72d9574dd10e", 4, 0.5],
    ["s810f8370a42d", 5, 0.5],
    ["s0b5a56615c10", 8, 0.5],
    [op.slot, 4, 0.4815],
    ["s06d6717048f7", 8, 0.125],
    ["sa419afba99a0", 8, 0],
    ["s208db1fdd9e0", 8, 0.36605],
    ["s010527e83523", 8, 0],
  ]);
  assert.deepEqual(layer(75, p).params, p);
  const reset = resetOperator(structuredClone(op));
  assert.equal(reset.params.Scan, p.Scan);
  assert.equal(reset.params.SourceLowSoftness, undefined);
  assert.equal(layer(75).params.SourceLowSoftness, undefined);
  for (const [v, w] of [
    [2, 0.25],
    [3, 0.25],
    [4, -0.01],
    [6, 0.51],
    [5, 0.48],
    [4, "0.25"],
  ])
    assert.throws(() =>
      validate(
        graph([
          { ...op, operatorVersion: v, params: { ...p, SourceLowSoftness: w } },
        ]),
      ),
    );
  const historical = layer(
    75,
    {
      Source: "Dust",
      Scale: 36,
      Mix: 0.32,
      Seed: 9794,
      Fit: "Tile",
      InternalBlend: "Screen",
    },
    { operatorVersion: 2, slot: op.slot, material: "mdc68b5c20b98" },
  );
  assert.deepEqual(reopen(graph([historical])).layers[0], historical);
});
test("CAP149 historical HSV and OKLab keep geometry after CAP179 radio mapping", () => {
  const active = catalog.flatMap((r) =>
    r.node.layers.filter((l) => l.id === 1 && l.enabled),
  );
  assert.equal(active.length, 8);
  assert.equal(active.filter(l => l.params.Model === "HSV").length, 4);
  const torn = active.find((l) => l.slot === "s84c0522bba0e");
  const src = gray(0);
  src.data.set([200, 180, 50, 255]);
  for (const [Model, color] of [
    ["HSV", [159, 101, 44]],
    ["OKLab", [192, 178, 95]],
  ]) {
    const n = layer(1, { ...torn.params, Model }, { operatorVersion: undefined });
    const saved = reopen(graph([n]));
    assert.equal(saved.layers[0].params.Model, Model);
    assert.deepEqual([...render(src, saved).data], [...color, 255]);
    assert.equal(resetOperator(n).params.Model, "HSV");
  }
});
