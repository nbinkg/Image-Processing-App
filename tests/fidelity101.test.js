import test from "node:test";
import assert from "node:assert/strict";
import { graph, layer, group, pack, unpack } from "../app/src/graph.js";
import { render } from "../app/src/render.js";
import { blur } from "../app/src/blur.js";
import { adaptivePalette } from "../app/src/draw.js";
import { PrefixCache } from "../app/src/accelerate.js";
const gray = (v) => [v, v, v, 255];
const image = (width, height, fn) => {
  const data = new Uint8ClampedArray(4 * width * height);
  for (let i = 0; i < width * height; i++)
    data.set(fn(i % width, Math.floor(i / width)), 4 * i);
  return { width, height, data };
};
const solid = (v) => image(8, 8, () => gray(v));
const run = (src, l, ctx) => render(src, graph([l]), null, {}, null, ctx).data;
const adaptive = {
  Colors: 2,
  Scale: 1,
  Strength: 0,
  Gamma: 1,
  Distance: "RGB",
};
const star = { Rays: 6, SampleDensity: 2, HighlightBoost: 1, Colorize: false };
const soft = {
  Knee: 0,
  Threshold: 160,
  Boost: 1,
  Tonemapper: "Soft shoulder",
  BackgroundGain: 1,
};

test("Adaptive uses population ratios, including alpha, repeated rows and traversal order", () => {
  const triplet = (x) => gray([0, 128, 255][x]);
  for (const n of [1, 2, 3, 8]) {
    const src = image(3, n, triplet);
    assert.deepEqual(adaptivePalette(src.data, 2), [
      [64, 64, 64],
      [255, 255, 255],
    ]);
    const ctx = { palettes: {} };
    const d = run(src, layer(30, adaptive, { uid: "d" }), ctx);
    assert.deepEqual(ctx.palettes.d, ["#404040", "#ffffff"]);
    for (let y = 0; y < n; y++)
      assert.deepEqual(
        [...d.slice(12 * y, 12 * y + 12)],
        [...gray(64), ...gray(64), ...gray(255)],
      );
    const mixed = (x) => [
      x * 5,
      (x * x) % 256,
      255 - x * 3,
      [0, 1, 2, 137, 255][x % 5],
    ];
    for (const count of [2, 4, 18])
      assert.deepEqual(
        adaptivePalette(image(48, n, (x) => mixed(47 - x)).data, count),
        adaptivePalette(image(48, 1, mixed).data, count),
      );
    assert.deepEqual(
      adaptivePalette(
        image(
          4,
          n,
          (x) =>
            [gray(0), [3, 9, 18, 1], [40, 5, 255, 2], [255, 255, 255, 0]][x],
        ).data,
        4,
      ),
      [
        [0, 0, 0],
        [40, 5, 255],
      ],
    );
  }
});
test("Adaptive switches to compact only on distinct visible colour 65537", () => {
  const pixel = (i) => {
    const c = (i * 158927) & 0xffffff;
    return [c >> 16, (c >> 8) & 255, c & 255, i % 7 === 1 ? 127 : 255];
  };
  for (const n of [65535, 65536, 65537]) {
    const a = image(n, 1, pixel).data;
    const b = image(n, 2, (x) => pixel(n - x - 1)).data;
    const count = n === 65535 ? 2 : n === 65536 ? 4 : 18;
    const expected = adaptivePalette(a, count);
    assert.deepEqual(adaptivePalette(b, count), expected);
    const compact = adaptivePalette(a, count, false, true);
    if (n === 65537) assert.deepEqual(expected, compact);
    else assert.notDeepEqual(expected, compact);
  }
});
test("Star Glow never inverts positive light, even before byte conversion", () => {
  const ramp = image(256, 1, (x) => gray(x));
  for (const [Rays, SampleDensity, HighlightBoost] of [
    [6, 2, 1],
    [1, 2, 1],
    [12, 2, 1],
    [6, 8, 0],
    [12, 60, 1],
  ]) {
    const src = Float64Array.from(ramp.data);
    let last = src;
    for (const Intensity of [0, 0.01, 1, 2, 3, 4, 5, 6]) {
      const params = layer(23, {
        Rays,
        SampleDensity,
        HighlightBoost,
        Colorize: false,
        Intensity,
      }).params;
      const out = blur(23, src, 256, 1, params);
      for (let i = 0; i < out.length; i++) {
        assert.ok(
          Number.isFinite(out[i]) &&
            out[i] <= 255 + 1e-10 &&
            out[i] >= last[i] - 1e-10,
        );
        if (i % 4 === 3) assert.equal(out[i], 255);
      }
      last = out;
    }
  }
  for (const v of [240, 254, 255])
    for (const Intensity of [3, 4, 5, 6])
      assert.equal(run(solid(v), layer(23, { ...star, Intensity }))[0], 255);
  const impulse = image(21, 5, (x, y) =>
    x === 10 && y === 2 ? [255, 110, 60, 255] : [2, 4, 6, 127],
  );
  const out = run(
    impulse,
    layer(23, {
      ...star,
      Intensity: 6,
      Length: 6,
      Angle: 0,
      Colorize: true,
      Tint: "#ff0000",
      EndTint: "#ff0000",
      Threshold: 1,
    }),
  );
  assert.ok(out.some((v, i) => i % 4 === 0 && v > impulse.data[i]));
  for (let i = 0; i < out.length; i++)
    if (i % 4) assert.equal(out[i], impulse.data[i]);
});
test("Bloom shoulder applies only to positive headroom above max(background,192)", () => {
  const ramp = image(256, 1, (x) => gray(x));
  for (const Composite of ["Screen", "Add", "Lighten"]) {
    let last = ramp.data;
    for (const Intensity of [0, 1e-7, 0.001, 0.01, 0.02, 0.1, 1]) {
      const out = run(ramp, layer(24, { ...soft, Composite, Intensity }));
      if (Intensity <= 0.001) assert.deepEqual(out, ramp.data);
      assert.ok(out.every((v, i) => v >= last[i]));
      last = out;
    }
    assert.equal(
      run(
        solid(250),
        layer(24, { ...soft, Composite, Intensity: 0, BackgroundGain: 0.8 }),
      )[0],
      200,
    );
  }
  assert.deepEqual(
    [0, 0.01, 0.02, 0.1, 1].map(
      (Intensity) => run(solid(250), layer(24, { ...soft, Intensity }))[0],
    ),
    [250, 250, 250, 250, 253],
  );
});
test("Graph 11 old and revised siblings coexist, reopen and cannot alias in cache", () => {
  for (const [id, src, p, old, now] of [
    [23, solid(254), { ...star, Intensity: 4 }, 0, 255],
    [24, solid(250), { ...soft, Intensity: 0.01 }, 230, 250],
    [30, image(3, 2, (x) => gray([0, 128, 255][x])), adaptive, 43, 64],
  ]) {
    const revised = layer(id, p),
      prior = structuredClone(revised);
    delete prior.operatorVersion;
    const cache = new PrefixCache();
    for (const source of [undefined, { name: "test.png" }]) {
      const file = JSON.parse(
        JSON.stringify(pack(graph([group("mixed", [prior, revised])]), source)),
      );
      const { g } = unpack(file);
      assert.deepEqual(pack(g, source), file);
      const [a, b] = g.layers[0].layers;
      assert.equal(run(src, a, { cache })[0], old);
      assert.equal(run(src, b, { cache })[0], now);
      assert.equal(run(src, a, { cache })[0], old);
      b.operatorVersion = 42;
      assert.throws(() => unpack(pack(g)));
    }
  }
});
test("Crystal progress comes from rendered rows in groups, never from bypass or cache hits", () => {
  const src = image(101, 97, (x, y) => [x, y, 220, x % 3 ? 255 : 80]);
  const node = group("glass", [
    layer(42, { Stone: "Ball", Quality: 32, Clarity: 0.2, Scale: 3 }),
  ]);
  const events = [],
    ctx = {
      cache: new PrefixCache(),
      progress: (...args) => events.push(args),
    };
  const expected = run(src, node);
  assert.deepEqual(run(src, node, ctx), expected);
  assert.deepEqual(
    events,
    [0, 32, 64, 96].map((y) => [y, 97, 42]),
  );
  events.length = 0;
  assert.deepEqual(run(src, node, ctx), expected);
  node.enabled = false;
  assert.deepEqual(run(src, node, ctx), src.data);
  assert.deepEqual(events, []);
});
