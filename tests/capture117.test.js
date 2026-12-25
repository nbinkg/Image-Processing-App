import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { decode } from "fast-png";
import { fixture } from "../scripts/capture/fixtures117.js";
import {
  cachedFrame,
  rankCandidates,
  outcome,
} from "../scripts/capture/evaluate.js";
import {
  layer,
  graph,
  pack,
  unpack,
  resetOperator,
  operatorFlags,
} from "../app/src/graph.js";
import { render } from "../app/src/render.js";
import {
  sampledPalette,
  calibratedSampler,
  printSampler,
  screens,
} from "../app/src/dither.js";
const run = (src, p, v = 5) =>
  render(src, graph([layer(30, p, { uid: "d", operatorVersion: v })]));
test("CAP117 controlled populations, layout, size and multiplicity from UI measurements", () => {
  const sw = (name, n, k) =>
    sampledPalette(decode(fixture(name, n)).data, n, n, k);
  const expected = [
    [0, 0, 0],
    [153, 6, 6],
    [19, 185, 135],
    [173, 97, 114],
  ];
  for (const n of [128, 512]) assert.deepEqual(sw("colors", n, 4), expected);
  assert.deepEqual(sw("columns", 128, 4), expected);
  assert.deepEqual(sw("permute", 128, 2), [
    [27, 68, 47],
    [145, 77, 81],
  ]);
  assert.deepEqual(
    sw("sparse", 256, 4),
    [0, 0, 32, 192].map((x) => [x, x, x]),
  );
  assert.deepEqual(
    sw("gray", 64, 8),
    Array.from({ length: 8 }, (_, i) => Array(3).fill(14 + 32 * i)),
  );
  assert.equal(sw("colors", 128, 18).length, 18);
});
test("CAP117 2,4,8 pitch use central RGBA, clip terminal cells, clear hidden colors and preserve old markers", () => {
  const s = decode(fixture("alpha", 319, 161));
  const src = { ...s, data: new Uint8ClampedArray(s.data) };
  for (const Scale of [2, 4, 8]) {
    const p = {
      Scale,
      Palette: "Monochrome",
      Colors: 2,
      Distance: "RGB",
      Strength: 0,
      Gamma: 1,
    };
    const old = run(src, p, 4).data,
      a = run(src, p).data;
    for (let y = 0; y < src.height; y++)
      for (let x = 0; x < src.width; x++) {
        const i = 4 * (x + y * 319),
          cx = x - (x % Scale) + Scale / 2 - 1,
          cy = y - (y % Scale) + Scale / 2 - 1;
        let sum = 0;
        for (let dy = 0; dy <= 1; dy++)
          for (let dx = 0; dx <= 1; dx++)
            sum +=
              src.data[
                4 * (Math.min(318, cx + dx) + 319 * Math.min(160, cy + dy)) + 3
              ];
        assert(Math.abs(a[i + 3] - sum / 4) <= 0.5);
        assert.equal(old[i + 3], src.data[i + 3]);
      }
    const flipped = src.data.slice();
    for (let i = 0; i < flipped.length; i += 4)
      if (!flipped[i + 3]) flipped[i] ^= 255;
    assert.deepEqual(run({ ...src, data: flipped }, p).data, a);
  }
  const legacy = layer(30, {}, { operatorVersion: 4 });
  const reopen = unpack(pack(graph([legacy]))).g.layers[0];
  assert.deepEqual(operatorFlags(reopen), { dither4: true });
  assert.equal(operatorFlags(resetOperator(reopen)).dither5, true);
  const patch = {
    width: 2,
    height: 2,
    data: Uint8ClampedArray.from([
      255, 255, 255, 255, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
    ]),
  };
  assert.deepEqual(
    [
      ...run(patch, {
        Scale: 2,
        Palette: "Monochrome",
        Colors: 2,
        Gamma: 1,
        Strength: 0,
        Distance: "RGB",
      }).data.slice(0, 4),
    ],
    [0, 0, 0, 64],
  );
});
test("CAP117 XOR inversion, double period and distinct dual-polarity crossings", () => {
  const f = printSampler(screens[2]);
  for (let x = 0; x < 256; x++) {
    assert.equal(f(x, 7), f(x + 256, 7));
    assert.equal(f(x, 7), f(x + 128, 135));
    assert.equal(Math.round(Math.abs(f(x, 7) - f(x + 128, 7)) * 255), 128);
  }
  const g = calibratedSampler(screens[21]);
  assert.equal(
    new Set(Array.from({ length: 64 }, (_, i) => g(i % 8, i >> 3))).size,
    64,
  );
  assert(g(1, 1) < g(2, 1) && g(6, 2) > g(5, 2));
});
test("CAP117 cache separates graph, revision, dimensions, assets, engine and pixels. No holdout scoring", (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "cache117-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const source = decode(fixture("gray", 32)),
    base = { source, engine: "a", graph: graph([layer(30)]) };
  const call = (opts) =>
    cachedFrame(dir, opts, () => ({ frame: render(opts.source, opts.graph) }));
  const first = call(base);
  assert(!first.hit);
  assert(call(base).hit);
  for (const patch of [
    { engine: "b" },
    { graph: graph([layer(30, {}, { operatorVersion: 4 })]) },
    { graph: graph([layer(30, { Gamma: 1 })]) },
    { source: decode(fixture("alpha", 32)) },
    { source: { ...source, width: 64, height: 16 } },
    { assets: { x: source } },
    { assets: { x: decode(fixture("alpha", 32)) } },
  ])
    assert(!call({ ...base, ...patch }).hit);
  fs.appendFileSync(path.join(dir, first.meta.key + ".png"), "x");
  assert.throws(() => call(base), /BLOCKED_CACHE_HASH/);
  assert.throws(
    () => rankCandidates([1], [{ role: "holdout" }], () => 0),
    /BLOCKED_DESIGN/,
  );
  assert.equal(outcome(source, source, 32).block, 0);
});
