import test from "node:test";
import assert from "node:assert/strict";
import { inputs, reopen, fixture } from "./operators/contract.js";
import {
  layer,
  graph,
  resetOperator,
  operatorFlags,
} from "../app/src/graph.js";
import { catalog, resolveFactory } from "../app/src/recipes.js";
import { render } from "../app/src/render.js";
import { staticPalette } from "../app/src/draw.js";
import { namedInks, ditherStep } from "../app/src/dither.js";
import { specs } from "../app/src/spec.js";
import book from "../app/src/recipe-settings.json" with { type: "json" };
const solo = (l, src, extra = {}) =>
  render(src, graph([l]), null, {}, null, extra).data;
const mono = {
  Scale: 1,
  Strength: 0,
  Gamma: 1,
  Distance: "Perceptual",
  Palette: "Monochrome",
  Colors: 2,
};
test("CAP115 named palettes use prefix order. Freeze is lossless before/after reopen", () => {
  assert.equal(Object.keys(namedInks).length, 12);
  for (const Palette of Object.keys(namedInks)) {
    assert(specs[30].controls.Palette.options.includes(Palette));
    const all = namedInks[Palette].split(" ").map((c) => "#" + c);
    assert.equal(all.length, 18);
    for (const Colors of [2, 4, 18]) {
      const node = layer(30, { Palette, Colors }, { uid: "d" }),
        palettes = {};
      const data = solo(node, inputs[0], { palettes });
      assert.deepEqual(palettes.d, all.slice(0, Colors));
      assert.deepEqual(
        staticPalette({ ...node.params, ...operatorFlags(node) }),
        palettes.d,
      );
      const copy = layer(30, {
        ...node.params,
        Palette: "Custom",
        Swatches: palettes.d,
      });
      assert.deepEqual(solo(reopen(graph([copy])).layers[0], inputs[0]), data);
    }
  }
  assert.deepEqual(
    staticPalette({
      ...layer(30, { Colors: 4, Palette: "Primaries" }).params,
      dither4: true,
    }),
    ["#000000", "#ffffff", "#c40000", "#000075"],
  );
});
test("CAP115 pixelStep units, centered taps, independent alpha, zero-coverage RGB and Invert", () => {
  assert.deepEqual(
    [1, 2, 3, 4].map((Scale) => ditherStep({ Scale }).Scale),
    [1, 2, 4, 8],
  );
  const src = fixture(9, 4, 0),
    read = (l) => [...solo(l, src)];
  for (let i = 0; i < 36; i++) {
    const x = i % 9,
      y = Math.floor(i / 9),
      v = (y === 1 || y === 2) && (x === 1 || x === 2) ? 255 : 0;
    src.data.set([v, v, v, x === 2 ? 127 : 255], i * 4);
  }
  const l = layer(30, { ...mono, Scale: 4 }, { operatorVersion: 4 }),
    out = read(l);
  for (let i = 0; i < 36; i++) {
    assert.equal(out[i * 4], i % 9 < 4 ? 255 : 0);
    assert.equal(out[i * 4 + 3], src.data[i * 4 + 3]);
  }
  assert.equal(read({ ...l, operatorVersion: 3 })[0], 0);
  assert.equal(read(layer(30, { ...l.params, Invert: true }))[0], 0);
  src.data[4 * (9 + 1) + 3] = 0;
  const first = read(l);
  src.data.fill(0, 40, 43);
  assert.deepEqual(read(l), first);
});
test("CAP115 Bayer4 ramp boundary, strength and gamma, encoded RGB vs weighted distance", () => {
  const src = fixture(4, 4, 0),
    node = layer(30, { ...mono, Pattern: "Bayer", Strength: 2 });
  src.data.fill(128);
  for (let i = 3; i < src.data.length; i += 4) src.data[i] = 255;
  const red = (l) => [...solo(l, src)].filter((_, i) => i % 4 === 0);
  assert.deepEqual(
    red(node),
    Array.from({ length: 16 }, (_, i) => (((i >> 2) + i) % 2 ? 255 : 0)),
  );
  for (let i = 0; i < 16; i++) src.data.set([100, 100, 100, 255], 4 * i);
  assert(red(node).every((v) => v === 0));
  node.params.Gamma = 2;
  assert(red(node).every((v) => v === 255));
  src.data.set([0, 230, 0, 255]);
  assert.equal(red(layer(30, mono))[0], 255);
  assert.equal(red(layer(30, { ...mono, Distance: "RGB" }))[0], 0);
});
test("CAP115 shared revision / Add / Reset / all actual factory consumers including bypass", () => {
  const consumers = catalog.filter((r) =>
    r.node.layers.some((l) => l.id === 30),
  );
  assert.equal(consumers.length, 16);
  let mapped = 0,
    total = 0;
  for (const { node, ref } of consumers)
    for (const l of node.layers.filter((n) => n.id === 30)) {
      total++;
      assert.equal(l.operatorVersion, l.archived ? 5 : 7);
      const s = book.presets[ref].slots[l.slot];
      if (s.observed) {
        mapped++;
        assert.equal(l.params.Scale, [0, 1, 2, 4, 8][s.params.Scale]);
        assert.equal(
          l.params.Distance,
          ["RGB", "Perceptual", "OKLab"][s.observed.distance],
        );
        assert.equal(
          l.params.Pattern,
          {
            0: "Random",
            1: "Bayer 16",
            3: "Oblique 256",
            5: "Bayer",
            6: "Bayer 8",
            17: "Checker",
            21: "Clustered print",
          }[s.observed.pattern],
        );
      }
      const a = l.archived ? layer(30, {}, { archived: true }) : resolveFactory("effect:dither").node,
        b = resetOperator(layer(30, {}, { operatorVersion: 3, ...(l.archived && { archived: true }) }));
      assert.deepEqual(a, b);
      assert.equal(a.params.Pattern, "Random");
      a.params = b.params = l.params;
      const isolated = {
        ...l,
        enabled: true,
        masks: [],
        opacity: 1,
        blend: "Normal",
      };
      for (const x of inputs) {
        const expected = solo(isolated, x);
        assert.deepEqual(solo(a, x), expected);
        assert.deepEqual(solo(b, x), expected);
      }
    }
  assert.deepEqual([total, mapped], [17, 16]);
});

test("CAP115 Adaptive exact and compact keep population ratios and hidden RGB independent of traversal", () => {
  for (const n of [65536, 65537]) {
    const src = fixture(256, 257, 0);
    for (let i = 0; i < src.width * src.height; i++) {
      const c = (i * 158927) & 0xffffff;
      src.data.set(
        [
          c >> 16,
          (c >> 8) & 255,
          c & 255,
          i >= n ? 0 : i % 7 === 1 ? 127 : 255,
        ],
        4 * i,
      );
    }
    const double = fixture(256, 514, 0);
    for (let j = 0; j < double.data.length; j += 4) {
      const k = src.data.length - 4 - (j % src.data.length);
      double.data.set(src.data.subarray(k, k + 4), j);
      if (!double.data[j + 3]) double.data[j] ^= 255;
    }
    const palette = (x) => {
      const palettes = {};
      solo(layer(30, { Colors: 4 }, { uid: "d", operatorVersion: 4 }), x, {
        palettes,
      });
      return palettes.d;
    };
    assert.deepEqual(palette(src), palette(double));
  }
});
