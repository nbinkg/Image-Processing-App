import test from "node:test";
import assert from "node:assert/strict";
import {
  graph,
  layer,
  operatorFlags,
  resetOperator,
} from "../app/src/graph.js";
import { render } from "../app/src/render.js";
import { catalog } from "../app/src/recipes.js";
import { fixture, reopen } from "./operators/contract.js";
import { build, colors, chart } from "../scripts/capture/contract141.js";
import { decode } from "fast-png";
const negative = { Strength: -1, Threshold: 1, Ringing: 1 };
const old = (params) => {
  const l = layer(71, params);
  delete l.operatorVersion;
  return l;
};
const image = (src, l) => render(src, graph([l])).data;
test("CAP141 opaque Normal 50% and the matrix after it expose intermediate byte rounding", () => {
  const src = decode(chart());
  const a = render(src, build("A")),
    b = render(src, build("AB"));
  for (let j = 0; j < colors.length; j++) {
    const i =
      4 *
      (Math.floor((((j % 7) + 0.5) * 480) / 7) +
        (40 + 80 * Math.floor(j / 7)) * 480);
    assert.deepEqual(Array.from(src.data.slice(i, i + 3)), colors[j]);
    assert.deepEqual(Array.from(a.data.slice(i, i + 4)), [128, 128, 128, 255]);
    assert.deepEqual(Array.from(b.data.slice(i, i + 4)), [194, 194, 194, 255]);
  }
});
test("CAP141 isolated line endpoint and 2D impulse separate a tent from a cross or wide Gaussian", () => {
  const src = fixture(11, 9, 2);
  const at = (x, y) => 4 * (y * 11 + x);
  for (let i = 0; i < src.data.length; i += 4)
    src.data.set([64, 64, 64, 255], i);
  src.data.set([192, 192, 192, 255], at(5, 4));
  const expected = [0, 1, 2, 1, 0];
  for (const Ringing of [0, 0.2, 1]) {
    const d = image(src, layer(71, { ...negative, Ringing }));
    for (let y = 0; y < 5; y++)
      for (let x = 0; x < 5; x++)
        assert.equal(d[at(3 + x, 2 + y)], 64 + 8 * expected[y] * expected[x]);
  }
  for (let y = 4; y < 9; y++) src.data.set([192, 192, 192, 255], at(5, y));
  const out = image(src, layer(71, negative));
  for (const [y, triplet] of [
    [3, [72, 80, 72]],
    [4, [88, 112, 88]],
    [5, [96, 128, 96]],
  ])
    assert.deepEqual(
      [4, 5, 6].map((x) => out[at(x, y)]),
      triplet,
    );
});
test("CAP141 alpha-weighted taps ignore hidden RGB, preserve coverage and clamp image edges", () => {
  for (const [w, h] of [
    [1, 1],
    [1, 7],
    [9, 1],
    [43, 29],
  ]) {
    const s = fixture(w, h, 1),
      v = structuredClone(s);
    for (let i = 0; i < v.data.length; i += 4)
      if (!v.data[i + 3]) v.data.fill(255, i, i + 3);
    const l = layer(71, negative),
      d = image(s, l);
    assert.deepEqual(d, image(v, l));
    for (let i = 0; i < d.length; i += 4) assert.equal(d[i + 3], s.data[i + 3]);
  }
  const white = {
    width: 2,
    height: 1,
    data: Uint8ClampedArray.from([255, 255, 255, 255, 0, 0, 0, 255]),
  };
  assert.deepEqual(
    [...image(white, layer(71, negative))],
    [191, 191, 191, 255, 64, 64, 64, 255],
  );
});
test("CAP141 positive and zero, archived and unmarked graphs retain the original bytes", () => {
  const src = fixture(41, 27, 1);
  for (const Strength of [0, 1, 5])
    for (const Ringing of [0, 0.2, 1]) {
      const p = { ...negative, Strength, Ringing };
      assert.deepEqual(image(src, layer(71, p)), image(src, old(p)));
    }
  const legacy = old(negative),
    before = image(src, legacy);
  assert.deepEqual(reopen(graph([legacy])).layers[0], legacy);
  assert.notDeepEqual(before, image(src, layer(71, negative)));
  for (const wrapper of [
    { archived: true },
    { archived: true, operatorVersion: 2 },
    { legacy10: true },
    { legacy9: true, legacy10: true },
  ]) {
    const n = layer(71, negative, wrapper);
    assert.ok(!operatorFlags(n)?.signedSoften);
    assert.deepEqual(image(src, n), before);
  }
  assert.equal(resetOperator(legacy).operatorVersion, 2);
  assert.equal(
    resetOperator(layer(71, negative, { archived: true })).operatorVersion,
    undefined,
  );
});
test("CAP141 all 29 enabled consumers take the shared marker; Static Grain order and outputs are preserved", () => {
  const active = catalog
    .flatMap((r) => r.node.layers)
    .filter((l) => l.enabled && l.id === 71);
  assert.equal(active.length, 29);
  assert.ok(active.every((l) => l.operatorVersion === 2));
  assert.deepEqual(
    active.filter((l) => operatorFlags(l)?.signedSoften).map((l) => l.slot),
    ["sba9c626bdf65"],
  );
  const rows = catalog
    .find((r) => r.ref === "preset:static grain")
    .node.layers.filter((l) => l.id === 71);
  assert.deepEqual(
    rows.map((l) => l.slot),
    [
      "s02c242f81d9e",
      "sff5d10b06fae",
      "s7e32a2fe82ea",
      "s0518ff84e094",
      "s81ae161c5ade",
    ],
  );
  const src = fixture(37, 33, 2);
  const [a, b, c] = rows.slice(0, 3).map((l) => image(src, l));
  assert.deepEqual(b, c);
  assert.notDeepEqual(a, b);
  assert.deepEqual(
    render(src, graph(rows)).data,
    render(src, graph(rows.map((l) => old(l.params)))).data,
  );
});
