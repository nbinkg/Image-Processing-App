import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { decode, encode } from "fast-png";
import { graph, layer, mask, pack, unpack } from "../app/src/graph.js";
import { render, coverage, blend } from "../app/src/render.js";
import { flatten } from "../app/src/io.js";
import { recipes } from "../app/src/recipes.js";
import { compare } from "../scripts/measure.js";

function fixture(width, height, fn) {
  let data = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < width * height; i++)
    data.set(fn(i % width, (i / width) | 0), i * 4);
  return { data, width, height };
}
const digest = (img) => Buffer.from(decode(encode(img)).data);
// Preserve the unmarked cell integrator. Current K-only plate phase is tested separately.
test("Historical 4×4 mark translated two pixels keeps ink within the cell", () => {
  let ink = [];
  for (let shift of [0, 2]) {
    let a = fixture(128, 128, (x, y) =>
      Math.abs(x - 64 - shift + 0.5) < 2 && Math.abs(y - 64 + 0.5) < 2
        ? [0, 0, 0, 255]
        : [255, 255, 255, 255],
    );
    let out = render(
      a,
      graph([
        layer(60, {
          C: false,
          M: false,
          Y: false,
          KAngle: 0,
          Frequency: 8,
          KInk: "#000000",
          Gain: 0,
          Paper: "#ffffff",
        }, { operatorVersion: undefined }),
      ]),
    );
    let bytes = digest(out);
    ink.push(bytes.reduce((n, v, i) => n + (i % 4 === 0 ? 1 - v / 255 : 0), 0));
  }
  console.log("integrated black area", ink);
  assert.ok(ink[0] > 10 && ink[0] < 30);
  assert.equal(ink[0], ink[1]);
});
test("Hidden RGB, fractional edges, both mattes and paper modes", () => {
  const src = (hidden) =>
    fixture(137, 189, (x, y) =>
      Math.abs(x - y / 2 - 9) < 1
        ? [30, 45, 12, x % 2 ? 255 : 84]
        : [...hidden, 0],
    );
  let a = src([0, 0, 0]),
    b = src([247, 100, 40]);
  for (let Opaque of [true, false]) {
    let chain = [layer(35, { Stroke: 1.2 }), layer(40), layer(60, { Opaque })];
    for (let list of [...chain.map((l) => [l]), chain]) {
      let g = graph(list),
        x = render(a, g),
        y = render(b, g);
      for (let bg of ["#000000", "#ffffff"])
        assert.deepEqual(flatten(x.data, bg), flatten(y.data, bg));
      if (list.at(-1).id === 60) {
        let before = render(a, graph(list.slice(0, -1)));
        assert.ok(
          x.data.every(
            (v, i) => i % 4 !== 3 || v === (Opaque ? 255 : before.data[i]),
          ),
        );
        assert.deepEqual(digest(x), digest(y));
      }
    }
  }
});
test("Masks work on the input to their owner. Overlay never modifies output.", () => {
  const img = fixture(
    3,
    1,
    (x) =>
      [
        [255, 0, 0, 255],
        [0, 255, 0, 255],
        [127, 127, 127, 255],
      ][x],
  );
  const shape = mask("Shape", { shape: "Rectangle", size: 0.4, feather: 0 });
  const grad = mask("Gradient", {
    x: 0.33,
    feather: 0.01,
    operation: "Intersect",
  });
  const pick = (masks) =>
    [0, 4, 8].map((i) => coverage(masks, img.data, i, 3, 1));
  assert.deepEqual(pick([shape, grad]), [0, 1, 1]);
  assert.deepEqual(
    pick([shape, { ...grad, operation: "Subtract" }]),
    [1, 0, 0],
  );
  for (let [channel, low, high, expected] of [
    ["Luminance", 0.6, 0.9, [0, 1, 0]],
    ["Saturation", 0.8, 1, [1, 1, 0]],
    ["Hue", 0.29, 0.4, [0, 1, 0]],
  ]) {
    let range = mask("Range", { channel, low, high, feather: 0 });
    assert.deepEqual(pick([range]), expected);
    assert.deepEqual(pick([{ ...range, enabled: false }]), [1, 1, 1]);
  }
  const g = graph([layer(3, { Exposure: -1 }, { masks: [shape, grad] })]);
  let out = digest(render(img, g));
  assert.notDeepEqual(out, digest(render(img, g, { path: "0", index: 0 })));
  assert.deepEqual(out, digest(render(img, g)));
});
test("Mapped UV ignores seed and hard light uses the upper channel", () => {
  const g = structuredClone(recipes[0].node.layers.at(-1));
  let a = fixture(97, 151, (x, y) => [x, y, x + y, 255]),
    result = () => digest(render(a, graph([g])));
  let first = result();
  g.params.Seed += 10;
  assert.deepEqual(result(), first);
  assert.equal(blend(80, 0, "Hard Light"), 0);
  assert.equal(blend(80, 255, "Hard Light"), 255);
  assert.equal(blend(80, 64, "Hard Light"), (80 * 128) / 255);
});
test("Portrait comparator uses actual dimensions, explicit ID and half-open exclusion", () => {
  let a = fixture(211, 350, () => [255, 255, 255, 255]),
    b = structuredClone(a);
  b.data.fill(0, (310 * 211 + 99) * 4, (310 * 211 + 101) * 4);
  let { native, local } = compare(a, b, "preset:shift", [99, 310, 101, 311]);
  assert.deepEqual(native, local);
  assert.equal(local.n, 211 * 350 - 2);
  assert.throws(() =>
    compare(a, { ...a, height: 211 }, "preset:shift", [0, 0, 0, 0]),
  );
});
test("Empty stacks, independent instances and v1 migration", () => {
  for (let r of recipes) {
    let g = graph([r.node]),
      restored = unpack(JSON.parse(JSON.stringify(pack(g)))).g;
    assert.deepEqual(restored, g);
    assert.equal(new Set(g.layers[0].layers).size, g.layers[0].layers.length);
  }
  for (let file of ["Fluxform.project", "Shift.preset"]) {
    const { g } = unpack(
      JSON.parse(fs.readFileSync("samples/" + file + ".json")),
    );
    assert.equal(g.version, 11);
  }
  for (let [i, ids] of [
    [1, [76, 2, 60, 35]],
    [5, [72, 2, 13, 35, 72, 75, 56, 55]],
    [6, [70, 76, 2, 61]],
  ])
    assert.deepEqual(
      recipes[i - 1].node.layers.map((l) => l.id),
      ids,
    );
  for (let [i, disabled] of [
    [5, [75, 56]],
    [79, [18, 76, 31, 32, 2, 4, 2, 71, 72]],
    [86, [72, 75]],
  ])
    assert.deepEqual(
      recipes[i - 1].node.layers.filter((l) => !l.enabled).map((l) => l.id),
      disabled,
    );
  assert.deepEqual(
    recipes[5].node.layers[0].masks.map((m) => m.type),
    ["Shape", "Range"],
  );
});

test("v1 catalog migration, per-channel curve points do not alias", () => {
  const rows = JSON.parse(fs.readFileSync("qa/inventory.json"));
  assert.equal(rows.length, 219);
  for (let {
    details: { recipe, spec },
  } of rows) {
    const l = recipe || {
      ...layer(spec.id),
      params: Object.fromEntries(
        Object.entries(spec.controls).map(([k, v]) => [k, v.value]),
      ),
    };
    // The 77 v1 Add descriptors predate operatorVersion. Borrow the
    // wrapper only, never the live algorithm marker (e.g. Thermal v2).
    // Keep all 142 serialized preset recipes exactly as recorded.
    if (!recipe) delete l.operatorVersion;
    let { g } = unpack(
      JSON.parse(
        JSON.stringify({
          kind: "preset",
          renderer: "raster-1",
          version: 1,
          layers: [l],
        }),
      ),
    );
    assert.equal(g.version, 11);
    assert.equal(g.layers[0].name, l.name);
    if (!recipe && (spec.id === 9 || spec.id === 12)) {
      const migrated = g.layers[0];
      assert.equal(migrated.operatorVersion, undefined);
      if (spec.id === 12) {
        assert.equal(migrated.params.Gradient, "Heat");
        assert.ok(!("ShadowOffset" in migrated.params));
        assert.throws(() => unpack(pack(graph([{...migrated, operatorVersion:2}]))), /Thermal \/ ShadowOffset/);
      } else {
        assert.equal(migrated.params.DarkKelvin, 6500);
        assert.equal(migrated.params.HighlightKelvin, 6500);
        assert.equal(migrated.params.Gamma, 1);
      }
    }
  }
  const curves = layer(2).params;
  curves.Red[0][1] = 19;
  assert.equal(curves.Green[0][1], 0);
});
