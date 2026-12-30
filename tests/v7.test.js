import "../scripts/capture/preload.js";
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { decode } from "fast-png";
import { createHash } from "node:crypto";
import { render } from "../app/src/render.js";
import { layer, graph, group, mask, pack, unpack } from "../app/src/graph.js";
import { recipes } from "../app/src/recipes.js";
import { pupil } from "../app/src/blur.js";
const img = (f, w = 41, h = 36) => ({
  width: w,
  height: h,
  data: Uint8ClampedArray.from(
    Array.from({ length: w * h }, (_, i) => f(i % w, Math.floor(i / w))).flat(),
  ),
});
const ramp = img((x, y) => [x * 6, y * 7, x ^ y, x % 5 ? 255 : 127]);
const fx = (l, input = ramp, assets = {}) =>
  render(input, graph([l]), null, assets).data;
const hash = (d) => createHash("sha256").update(d).digest("hex");
const recipe = (n) => recipes.find((r) => r.ref === "preset:" + n).node;
test("Saved Teal and Peach retains the 0.6 approved baseline after migration", () => {
  const saved = unpack(
    JSON.parse(fs.readFileSync("samples/Teal-and-Peach-v7.preset.json")),
  ).g.layers[0];
  for (const [f, h] of Object.entries(
    JSON.parse(fs.readFileSync("qa/v7/teal.json")),
  ))
    assert.equal(hash(fx(saved, decode(fs.readFileSync(f)))), h);
});
test("factory separates repeat slots, three riso inks and shared paper roles", () => {
  const a = recipe("riso print").layers;
  assert.equal(new Set(a.map((l) => l.slot)).size, 10);
  assert.equal(a[1].params.EnableC, true);
  assert.notEqual(a[1].params.InkA, layer(58).params.InkA);
  assert.deepEqual(
    a.filter((l) => l.id === 75).map((l) => l.params.Mix),
    [1, 0.61, 0.83, 1],
  );
  // Original scan identities from the three native stock groups. Comparing
  // procedural material IDs after promotion compares undefined to undefined.
  const dust = "stock:sha256:968ba8d0f94ae828af4796ebc122c39e6bfaea7382af166d1875c28eb4558bf1";
  const specks = "stock:sha256:ae33117be52cfeeb61c291f88bf9d03113098ce462b29a12591e7ded0b0aae0a";
  const grain = "stock:sha256:90ba82e635439ca56e1de72f7f85b5c663c5cdeecae55017ab3c7b613c369a6a";
  assert.deepEqual(
    [2, 4, 5, 7, 8].map(i => a[i].params.Scan),
    [dust, specks, specks, grain, grain],
  );
});
test("factory carries ordered Crystals swatches through kernel", () => {
  const a = recipe("faded copy").layers[2];
  assert.equal(a.params.Swatches.length, 18);
  const out = fx(a),
    palette = new Set(a.params.Swatches);
  for (let j = 0; j < out.length; j += 4)
    assert.ok(
      palette.has("#" + Buffer.from(out.slice(j, j + 3)).toString("hex")),
    );
});
test("Instant Film separates color and tone responses", () => {
  assert.notEqual(layer(16).params.Stock, "Soft");
  const a = fx(layer(16));
  for (let k of ["ColorStrength", "ToneStrength"])
    assert.notEqual(hash(a), hash(fx(layer(16, { [k]: 0 }))));
});
test("Mapped fast and scalar agree with invisible lattice", () => {
  for (const x of [0.7, -0.7, 0.5]) {
    const params = {
      Density: 12,
      Layout: "Mapped",
      Offsets: "5,0",
      UVx: x,
      UVy: 0,
      Wrap: false,
      Stroke: 0,
    };
    assert.equal(
      hash(fx(layer(35, { ...params, Guide: "Lattice" }))),
      hash(fx(layer(35, { ...params, Guide: "Off" }))),
    );
  }
});
test("empty nested group cannot blend backdrop with itself", () => {
  for (const blend of ["Multiply", "Screen", "Difference"])
    for (const children of [
      [],
      [layer(3, {}, { enabled: false })],
      [group("empty", [])],
    ]) {
      const node = {
        ...group("test", children),
        blend,
        masks: [mask()],
        opacity: 0.7,
      };
      assert.equal(hash(fx(node)), hash(ramp.data));
    }
});
test("Layer Mix frame reads texture not image and exact zero key rejects exact green", () => {
  for (const v of [20, 180]) {
    const input = img(() => [v, v, v, 255]);
    const f = fx(
      layer(75, {
        Source: "Frame",
        UnderLow: 0.5,
        Mix: 1,
        Scale: 3,
        Channel: "Red",
      }),
      input,
    );
    assert.equal(f[0], 245);
    const k = fx(
      layer(75, {
        Source: "Scan",
        Scan: "s",
        KeyEnabled: true,
        Key: "#00ff00",
        Tolerance: 0,
        Softness: 0,
        Mix: 1,
      }),
      input,
      { s: img(() => [0, 255, 0, 255]) },
    );
    assert.equal(hash(k), hash(input.data));
  }
});
test("DOF pupil support remains nonempty across annulus sweep", () => {
  for (let Strength = 1; Strength <= 4; Strength++)
    for (const Blades of [3, 4, 6])
      for (const BladeRotation of [0, 17, 60])
        for (const Catadioptric of [0.7, 0.71, 0.74, 0.75, 0.76, 0.94, 0.95])
          assert.ok(
            pupil(
              layer(66, { Strength, Blades, BladeRotation, Catadioptric }, {operatorVersion:undefined})
                .params,
            ).length,
          );
});
test("final Perspective projection honors transparent background", () => {
  const a = fx(layer(52, { Shear: 0.72, BackgroundAlpha: 0 }));
  assert.ok(a.some((v, i) => i % 4 === 3 && !v));
});
test("Pixel Sort after color uses one color per connected streak", () => {
  const a = fx(
    layer(34, {
      Angle: 0,
      Low: 0,
      High: 1,
      ColorMode: "Random",
      ColorAmount: 1,
    }),
    img((x) => [x * 7, x * 7, x * 7, 255], 32, 1),
  );
  assert.equal(new Set(a.filter((_, j) => j % 4 === 0)).size, 1);
});
test("Double Hi-Res raster and chromatic film crystals remain active", () => {
  for (const [id, p, k] of [
    [26, { Mode: "Double Hi-Res" }, "Raster43"],
    [20, { Chroma: 1 }, "Crystals"],
  ]) {
    const run = (v) => hash(fx(layer(id, { ...p, [k]: id === 26 ? !!v : v })));
    assert.notEqual(run(0), run(1));
  }
});
test("all MacPaint density indices remain distinct in each pattern", () => {
  for (const Pattern of ["Weave", "Dots", "Bars"])
    assert.equal(
      new Set(
        Array.from({ length: 38 }, (_, i) =>
          hash(fx(layer(27, { Pattern, Scale: 1, Patterns: [i] }))),
        ),
      ).size,
      38,
    );
});

import { resolveFactory } from "../app/src/recipes.js";
import book from "../app/src/recipe-settings.json" with { type: "json" };
import { identity } from "../scripts/case.js";
test("slot contract rejects schema, ambiguity, missing swatches and operator swaps", () => {
  const ref = "preset:faded copy",
    b = structuredClone(book),
    entry = b.presets[ref],
    key = entry.order[2];
  entry.order.reverse();
  assert.equal(
    resolveFactory(ref, b).node.layers[1].params.Swatches.length,
    18,
  );
  for (const mutate of [
    () => b.version++,
    () => entry.order.push(key),
    () => (entry.slots[key].operator = "effect:contrast"),
    () => delete b.palettes[entry.slots[key].paletteId],
  ]) {
    const copy = structuredClone(b);
    mutate();
    assert.throws(() => resolveFactory(ref, b));
    Object.assign(b, { version: copy.version, palettes: copy.palettes });
    Object.assign(entry, copy.presets[ref]);
  }
});
test("Relief is transparent in the gaps of a Normal matte, neutral around middle gray for contrast blends", () => {
  const a = img((x) => [x * 6, x * 6, x * 6, 255]);
  for (const InternalBlend of [
    "Normal",
    "Hard Light",
    "Overlay",
    "Soft light",
    "Screen",
    "Multiply",
  ]) {
    const output = fx(
      layer(75, { InternalBlend, Source: "Relief", Scale: 8, Mix: 1 }),
      a,
    );
    const mean = (x) =>
      Array.from(
        { length: 20 },
        (_, y) => output[4 * ((y + 6) * 41 + x)],
      ).reduce((a, b) => a + b) / 20;
    assert.ok(mean(32) > mean(8) + 55, InternalBlend);
  }
});
test("identity binds scan contents with stable key order", () => {
  const key = (assets) =>
    identity("effect:layer mix", "A", graph([layer(75)]), 41, 36, { assets })
      .key;
  const a = { sha256: hash("A") },
    b = { sha256: hash("B") };
  assert.equal(key({ a, b }), key({ b, a }));
  assert.notEqual(key({ a, b }), key({ a, b: a }));
});
test("three inks multiply independently, registration moves only selected plate, alpha can be preserved", () => {
  const base = recipe("riso print").layers[1].params;
  const input = img((x) => (x === 14 ? [0, 0, 0, 255] : [255, 255, 255, 255]));
  const plate = (Solo, extra = {}) =>
    fx(
      layer(58, {
        ...base,
        Grain: 0,
        ShiftX: 0,
        ShiftY: 0,
        ShiftAX: 0,
        ShiftAY: 0,
        ShiftCX: 0,
        ShiftCY: 0,
        NormalizedRegistration: false, // v7 explicitly measures pixels
        Solo,
        ...extra,
      }),
      input,
    );
  const idx = 56,
    paper = plate("All").slice(0, 3);
  for (let k = 0; k < 3; k++) {
    const expect = Array.from("ABC").reduce(
      (n, s) => (n * plate(s)[idx + k]) / paper[k],
      paper[k],
    );
    assert.ok(Math.abs(plate("All")[idx + k] - expect) < 2);
  }
  assert.equal(hash(plate("A")), hash(plate("A", { ShiftCX: 2 })));
  assert.deepEqual(
    plate("C").slice(idx, idx + 3),
    plate("C", { ShiftCX: 2 }).slice(idx - 8, idx - 5),
  );
  assert.equal(fx(layer(58, { ...base, Opaque: false }))[3], 127);
});
