import test from "node:test";
import assert from "node:assert/strict";
import {
  layer,
  graph,
  operatorFlags,
  resetOperator,
} from "../app/src/graph.js";
import { render } from "../app/src/render.js";
import { specs } from "../app/src/spec.js";
import { inputs, reopen } from "./operators/contract.js";

const sample = (l, x = 128) =>
  [
    ...render(
      {
        width: 1,
        height: 1,
        data: new Uint8ClampedArray([
          ...(Array.isArray(x) ? x : [x, x, x]),
          255,
        ]),
      },
      graph([l]),
    ).data,
  ].slice(0, 3);
const historical = (id, p) => layer(id, p, { operatorVersion: 2 });
test("CAP177 grade uses bounded endpoint before mixing in linear light", () => {
  const p = { Exposure: 1, Strength: 0.5 };
  assert.deepEqual(sample(layer(0, p)), [154, 154, 154]);
  assert.deepEqual(sample(historical(0, p)), [152, 152, 152]);
  // 224 boosted to white. Averaging before clipping would leave this white.
  assert.deepEqual(sample(layer(0, p), 224), [240, 240, 240]);
  for (const Strength of [0, 1])
    assert.deepEqual(
      sample(layer(0, { ...p, Strength })),
      sample(historical(0, { ...p, Strength })),
    );
});
test("CAP177 native Add, inverse rotation and power-domain Keep Luma", () => {
  assert.equal(layer(4).params.Hue, 262);
  assert.equal(historical(4, {}).params.Hue, 0);
  assert.deepEqual(layer(14).params, {
    Red: 0.683,
    Green: 1.155,
    Blue: 0.199,
    Normalize: true,
    Tint: "#ffffff",
  });
  const p = {
    Hue: 0,
    PreserveLightness: false,
    InvertColors: true,
    Saturation: 0.86,
  };
  assert.deepEqual(sample(layer(4, p), [255, 0, 0]), [25, 244, 244]);
  assert.ok(!operatorFlags(historical(4, p))?.hueAxis);
  assert.deepEqual(sample(layer(5, { KeepLuma: true })), [214, 99, 0]);
  assert.deepEqual(
    sample(layer(5, { KeepLuma: true }), [0, 0, 255]),
    [0, 0, 0],
  );
  assert.ok(
    !operatorFlags(layer(5, { KeepLuma: true, Zone: "Shadows" }))?.balanceLuma,
  );
  assert.ok(!operatorFlags(historical(5, { KeepLuma: true }))?.balanceLuma);
});
test("CAP177 Threshold InkBlend modes, Divide zero and BlendStrength boundaries", () => {
  const ink = (n, p = {}) =>
    layer(13, {
      InkBlend: specs[13].controls.InkBlend.options.find((s) =>
        s.startsWith(String(n)),
      ),
      Ink: "#1465b2",
      ...p,
    });
  for (const [id, rgb] of [
    [1, [5, 25, 45]],
    [2, [79, 140, 197]],
    [3, [10, 51, 89]],
    [4, [24, 54, 89]],
    [5, [20, 101, 178]],
    [6, [255, 162, 92]],
  ]) {
    assert.deepEqual(sample(ink(id), 64), rgb, String(id));
    assert.deepEqual(sample(ink(id, { BlendStrength: 0 }), 64), [64, 64, 64]);
  }
  assert.deepEqual(sample(ink(6, { Ink: "#0062ff" }), 0), [255, 0, 0]);
  assert.deepEqual(sample(ink(2), 180), [255, 255, 255]);
  assert.deepEqual(sample(ink(5), 180), [180, 180, 180]);
  assert.ok(!("InkBlend" in historical(13, {}).params));
  assert.throws(
    () => sample(historical(13, { InkBlend: "2 · Screen" })),
    /InkBlend/,
  );
});
test("CAP177 unchanged OKLab chroma reduction and alpha across current and historical graphs", () => {
  const h = layer(1, {
    Model: "OKLab",
    HueSoftness: 0,
    LumaSoftness: 0,
    HueVsSaturation: [
      [0, 35],
      [100, 35],
    ],
  });
  assert.deepEqual(sample(h, [255, 0, 0]), [224, 82, 67]);
  for (const l of [
    h,
    layer(0, { Exposure: 1, Strength: 0.5 }),
    layer(4, { InvertColors: true, PreserveLightness: false }),
    layer(5, { KeepLuma: true }),
    layer(13, { InkBlend: "6 · Divide" }),
    layer(14),
    ...[0, 4, 5, 13, 14].map((id) => historical(id, {})),
  ]) {
    assert.deepEqual(
      resetOperator(structuredClone(l)).params,
      layer(l.id).params,
    );
    const g = graph([l]),
      old = reopen(g);
    assert.deepEqual(old, g);
    for (const src of inputs) {
      const a = render(src, g).data;
      assert.deepEqual(a, render(src, old).data);
      for (let i = 3; i < a.length; i += 4) assert.equal(a[i], src.data[i]);
    }
  }
});
