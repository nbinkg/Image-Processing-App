import test from "node:test";
import assert from "node:assert/strict";
import {
  graph,
  layer,
  validate,
  resetOperator,
  operatorFlags,
} from "../app/src/graph.js";
import { render } from "../app/src/render.js";
import { resolveFactory } from "../app/src/recipes.js";
import { wedge } from "../scripts/capture/bloom132.js";
import { png } from "../scripts/capture/paper.js";
import { fixture, reopen } from "./operators/contract.js";
const msx = resolveFactory("preset:msx ascii").node.layers.find(
  (l) => l.id === 24,
);
const clip = layer(24, {
  Threshold: 207,
  Intensity: 2.94,
  Knee: 0.4,
  Boost: 0.22,
  Composite: "Add",
});
test("CAP133 tone 7 scales highlights together in linear RGB, before clipping", () => {
  assert.deepEqual(msx.params, { ...clip.params, ToneIndex: 7 });
  const src = png(wedge(), 480, 480),
    d = render(src, graph([msx])).data;
  // Native samples from the tone 7 wedge. White above 1 must retain headroom.
  for (const [x, y, expected] of [
    [240, 40, 108],
    [464, 40, 189],
    [20, 108, 206],
    [180, 108, 182],
    [240, 240, 199],
  ]) {
    assert.ok(Math.abs(d[4 * (y * 480 + x)] - expected) <= 2, [x, y]);
  }
  assert.equal(render(src, graph([clip])).data[4 * (240 * 480 + 240)], 255);
});
test("tone 7 survives round-trip, resets to ordinary Add and rejects ambiguous tags", () => {
  const src = fixture(37, 31, 1),
    g = graph([msx]);
  const data = render(src, reopen(g)).data;
  assert.deepEqual(data, render(src, graph([layer(24, msx.params)])).data);
  for (let i = 3; i < data.length; i += 4) assert.equal(data[i], src.data[i]);
  const reset = resetOperator(structuredClone(msx));
  assert.deepEqual(reset.params, layer(24).params);
  assert.ok(!operatorFlags(reset).compressBloom);
  for (const bad of [{ ToneIndex: 6 }, { UnresolvedTone: 7 }]) {
    assert.throws(() =>
      validate(graph([layer(24, { ...msx.params, ...bad })])),
    );
  }
});
test("CAP133 phase pair reproduces native narrow core and wider skirt without changing radius", () => {
  const pink = resolveFactory("preset:pink paint brush").node.layers[2];
  for (const [line, width] of [
    [120, 4],
    [121, 22],
  ]) {
    const data = render(png(wedge(line), 480, 480), graph([pink])).data;
    const profile = Array.from({ length: 61 }, (_, i) => {
      let s = 0;
      for (let y = 325; y < 335; y++) s += data[(480 * y + 90 + i) * 4];
      return s / 10;
    });
    const count = profile.filter(
      (v, i) => v > 5 + profile[0] + (i * (profile[60] - profile[0])) / 60,
    ).length;
    assert.ok(Math.abs(count - width) <= 1);
    assert.ok(Math.abs(profile[25] - (line === 120 ? 25 : 31.1)) <= 1);
  }
});
