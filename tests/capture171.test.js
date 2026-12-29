import test from "node:test";
import assert from "node:assert/strict";
import { matte } from "../scripts/capture/closure170.js";
import { graph, layer } from "../app/src/graph.js";
import { render } from "../app/src/render.js";
import { reopen } from "./operators/contract.js";

test("CAP171 QA probe changes key coverage independently of curve color and matte alpha", () => {
  const pixel = (...rgba) => ({
    width: 1,
    height: 1,
    data: Uint8ClampedArray.from(rgba),
  });
  const src = pixel(23, 2, 0, 255);
  for (const alpha of [128, 255]) {
    const edge = pixel(183, 233, 183, alpha);
    const sample = (scan, model) => [
      ...matte(src, scan, [0.27, 0.09, 0], model),
    ];
    // The sampled edge is outside the rolloff before the tone curve.
    assert.deepEqual(sample(edge, "off"), [156, 224, 156, alpha]);
    assert.deepEqual(sample(edge, "beforeCurve"), sample(edge, "off"));
    assert.deepEqual(sample(edge, "chroma"), [120, 163, 113, alpha]);
    assert.deepEqual(sample(pixel(0, 255, 0, alpha), "beforeCurve"), [
      23,
      2,
      0,
      alpha,
    ]);
    assert.deepEqual(sample(pixel(240, 240, 240, alpha), "beforeCurve"), [
      234,
      234,
      234,
      alpha,
    ]);
  }
});

test("CAP171 existing Exposure graphs use ties-to-even at the byte boundary", () => {
  const src = { width: 253, height: 1, data: new Uint8ClampedArray(253 * 4) };
  for (let i = 1; i <= 253; i++)
    src.data.set([i, 254 - i, 128, 255], 4 * (i - 1));
  const state = (ev) =>
    // This receipt predates CAP174. An unmarked graph still rounds ties to even.
    layer(3, {
      Exposure: ev,
      Gamma: 1,
      GamutMapping: 0,
      Reinhard: false,
      ShowClipping: false,
    }, { operatorVersion: undefined });
  const run = (...ev) => render(src, reopen(graph(ev.map(state)))).data;
  assert.deepEqual(run(0), src.data);
  const prefix = run(-1),
    output = run(-1, 1);
  // Independent integer calculation. A tie with an even lower code rounds down.
  const halfEven = (x) => Math.floor(x / 2) + Number(x % 4 === 3);
  let disagreements = 0;
  for (let i = 0; i < src.data.length; i++) {
    const x = src.data[i];
    if (i % 4 === 3) {
      assert.equal(output[i], 255);
      continue;
    }
    assert.equal(prefix[i], halfEven(x));
    assert.equal(output[i], 2 * halfEven(x));
    if (i % 4 === 0) disagreements += output[i] !== 2 * Math.ceil(x / 2);
  }
  assert.equal(disagreements, 64);
});
