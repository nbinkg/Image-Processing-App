import "../scripts/capture/preload.js";
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { decode, encode } from "fast-png";
import {
  layer,
  graph,
  mask,
  pack,
  unpack,
  validate,
} from "../app/src/graph.js";
import { recipes, resetDefaults } from "../app/src/recipes.js";
import { render } from "../app/src/render.js";
import { transfer, naturalCurve, lum } from "../app/src/core.js";
import { adaptivePalette, threshold } from "../app/src/draw.js";
import { stocks } from "../app/src/film.js";
import { surface } from "../app/src/spatial.js";
import { PrefixCache } from "../app/src/accelerate.js";
import { draftParams } from "../app/src/proxy.js";
import originals from "../app/src/originals.json" with { type: "json" };
import knots from "../app/src/observed-knots.json" with { type: "json" };
const sha = (b) => createHash("sha256").update(b).digest("hex");
const ramp = (n = 256, h = 1, fn = (x) => [x, x, x, 255]) => ({
  width: n,
  height: h,
  data: Uint8ClampedArray.from(
    Array.from({ length: n * h }, (_, j) => fn(j % n, (j / n) | 0)).flat(),
  ),
});
const fx = (id, p = {}, src = ramp()) =>
  render(src, graph([layer(id, p)])).data;
const node = (ref) =>
  structuredClone(recipes.find((r) => r.ref === "preset:" + ref).node);
const diagonal = [
  [0, 0],
  [100, 100],
];
test("Curves Add and Reset preserve every code, alpha and invisible RGB", () => {
  const src = ramp(256, 3, (x, y) => [x, 255 - x, x ^ 23, [255, 87, 0][y]]);
  for (const p of [layer(2).params, resetDefaults(2)]) {
    for (const k of ["Master", "Red", "Green", "Blue"])
      assert.deepEqual(p[k], diagonal);
    assert.deepEqual(fx(2, p, src), src.data);
  }
});
test("Natural with nonuniform knots fits the five plateau graph samples and stays flat outside endpoints", () => {
  const p = [
    [0, 0],
    [25.35, 50.24],
    [74.64, 50.24],
    [100, 100],
  ];
  const table = transfer(p, "Natural");
  assert.deepEqual(
    [64, 96, 128, 160, 192].map((i) => Math.round(table[i])),
    [127, 140, 128, 117, 130],
  );
  const f = naturalCurve([
    [20, 10],
    [60, 25],
    [80, 70],
  ]);
  assert.equal(f(0), 25.5);
  assert.equal(f(255), 178.5);
  assert.equal(f(153), 63.75);
  const linear = naturalCurve([
    [20, 10],
    [80, 70],
  ]);
  assert.ok(Math.abs(linear(127.5) - 102) < 1e-10);
});
test("Master first in encoded RGB, continuous composition through fractional output, one clamp at end", () => {
  const Master = [
      [0, 0],
      [50, 75],
      [100, 100],
    ],
    Red = [
      [0, 0],
      [50, 25],
      [100, 100],
    ];
  const out = fx(2, { Master, Red });
  const m = naturalCurve(Master),
    r = naturalCurve(Red);
  let different = 0;
  for (let x = 0; x < 256; x++) {
    assert.deepEqual(
      out.slice(x * 4, x * 4 + 4),
      Uint8ClampedArray.of(r(m(x)), m(x), m(x), 255),
    );
    different += +(Math.round(r(Math.round(m(x)))) !== out[x * 4]);
  }
  assert.ok(different > 25);
  assert.ok(Math.abs(out[128 * 4] - r(m(128))) < 0.51);
  assert.ok(Math.abs(out[128 * 4] - m(r(128))) > 20);
});
test("All observed slots instantiate independently. Historical Teal and Peach stays on Legacy.", () => {
  const slots = recipes.flatMap((r) => r.node.layers).filter((l) => l.id === 2);
  assert.equal(slots.length, 111);
  assert.equal(new Set(slots.map((l) => l.slot)).size, 111);
  for (const l of slots) {
    const { ApplyMode, ...geometry } = l.params;
    if (l.params.Interpolation !== "Legacy")
      assert.deepEqual(geometry, knots[l.slot]);
    assert.ok(knots[l.slot]);
    validate(graph([{ ...l, params: { ...knots[l.slot], ApplyMode } }]));
  }
  const src = decode(readFileSync("samples/portrait7.png"));
  const original = originals.port["preset:teal and peach"];
  assert.equal(
    sha(render(src, graph([original])).data),
    "ce4679a1bc1a183d2fe0f79e29246420eeea5030891f4a76369382b63f0af0e0",
  );
  assert.equal(Object.keys(originals.port).length, 142);
  for (const n of Object.values(originals.port)) validate(graph([n]));
});
test("Nearest luma is order invariant and monotone, Indexed retains the palette ramp", () => {
  const Swatches = [
    "#102071",
    "#ffee00",
    "#c0011a",
    "#4480fa",
    "#ffffff",
    "#111111",
  ];
  const out = (Distance, s) =>
    fx(30, {
      Palette: "Custom",
      Swatches: s,
      Distance,
      Strength: 0,
      Gamma: 1,
      Scale: 1,
    });
  const a = out("Luma", Swatches),
    reverse = Swatches.toReversed();
  assert.deepEqual(a, out("Luma", reverse));
  for (let j = 4; j < a.length; j += 4) assert.ok(lum(a, j) >= lum(a, j - 4));
  assert.notDeepEqual(out("Indexed", Swatches), out("Indexed", reverse));
  assert.notDeepEqual(a, out("RGB", Swatches));
  assert.notDeepEqual(out("RGB", Swatches), out("Perceptual", Swatches));
});
test("Adaptive ignores invisible colors, weights alpha and keeps distinct populations", () => {
  const src = ramp(
    4,
    1,
    (x) =>
      [
        [255, 0, 0, 255],
        [0, 0, 255, 255],
        [20, 20, 20, 0],
        [254, 0, 0, 1],
      ][x],
  );
  assert.deepEqual(adaptivePalette(src.data, 18), [
    [0, 0, 255],
    [255, 0, 0],
  ]);
  const p = layer(30).params;
  assert.deepEqual(
    [p.Palette, p.Colors, p.Scale, p.Gamma, p.Strength],
    ["Adaptive", 18, 2, 1.6, 2],
  );
});
test("Gamma threshold, pattern and block pitch operate independently", () => {
  const src = ramp(256, 4);
  const params = {
    Palette: "Custom",
    Swatches: ["#000000", "#ffffff"],
    Scale: 1,
    Gamma: 1,
    Distance: "Luma",
    Strength: 0,
  };
  assert.equal(
    fx(30, params, src).findIndex((v, i) => i % 4 === 0 && v > 0) / 4,
    128,
  );
  assert.equal(
    fx(30, { ...params, Gamma: 2 }, src).findIndex(
      (v, i) => i % 4 === 0 && v > 0,
    ) / 4,
    64,
  );
  const d = fx(
    30,
    { ...params, Scale: 2, Pattern: "Checker", Strength: 2 },
    ramp(8, 8, () => [128, 128, 128, 255]),
  );
  for (let i = 0; i < 64; i++)
    assert.equal(d[i * 4], 255 * threshold("Checker", (i % 8) >> 1, i >> 4, 0));
});
test("Riso solo plates preserve disabled channels and alpha across patches", () => {
  const src = ramp(7, 1, (x) => [
    ...[
      [255, 0, 0],
      [0, 255, 0],
      [0, 0, 255],
      [255, 255, 0],
      [255, 0, 255],
      [0, 255, 255],
      [128, 128, 128],
    ][x],
    x === 3 ? 128 : 255,
  ]);
  const p = { ...node("riso print").layers[1].params, Grain: 0, Opaque: false };
  for (const k of Object.keys(p)) if (k.startsWith("Shift")) p[k] = 0;
  for (const Solo of ["A", "B", "C"]) {
    const out = fx(58, { ...p, Solo }, src);
    assert.equal(out[15], 128);
    assert.notDeepEqual(
      out,
      fx(58, { ...p, Solo, ["Enable" + Solo]: false }, src),
    );
  }
  const plain = fx(58, p);
  for (let j = 4; j < plain.length; j += 4)
    for (let k = 0; k < 3; k++) assert.ok(plain[j + k] >= plain[j - 4 + k]);
});
test("Each Instant Film stock has separate tone, color and neutral bypass", () => {
  const src = ramp(256, 2, (x, y) =>
    y ? [x, 95, 255 - x, 127] : [x, x, x, 255],
  );
  for (const Stock of Object.keys(stocks)) {
    const f = (ToneStrength, ColorStrength) =>
      fx(16, { Stock, ToneStrength, ColorStrength }, src);
    assert.deepEqual(f(0, 0), src.data);
    assert.notDeepEqual(f(1, 0), f(0, 1));
    assert.notDeepEqual(f(1, 1), f(1, 0));
    assert.notDeepEqual(f(1, 1), f(0, 1));
  }
});
test("Tile is in pixels, Fill is normalized. Paper pitch uses one scale conversion.", () => {
  for (const Fit of ["Tile", "Fill", "Stretch"]) {
    const p = { Map: "Scan", Fit, Zoom: 1.6 };
    assert.equal(draftParams(44, p, 0.25).Zoom, Fit === "Tile" ? 0.4 : 1.6);
  }
  for (const Source of ["Dust", "Fibres", "Cotton", "Deckle", "Scratches"]) {
    const p = { Source, Scale: 37 };
    const d = draftParams(75, p, 0.25);
    for (let x = 1; x < 36; x++)
      assert.equal(
        surface(Source, x, 4, d.Scale, 13),
        surface(Source, x * 4, 16, p.Scale, 13),
      );
  }
});
test("Every new material has stable RGBA across blend choices and respects zero Mix", () => {
  const src = ramp(31, 24, () => [0, 0, 0, 255]);
  for (const Source of ["Dust", "Fibres", "Cotton", "Deckle", "Scratches"]) {
    const p = { Source, Scale: 9, Mix: 1 };
    assert.deepEqual(
      fx(75, p, src),
      fx(75, { ...p, InternalBlend: "Screen" }, src),
    );
    assert.deepEqual(fx(75, { ...p, Mix: 0 }, src), src.data);
  }
});
test("Two-frame cache reuses deepest Riso prefix on raw PNG bytes and counts group alias once", () => {
  const src = decode(readFileSync("samples/line8.png"));
  const cache = new PrefixCache(2 * src.data.byteLength);
  const n = node("riso print"),
    g = graph([n]);
  const run = () => {
    const profile = [];
    const out = render(src, g, null, {}, null, { cache, profile });
    assert.deepEqual(out.data, render(src, g).data);
    assert.equal(cache.bytes, 2 * src.data.byteLength);
    assert.equal(sha(out.data), sha(decode(encode(out)).data));
    return profile.filter((p) => !p.hit);
  };
  assert.equal(run().length, 10);
  n.layers.at(-1).opacity = 0.75;
  assert.deepEqual(
    run().map((p) => p.id),
    [2],
  );
  assert.deepEqual(run(), []);
});
test("Pin checkpoint before selected layer even with room for one frame", () => {
  const src = ramp(),
    cache = new PrefixCache(src.data.byteLength);
  const n = node("riso print"),
    g = graph([n]);
  n.layers[7].uid = "target";
  const run = () => {
    const profile = [];
    const out = render(src, g, null, {}, null, {
      cache,
      active: "target",
      profile,
    });
    assert.deepEqual(out.data, render(src, g).data);
    return profile.filter((p) => !p.hit);
  };
  run();
  n.layers[7].masks = [mask("Gradient")];
  assert.equal(run().length, 3);
});
test("Migrating a V7 project changes neither its bytes nor saved curve and indexed palette behavior", () => {
  const file = JSON.parse(readFileSync("samples/Faded-Copy-v7.preset.json")),
    copy = structuredClone(file);
  const g = unpack(file).g;
  assert.deepEqual(file, copy);
  const d = g.layers.flatMap((n) => n.layers ?? n).find((l) => l.id === 30);
  assert.equal(d.params.Distance, "Indexed");
  assert.deepEqual(unpack(pack(g)).g, g);
});
