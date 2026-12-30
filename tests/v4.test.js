import "../scripts/capture/preload.js";
import test from "node:test";
import assert from "node:assert/strict";
import { graph, layer, mask } from "../app/src/graph.js";
import { render, coverage, blend } from "../app/src/render.js";
import { recipes } from "../app/src/recipes.js";
import { specs } from "../app/src/spec.js";
const image = (width, height, fn) => ({
  width,
  height,
  data: new Uint8ClampedArray(
    Array.from({ length: width * height }, (_, j) =>
      fn(j % width, (j / width) | 0),
    ).flat(),
  ),
});
const out = (a, id, p = {}, wrapper) => render(a, graph([layer(id, p, wrapper)])).data;
const ramp = image(65, 65, (x, y) => [x * 4, y * 4, x * 2 + y * 2, 255]);
const dot = image(65, 65, (x, y) => [
  x === 32 && y === 32 ? 255 : 0,
  0,
  0,
  255,
]);
const axis = (d, k) =>
  Array.from({ length: 65 }, (_, i) => d[4 * (32 * 66 + (i - 32) * k)]);
const sum = (a) => a.reduce((x, y) => x + y, 0);
for (const id of [30, 56, 62, 28, 32])
  test("transparent RGB immunity " + id, () => {
    const src = (c) =>
      image(64, 48, (x, y) =>
        (x + y) % 3 === 0 ? [c, c, c, 0] : [113, 94, 141, 255],
      );
    const a = out(src(0), id),
      b = out(src(255), id);
    let changed = 0;
    for (let i = 0; i < a.length; i += 4)
      if (
        a[i + 3] === 255 &&
        a.subarray(i, i + 4).some((v, k) => v !== b[i + k])
      )
        changed++;
    assert.equal(changed, 0);
  });
test("W3C opaque endpoints", () => {
  assert.equal(blend(0, 255, "Color Dodge"), 0);
  assert.equal(blend(255, 0, "Color Burn"), 255);
});
test("Gaussian aspect, internal Screen and zero opacity", () => {
  for (let Aspect of [1, -1]) {
    let d = out(dot, 72, { Aspect, Radius: 2 });
    const moment = (k) =>
      sum(axis(d, k).map((a, i) => a * (i - 32) ** 2)) / sum(axis(d, k));
    assert.ok((moment(1) - moment(65)) * Aspect > 0);
  }
  assert.deepEqual(out(dot, 72, { BlurOpacity: 0 }), dot.data);
  assert.equal(out(dot, 72, { InternalBlend: "Screen" })[32 * 66 * 4], 255);
});
test("smooth gradient is independent of reflection", () => {
  for (const ramp of ["Linear", "Reflected"]) {
    let edge = (curve) =>
      Array.from({ length: 1001 }, (_, i) =>
        coverage(
          [
            mask("Gradient", {
              ramp,
              curve,
              feather: 0.4,
              aspect: 1,
              x: 0.5,
              y: 0.5,
              angle: 0,
            }),
          ],
          null,
          i * 4,
          1001,
          1,
        ),
      );
    let a = edge("Linear"),
      b = edge("Smooth");
    let x = ramp === "Linear" ? 400 : 200;
    assert.ok(
      Math.abs(a[x] - 0.25) < 0.003 && Math.abs(b[x] - 0.15625) < 0.003,
    );
    for (let f of [0.1, 0.5, 0.9])
      assert.ok(
        Math.abs(
          b.findIndex((t) => t >= f) -
            a.findIndex((t) => t >= f) -
            (f === 0.5 ? 0 : f < 0.5 ? 38 : -38),
        ) < 2,
      );
  }
});
test("blur edge, threshold, ringing, motion mask and direction", () => {
  let edge = image(65, 65, (x, y) => [x + y > 64 ? 195 : 60, 50, 50, 255]);
  let sharp = (p) => out(edge, 71, { Strength: 1, ...p });
  assert.notDeepEqual(sharp({ Ringing: 0 }), sharp({ Ringing: 1 }));
  assert.notDeepEqual(sharp({ Threshold: 0 }), sharp({ Threshold: 1 }));
  assert.deepEqual(out(ramp, 71, { Strength: 0 }), ramp.data);
  let line = (Box) =>
    axis(out(dot, 68, { Box, Angle: 0, Length: 16, BothDirections: false }), 1);
  assert.equal(sum(line(true).slice(0, 32)), 0);
  assert.ok(line(false)[32] > line(false)[48]);
  assert.equal(line(true)[32], line(true)[48]);
  let z = (n) =>
    axis(
      out(dot, 70, { Samples: n, CenterX: 0, Strength: 0.45, Box: true }),
      1,
    );
  assert.ok(z(12).filter(Boolean).length > z(3).filter(Boolean).length);
  assert.deepEqual(
    out(dot, 68, { EnableMask: true, MaskX: 0, MaskY: 0, MaskRadius: 0.01 }),
    dot.data,
  );
});
test("palette, cells, swirl and camera", () => {
  for (let [id, k, v] of [
    [34, "CellWidth", 4],
    [53, "Amplitude", 55],
    [52, "RotateY", 37],
    [46, "NoiseBlend", 1],
    [58, "EnableD", true],
  ])
    assert.notDeepEqual(
      out(
        id === 34
          ? image(65, 65, (x, y) => [(x * 79 + y * 47) % 255, y, x, 255])
          : ramp,
        id,
        { [k]: v },
      ),
      out(
        id === 34
          ? image(65, 65, (x, y) => [(x * 79 + y * 47) % 255, y, x, 255])
          : ramp,
        id,
      ),
      k,
    );
  let hs = new Set(
    specs[30].controls.Pattern.options.map((Pattern) =>
      Buffer.from(out(ramp, 30, { Pattern, Scale: 1, Strength: 1.5 })).toString(
        "base64",
      ),
    ),
  );
  assert.equal(hs.size, specs[30].controls.Pattern.options.length);
});
test("observed recipes", () => {
  let get = (name, id) =>
    recipes
      .find((r) => r.ref === "preset:" + name)
      .node.layers.find((l) => l.id === id).params;
  assert.equal(get("receipt", 73).Text, "ORDER RECEIPT #3498");
  assert.equal(get("faded copy", 72).InternalBlend, "Screen");
  assert.equal(get("bad signal", 71).Ringing, 0.28);
});
import { transform8 } from "../app/src/jpeg.js";
import { zoneWeights } from "../app/src/tone.js";
import { transfer } from "../app/src/core.js";
test("orthonormal DCT round trip, DC and quantizer gating", () => {
  let x = Float64Array.from({ length: 64 }, (_, i) => i % 7),
    y = x.slice(),
    tmp = new Float64Array(64);
  transform8(y, tmp);
  assert.ok(Math.abs(y[0] - sum(x) / 8) < 1e-10);
  transform8(y, tmp, true);
  assert.ok(y.every((v, i) => Math.abs(v - x[i]) < 1e-10));
  assert.deepEqual(
    out(ramp, 36, { QuantDamage: 1, Dequantize: false, Mismatch: 0 }),
    out(ramp, 36, { QuantDamage: 1, Dequantize: false, Mismatch: 50 }),
  );
});
test("EV pivots, Oklab neutral and nonlinear knots", () => {
  const p = layer(0).params;
  for (let [i, v] of [-4, 0, 1.2, 2].entries()) {
    const w = zoneWeights(v, p);
    assert.ok(Math.abs(w[i] - 0.5) < 1e-9 && Math.abs(w[i + 1] - 0.5) < 1e-9);
    assert.equal(sum(w), 1);
  }
  assert.deepEqual(out(ramp, 0, { Strength: 0 }), ramp.data);
  const curve = transfer([
    [0, 0],
    [50, 75],
    [100, 100],
  ]);
  assert.ok(curve[64] > 96 && Math.abs(curve[128] - 191.25) < 1);
});
test("2D grid merge removes both inner strokes. Frame-relative grain repeats at 2x", () => {
  const flat = (n) => image(n, n, () => [90, 90, 90, 255]);
  let p = {
    Density: 4,
    Guide: "Lattice",
    Stroke: 2,
    Color: "#ffffff",
    MergeCutoff: 1,
    MergeDepth: 1,
  };
  const d = out(flat(64), 35, p);
  for (let [x, y] of [
    [16, 8],
    [8, 16],
  ])
    assert.equal(d[4 * (64 * y + x)], 90);
  assert.equal(d[4 * (64 * 8 + 32)], 255);
  let a = out(flat(128), 20, { Size: 8, Chroma: 0 }),
    b = out(flat(256), 20, { Size: 8, Chroma: 0 });
  for (let i = 0; i < 128 * 128; i++)
    assert.equal(a[i * 4], b[4 * (512 * Math.floor(i / 128) + 2 * (i % 128))]);
});

import { createCanvas } from "@napi-rs/canvas";
import { encode, decode } from "fast-png";

// The unversioned screen uses short-side pitch and has no paper tooth.
test("Historical portrait halftone separates pitch from plate coverage and translation", () => {
  const flat = image(240, 360, () => [182, 182, 182, 255]);
  function scan(Frequency, KCoverage = 1, KOffsetX = 0) {
    const data = out(flat, 60, {
      Frequency,
      KCoverage,
      KOffsetX,
      C: false,
      M: false,
      Y: false,
      KAngle: 0,
      Gain: 0,
      KInk: "#000000",
      Paper: "#ffffff",
    }, { operatorVersion: undefined });
    let ink = 0,
      starts = [];
    for (let y = 24; y < 336; y++)
      for (let x = 24; x < 216; x++) {
        const i = (y * 240 + x) * 4;
        if (data[i] < 128) {
          ink++;
          if (y === 48 && data[i - 4] >= 128) starts.push(x);
        }
      }
    return { area: ink / (312 * 192), pitch: starts[1] - starts[0], starts };
  }
  const a = scan(20),
    b = scan(40),
    c = scan(20, 1.45);
  assert.deepEqual([a.pitch, b.pitch, c.pitch], [12, 6, 12]);
  assert.ok(c.area > a.area + 0.07);
  for (let shift = 1; shift <= 5; shift++) {
    const moved = scan(20, 1, shift);
    assert.equal(moved.area, a.area);
    assert.equal((moved.starts[0] - a.starts[0] + 12) % 12, shift);
  }
  console.log(
    "portrait pitch and ink",
    [a, b, c].map((s) => [s.pitch, s.area]),
  );
});
test("PNG sprite stays inside the keyed region and shadow extends the mark", () => {
  globalThis.OffscreenCanvas = createCanvas;
  const src = image(96, 72, (x) =>
    x < 48 ? [0, 0, 0, 255] : [255, 255, 255, 255],
  );
  const art = decode(
    encode(image(10, 10, (x, y) => [255, 0, 0, x + y < 13 ? 255 : 0])),
  );
  function fill(extra = {}, assets = { art }) {
    return render(
      src,
      graph([
        layer(43, {
          Shape: "Sprite",
          Scan: "art",
          Pitch: 24,
          Spread: 0,
          Variation: 0,
          Rotation: 0,
          Size: 0.45,
          ColorKey: true,
          Key: "#000000",
          Tolerance: 0.02,
          Paper: "#ffffff",
          ...extra,
        }),
      ]),
      null,
      assets,
    ).data;
  }
  assert.throws(() => fill({}, {}), /sprite PNG/i);
  const base = fill(),
    shadow = fill({ ShadowOpacity: 1, ShadowBlur: 0, ShadowX: 7, ShadowY: 0 });
  const px = (d, x, y) =>
    Array.from(d.slice((x + y * 96) * 4, (x + y * 96) * 4 + 3));
  assert.deepEqual(px(base, 12, 12), [255, 0, 0]);
  assert.deepEqual(px(base, 84, 12), [255, 255, 255]);
  assert.deepEqual(px(base, 20, 12), [255, 255, 255]);
  assert.deepEqual(px(shadow, 20, 12), [0, 0, 0]);
});
test("two blobs produce a caption above and a connection only between boxes", () => {
  globalThis.OffscreenCanvas = createCanvas;
  const src = image(128, 72, (x, y) =>
    y >= 32 && y < 48 && ((x >= 14 && x < 30) || (x >= 98 && x < 114))
      ? [255, 255, 255, 255]
      : [0, 0, 0, 255],
  );
  const draw = (p) => out(src, 74, { Markers: false, ...p });
  const a = draw({}),
    b = draw({ Caption: true }),
    c = draw({ Connections: "Solid" }),
    d = draw({ Connections: "Dashed" });
  const count = (v, y1, y2, x1 = 0, x2 = 128) => {
    let n = 0;
    for (let y = y1; y < y2; y++)
      for (let x = x1; x < x2; x++) {
        let i = 4 * (y * 128 + x);
        if (v[i] !== a[i]) n++;
      }
    return n;
  };
  assert.ok(count(b, 12, 32) > 0);
  assert.equal(count(b, 34, 72), 0);
  const across = (v) => count(v, 38, 42, 34, 94);
  assert.ok(across(c) > across(d) && across(d) > 0);
  assert.equal(count(c, 0, 36) + count(c, 44, 72), 0);
});
test("smooth masks restrict edited ROI through subtract, intersect and invert", () => {
  const m = mask("Gradient", { curve: "Smooth", feather: 0.2 });
  const apply = (operation, invert = false) =>
    render(
      ramp,
      graph([
        layer(
          13,
          { Mode: "Fill", Outline: 0, Threshold: 100 },
          {
            masks: [
              m,
              mask("Shape", {
                shape: "Ellipse",
                size: 0.23,
                feather: 0.05,
                operation,
                invert,
              }),
            ],
          },
        ),
      ]),
    ).data;
  const center = (32 * 65 + 38) * 4,
    outside = (32 * 65 + 58) * 4;
  const a = apply("Intersect"),
    b = apply("Subtract");
  assert.deepEqual(a, apply("Subtract", true));
  assert.equal(a[outside], ramp.data[outside]);
  assert.notEqual(b[outside], ramp.data[outside]);
  assert.equal(b[center], ramp.data[center]);
  assert.notEqual(a[center], ramp.data[center]);
});
test("Zoom Box changes impulse falloff along the radial line", () => {
  const curve = (Box) =>
    axis(out(dot, 70, { Samples: 12, CenterX: 0, Strength: 0.45, Box }), 1);
  const centroid = (a) => sum(a.map((v, i) => v * Math.abs(i - 32))) / sum(a);
  assert.ok(centroid(curve(true)) > centroid(curve(false)));
});

import fs from "node:fs";
import { unpack, pack } from "../app/src/graph.js";
test("all 220 saved 0.3 graphs migrate by copy without reapplying revised factory settings", () => {
  const records = JSON.parse(fs.readFileSync("qa/v3/inventory.json"));
  assert.equal(records.length, 220);
  function retains(before, after) {
    if (before.layers)
      before.layers.forEach((old, i) => retains(old, after.layers[i]));
    else
      for (const [key, value] of Object.entries(before.params))
        assert.deepEqual(
          after.params[key],
          before.id === 30 && key === "Distance" && value === "Luma"
            ? "Indexed"
            : before.id === 30 && key === "Palette" && value === "Adaptive"
              ? "Adaptive v7"
              : value,
          before.name + "." + key,
        );
    for (const key of ["name", "opacity", "blend", "enabled", "archived"])
      assert.equal(after[key], before[key]);
  }
  for (const { local } of records) {
    const old = {
      kind: "preset",
      version: 3,
      renderer: "raster-3",
      layers: [local],
    };
    const saved = JSON.stringify(old);
    const { g } = unpack(old);
    assert.equal(g.version, 11);
    assert.equal(saved, JSON.stringify(old));
    retains(local, g.layers[0]);
    assert.deepEqual(unpack(JSON.parse(JSON.stringify(pack(g)))).g, g);
  }
  for (const file of ["Echo-v3.project.json", "Shift-v3.preset.json"]) {
    const saved = JSON.parse(fs.readFileSync("samples/" + file));
    const { g } = unpack(saved);
    assert.equal(g.version, 11);
    assert.equal(saved.version, 3);
  }
});
