import test from "node:test";
import assert from "node:assert/strict";
import {
  operatorFlags,
  graph,
  layer,
  resetOperator,
} from "../app/src/graph.js";
import { render } from "../app/src/render.js";
import { wheelHex, wheelPolar } from "../app/src/tone.js";
import { inputs, reopen } from "./operators/contract.js";

const sat = {
  Model: "OKLab",
  HueSoftness: 0,
  LumaSoftness: 0,
  HueVsSaturation: [
    [0, 65],
    [100, 65],
  ],
};
const pixel = (l, x) =>
  [
    ...render(
      { width: 1, height: 1, data: Uint8ClampedArray.from([...x, 255]) },
      graph([l]),
    ).data,
  ].slice(0, 3);
test("CAP178 OKLab negative channels projected, highlights clipped, mix at original stage", () => {
  const n = layer(1, sat, { operatorVersion: 2 });
  assert.equal(n.operatorVersion, 2);
  assert.deepEqual(pixel(n, [255, 0, 0]), [247, 0, 52]);
  assert.deepEqual(pixel(n, [255, 220, 128]), [255, 218, 87]);
  assert.deepEqual(pixel(n, [0, 0, 0]), [0, 0, 0]);
  for (let Amount of [0, 0.25, 0.5, 1]) {
    const x = pixel(layer(1, { ...sat, Amount }, { operatorVersion: 2 }), [255, 0, 0]);
    assert.deepEqual(x, [255 - 8 * Amount, 0, 52 * Amount]);
  }
  for (const wrapper of [
    { archived: true },
    { operatorVersion: undefined },
    { legacy10: true },
  ]) {
    const old = layer(1, sat, wrapper);
    assert.ok(!operatorFlags(old)?.projectHue);
    assert.deepEqual(pixel(old, [255, 0, 0]), [255, 0, 0]);
  }
  assert.ok(!operatorFlags(layer(1))?.projectHue);
});
test("CAP178 grading wheel path, pivot width, clipped light and historical versions", () => {
  for (const [h, r, c] of [
    [175, 0.3, "#5aa6a0"],
    [175, 0.5, "#41c0b5"],
    [175, 1, "#01ffea"],
    [30, 0.6, "#cc8034"],
  ]) {
    assert.equal(wheelHex(h, r), c);
    assert.deepEqual(wheelPolar(c), [h, r]);
  }
  const p = { Tint: "#cc8034" };
  assert.deepEqual(pixel(layer(0, p), [128, 128, 128]), [175, 107, 96]);
  assert.deepEqual(pixel(layer(0, p), [0, 0, 0]), [0, 0, 0]);
  assert.deepEqual(
    pixel(layer(0, { HighlightsEV: -1 }), [192, 192, 192]),
    [161, 161, 161],
  );
  const v3 = layer(0, p, { operatorVersion: 3 });
  assert.deepEqual(pixel(v3, [128, 128, 128]), [182, 108, 25]);
  assert.equal(resetOperator(v3).operatorVersion, 5);
  for (const setting of [
    { Model: "Classic" },
    { PreserveLightness: false },
    { ShadowLight: 1.05, LightHighlight: 0.9 },
  ]) {
    const n = layer(0, { ...p, ...setting }, { operatorVersion: 4 });
    assert.ok(!operatorFlags(n)?.polarGrade);
    for (const src of inputs)
      assert.deepEqual(
        render(src, graph([n])).data,
        render(src, graph([{ ...n, operatorVersion: 3 }])).data,
      );
  }
});
test("CAP178 alpha intact across saved grades, historical and new hue curves", () => {
  for (const l of [
    layer(1, sat),
    layer(1, sat, { operatorVersion: undefined }),
    layer(0, { Tint: "#cc8034", Strength: 0.5 }),
    layer(0, {}, { operatorVersion: 3 }),
  ]) {
    const g = graph([l]),
      again = reopen(g);
    assert.deepEqual(again, JSON.parse(JSON.stringify(g)));
    for (const src of inputs) {
      const data = render(src, again).data;
      assert.deepEqual(data, render(src, g).data);
      for (let i = 3; i < src.data.length; i += 4)
        assert.equal(data[i], src.data[i]);
    }
  }
});
