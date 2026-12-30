import test from "node:test";
import assert from "node:assert/strict";
import {
  graph,
  layer,
  operatorFlags,
  resetOperator,
} from "../app/src/graph.js";
import { render } from "../app/src/render.js";
import { resolvePalette } from "../app/src/draw.js";
import { PrefixCache } from "../app/src/accelerate.js";
import { inactive } from "../app/src/spec.js";
import { fixture, reopen } from "./operators/contract.js";

function flat(width, height, value) {
  const data = new Uint8ClampedArray(width * height * 4).fill(value);
  for (let i = 3; i < data.length; i += 4) data[i] = 255;
  return { width, height, data };
}
const run = (src, l, cache) =>
  render(src, graph([l]), null, {}, null, { cache }).data;
const key = {
  K: true,
  C: false,
  M: false,
  Y: false,
  KAngle: 0,
  Shape: "Round",
  KInk: "#000000",
  Paper: "#ffffff",
  Gain: 0,
  InkMix: 1,
  Black: 0.84,
  Ragged: 0,
};

test("Current K portrait pitch follows height while coverage changes ink area", () => {
  const src = flat(240, 360, 168);
  function scan(Frequency, KCoverage = 1) {
    const d = run(src, layer(60, { ...key, Frequency, KCoverage }));
    const y = Math.floor((2.5 * src.height) / Frequency);
    let starts = [],
      ink = 0;
    for (let i = 4; i < d.length; i += 4) {
      if (d[i] >= 128) continue;
      ink++;
      if (Math.floor(i / 4 / src.width) === y && d[i - 4] >= 128)
        starts.push((i / 4) % src.width);
    }
    return { ink, pitch: starts[2] - starts[1] };
  }
  const a = scan(20),
    b = scan(40),
    c = scan(20, 1.45);
  assert.deepEqual([a.pitch, b.pitch, c.pitch], [18, 9, 18]);
  assert.ok(c.ink > a.ink);
});

test("Fine screen response, last active frequencies and old project markers", () => {
  for (const [height, last] of [
    [320, 48],
    [512, 77],
    [640, 96],
  ]) {
    const src = flat(40, height, 148);
    for (const Shape of ["Line", "Round"]) {
      const screen = (Frequency, Ragged) =>
        layer(60, { ...key, Frequency, Ragged, Shape });
      const fine = screen(last + 1, 0),
        rough = screen(last + 1, 1);
      assert.equal(rough.operatorVersion, 5);
      assert.deepEqual(run(src, fine), run(src, rough));
      assert.notDeepEqual(run(src, screen(last, 0)), run(src, screen(last, 1)));
      const prior = layer(60, rough.params, { operatorVersion: 4 });
      assert.deepEqual(reopen(graph([prior])).layers[0], prior);
      assert.equal(resetOperator(structuredClone(prior)).operatorVersion, 5);
      assert.ok(!operatorFlags(prior).projectedRank);
      assert.notDeepEqual(run(src, prior), run(src, rough));
      assert.deepEqual(
        run(src, screen(last, 1)),
        run(src, { ...screen(last, 1), operatorVersion: 4 }),
      );
    }
  }
  const src = fixture(96, 71, 2);
  for (const extra of [{ C: true }, { Shape: "Square" }]) {
    const l = layer(60, { ...key, ...extra });
    assert.ok(!operatorFlags(l)?.projectedRank);
    assert.deepEqual(run(src, l), run(src, { ...l, operatorVersion: 4 }));
  }
});

test("Grid Edges reads magnitude before interpolation at one fifth of tile size", () => {
  const p = {
    UVx: 0.2,
    UVy: 0,
    StretchX: 1,
    StretchY: 1,
    Rotate: 0,
    Stroke: 0,
    MarkerSize: 0,
    Variation: 1,
    TileNoise: 0,
    TransformSource: "Edges",
  };
  for (const size of [40, 20]) {
    const src = flat(4 * size, 4 * size, 0),
      l = layer(35, { ...p, Density: 4 });
    assert.equal(reopen(graph([l])).layers[0].params.TransformSource, "Edges");
    assert.ok(!inactive(35, "TileNoise", l.params));
    assert.ok(inactive(35, "TileNoiseSize", l.params));
    // For a single repeating column at x=12 (or 6) only one of
    // four samples responds. At 40px the x=15 tap straddles two pixels.
    const line = size * 0.3;
    for (let i = 0; i < src.data.length; i += 4)
      if ((i / 4) % size === line) src.data.fill(96, i, i + 3);
    const d = run(src, l),
      signal = size === 40 ? 12 : 24;
    const source = line + size,
      probe = source - size * 0.2 + size;
    const frac = (size * 0.2 * 2 * signal) / 255;
    assert.equal(d[4 * probe], Math.round(96 * (1 - frac)));
    assert.equal(d[4 * (probe + 1)], Math.round(96 * frac));
  }
});

test("Adaptive v8 resolves opaque half codes before splitting and isolates cached v7", () => {
  const src = flat(128, 64, 0);
  for (let i = 0; i < src.data.length; i += 4) {
    const n = (i / 4) % 2;
    src.data.set([64 + n, 127 + n, 188 + n], i);
  }
  const op = layer(30, {
    Palette: "Adaptive",
    Colors: 2,
    Distance: "Perceptual",
  });
  const old = { ...op, operatorVersion: 7 };
  const colors = (l) =>
    resolvePalette({ ...l.params, ...operatorFlags(l) }, src.data, 128, 64)
      .palette;
  assert.deepEqual(colors(op), [
    [65, 128, 188],
    [65, 128, 188],
  ]);
  assert.deepEqual(colors(old), [
    [65, 128, 189],
    [65, 128, 189],
  ]);
  assert.equal(reopen(graph([old])).layers[0].operatorVersion, 7);
  assert.equal(resetOperator(structuredClone(old)).operatorVersion, 8);
  const cache = new PrefixCache();
  for (const l of [old, op, old])
    assert.deepEqual(run(src, l, cache), run(src, l));
  assert.notDeepEqual(run(src, op), run(src, old));
  for (let i = 3; i < src.data.length; i += 4) src.data[i] = 127;
  assert.deepEqual(colors(op), colors(old));
  assert.ok(!operatorFlags(layer(30, { Palette: "Custom" })).centeredTies);
});
