import test from "node:test";
import assert from "node:assert/strict";
import { graph, layer, pack, unpack } from "../app/src/graph.js";
import { render } from "../app/src/render.js";
import { PrefixCache } from "../app/src/accelerate.js";

function image(width, height, fn) {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) data.set(fn(x, y), 4 * (x + y * width));
  return { width, height, data };
}
const gray = (n, a = 255) => [n, n, n, a];
const pixel = (img, x, y = 0) =>
  Array.from(
    img.data.slice(4 * (x + y * img.width), 4 * (x + y * img.width + 1)),
  );
const run = (src, id, p, assets = {}) =>
  render(src, graph([layer(id, p)]), null, assets);
const ramp = image(256, 1, (x) => gray(x));
test("Motion Blur integrates a one-sided box in pixel units, clamps edges and normalizes covered color", () => {
  const p = { Angle: 0, Length: 16, Box: true, BothDirections: false };
  const impulse = image(48, 5, (x, y) => gray(x === 17 && y === 2 ? 255 : 0));
  const out = run(impulse, 68, p);
  for (let x = 0; x < 48; x++)
    assert.deepEqual(pixel(out, x, 2), gray(x >= 17 && x <= 33 ? 15 : 0));
  const grid = image(32, 32, (x, y) => [x * 6, y * 6, 90, 255]);
  assert.deepEqual(
    pixel(run(grid, 68, { ...p, Angle: 90 }), 20, 21),
    [120, 78, 90, 255],
  );
  assert.deepEqual(
    pixel(run(grid, 68, { ...p, Angle: -90 }), 20, 31),
    [120, 186, 90, 255],
  );
  assert.deepEqual(
    pixel(run(grid, 68, { ...p, Length: 1 }), 8, 4),
    [45, 24, 90, 255],
  );
  assert.deepEqual(
    pixel(run(grid, 68, { ...p, BothDirections: true }), 16, 12),
    pixel(grid, 16, 12),
  );
  const alpha = image(32, 1, (x) =>
    x === 10 ? [245, 30, 10, 255] : [0, 0, 255, 0],
  );
  assert.deepEqual(pixel(run(alpha, 68, p), 15), [245, 30, 10, 15]);
});
test("RGB Shift samples red and blue oppositely, clamps, keeps green and alpha, uses a centered ratio", () => {
  const grid = image(41, 21, (x, y) => [6 * x, y, 6 * x, 255]);
  const p = { RedX: 0, BlueX: 0, CenterX: 0.5, CenterY: 0.5, Stretch: 0 };
  assert.deepEqual(run(grid, 40, { ...p, Stretch: -2 }).data, grid.data);
  assert.deepEqual(
    pixel(run(grid, 40, { ...p, Distance: 2 }), 1, 9),
    [18, 9, 0, 255],
  );
  assert.deepEqual(
    pixel(run(grid, 40, { ...p, RedX: 0.2 }), 35, 10),
    [212, 10, 210, 255],
  );
  assert.deepEqual(
    pixel(run(grid, 40, { ...p, BlueX: -0.2 }), 35, 10),
    [210, 10, 208, 255],
  );
  const edge = image(8, 1, (x) => (x < 4 ? [60, 70, 80, 255] : [0, 200, 0, 0]));
  assert.deepEqual(
    pixel(run(edge, 40, { ...p, Distance: 1 }), 3),
    [60, 70, 80, 255],
  );
});
test("Star Glow two samples, Screen per tap, threshold, directional impulse and transparent source", () => {
  const p = {
    Rays: 1,
    SampleDensity: 2,
    Intensity: 0.8,
    Length: 4,
    Angle: 0,
    Threshold: 192,
    Colorize: false,
  };
  const src = image(16, 3, (x, y) => gray(y === 1 && x === 5 ? 255 : 0));
  const out = run(src, 23, p);
  for (let x = 0; x < 16; x++)
    assert.deepEqual(pixel(out, x, 1), gray({ 5: 255, 7: 102, 9: 51 }[x] ?? 0));
  assert.ok(
    Math.abs(pixel(run(src, 23, { ...p, Intensity: 1 }), 7, 1)[0] - 127.5) <=
      0.5,
  );
  const flat = image(9, 2, () => gray(192));
  assert.deepEqual(run(flat, 23, p).data, flat.data);
  src.data[(5 + 16) * 4 + 3] = 0;
  assert.deepEqual(pixel(run(src, 23, p), 7, 1), gray(0));
});
test("Curves evaluates natural cubic in encoded units, master before channels with endpoint extension", () => {
  const out = run(ramp, 2, {
    Master: [
      [0, 0],
      [50, 75],
      [100, 100],
    ],
  });
  // Natural endpoint second derivatives zero. With the midpoint at .75,
  // the left polynomial is 1.75x - x^3, the right has the opposite cubic.
  for (let i = 0; i < 256; i++) {
    const x = i / 255,
      t = 1 - x;
    const y = x < 0.5 ? 1.75 * x - x ** 3 : 1 - (0.25 * t + t ** 3);
    assert.ok(Math.abs(out.data[i * 4] - 255 * y) <= 0.500001);
  }
  const pair = run(ramp, 2, {
    Master: [
      [0, 0],
      [100, 50],
    ],
    Red: [
      [0, 100],
      [100, 0],
    ],
    Green: [
      [20, 30],
      [80, 90],
    ],
  });
  assert.deepEqual(pixel(pair, 100), [205, 76, 50, 255]);
  assert.deepEqual(pixel(pair, 200), [155, 126, 100, 255]);
});
const custom = {
  Palette: "Custom",
  Colors: 4,
  Dark: "#000000",
  Light: "#ffffff",
  Scale: 1,
  Strength: 0,
  Gamma: 1,
  Distance: "OKLab",
};
test("Dither on neutral colors uses OKLab lightness for implicit and explicit ramps", () => {
  // For R=G=B, OKLab chroma vanishes. L is the cube root of linear light.
  const L = (v) =>
    Math.cbrt(v <= 10 ? v / 3294.6 : ((v / 255 + 0.055) / 1.055) ** 2.4);
  const expected = image(256, 1, (x) =>
    gray(
      [0, 85, 170, 255].reduce((a, b) =>
        Math.abs(L(x) - L(a)) < Math.abs(L(x) - L(b)) ? a : b,
      ),
    ),
  );
  for (const Swatches of [[], ["#000000", "#555555", "#aaaaaa", "#ffffff"]]) {
    const out = run(ramp, 30, { ...custom, Swatches });
    assert.equal(out.data.filter((v, i) => v !== expected.data[i]).length, 0);
  }
});
test("Dither v3 uses top left cell, nearest RGB and encoded luma, gamma and destination coverage", () => {
  const p = {
    ...custom,
    Colors: 2,
    Swatches: ["#000000", "#ffffff"],
    Distance: "RGB",
  };
  const cb = image(9, 9, (x, y) =>
    gray(((x + y) % 2) * 255, x === 0 && y === 0 ? 0 : 255),
  );
  const out = render(
    cb,
    graph([layer(30, { ...p, Scale: 2 }, { operatorVersion: 3 })]),
  );
  assert.equal(pixel(out, 0)[3], 0);
  assert.deepEqual(pixel(out, 1), gray(255));
  assert.deepEqual(pixel(out, 3, 3), gray(0));
  assert.deepEqual(pixel(run(ramp, 30, { ...p, Gamma: 2 }), 70), gray(255));
  const green = image(1, 1, () => [0, 255, 0, 255]);
  assert.deepEqual(pixel(run(green, 30, p), 0), gray(0));
  assert.deepEqual(
    pixel(run(green, 30, { ...p, Distance: "Luma" }), 0),
    gray(255),
  );
});
const scan = image(2, 2, (x, y) => [200 * x, 200 * y, 60, 255]);
const plate = { Source: "Scan", Scan: "plate", Mix: 1, Fit: "Tile" };
test("Layer Mix exact quarter turns of a tiled 2x2 scan on odd centered grids", () => {
  for (let n of [5, 9, 17])
    for (let Rotation of [-180, 180, 90, -90, 0]) {
      const result = run(
        image(n, n, () => gray(10)),
        75,
        { ...plate, Rotation },
        { plate: scan },
      );
      for (let y = 0; y < n; y++)
        for (let x = 0; x < n; x++) {
          const [u, v] = Math.abs(Rotation) === 90 ? [y, x] : [x, y];
          assert.deepEqual(
            pixel(result, x, y),
            [200 * (1 - (u % 2)), 200 * (1 - (v % 2)), 60, 255],
            n + " " + Rotation + " @ " + x + "," + y,
          );
        }
    }
});
test("Layer Mix Stretch, transparent scan, RGB Screen and opacity", () => {
  const src = image(8, 4, () => gray(51));
  const ink = image(2, 1, (x) => gray(150, x ? 0 : 128));
  const out = run(
    src,
    75,
    { ...plate, Fit: "Stretch", Mix: 0.5, InternalBlend: "Screen" },
    { plate: ink },
  );
  for (let x = 0; x < 8; x++)
    assert.deepEqual(pixel(out, x), gray(x < 4 ? 81 : 51));
});
test("Custom and quarter turn corrections coexist with stored versions and invalidate cached prefixes", () => {
  const source = image(9, 9, () => gray(32)),
    assets = { plate: scan };
  for (const [id, params] of [
    [30, custom],
    [75, { ...plate, Rotation: 180 }],
  ]) {
    const fresh = layer(id, params);
    const prior = structuredClone(fresh);
    if (id === 30) prior.operatorVersion = 2;
    else delete prior.operatorVersion;
    const cache = new PrefixCache();
    function opened(node) {
      const g = unpack(JSON.parse(JSON.stringify(pack(graph([node]))))).g;
      assert.deepEqual(g.layers[0], node);
      return render(source, g, null, assets, null, { cache }).data;
    }
    const a = opened(prior),
      b = opened(fresh);
    assert.notDeepEqual(a, b);
    assert.deepEqual(opened(prior), a);
    if (id === 30) {
      assert.equal(a[0], 0);
      assert.equal(b[0], 85);
    }
  }
});
import { gaussian } from "../app/src/blur.js";
test("Three fractional boxes agree with direct convolution on clamped alpha edges", () => {
  const {
    width: w,
    height: h,
    data,
  } = image(17, 11, (x, y) => [
    x * 13,
    y * 18,
    255 - x * 8,
    x < 4 ? 0 : (x + y) * 9,
  ]);
  for (const [rx, ry] of [
    [0, 1],
    [1.25, 0],
    [0.5, 3.75],
    [18, 11],
  ]) {
    let a = Float32Array.from(data, (v, i) =>
      i % 4 === 3 ? v : v * (data[i - (i % 4) + 3] / 255),
    );
    for (let n = 0; n < 3; n++)
      for (const [r, dx, dy] of [
        [rx, 1, 0],
        [ry, 0, 1],
      ]) {
        if (!r) continue;
        const b = new Float32Array(data.length);
        for (let y = 0; y < h; y++)
          for (let x = 0; x < w; x++)
            for (let c = 0; c < 4; c++) {
              let total = 0;
              for (let j = -Math.ceil(r); j <= Math.ceil(r); j++) {
                const u = Math.max(0, Math.min(w - 1, x + j * dx)),
                  v = Math.max(0, Math.min(h - 1, y + j * dy));
                total +=
                  a[(v * w + u) * 4 + c] * Math.min(1, 1 + r - Math.abs(j));
              }
              b[(y * w + x) * 4 + c] = total / (1 + 2 * r);
            }
        a = b;
      }
    const expected = new Uint8ClampedArray(a);
    for (let i = 0; i < a.length; i += 4)
      for (let k = 0; k < 3; k++)
        expected[i + k] = expected[i + 3] ? (a[i + k] * 255) / a[i + 3] : 0;
    assert.deepEqual(gaussian(data, w, h, rx, ry), expected);
  }
});
