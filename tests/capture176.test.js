import assert from "node:assert/strict";
import test from "node:test";
import {
  layer,
  resetOperator,
  operatorFlags,
  graph,
} from "../app/src/graph.js";
import { render } from "../app/src/render.js";
import { specs, priorTemperatureDefaults } from "../app/src/spec.js";
import { inputs, reopen, sha } from "./operators/contract.js";
const run = (l, src) => render(src, graph([l])).data;
const gray = {
  width: 1,
  height: 1,
  data: new Uint8ClampedArray([128, 128, 128, 255]),
};

test("CAP176 Temperature v2 decoded neutral samples and endpoints", () => {
  // Frozen analytical predictions. At 9270 → 4210 the native red byte is 238 (1 lower).
  for (const [DarkKelvin, HighlightKelvin, Gamma, expected] of [
    [9270, 4210, 1, [239, 151, 67]],
    [2000, 10000, 1, [0, 116, 255]],
    [9249, 8026, 2.2, [133, 130, 124]],
  ]) {
    const l = layer(9, { DarkKelvin, HighlightKelvin, Gamma });
    assert.ok(operatorFlags(l).coneAdaptation);
    assert.deepEqual([...run(l, gray)], [...expected, 255]);
    assert.deepEqual(resetOperator(l).params, layer(9).params);
  }
  for (const src of inputs) {
    for (const k of [1000, 2000, 4000, 8156, 10000]) {
      const l = layer(9, { DarkKelvin: k, HighlightKelvin: k });
      // A rendered layer clears invisible RGB, unlike an empty stack.
      const expected = src.data.map((v, i) => (src.data[(i & ~3) + 3] ? v : 0));
      assert.deepEqual(run(l, src), expected);
    }
    for (const Gamma of [0.1, 1, 10]) {
      const l = layer(9, { DarkKelvin: 1000, HighlightKelvin: 10000, Gamma });
      const pixels = run(l, src);
      assert.deepEqual(
        pixels.filter((_, i) => i % 4 === 3),
        src.data.filter((_, i) => i % 4 === 3),
      );
      assert.deepEqual(run(reopen(graph([l])).layers[0], src), pixels);
    }
  }
});
test("CAP176 archived Temperature retains prior controls and revision", () => {
  const l = layer(9, {}, { archived: true });
  assert.deepEqual(l.params, priorTemperatureDefaults);
  assert.equal(l.operatorVersion, undefined);
  assert.equal(resetOperator(l).operatorVersion, undefined);
  assert.deepEqual(l.params, priorTemperatureDefaults);
});
test("CAP176 Thermal 10 distinct numeric gradients plus independent Raster palettes", () => {
  const types = [..."0123456789"];
  const options = specs[12].controls.Gradient.options;
  assert.deepEqual(options.slice(0, 10), types);
  const ramp = {
    width: 256,
    height: 1,
    data: Uint8ClampedArray.from({ length: 1024 }, (_, i) =>
      i % 4 === 3 ? 255 : i >> 2,
    ),
  };
  const hashes = new Set();
  for (const Gradient of [...types, "Heat", "Smooth", "Linear"]) {
    const l = layer(12, {
      Gradient,
      ShadowOffset: 0,
      MidtoneOffset: 0,
      HighlightOffset: 0,
      Reverse: false,
      Repeat: 1,
      Edges: false,
    });
    assert.equal(!!operatorFlags(l)?.thermalMap, types.includes(Gradient));
    const d = run(l, ramp);
    assert.deepEqual(run(reopen(graph([l])).layers[0], ramp), d);
    if (types.includes(Gradient)) hashes.add(sha(d));
    if (Gradient === "9") assert.deepEqual(d, ramp.data);
    assert.deepEqual(resetOperator(l).params, layer(12).params);
  }
  assert.equal(hashes.size, 10);
});
