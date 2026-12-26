import test from "node:test";
import assert from "node:assert/strict";
import { layer, graph, pack, unpack } from "../app/src/graph.js";
import { render } from "../app/src/render.js";
function image(width, height, fn) {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) data.set(fn(x, y), 4 * (y * width + x));
  return { width, height, data };
}
// Exercise the approved v2 calibrations explicitly even when Add uses the
// general-purpose version. These are also valid markers on saved Add layers.
const calibrated = (id, params) => layer(id, params, { operatorVersion: 2 });
const gray = (v, a = 255) => [v, v, v, a];
const zoom = { Strength: 0.41, Samples: 3, Box: false };
const run = (s, l) => render(s, graph([l])).data;
test("Zoom three exposures bracket a point source, legacy trails only outward", () => {
  const src = image(65, 3, (x) => gray(x === 48 ? 255 : 0)),
    l = layer(70, zoom);
  const a = run(src, l);
  for (const x of [46, 48, 50])
    assert.ok(a[4 * (65 + x)] > 30, "missing lobe " + x);
  delete l.operatorVersion;
  const b = run(src, l);
  assert.equal(b[4 * (65 + 46)], 0);
  assert.equal(b[4 * (65 + 48)], 128);
});
test("Zoom pixel centers, fractional taps and edge alpha", () => {
  const src = image(65, 3, (x) =>
    x > 49 ? [0, 0, 255, 0] : [100, 50, 0, 255],
  );
  const a = run(src, layer(70, zoom));
  const x = 47;
  // Inward and center fully covered. Outward coverage falls linearly at x=49.
  const coverage =
    1 -
    0.373 * Math.min(1, Math.max(0, 32 + (x - 32) * Math.exp(0.41 / 3) - 49));
  assert.deepEqual(Array.from(a.slice(x * 4, x * 4 + 4)), [
    100,
    50,
    0,
    Math.round(coverage * 255),
  ]);
  const ramp = image(65, 3, (x) => gray(x * 3));
  const b = run(ramp, layer(70, zoom));
  assert.equal(b[4 * 32], 96);
  assert.equal(
    b[4 * 48],
    Math.round(
      3 *
        (32 +
          16 *
            (0.184 * Math.exp(-0.41 / 3) + 0.443 + 0.373 * Math.exp(0.41 / 3))),
    ),
  );
  assert.deepEqual(run(ramp, layer(70, { ...zoom, Strength: 0 })), ramp.data);
});
const paper = {
  Amount: 0.77,
  Mode: "White",
  Brightness: 0.09,
  Contrast: 1.56,
  Distortion: 1,
};
test("Paper lifts dark neutrals in channel order, attenuates relief toward white and keeps alpha", () => {
  const sample = (x) => {
    const a = run(
      image(64, 48, () => gray(x, 190)),
      calibrated(61, paper),
    );
    const m = [0, 0, 0];
    let sq = 0;
    for (let i = 0; i < a.length; i += 4) {
      assert.equal(a[i + 3], 190);
      for (let k = 0; k < 3; k++) m[k] += a[i + k] / 3072;
      sq += a[i] ** 2 / 3072;
    }
    return { m, sd: Math.sqrt(Math.max(0, sq - m[0] * m[0])) };
  };
  const dark = sample(20),
    light = sample(220);
  assert.ok(dark.m[0] > dark.m[1] + 2 && dark.m[1] > dark.m[2] + 1);
  assert.ok(dark.sd > light.sd * 3);
  assert.ok(light.m[0] - light.m[2] < 2);
  const white = sample(255);
  assert.ok(white.m.every((c) => Math.abs(c - 255) < 1e-6));
});
const noise = {
  Amount: 1.25,
  Size: 0.5,
  Chroma: 0.46,
  Shadows: 1,
  Mids: 0.5,
  Highlights: 0.8,
  Floor: 0,
};
test("Fine Noise separates luma/chroma energy, protects shadows and respects floor", () => {
  const stat = (value, p = noise) => {
    const input = image(64, 64, () => gray(value)),
      out = run(input, calibrated(76, p));
    let y = 0,
      rg = 0;
    for (let i = 0; i < out.length; i += 4) {
      y +=
        (0.2126 * out[i] + 0.7152 * out[i + 1] + 0.0722 * out[i + 2] - value) **
        2;
      rg += (out[i] - out[i + 1]) ** 2;
    }
    return [Math.sqrt(y / 4096), Math.sqrt(rg / 4096)];
  };
  const [m, c] = stat(152);
  assert.ok(m > 7 && m < 10);
  assert.ok(c / m > 0.65 && c / m < 0.85);
  assert.ok(stat(24)[0] < m / 2);
  assert.ok(stat(224)[0] < m);
  assert.ok(stat(50, { ...noise, Floor: 0.3 })[0] < 1e-10);
  assert.equal(stat(140, { ...noise, Chroma: 0 })[1], 0);
});
import { catalog, resolveFactory } from "../app/src/recipes.js";
import { coverage } from "../app/src/render.js";
import { PrefixCache } from "../app/src/accelerate.js";
const echo = catalog.find((r) => r.ref === "preset:echo").node;
test("Mask coverage separates inner feather, tonal softness and spatial smoothing", () => {
  const [s, r] = echo.layers[0].masks;
  const src = image(101, 101, (x) => gray(x < 50 ? 0 : 255));
  const shape = { ...s, size: 0.4, aspect: 1, feather: 0.5 };
  const value = (x) =>
    coverage([shape], src.data, 4 * (101 * 50 + x), 101, 101);
  assert.equal(value(50), 1);
  assert.ok(Math.abs(value(80) - 0.5) < 0.03);
  assert.equal(value(91), 0);
  const range = (x) => coverage([r], Uint8ClampedArray.from(gray(x)), 0, 1, 1);
  assert.equal(range(0), 0);
  assert.ok(Math.abs(range(71) - 0.5) < 0.02);
  assert.equal(range(255), 1);
  const selection = (feather) =>
    render(src, graph([layer(70, zoom, { masks: [{ ...r, feather }] })]), "0")
      .data;
  assert.equal(selection(0)[4 * 49], 0);
  assert.ok(selection(0.8)[4 * 49] > 0);
  assert.equal(selection(0.8)[4 * 44], 0);
});
test("Old and revised Echo operators coexist after serialization and cache swaps", () => {
  const src = image(79, 63, (x, y) => [x * 3, y * 4, 90, x < 4 ? 0 : 255]);
  const cache = new PrefixCache();
  for (const id of [61, 70, 76]) {
    const fresh = structuredClone(echo.layers.find((l) => l.id === id));
    assert.equal(
      resolveFactory("effect:" + fresh.name.toLowerCase()).node.operatorVersion,
      id === 70 ? 2 : id === 76 ? 4 : 6,
    );
    assert.equal(fresh.operatorVersion, layer(id).operatorVersion);
    fresh.operatorVersion = 2; // replay saved CAP105 before testing pre-marker graphs
    const old = structuredClone(fresh);
    delete old.operatorVersion;
    for (const m of old.masks) {
      delete m.maskVersion;
      delete m.lightSoft;
      delete m.geometry;
    }
    const reloaded = (l) =>
      unpack(JSON.parse(JSON.stringify(pack(graph([l]))))).g;
    const a = render(src, reloaded(old), null, {}, null, { cache }).data;
    const b = render(src, reloaded(fresh), null, {}, null, { cache }).data;
    assert.notDeepEqual(a, b);
    assert.deepEqual(
      a,
      render(src, reloaded(old), null, {}, null, { cache }).data,
    );
    assert.deepEqual(b, render(src, reloaded(fresh)).data);
    const bad = structuredClone(fresh);
    bad.operatorVersion = 42;
    assert.throws(() => reloaded(bad));
  }
});
test("White paper brightness crosses zero without switching off the texture", () => {
  const src = image(48, 48, () => gray(45));
  const a = run(src, calibrated(61, { ...paper, Brightness: 0 }));
  for (const Brightness of [-0.01, 0.01]) {
    const b = run(src, calibrated(61, { ...paper, Brightness }));
    assert.ok(a.every((v, i) => Math.abs(v - b[i]) <= 3));
  }
});
