import test from "node:test";
import assert from "node:assert/strict";
import { graph, layer, resetOperator, validate } from "../app/src/graph.js";
import { render } from "../app/src/render.js";
import { randomize } from "../app/src/inspector.js";
import { fixture, reopen } from "./operators/contract.js";
import { catalog } from "../app/src/recipes.js";
import mapping from "../qa/v101/mapping.json" with { type: "json" };

const at = (img, x, y) => 4 * (y * img.width + x);
function pixels(src, node, debug = null) {
  return render(src, graph([node]), null, {}, debug).data;
}
test("CAP181 old pixel pupil and grid graphs stay editable. Reset is an explicit transition", () => {
  for (const id of [35, 66]) {
    const l = layer(id, {}, { operatorVersion: undefined });
    delete l.operatorVersion;
    const original = graph([l]);
    assert.deepEqual(reopen(original), original);
    assert.equal(l.params[id === 35 ? "MarkerStroke" : "Samples"], undefined);
    randomize(l);
    validate(original);
    assert.equal(l.params[id === 35 ? "MarkerStroke" : "Samples"], undefined);
    assert.deepEqual(resetOperator(l), layer(id));
    const archived = layer(id, {}, { archived: true });
    assert.equal(archived.operatorVersion, undefined);
    assert.deepEqual(reopen(graph([archived])).layers[0], archived);
  }
});
test("CAP181 pupil mask and defocus travel scale with frame height in portrait", () => {
  const img = fixture(41, 80, 0),
    l = layer(
      66,
      { Radius: 0.25, CenterY: 0.50625, Feather: 1 },
      { uid: "dof" },
    );
  const mask = () => pixels(img, l, { uid: "dof", key: "PreviewFocus" });
  const a = mask();
  for (const [x, v] of [
    [20, 0],
    [30, 128],
    [40, 255],
  ])
    assert.equal(a[at(img, x, 40)], v);
  l.params.InvertMask = true;
  const b = mask();
  assert.equal(b[at(img, 20, 40)], 255);
  assert.equal(b[at(img, 40, 40)], 0);
  l.params.Strength = 0;
  assert.deepEqual(pixels(img, l), img.data);
});
test("CAP181 annular aperture retains a fractional shoulder at the fourth zero-based tap", () => {
  const width = 100,
    height = 320,
    data = new Uint8ClampedArray(width * height * 4);
  for (let i = 3; i < data.length; i += 4) data[i] = 255;
  const src = { width, height, data };
  data[at(src, 50, 24)] = 100;
  const n = layer(66, {
    Radius: 0.01,
    Strength: 0.07,
    Samples: 10,
    Roundness: 1,
    Catadioptric: 0.7,
  });
  const v = pixels(src, n)[at(src, 65, 27)];
  assert.ok(Math.abs(v - 7) <= 1, v);
});
test("CAP181 variation 0 samples inverse UV in tile space, independent of seed", () => {
  const img = fixture(32, 16, 0);
  const node = layer(35, {
    Density: 2,
    Variation: 0,
    UVx: 0.25,
    UVy: 0.5,
    StretchX: 1,
    StretchY: 1,
    Stroke: 0,
    Marker: "Off",
  });
  const output = pixels(img, node);
  for (const [x, y, sx, sy] of [
    [5, 5, 3, 9],
    [0, 15, 1, 12],
  ]) {
    const a = at(img, x, y),
      b = at(img, sx, sy);
    assert.deepEqual(output.slice(a, a + 4), img.data.slice(b, b + 4));
  }
  node.params.Seed = 171;
  assert.deepEqual(output, pixels(img, node));
  node.params.Variation = 1;
  assert.notDeepEqual(output, pixels(img, node));
});
test("CAP181 all six lens instances use their own panel units, including bypass", () => {
  const nodes = catalog
    .flatMap((x) => x.node.layers)
    .filter((l) => l.id === 66);
  assert.equal(nodes.length, 6);
  for (const { slot, params: p, operatorVersion } of nodes) {
    const n = mapping.find((m) => m.slot === slot).fields.map((f) => f.value);
    assert.equal(operatorVersion, 2);
    assert.deepEqual(
      [
        p.CenterX,
        -p.CenterY,
        p.Radius,
        p.Aspect,
        p.Rotation,
        p.Feather,
        p.Strength,
        p.Samples,
        p.Blades,
        p.Roundness,
        p.BladeRotation,
        p.ApertureFeather,
        p.Anamorphic,
        p.Catadioptric,
        p.InvertMask,
      ],
      n.slice(1, 16),
    );
  }
});
