import assert from "node:assert/strict";
import test from "node:test";
import {
  graph,
  layer,
  mask,
  operatorFlags,
  resetOperator,
  unpack,
} from "../app/src/graph.js";
import { specs } from "../app/src/spec.js";
import { render } from "../app/src/render.js";
import { resolveFactory } from "../app/src/recipes.js";
import { inputs, reopen } from "./operators/contract.js";

const pixels = (node, source) => render(source, graph([node])).data;
const gray = (node) => {
  const data = new Uint8ClampedArray(
    [32, 128, 224].flatMap((v) => [v, v, v, 255]),
  );
  return [...pixels(node, { width: 3, height: 1, data })].filter(
    (_, i) => i % 4 !== 3,
  );
};
const historical = {
  Zone: "All",
  Red: 0.18,
  Green: 0,
  Blue: -0.12,
  KeepLuma: false,
  Gamma: 1,
};

test("CAP153 Color Balance native Add and Reset, mixed signs and clip", () => {
  const add = layer(5);
  assert.equal(add.operatorVersion, 3);
  assert.deepEqual(add.params, {
    Zone: "All",
    Red: 0.4,
    Green: -0.7,
    Blue: -1,
    KeepLuma: false,
    Gamma: 2,
  });
  assert.deepEqual(gray(add), [38, 18, 0, 151, 70, 0, 255, 123, 0]);
  assert.deepEqual(
    resetOperator(layer(5, { Zone: "Mids", KeepLuma: true, Gamma: 0.1 })),
    add,
  );
  const { min, max, step } = specs[5].controls.Gamma;
  assert.deepEqual([min, max, step], [0.1, 5, 0.01]);
  // CAP174: Temperature has its own 0.5–10 native domain, with a
  // backwards-compatible Raster extension. Do not inherit Balance's max.
  const temperature = specs[9].controls.Gamma;
  assert.deepEqual(
    [temperature.min, temperature.max, temperature.step],
    [0.1, 10, 0.01],
  );
  for (const Gamma of [0.1, 3, 10])
    assert.equal(reopen(graph([layer(9, { Gamma })])).layers[0].params.Gamma, Gamma);
  for (const Gamma of [0.1, 3.06, 5]) reopen(graph([layer(5, { Gamma })]));
});
test("CAP153 live factory fields use the same transfer as explicit Add", () => {
  for (const [name, slot, Red, Green, Blue, Gamma, expected] of [
    [
      "heatwave",
      "scb02d8fd7037",
      -0.54,
      -0.79,
      -0.72,
      2.51,
      [23, 17, 19, 94, 69, 77, 164, 120, 135],
    ],
    [
      "washed green",
      "sbfc2305d4481",
      -0.14,
      -0.87,
      -0.69,
      3.06,
      [30, 16, 22, 122, 66, 87, 213, 115, 153],
    ],
  ]) {
    const node = resolveFactory("preset:" + name).node.layers.find(
      (l) => l.slot === slot,
    );
    const direct = layer(5, { Red, Green, Blue, Gamma }, { slot });
    assert.deepEqual(node, direct);
    assert.deepEqual(gray(node), expected);
    assert.deepEqual(reopen(graph([node])).layers[0], node);
  }
});
test("CAP153 old unmarked and archived balance keep their original defaults and output", () => {
  const add = layer(5);
  const old = { ...add, params: historical };
  delete old.operatorVersion;
  const expected = [55, 32, 17, 151, 128, 113, 247, 224, 209];
  assert.deepEqual(gray(reopen(graph([old])).layers[0]), expected);
  const early = structuredClone(old);
  delete early.params.KeepLuma;
  delete early.params.Gamma;
  const migrated = unpack({
    kind: "preset",
    version: 4,
    renderer: "raster-4",
    layers: [early],
  }).g.layers[0];
  assert.deepEqual(migrated, old);
  for (const wrapper of [
    { archived: true },
    { legacy10: true },
    { legacy9: true, legacy10: true },
  ]) {
    const n = layer(5, {}, wrapper);
    assert.deepEqual(n.params, historical);
    assert.equal(n.operatorVersion, undefined);
    assert.deepEqual(gray(reopen(graph([n])).layers[0]), expected);
    assert.deepEqual(gray({ ...n, operatorVersion: 2 }), expected);
    const reset = resetOperator(n);
    assert.deepEqual(reset.params, wrapper.archived ? historical : add.params);
  }
  for (const params of [
    { KeepLuma: true },
    { Gamma: 0.19 },
    ...["Shadows", "Highlights", "Mids"].map((Zone) => ({ Zone })),
  ]) {
    const n = layer(5, params, { operatorVersion: 2 }); // Historical Keep Luma uses the old path.
    assert.ok(!operatorFlags(n)?.balanceGain);
    assert.deepEqual(
      pixels(n, inputs[0]),
      pixels({ ...old, params: n.params }, inputs[0]),
    );
  }
});
test("CAP153 transfer precedes wrapper and keeps source alpha", () => {
  const src = inputs[1],
    out = pixels(layer(5), src);
  for (let i = 3; i < out.length; i += 4) assert.equal(out[i], src.data[i]);
  const s = {
    width: 2,
    height: 1,
    data: new Uint8ClampedArray([128, 128, 128, 255, 224, 224, 224, 255]),
  };
  const n = layer(
    5,
    {},
    {
      masks: [mask("Range", { low: 0, high: 0.65, feather: 0 })],
      opacity: 0.5,
    },
  );
  assert.deepEqual([...pixels(n, s)], [140, 99, 64, 255, 224, 224, 224, 255]);
  n.blend = "Multiply";
  assert.deepEqual([...pixels(n, s)], [102, 82, 64, 255, 224, 224, 224, 255]);
});
