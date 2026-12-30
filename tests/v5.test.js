import "../scripts/capture/preload.js";
import test from "node:test";
import assert from "node:assert/strict";
import { createCanvas } from "@napi-rs/canvas";
import { render, blend } from "../app/src/render.js";
import { graph, layer, pack, unpack } from "../app/src/graph.js";
import { specs, inactive } from "../app/src/spec.js";
import { recipes } from "../app/src/recipes.js";
import fs from "node:fs";
globalThis.OffscreenCanvas = createCanvas;
const src = (width, height, fn) => ({
  width,
  height,
  data: new Uint8ClampedArray(
    Array.from({ length: width * height }, (_, i) =>
      fn(i % width, (i / width) | 0),
    ).flat(),
  ),
});
const fx = (s, id, p = {}, wrap = {}) =>
  render(s, graph([layer(id, p, wrap)])).data;
const ramp = src(256, 1, (x) => [x, x, x, 255]);
const logo = (c) =>
  src(43, 37, (x, y) =>
    (x + y) % 4 === 0
      ? [c, c, c, 0]
      : [(x * 9) % 256, (y * 13) % 256, ((x + y) * 8) % 256, x % 3 ? 255 : 90],
  );
test("Star glow retains faint taps along the selected ray and respects silhouette", () => {
  const l = recipes[2].node.layers[1];
  for (let alpha of [255, 0]) {
    let im = src(41, 96, (x, y) =>
      x === 20 && y < 20 ? [255, 255, 255, 255] : [0, 0, 0, alpha],
    );
    let o = render(im, graph([l])).data;
    assert.equal(o[(30 * 41 + 20) * 4 + 3], alpha);
    if (alpha) assert.ok(o[(30 * 41 + 20) * 4] > 0);
    assert.equal(o[(30 * 41 + 16) * 4], 0);
  }
});
test("Neutral grading, independent zone controls", () => {
  assert.ok(Buffer.from(fx(ramp, 0)).equals(Buffer.from(ramp.data)));
  for (let k of ["Blacks", "Specular", "Falloff"])
    assert.ok(!inactive(0, k, layer(0).params));
});
test("Perspective neutral on odd and even aspects and valid edge-on", () => {
  const p = { TiltX: 0, TiltY: 0, Shear: 0, RotateX: 0, CameraZoom: 0, FOV: 90 };
  for (let [w, h] of [
    [64, 64],
    [17, 51],
    [103, 37],
    [1, 15],
  ]) {
    let d = src(w, h, (x, y) => [x, y, x + y, 255]);
    const historical = layer(52, { ...p, FOV: 60 });
    delete historical.operatorVersion;
    assert.deepEqual(render(d, graph([historical])).data, d.data);
    assert.ok(Buffer.from(fx(d, 52, p)).equals(Buffer.from(d.data)));
    for (let k of ["RotateX", "RotateY"])
      for (let a of [-90, 90])
        assert.equal(
          fx(d, 52, { ...p, [k]: a }).filter((v, i) => i % 4 === 3 && v).length,
          0,
        );
  }
});
test("all modules visible RGBA invariant under hidden values, exact bypass and zero opacity", () => {
  let a = logo(0),
    b = logo(255),
    m = [];
  for (let s of specs) {
    let u = fx(a, s.id),
      v = fx(b, s.id);
    for (let j = 0; j < v.length; j += 4) {
      if (
        u[j + 3] !== v[j + 3] ||
        (u[j + 3] && u.slice(j, j + 3).some((t, k) => v[j + k] !== t))
      ) {
        m.push(s.name);
        break;
      }
    }
    for (let wrap of [{ opacity: 0 }, { enabled: false }])
      assert.ok(Buffer.from(fx(b, s.id, {}, wrap)).equals(Buffer.from(b.data)));
  }
  assert.deepEqual(m, []);
});
test("W3C SetLum clips white, hard mix is binary and used five times", () => {
  const d = src(1, 1, () => [255, 0, 0, 255]);
  assert.deepEqual(
    [
      ...fx(
        d,
        13,
        { Mode: "Fill", Outline: 0, Threshold: 0, Paper: "#ffffff" },
        { blend: "Luminosity" },
      ),
    ],
    [255, 255, 255, 255],
  );
  assert.deepEqual(
    [blend(100, 120, "Hard Mix"), blend(140, 120, "Hard Mix")],
    [0, 255],
  );
  assert.equal(
    recipes
      .flatMap((r) => r.node.layers)
      .filter((l) => l.id === 75 && l.params.InternalBlend === "Hard Mix")
      .length,
    5,
  );
});
test("Scatter keyed white is visible, film format controls color grain", () => {
  const white = src(64, 64, () => [255, 255, 255, 255]);
  assert.ok(
    fx(white, 43, { ColorKey: true, Key: "#ffffff", Paper: "#ffffff" }).some(
      (v) => v < 100,
    ),
  );
  const gray = src(240, 160, () => [128, 128, 128, 255]);
  assert.ok(
    !Buffer.from(fx(gray, 20, { Format: "8 mm", Chroma: 1 })).equals(
      Buffer.from(fx(gray, 20, { Format: "35 mm", Chroma: 1 })),
    ),
  );
});
test("all 220 archived v4 graphs migrate as copies, retaining recorded fields", () => {
  const rows = JSON.parse(
    fs.readFileSync("qa/v4/runs/qa4-6dad42a-01/inventory.json"),
  );
  assert.equal(rows.length, 220);
  for (const r of rows) {
    const file = {
        kind: "preset",
        version: 4,
        renderer: "raster-4",
        layers: [r.local],
      },
      original = structuredClone(file);
    const g = unpack(file).g;
    assert.deepEqual(file, original);
    assert.equal(g.version, 11);
    function verify(a, b) {
      if (a.layers) a.layers.forEach((v, i) => verify(v, b.layers[i]));
      else
        for (const [k, v] of Object.entries(a.params))
          assert.deepEqual(
            b.params[k],
            a.id === 30 && k === "Distance" && v === "Luma"
              ? "Indexed"
              : a.id === 30 && k === "Palette" && v === "Adaptive"
                ? "Adaptive v7"
                : v,
            r.id + " " + k,
          );
    }
    verify(r.local, g.layers[0]);
  }
});
test("Levels output lifts black, Red pad preserves Blue, thermal edges and debug are independent", () => {
  assert.equal(fx(ramp, 7, { Black: 64 })[0], 0);
  assert.ok(fx(ramp, 7, { OutputBlack: 64 })[0] > 55);
  let a = fx(ramp, 40),
    b = fx(ramp, 40, { RedX: 0.1 });
  assert.notDeepEqual(a, b);
  for (let i = 2; i < a.length; i += 4) assert.equal(a[i], b[i]);
  assert.notDeepEqual(fx(ramp, 12, { Edges: false }), ramp.data);
  const g = graph([{ ...layer(0, { ShowZones: true }), uid: "x" }]);
  assert.deepEqual(render(ramp, g).data, ramp.data);
  assert.notDeepEqual(
    render(ramp, g, null, {}, { uid: "x", key: "ShowZones" }).data,
    ramp.data,
  );
});
test("six- versus three-blade response is off-focus, with fixed focal center", () => {
  const im = src(63, 63, (x, y) => {
    let v = +(y === 31 && [10, 31].includes(x)) * 255;
    return [v, v, v, 255];
  });
  const blur = (Blades) =>
    fx(im, 66, {
      Blades,
      Roundness: 0,
      Radius: 0.12,
      Feather: 0.05,
      Strength: 5,
    }, { operatorVersion: undefined }); // v5 pixel-radius pupil
  const a = blur(3),
    b = blur(6);
  assert.notDeepEqual(a, b);
  for (let i of [a, b]) assert.equal(i[4 * (31 * 63 + 31)], 255);
});
test("yellow plate separation leaves pure cyan, blue and magenta intact", () => {
  let swatches = src(
    4,
    1,
    (x) =>
      [
        [255, 255, 0, 255],
        [0, 255, 255, 255],
        [0, 0, 255, 255],
        [255, 0, 255, 255],
      ][x],
  );
  let ink = (AYellow) => fx(swatches, 58, { Solo: "A", AYellow, Grain: 0 });
  assert.notDeepEqual(ink(0).slice(0, 4), ink(1).slice(0, 4));
  assert.deepEqual(ink(0).slice(4), ink(1).slice(4));
});
test("Blob tracker all three regions, clear fourth quadrant", () => {
  const im = src(80, 80, (x, y) => {
    let v =
      +(
        x % 40 >= 14 &&
        x % 40 <= 26 &&
        y % 40 >= 14 &&
        y % 40 <= 26 &&
        !(x > 40 && y > 40)
      ) * 255;
    return [v, v, v, 255];
  });
  const b = fx(im, 74),
    hits = [0, 0, 0, 0];
  for (let i = 0; i < b.length; i += 4)
    if (b[i] !== im.data[i])
      hits[+((i / 4) % 80 >= 40) + 2 * (i >= 40 * 80 * 4)]++;
  assert.ok(hits.slice(0, 3).every((n) => n > 0));
  assert.equal(hits[3], 0);
});
test("Double Hi-Res samples 560 horizontal addresses and resolves 16 independent swatches", () => {
  const pattern = src(1120, 6, (x) => [
      (x * 53) % 256,
      (x * 79) % 256,
      (x * 101) % 256,
      255,
    ]),
    data = fx(pattern, 26, { Mode: "Double Hi-Res", Dither: 0, Priority: 1 });
  const palette = new Set();
  for (let x = 0; x < 1120; x += 2) {
    let i = x * 4;
    assert.deepEqual(data.slice(i, i + 4), data.slice(i + 4, i + 8));
    palette.add(data.slice(i, i + 3).join(","));
  }
  assert.equal(palette.size, 16);
});
test("key selection separates equal-luma colors and ignores luminance for fixed sprites", () => {
  const fill = (rgb) => src(72, 72, () => [...rgb, 255]);
  const print = (rgb, key, seed = 1) =>
    fx(fill(rgb), 43, {
      Key: key,
      ColorKey: true,
      Paper: "#ffffff",
      SizeMode: "Fixed",
      Seed: seed,
    });
  const red = print([255, 0, 0], "#ff0000");
  assert.deepEqual(red, print([0, 76, 0], "#004c00"));
  assert.deepEqual(red, print([0, 0, 0], "#000000"));
  assert.ok(print([0, 76, 0], "#ff0000").every((x) => x === 255));
  assert.notDeepEqual(red, print([255, 0, 0], "#ff0000", 2));
});
test("Pixel Sort colors gray only inside threshold and Before mask is a distinct stage", () => {
  const image = src(72, 18, (x, y) => {
    const v = x < 8 ? 0 : ((x * 17 + y * 19) % 142) + 56;
    return [v, v, v, 255];
  });
  const p = { Low: 0.15, High: 0.85, CellSize: 3, CellWidth: 2 };
  for (const ColorMode of ["Random", "Rainbow"]) {
    const out = fx(image, 34, { ...p, ColorMode });
    assert.deepEqual(out, fx(image, 34, { ...p, ColorMode }));
    let chroma = 0;
    for (let j = 0; j < out.length; j += 4)
      if ((j / 4) % 72 < 8) assert.equal(out[j], 0);
      else if (out[j] !== out[j + 1]) chroma++;
    assert.ok(chroma > 200);
  }
  assert.notDeepEqual(
    ...["Before sort", "Before mask"].map((Stage) =>
      fx(image, 34, { ...p, Stage, PatchAmount: 0.8 }),
    ),
  );
});
test("color grain format 120, relative scale and seed remain deterministic", () => {
  const scene = src(260, 90, () => [127, 127, 127, 255]);
  const a = fx(scene, 20, { Format: "120", Chroma: 1 });
  assert.deepEqual(a, fx(scene, 20, { Format: "120", Chroma: 1 }));
  assert.notDeepEqual(a, fx(scene, 20, { Format: "35 mm", Chroma: 1 }));
  assert.notDeepEqual(
    ...[true, false].map((RelativeScale) =>
      fx(scene, 20, { Format: "8 mm", Chroma: 1, RelativeScale }),
    ),
  );
});
