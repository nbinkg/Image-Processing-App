import assert from "node:assert/strict";
import test from "node:test";
import { resolveFactory } from "../app/src/recipes.js";
import { graph } from "../app/src/graph.js";
import { render } from "../app/src/render.js";
import { chart145, lattice, positions } from "../scripts/capture/chart145.js";
import { png } from "../scripts/capture/paper.js";

const src = png(chart145(), 480, 320);
const op = resolveFactory("preset:messy desktop").node.layers.find(
  (l) => l.slot === "s8c3c22f9e947",
);
const at = (d, x, y) => d[4 * (480 * y + x)];

test("CAP145 gray probes have opposite polarity and a duplicate at each horizontal phase", () => {
  assert.deepEqual(positions, [60, 121, 182, 300, 361, 422]);
  for (let x = 0; x < 480; x++) {
    const line = positions.includes(x);
    assert.equal(at(src.data, x, 128), line ? 160 : 96);
    assert.equal(at(src.data, x, 80), line ? 96 : 160);
    assert.equal(at(src.data, x, 16), x < 240 ? 64 : 192);
    assert.equal(at(src.data, x, 40), Math.round((255 * x) / 479));
  }
  for (const channel of [1, 3]) {
    const data = src.data.slice();
    data[channel]--;
    assert.throws(() => lattice({ ...src, data }, op.params), /Opaque gray/);
  }
});

test("Current VHS cell sampling and the isolated 320-column probe keep the same filter weights", () => {
  const apply = (sharpen) => {
    const n = structuredClone(op);
    n.params.Sharpening = sharpen;
    return [render(src, graph([n])).data, lattice(src, n.params)];
  };
  const a = apply(1.44);
  const b = apply(0);
  assert.deepEqual(a, apply(1.44));
  for (const [sharp, [actual, probe]] of [
    [0, b],
    [1.44, a],
  ]) {
    // x121 touches each of two neighboring signal centers by 1/4.
    // Current +/-0.6 source taps have 0 and .85 overlap with the line.
    // On the 320 lattice their mean overlap is (.25 + .15)/2.
    const center = 96 + 64 * 0.25;
    const response = (mean) =>
      Math.round((center + mean) / 2 + sharp * (center - mean));
    for (const x of [121, 361]) {
      for (const dx of [-1, 0, 1])
        assert.equal(at(actual, x + dx, 128), response(96 + 64 * 0.425));
      assert.equal(at(probe, x, 128), response(96 + 64 * 0.2));
      assert.equal(at(probe, x - 1, 128), at(probe, x + 1, 128));
    }
    for (const image of [actual, probe]) {
      for (const x of positions.slice(0, 3))
        for (let dx = -6; dx <= 6; dx++)
          assert.equal(at(image, x + dx, 128), at(image, x + 240 + dx, 128));
      for (const x of [10, 470])
        assert.equal(at(image, x, 16), x < 240 ? 64 : 192);
    }
  }
});
