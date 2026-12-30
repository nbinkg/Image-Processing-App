import test from "node:test";
import assert from "node:assert/strict";
import {
  graph,
  layer,
  group,
  mask,
  modes,
  unpack,
  pack,
} from "../app/src/graph.js";
import { render, blend, coverage } from "../app/src/render.js";
import { specs, inactive } from "../app/src/spec.js";
import { createCanvas } from "@napi-rs/canvas";
globalThis.OffscreenCanvas = createCanvas;
const src = (f, w = 32, h = 16) => ({
  width: w,
  height: h,
  data: Uint8ClampedArray.from(
    Array.from({ length: w * h }, (_, i) => f(i % w, Math.floor(i / w))).flat(),
  ),
});
const checker = src((x, y) => [
  (x * 71 + y) % 256,
  y * 15,
  86,
  x % 5 ? 255 : 85,
]);
const fx = (a, id, p = {}, wrap = {}) =>
  render(a, graph([layer(id, p, wrap)])).data;
test("mask previews and group Range ignore transparent RGB", () => {
  for (const type of ["Range", "Color"])
    for (const outer of [true, false]) {
      const l = layer(35),
        n = outer ? group("group", [l]) : l;
      n.masks = [
        mask(type, { color: "#ffffff" }),
        mask("Shape", { operation: "Intersect" }),
      ];
      const out = (c) =>
        render(
          src((x, y) => [c, c, c, 0]),
          graph([n]),
          "0",
        ).data;
      assert.deepEqual(out(0), out(255));
    }
});
// CAP177 changed current Oklab Strength to a linear-light interpolation
// of the bounded endpoint. V6 saved graphs still interpolate sRGB bytes.
test("grade strength mixes global and zonal response", () => {
  const linear = (code) => {
    const v = code / 255;
    // Evaluate the toe directly in byte units to preserve half-byte ties.
    return v <= 0.04045 ? code / 3294.6 : ((v + 0.055) / 1.055) ** 2.4;
  };
  const srgb = (v) =>
    255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055);
  for (const p of [
    { Exposure: 1 },
    { Saturation: 0 },
    { Shadows: "#ff0000" },
    ...["Blacks", "Shadows", "Mids", "Highlights", "Specular"].map((k) => ({
      [k + "EV"]: 1,
    })),
  ]) {
    let [a, b, c] = [0, 0.5, 1].map((Strength) =>
      fx(checker, 0, { ...p, Strength }, { operatorVersion: undefined }),
    );
    assert.deepEqual(a, checker.data);
    assert.ok(b.every((v, i) => Math.abs(v - (a[i] + c[i]) / 2) <= 0.51));
    for (const wrapper of [{ operatorVersion: 3 }, {}]) {
      const [src, half, end] = [0, 0.5, 1].map((Strength) =>
        fx(checker, 0, { ...p, Strength }, wrapper),
      );
      assert.deepEqual(src, checker.data);
      const expected = src.map((v, i) =>
        i % 4 === 3 ? v : srgb(linear(v) + (linear(end[i]) - linear(v)) / 2),
      );
      assert.deepEqual(half, expected);
    }
  }
});
test("Gradient map chromatic midpoint and achromatic path", () => {
  const ramp = src((x) => [x, x, x, 255], 256, 1);
  const at = (a, b) =>
    fx(ramp, 11, {
      Stops: [
        { color: a, at: 0, mid: 0.5, mode: "Linear" },
        { color: b, at: 1, mid: 0.5, mode: "Linear" },
      ],
    });
  let c = at("#ff0000", "#00ff00"),
    q = at("#000000", "#ffffff");
  assert.ok(c[512] > 180 && c[513] > 140);
  for (const i of [64, 128, 192]) {
    assert.equal(q[i * 4], q[i * 4 + 1]);
    assert.ok(
      Math.abs(q[i * 4] - 255 * (1.055 * (i / 255) ** 1.25 - 0.055)) < 2,
    );
  }
});
test("overlay blends leave non-glyph pixels unchanged", () => {
  for (const blend of ["Multiply", "Difference", "Screen", "Hard Mix"]) {
    assert.deepEqual(fx(checker, 73, { Text: "" }, { blend }), checker.data);
    assert.deepEqual(
      fx(checker, 74, { Key: "#ffffff", Tolerance: 0 }, { blend }),
      checker.data,
    );
  }
});
test("blend list covers all modes and clipping", () => {
  assert.ok(modes.includes("Hard Mix"));
  assert.equal(blend(100, 100, "Linear Burn"), 0);
  assert.equal(blend(12, 0, "Divide"), 255);
});
test("narrow DOF ring changes far impulse", () => {
  let a = src((x, y) => [x === 3 && y === 16 ? 255 : 0, 0, 0, 255], 64, 32);
  for (let Catadioptric of [0.94, 0.95])
    assert.ok(
      fx(a, 66, { Strength: 4, Blades: 6, Catadioptric }, {operatorVersion:undefined})[4 * (3 + 16 * 64)] <
        240,
    );
});
test("MacPaint Ink contour follows quantization", () => {
  const a = src((x) =>
    Array(3)
      .fill(x < 16 ? 0 : 255)
      .concat(255),
  );
  const p = { Patterns: [37], Scale: 1, Edges: "Ink" };
  assert.equal(fx(a, 27, p)[15 * 4], 0);
  assert.equal(fx(a, 27, p)[14 * 4], 255);
});
test("Pixel sort and Grid Split gates track kernel", () => {
  for (const [id, key, p] of [
    [34, "Seed", { ColorMode: "Random" }],
    [34, "ColorBands", { ColorMode: "Rainbow" }],
    [35, "Background", { Hidden: 0, HideInvert: true }],
  ]) {
    assert.ok(!inactive(id, key, layer(id, p).params));
  }
});
test("Dither 18 swatches, strength and gamma 4 roundtrip", () => {
  const Swatches = Array.from(
    { length: 18 },
    (_, i) => "#" + (i * 15).toString(16).padStart(2, "0").repeat(3),
  );
  let g = graph([
    layer(30, { Palette: "Custom", Swatches, Colors: 18, Gamma: 4 }),
  ]);
  assert.deepEqual(unpack(pack(g)).g, g);
  const data = (p) => fx(checker, 30, { Strength: 0, Pattern: p });
  assert.deepEqual(data("XOR"), data("Fishnet"));
});
import { PrefixCache } from "../app/src/accelerate.js";
import { recipes } from "../app/src/recipes.js";
test("prefix cache reuse and invalidation", () => {
  const cache = new PrefixCache(128 * 1024),
    g = graph([structuredClone(recipes[0].node)]);
  const run = (src = checker, assets = {}) => {
    const profile = [];
    const a = render(src, g, null, assets, null, { cache, profile });
    assert.deepEqual(a.data, render(src, g, null, assets).data);
    assert.ok(cache.bytes <= cache.limit);
    return profile.filter((t) => !t.hit).map((t) => t.id);
  };
  run();
  let stack = g.layers[0].layers;
  stack[3].params.Stroke = 10;
  assert.deepEqual(run(), [35]);
  stack[2].params.Gain = 0.14;
  assert.deepEqual(run(), [60, 35]);
  stack[1].masks.push(mask());
  assert.deepEqual(run(), [2, 60, 35]);
  stack.reverse();
  assert.ok(run().length);
  g.crop = [0, 0, 0.5, 1];
  assert.ok(run().length);
  assert.ok(run(structuredClone(checker)).length);
});
test("Combined ranges intersect with wraparound hue and shape is metric only on request", () => {
  const ranges = mask("Range", {
    channel: "Combined",
    lightLow: 0.35,
    lightHigh: 0.65,
    satLow: 0.6,
    hueLow: 0.9,
    hueHigh: 0.1,
  });
  for (const [rgb, expected] of [
    [[255, 0, 0], 1],
    [[0, 255, 0], 0],
    [[120, 120, 120], 0],
    [[55, 0, 0], 0],
  ])
    assert.equal(coverage([ranges], [...rgb, 255], 0, 1, 1), expected);
  for (const [w, h] of [
    [99, 51],
    [51, 99],
    [51, 51],
  ]) {
    const s = src(() => [250, 100, 10, 255], w, h),
      dot = mask("Shape", { geometry: "Circle", size: 0.3, feather: 0 });
    const img = render(
      s,
      graph([layer(3, { Exposure: -1 }, { masks: [dot] })]),
    );
    const n = (len, vertical) =>
      Array.from(
        { length: len },
        (_, i) =>
          img.data[4 * (vertical ? i * w + (w >> 1) : (h >> 1) * w + i)] < 200,
      ).filter(Boolean).length;
    assert.equal(n(w, false), n(h, true));
  }
});
test("Layer Mix gate uses image and scan separately; outer opacity is independent", () => {
  const black = src(() => [0, 0, 0, 255]),
    white = src(() => [255, 255, 255, 255]);
  const apply = (params, wrap = {}) =>
    render(
      black,
      graph([
        layer(75, { Source: "Scan", Scan: "texture", Mix: 1, ...params }, wrap),
      ]),
      null,
      { texture: white },
    ).data[0];
  assert.equal(apply({ Low: 0.5 }), 0);
  assert.equal(apply({ UnderLow: 0.5 }), 255);
  assert.equal(apply({ UnderHigh: 0.5 }), 0);
  assert.equal(apply({ UnderLow: 0.5 }, { opacity: 0.5 }), 128);
  assert.equal(apply({ InternalBlend: "Multiply" }), 0);
  assert.equal(apply({}, { blend: "Multiply" }), 0);
});
test("Three exact white islands yield two links and independent size cutoff; equal key with fixed size", () => {
  const islands = src(
    (x, y) =>
      Array(3)
        .fill(x % 24 < 10 && y >= 10 && y < 20 ? 255 : 0)
        .concat(255),
    72,
    32,
  );
  const p = {
    Tolerance: 0,
    Markers: false,
    Caption: false,
    Key: "#ffffff",
    LineColor: "#ff0000",
    LineWidth: 2,
  };
  const dots = fx(islands, 74, p),
    links = fx(islands, 74, { ...p, Connections: "Solid" });
  for (const x of [17, 41]) {
    const j = 4 * (15 * 72 + x);
    assert.equal(dots[j], 0);
    assert.equal(links[j], 255);
  }
  assert.deepEqual(fx(islands, 74, { ...p, Minimum: 117 }), islands.data);
  const cfg = {
    ColorKey: true,
    Key: "#ffffff",
    Tolerance: 0,
    SizeMode: "Fixed",
    Pitch: 6,
    Spread: 0,
  };
  assert.notDeepEqual(
    fx(islands, 43, cfg),
    fx(islands, 43, { ...cfg, Key: "#009966" }),
  );
  assert.notDeepEqual(
    fx(islands, 43, cfg),
    fx(islands, 43, { ...cfg, SizeMode: "Luminance" }),
  );
});
test("Prism modes respond to pose controls, with seed coupled to irregularity", () => {
  const scene = src((x, y) => [x * 2, y * 4, x ^ y, 255], 96, 64);
  for (const Stone of ["Strips", "Wedge"]) {
    const p = { Stone, Irregularity: 0.5 },
      a = fx(scene, 42, p);
    for (const [key, v] of Object.entries({
      Spin: 61,
      Seed: 404,
      Irregularity: 0.2,
      Roundness: 0.4,
      TiltX: 0.35,
      TiltY: 0.35,
      Scale: 1.7,
    }))
      assert.ok(
        fx(scene, 42, { ...p, [key]: v }).some((q, j) => q !== a[j]),
        Stone + " " + key,
      );
  }
});
test("Text footprint and Star Glow keep uncovered alpha", () => {
  const gray = src(() => [128, 128, 128, 255], 192, 64);
  for (const blend of ["Multiply", "Screen", "Difference"]) {
    const params = { Text: "X", Size: 22, Color: "#dd1612", Stroke: 0 },
      a = fx(gray, 73, params, { blend });
    assert.equal(a[0], 128);
    assert.ok(a.some((v, i) => v !== gray.data[i]));
  }
  const logo = src((x, y) => [255, 255, 255, x === 16 && y === 8 ? 255 : 0]);
  const glow = fx(logo, 23, { Threshold: 12 });
  assert.ok(glow.every((v, i) => i % 4 !== 3 || v === logo.data[i]));
});
