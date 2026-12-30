import test from "node:test";
import assert from "node:assert/strict";
import { graph, layer, unpack } from "../app/src/graph.js";
import { render, blend } from "../app/src/render.js";
import { flatten } from "../app/src/io.js";
import { inactive } from "../app/src/spec.js";
const img = (w, h, f) => ({
  width: w,
  height: h,
  data: new Uint8ClampedArray(
    Array.from({ length: w * h }, (_, i) => f(i % w, Math.floor(i / w))).flat(),
  ),
});
const run = (src, id, p, wrapper) => render(src, graph([layer(id, p, wrapper)])).data;
test("neutral HSV and exposure, hue wrap, primaries, CMY, ramp", () => {
  const a = img(256, 3, (x, y) =>
    y === 1
      ? [
          [255, 0, 0, 255],
          [0, 255, 0, 255],
          [0, 0, 255, 255],
          [0, 255, 255, 255],
          [255, 0, 255, 255],
          [255, 255, 0, 255],
        ][x % 6]
      : y
        ? [x, (x * 5) % 256, 197, 255]
        : [x, x, x, 255],
  );
  assert.deepEqual(run(a, 4, { Hue: 0, Saturation: 1 }), a.data);
  assert.deepEqual(run(a, 1, { Shift: 0, Light: 0, Saturation: 1 }), a.data);
  // Unmarked projects retain the original HSV primary rotation.
  const legacy = layer(4, { Hue: 120, Saturation: 1, PreserveLightness: false });
  delete legacy.operatorVersion;
  assert.deepEqual(
    [...render(a, graph([legacy])).data.slice(1024, 1028)],
    [0, 255, 0, 255],
  );
  assert.deepEqual(run(a, 3), a.data);
  assert.equal(layer(3).params.Exposure, 0);
});
test("hidden RGB does not tint visible edges, ink, paper or bypass", () => {
  let make = (c) =>
    img(35, 37, (x, y) =>
      x % 3 === 0 ? [c, c, c, 0] : [230, 241, 215, x % 3 === 1 ? 128 : 255],
    );
  let a = make(0),
    b = make(255);
  for (let [id, p] of [
    [13, { Mode: "Edge" }],
    [13, { Mode: "Contour" }],
    [55, { Opaque: true, Sheen: 1, InkTexture: 1 }],
    [55, { Opaque: false, Sheen: 1 }],
    [58, { Grain: 0 }],
  ]) {
    for (let color of ["#000000", "#ffffff"])
      assert.deepEqual(
        flatten(run(a, id, p), color),
        flatten(run(b, id, p), color),
      );
    assert.deepEqual(
      render(b, graph([layer(id, p, { enabled: false })])).data,
      b.data,
    );
  }
});
test("JPEG mismatch only with quantization damage, pinned elastic perimeter, Soft light", () => {
  let src = img(64, 64, (x, y) => [x * 4, y * 4, x + y, 255]);
  for (let Corruption of [0, 1])
    for (let QuantDamage of [0, 1]) {
      let f = (Mismatch) =>
        run(src, 36, { Compression: 0, Corruption, QuantDamage, Mismatch });
      assert.equal(
        Buffer.compare(Buffer.from(f(0)), Buffer.from(f(12))) !== 0,
        !!QuantDamage,
      );
    }
  let o = run(src, 46);
  for (let i = 0; i < 4096; i++)
    if (i < 64 || i >= 4032 || i % 64 === 0 || i % 64 === 63)
      assert.deepEqual(
        o.slice(i * 4, i * 4 + 4),
        src.data.slice(i * 4, i * 4 + 4),
      );
  assert.equal(Math.round(blend(64, 255, "Soft light")), 128);
});
// The unversioned screen uses short-side pitch and has no paper tooth.
test("Historical Halftone 256 phases, fixed K plate. Bound ink relative to the input mark only", () => {
  const areas = [];
  for (let y = 0; y < 16; y++)
    for (let x = 0; x < 16; x++) {
      const src = img(64, 64, (i, j) =>
        Math.abs(i - 23.5 - x) < 2 && Math.abs(j - 23.5 - y) < 2
          ? [0, 0, 0, 255]
          : [255, 255, 255, 255],
      );
      let d = run(src, 60, {
        Frequency: 4,
        Gain: 0,
        C: false,
        M: false,
        Y: false,
        KAngle: 0,
        KInk: "#000000",
        Paper: "#ffffff",
      }, { operatorVersion: undefined });
      areas.push(d.reduce((a, v, i) => a + (i % 4 === 0 ? 1 - v / 255 : 0), 0));
    }
  console.log("K phase sweep", Math.min(...areas), Math.max(...areas));
  assert.ok(areas.every((x) => x >= 8 && x <= 24));
});

import { shrink } from "../app/src/proxy.js";
import { binding } from "../app/src/commands.js";
import { recipes } from "../app/src/recipes.js";
import fs from "node:fs";
test("Draft integrates one-pixel stripes and ignores hidden channels in partial blocks", () => {
  for (let phase of [0, 1]) {
    let d = shrink(
      img(8, 4, (x) => [...Array(3).fill(((x + phase) % 2) * 255), 255]),
      4,
    );
    assert.deepEqual([...d.data], [128, 128, 128, 255, 128, 128, 128, 255]);
  }
  let d = shrink(
    img(3, 1, (x) => (x === 0 ? [255, 0, 255, 0] : [2, 34, 200, 255])),
    2,
  );
  assert.deepEqual([...d.data], [2, 34, 200, 128, 2, 34, 200, 255]);
});
test("Keyboard layout punctuation and IME guard", () => {
  for (let [key, id] of [
    ["{", "bottom"],
    ["}", "top"],
    ["+", "plus"],
  ])
    assert.equal(binding({ metaKey: true, key, shiftKey: true }).id, id);
  assert.equal(
    binding({ ctrlKey: true, key: "s", isComposing: true }),
    undefined,
  );
  assert.equal(binding({ metaKey: true, key: "s", keyCode: 229 }), undefined);
  assert.equal(binding({ ctrlKey: true, key: "s" }).id, "export");
});
test("V2 converts a copy, keeps saved exposure and does not resolve factory by name", () => {
  let data = JSON.parse(fs.readFileSync("samples/Echo-v2.project.json"));
  let before = structuredClone(data),
    { g } = unpack(data);
  assert.deepEqual(data, before);
  assert.equal(g.version, 11);
  assert.notDeepEqual(g.layers[0], recipes[5].node);
  let v2 = {
    kind: "preset",
    version: 2,
    renderer: "raster-2",
    layers: [layer(3)],
  };
  v2.layers[0].params = { Exposure: 0.55 };
  assert.deepEqual(unpack(v2).g.layers[0].params, {
    Exposure: 0.55,
    Gamma: 1,
    GamutMapping: 0,
    Reinhard: false,
    ShowClipping: false,
  });
});
test("Checkpoints and live UI order across 142 observed groups", () => {
  let rows = JSON.parse(fs.readFileSync("qa/v3/panels.json"));
  for (let r of recipes) {
    if (r.number === 142) continue;
    let a = rows[r.ref].ui.toReversed();
    assert.deepEqual(
      a.map((l) => l.id),
      r.node.layers.map((l) => l.id),
      r.name,
    );
    assert.deepEqual(
      a.map((l) => l.archived),
      r.node.layers.map((l) => !!l.archived),
      r.name,
    );
  }
  let [, , light, transfer] = recipes;
  assert.deepEqual(
    light.node.layers.map((l) => l.id),
    [40, 23, 68, 20, 18],
  );
  assert.ok(light.node.layers[3].enabled && light.node.layers[3].archived);
  assert.deepEqual(
    transfer.node.layers
      .filter((l) => l.id === 75)
      .map((l) => l.params.InternalBlend),
    ["Hard Light", "Normal"],
  );
});
test("Grid merge, Zoom Blur sampling and Pixel Sort cells alter different structures", () => {
  let src = img(96, 80, (x, y) => [
    (x * 59 + y) % 256,
    (y * 17 + x) % 256,
    x * 2,
    255,
  ]);
  for (let [id, a, b] of [
    [35, { MergeCutoff: 1, MergeDepth: 0 }, { MergeCutoff: 1, MergeDepth: 3 }],
    [70, { Samples: 1 }, { Samples: 9 }],
    [70, { Samples: 7, Box: true }, { Samples: 7, Box: false }],
    [34, { CellSize: 1 }, { CellSize: 4 }],
  ]) {
    let f = run(src, id, a),
      runOnce = run(src, id, b);
    assert.ok(f.some((v, i) => v !== runOnce[i]));
  }
});
