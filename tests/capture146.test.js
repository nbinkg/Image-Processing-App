import assert from "node:assert/strict";
import test from "node:test";
import {
  graph,
  layer,
  resetOperator,
  operatorFlags,
} from "../app/src/graph.js";
import { resolveFactory, catalog } from "../app/src/recipes.js";
import { render } from "../app/src/render.js";
import { reopen } from "./operators/contract.js";
import { chart146, patches } from "../scripts/capture/chart146.js";
import { png } from "../scripts/capture/paper.js";

const mono = (name) =>
  resolveFactory("preset:" + name).node.layers.find((l) => l.id === 14);
const chart = png(chart146(), 480, 320);
const apply = (op, src = chart) => render(src, graph([op])).data;
const old = (op) => {
  const n = structuredClone(op);
  delete n.operatorVersion;
  return n;
};
const patch = (data, j) => {
  const x = Math.floor((((j % 7) + 0.5) * 480) / 7),
    y = [40, 100, 140][Math.floor(j / 7)],
    i = (y * 480 + x) * 4;
  return [...data.slice(i, i + 3)];
};
test("CAP146 signed normalization, midtone tint and neutral endpoints", () => {
  const g = mono("grunge"),
    c = mono("cotton halftone");
  const a = apply(g),
    b = apply(c);
  assert.equal(g.operatorVersion, 2);
  assert.deepEqual(
    [4, 6, 7, 8, 9, 10, 11, 16].map((i) => patch(a, i)),
    [
      [128, 64, 120],
      [255, 255, 255],
      [69, 19, 61],
      [0, 0, 0],
      [255, 255, 255],
      [186, 135, 180],
      [255, 255, 255],
      [130, 67, 122],
    ],
  );
  assert.deepEqual(
    [7, 8, 9].map((i) => patch(b, i)[0]),
    [86, 145, 25],
  );
  assert.deepEqual(b, apply(old(c)));
  for (let x = 0; x < 256; x++) {
    const i = (180 * 480 + x) * 4;
    assert.deepEqual(
      [...a.slice(i, i + 4)],
      [
        x,
        Math.round((x * x) / 255),
        Math.round(255 * (x / 255) ** (2 - 230 / 255)),
        255,
      ],
    );
  }
  assert.deepEqual(patches[16], [134, 126, 128]);
});
test("CAP146 unmarked, legacy, archived and unnormalized Monochrome keep multiply tint", () => {
  const g = mono("grunge"),
    v1 = old(g),
    legacy = apply(v1);
  assert.deepEqual(patch(legacy, 4), [128, 0, 115]);
  assert.deepEqual(patch(legacy, 9), [255, 0, 238]);
  for (const wrapper of [
    {},
    { archived: true },
    { legacy10: true },
    { legacy9: true, legacy10: true },
  ]) {
    const saved = reopen(graph([{ ...v1, ...wrapper }])).layers[0];
    assert.equal(saved.operatorVersion, undefined);
    assert.deepEqual(apply(saved), legacy);
    if (wrapper.archived)
      assert.equal(resetOperator(saved).operatorVersion, undefined);
    else assert.equal(resetOperator(saved).operatorVersion, 2);
  }
  const pink = mono("pinkish off-white");
  assert.equal(pink.params.Normalize, false);
  assert.deepEqual(apply(pink), apply(old(pink)));
  assert.deepEqual(patch(apply(pink), 6), [255, 236, 237]);
  const zero = layer(14, { Red: 1, Green: -1, Blue: 0, Tint: "#cba321" });
  assert.deepEqual(apply(zero), apply(old(zero)));
});
test("CAP146 fresh factory, Add and explicit Reset select the same normalized path", () => {
  const slots = catalog.flatMap((r) =>
    r.node.layers.filter((l) => l.enabled && l.id === 14),
  );
  assert.equal(slots.length, 20);
  assert.equal(new Set(slots.map((l) => JSON.stringify(l.params))).size, 14);
  const add = layer(14),
    reset = resetOperator(old(mono("grunge")));
  assert.equal(add.operatorVersion, 2);
  assert.deepEqual(reset.params, add.params);
  const src = {
    width: 3,
    height: 1,
    data: new Uint8ClampedArray([
      128, 128, 128, 255, 160, 70, 230, 120, 20, 30, 40, 0,
    ]),
  };
  for (const l of slots) {
    assert.equal(l.operatorVersion, 2);
    const a = apply(l, src);
    assert.deepEqual(a, apply({ ...reset, params: l.params }, src));
    assert.deepEqual(a, apply(layer(14, l.params), src));
    assert.deepEqual(a, apply(reopen(graph([l])).layers[0], src));
    assert.deepEqual([a[3], a[7], a[11]], [255, 120, 0]);
    assert.equal(!!operatorFlags(l)?.monoTintPower, l.params.Normalize);
  }
});
