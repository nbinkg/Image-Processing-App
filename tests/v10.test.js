import "../scripts/capture/preload.js";
import test from "node:test";
import assert from "node:assert/strict";
import { graph, layer, group, mask, unpack, pack } from "../app/src/graph.js";
import { render } from "../app/src/render.js";
import { PrefixCache } from "../app/src/accelerate.js";
import { recipes, resolveFactory } from "../app/src/recipes.js";
import { specs } from "../app/src/spec.js";
function make(w, h, fn) {
  const data = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i++) data.set(fn(i % w, Math.floor(i / w)), 4 * i);
  return { width: w, height: h, data };
}
const chart = make(61, 37, (x, y) => [
  x * 4,
  (y * 15) % 256,
  (x * 17 + y * 3) % 256,
  255,
]);
const mono = make(256, 3, (x, y) => [x, x, x, [255, 151, 1][y]]);
const apply = (src, id, params, opts) =>
  render(src, graph([layer(id, params, opts)])).data;
test("C/L identity, inner and outer, full gray axis plus near neutral, coverage and alpha", () => {
  for (const src of [mono, chart, make(255, 1, (x) => [x + 1, x, x, 177])])
    for (const ApplyMode of ["Normal", "Color", "Luminosity"])
      for (const blend of ["Normal", "Color", "Luminosity"]) {
        assert.deepEqual(apply(src, 2, { ApplyMode }, { blend }), src.data);
        assert.deepEqual(
          apply(
            src,
            2,
            { ApplyMode },
            { blend, opacity: 0.5, masks: [mask()] },
          ),
          src.data,
        );
      }
  for (const id of [0, 1]) assert.deepEqual(apply(chart, id, {}), chart.data);
  assert.deepEqual(
    apply(chart, 0, {
      Strength: 0,
      Exposure: 2,
      BlacksEV: -1,
      Shadows: "#123456",
    }),
    chart.data,
  );
});
test("Adaptive freezes actual cardinality, 4 distance modes, 1/2/3/18 colors", () => {
  for (const n of [1, 2, 3, 18]) {
    const src = make(64, 32, (x) => [
      (x % n) * 14,
      60 + 9 * (x % n),
      220 - 6 * (x % n),
      255,
    ]);
    for (const Distance of ["Indexed", "RGB", "Perceptual", "Luma"]) {
      const l = layer(
        30,
        { Palette: "Adaptive", Colors: 18, Scale: 1, Strength: 2, Distance },
        { uid: "palette" },
      );
      const palettes = {};
      const a = render(src, graph([l]), null, {}, null, { palettes });
      assert.equal(palettes.palette.length, n);
      Object.assign(l.params, {
        Palette: "Custom",
        Colors: Math.max(n, 2),
        Swatches: palettes.palette,
      });
      assert.deepEqual(render(src, unpack(pack(graph([l]))).g).data, a.data);
    }
  }
});
test("last scan replacement in a nested stack recomputes one of eleven passes", () => {
  const cache = new PrefixCache(),
    g = graph([
      group("g", [
        ...Array.from({ length: 10 }, () => layer(3, { Exposure: 0.02 })),
        layer(75, { Source: "Scan", Scan: "end", Mix: 1 }),
      ]),
    ]);
  function check(src, n) {
    const profile = [],
      assets = { end: src };
    const a = render(chart, g, null, assets, null, { profile, cache });
    assert.deepEqual(a.data, render(chart, g, null, assets).data);
    assert.equal(profile.filter((x) => !x.hit).length, n);
    return a.data;
  }
  const a = check(chart, 11);
  assert.notDeepEqual(check(mono, 1), a);
  assert.deepEqual(check(chart, 0), a);
});
test("subpixel coordinates, background opacity, paper texture and independent distortion scales", () => {
  const src = make(64, 64, (x) => [
    (x % 2) * 255,
    (x % 2) * 255,
    (x % 2) * 255,
    255,
  ]);
  const a = apply(src, 49, { Scale: 1.3, Rotation: 0, BackgroundAlpha: 0 });
  assert.deepEqual(
    apply(src, 49, { Scale: 1.3, Rotation: 0, BackgroundAlpha: 0.01 }),
    a,
  );
  assert.notDeepEqual(
    apply(src, 40, { Distance: 0, RedX: 0 }),
    apply(src, 40, { Distance: 0, RedX: 0.001 }),
  );
  for (const n of [32, 64]) {
    const patch = make(n, n, (x) => [224, 225, (x % 2) * 255, 255]);
    const a = apply(patch, 61, { Distortion: 0.1 });
    for (const p of [
      { Distortion: 0 },
      { Distortion: 0.1, DistortionScale: 900 },
      { Distortion: 0.1, TextureScale: 2 },
    ])
      assert.notDeepEqual(a, apply(patch, 61, p));
    assert.ok(a.filter((_, i) => !(i % 4)).every((x) => x < 255));
  }
});
test("Risograph black plates: signed coefficients with cross-hue isolation and no tone change at zero grain", () => {
  const hues = ["Red", "Yellow", "Green", "Cyan", "Blue", "Magenta"];
  const src = make(7, 1, (x) => [
    ...[
      [255, 0, 0],
      [255, 255, 0],
      [0, 255, 0],
      [0, 255, 255],
      [0, 0, 255],
      [255, 0, 255],
      [90, 90, 90],
    ][x],
    255,
  ]);
  for (const operatorVersion of [undefined, 4])
    for (const c of "ABCD")
      for (const [i, h] of hues.entries()) {
        const p = {
          Grain: 0,
          Paper: "#ffffff",
          Solo: c,
          ShiftAX: 0,
          ShiftAY: 0,
          ShiftX: 0,
          ShiftY: 0,
          ShiftCX: 0,
          ShiftCY: 0,
          ShiftDX: 0,
          ShiftDY: 0, // Isolate the mixer from fractional registration.
          EnableD: true,
          ["Ink" + c]: "#000000",
        };
        const seq = [-2, 0, 0.5, 1, 3].map((v) =>
          apply(src, 58, { ...p, [c + h]: v }, { operatorVersion }),
        );
        assert.deepEqual(
          seq.map((a) => a[i * 4]),
          // Unlike the unmarked mixer, stock transfer retains 1/8 ink at both extremes.
          operatorVersion === 4
            ? [32, 32, 128, 223, 223]
            : [0, 0, 128, 255, 255],
        );
        for (let j = 0; j < 7; j++)
          if (j !== i) assert.ok(seq.every((a) => a[j * 4] === seq[0][j * 4]));
        assert.deepEqual(
          apply(src, 58, { ...p, GrainContrast: 0.5 }, { operatorVersion }),
          apply(src, 58, { ...p, GrainContrast: 3 }, { operatorVersion }),
        );
      }
});
test("VHS saturation zero is achromatic, all sixteen tape controls have a measured response", () => {
  const src = make(64, 64, (x, y) => [
    (x * 21) % 256,
    (y * 19) % 256,
    ((x + y) % 2) * 255,
    255,
  ]);
  const neutral = apply(src, 28, { Saturation: 0 });
  for (let i = 0; i < neutral.length; i += 4)
    (assert.equal(neutral[i], neutral[i + 1]),
      assert.equal(neutral[i + 1], neutral[i + 2]));
  for (const k of "Resolution Distortion Fringing Wobble Crease Tracking VerticalJump Sparkle Flicker Noise Saturation ColorShift ColorBlend Softness ColorDelay Sharpening".split(
    " ",
  )) {
    const { min, max } = specs[28].controls[k];
    const a = apply(src, 28, { [k]: min });
    assert.notDeepEqual(a, apply(src, 28, { [k]: max }), k);
    assert.deepEqual(a, apply(src, 28, { [k]: min }));
  }
});
test("instance and revision contracts for the panel canaries", () => {
  const get = (key) => resolveFactory("preset:" + key).node.layers;
  const r = get("receipt");
  assert.deepEqual(
    r.map((l) => l.id),
    [68, 73, 75, 75, 30, 61, 71, 57, 2],
  );
  assert.equal(r[0].params.Length, 17.46);
  assert.equal(r[0].params.Angle, -95);
  assert.equal(r[1].params.Alignment, "Center");
  assert.equal(r[2].params.Fit, "Stretch");
  assert.equal(r[3].params.Fit, "Fill");
  assert.equal(r[4].params.Scale, 1);
  assert.deepEqual(r[4].params.Swatches, ["#ffffff", "#000000"]);
  assert.equal(r[5].params.DistortionScale, 1000);
  assert.equal(r[7].params.Seed, 25);
  assert.equal(r[7].params.Tear, 0);
  const f = get("fight club");
  assert.deepEqual(
    f.map((l) => l.id),
    [20, 0, 2],
  );
  assert.equal(f[1].params.Strength, 1);
  assert.equal(f[1].params.ShadowsEV, -0.36);
  assert.equal(f[2].params.ApplyMode, "Luminosity");
  const photo = get("photo booth");
  assert.equal(photo[1].params.Saturation, 0);
  assert.equal(photo[2].params.Tint, "#ffcc94");
  assert.equal(photo[2].params.Normalize, true);
  assert.equal(get("kaleidoscope")[0].params.Stone, "Kaleidoscope");
  assert.equal(get("jpeg compression")[0].params.Block, 16);
  assert.equal(get("strobe")[0].params.Gamma, 1);
  assert.equal(
    get("y2k ghost glow").find((x) => x.id === 10).params.Contrast,
    -1.5,
  );
  for (const r of recipes)
    assert.deepEqual(unpack(pack(graph([r.node]))).g, graph([r.node]));
});
test("normalized registration scales with width, pixel registration remains absolute", () => {
  for (const operatorVersion of [undefined, 4])
    for (const w of [200, 400])
      for (const normalized of [true, false]) {
        const data = make(w, 1, (x) =>
          x === 70 ? [0, 0, 0, 255] : [255, 255, 255, 255],
        );
        const a = apply(
          data,
          58,
          {
            Solo: "A",
            Grain: 0,
            ShiftAX: normalized ? 0.01 : 2,
            NormalizedRegistration: normalized,
            Paper: "#ffffff",
            InkA: "#000000",
          },
          { operatorVersion },
        );
        const minimum = normalized && operatorVersion === 4 ? 32 : 0;
        assert.equal(
          a.findIndex((x) => x === minimum) / 4,
          70 - (normalized ? 0.01 * w : 2),
        );
      }
});
test("fractional motion is continuous across whole-pixel lengths", () => {
  const a = make(32, 32, (x) =>
    x === 10 ? [255, 255, 255, 255] : [0, 0, 0, 255],
  );
  const m = (Length) =>
    apply(a, 68, { Length, Angle: 0, BothDirections: false });
  assert.notDeepEqual(m(0.3), a.data);
  const whole = m(1);
  assert.ok(m(1.001).every((v, i) => Math.abs(v - whole[i]) <= 1));
});
