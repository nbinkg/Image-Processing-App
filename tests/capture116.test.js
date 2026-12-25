import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { encode } from "fast-png";
import {
  schemaDelta,
  pairwise,
  referenceIndex,
} from "../scripts/capture/profiler.js";
import { reuseReference } from "../scripts/capture/capture.js";
import { accept } from "../scripts/capture/series.js";
import { digest, sha } from "../scripts/capture/paper.js";
import { screens, printSampler, extraScreens } from "../app/src/dither.js";
import { specs } from "../app/src/spec.js";
import { graph, layer } from "../app/src/graph.js";
import { render } from "../app/src/render.js";
import { reopen } from "./operators/contract.js";
test("CAP116 bounded DOE covers every pair and reports a partial budget", () => {
  const grid = {
    colors: [4, 18],
    pattern: [0, 3, 21],
    strength: [1, 2],
    step: [1, 3],
  };
  const { missing, rows } = pairwise(grid);
  assert.equal(missing, 0);
  assert(rows.length < 24);
  for (const [x, xs] of Object.entries(grid))
    for (const [y, ys] of Object.entries(grid))
      if (x !== y)
        for (const a of xs)
          for (const b of ys)
            assert(rows.some((r) => r[x] === a && r[y] === b));
  assert(pairwise(grid, 2).missing > 0);
  assert.throws(() => pairwise({ x: Array(257).fill(1) }), /BLOCKED_DESIGN/);
});
test("CAP116 conditional schema identifies instance, disabled and visibility, ignores values", () => {
  const c = (label, value, disabled = false) => ({
    label,
    inputs: [{ value, disabled, type: "number" }],
  });
  assert.deepEqual(
    schemaDelta(
      [c("x", 1), c("x", 2), c("y", 3)],
      [c("x", 3), c("x", 2, true), c("z", 3)],
    ),
    { shown: ["z#1"], hidden: ["y#1"], changed: ["x#2"] },
  );
});
test("CAP116 reuse requires verified input, readback, ROI, fresh receipt and unambiguous output", (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "raster116-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const bytes = Buffer.from(
    encode({ width: 2, height: 2, data: new Uint8Array(16).fill(255) }),
  );
  const readback = {
      canvas: 1,
      format: "PNG",
      maskCount: 0,
      controls: [],
      layerState: [],
    },
    state = digest(readback);
  const pending = {
    key: "new",
    id: "new",
    status: "PENDING",
    attempts: [],
    profile: {},
    expectedState: state,
    readback,
    target: {},
    size: { width: 2, height: 2, excludedXYXY: [0, 1, 2, 2] },
    input: {
      file: "raster-chart-512.png",
      sha256: sha(bytes),
      width: 2,
      height: 2,
      crop: "full",
    },
  };
  const old = {
    ...pending,
    id: "old",
    key: "old",
    status: "COMPLETE",
    attempts: [
      {
        stem: "raster-chart-512",
        file: "raster-chart-512-effectapp.png",
        fileSHA: sha(bytes),
        started: new Date(0).toISOString(),
        receipt: { created: 1, modified: 1, inode: 1, bytes: bytes.length },
        state,
        afterState: state,
        before: [],
      },
    ],
  };
  old.output = accept(old, bytes, []);
  const file = path.join(root, old.output.file);
  fs.writeFileSync(file, bytes);
  const index = referenceIndex([{ root, data: { cases: [old] } }]);
  function run(row, idx = index) {
    return reuseReference(idx, row, {}, root, (_root, _data, r, b) => {
      r.output = accept(r, b, []);
      r.status = "COMPLETE";
    });
  }
  const copy = structuredClone(pending);
  assert(run(copy));
  assert.equal(copy.reusedFrom.key, "old");
  assert.equal(copy.output.rgba, old.output.rgba);
  for (const patch of [
    { repeatOf: "old" },
    { attempts: [{}] },
    { input: { ...pending.input, sha256: "changed" } },
    { readback: { ...readback, seed: 7 } },
    { size: { ...pending.size, excludedXYXY: [] } },
  ])
    assert(!run({ ...pending, ...patch }));
  const ambiguous = referenceIndex([
    {
      root,
      data: {
        cases: [old, { ...old, output: { ...old.output, rgba: "conflict" } }],
      },
    },
  ]);
  assert(!run({ ...pending }, ambiguous));
  fs.appendFileSync(file, "x");
  assert.throws(() => run({ ...pending }), /BLOCKED_NATIVE_HASH/);
});
test("CAP116 thresholds are bounded and distinct, serialized legacy patterns stay independent", () => {
  const options = specs[30].controls.Pattern.options;
  assert.equal(new Set(options).size, options.length);
  assert.equal(Object.keys(screens).length, 23);
  assert.equal(screens[2], "XOR 256");
  const tiles = new Set(),
    outputs = new Set();
  const src = {
    width: 129,
    height: 65,
    data: new Uint8ClampedArray(129 * 65 * 4),
  };
  for (let i = 0; i < src.data.length; i += 4) {
    const g = 102 + (Math.floor(i / 516) % 52);
    src.data.set([g, g, g, 255], i);
  }
  for (const Pattern of [
    ...Object.values(extraScreens),
    "Oblique",
    "Staggered dots",
  ]) {
    assert(options.includes(Pattern));
    const sample = printSampler(Pattern);
    if (sample) {
      const tile = Array.from({ length: 256 }, (_, i) =>
        sample(i % 16, i >> 4),
      );
      assert(tile.every((v) => v >= 0 && v <= 1));
      tiles.add(digest(tile));
    }
    const g = graph([
      layer(30, {
        Pattern,
        Palette: "Monochrome",
        Colors: 2,
        Strength: 2,
        Scale: 1,
        Gamma: 1,
        Distance: "Perceptual",
      }),
    ]);
    const data = render(src, g).data;
    assert.deepEqual(render(src, reopen(g)).data, data);
    outputs.add(sha(data));
  }
  assert.equal(tiles.size, 18);
  assert.equal(outputs.size, 20);
  const p = printSampler(screens[3]);
  assert.equal(p(1, 0), 119 / 255);
  assert.equal(p(0, 1), 43 / 255);
  assert.equal(p(0, 256), p(0, 0));
  const q = printSampler(screens[21]);
  assert(q(1, 1) < q(0, 0));
  assert(q(5, 1) > q(4, 0));
  assert.equal(q(2, 1), q(10, 9));
});
