import assert from "node:assert/strict";
import test from "node:test";
import {
  graph,
  layer,
  operatorFlags,
  resetOperator,
} from "../app/src/graph.js";
import { catalog, resolveFactory } from "../app/src/recipes.js";
import { render } from "../app/src/render.js";
import { reopen } from "./operators/contract.js";

const slot = (name) =>
  resolveFactory("preset:" + name).node.layers.find((l) => l.id === 4);
const source = {
  width: 5,
  height: 1,
  data: new Uint8ClampedArray([
    255, 0, 0, 255, 0, 255, 0, 255, 0, 0, 255, 255, 150, 60, 40, 128, 64, 128,
    160, 0,
  ]),
};
const apply = (op) => render(source, graph([op])).data;
const primary = (op) => [0, 4, 8].map((i) => [...apply(op).slice(i, i + 3)]);
function historical(n) {
  const old = structuredClone(n);
  delete old.operatorVersion;
  return old;
}

test("CAP148 native primaries separate rotation, unclipped reflection and luma inversion", () => {
  const bronze = slot("bronze vessel"),
    blue = slot("a kind of blue");
  assert.deepEqual(primary(bronze), [
    [245, 0, 55],
    [55, 245, 0],
    [0, 55, 245],
  ]);
  bronze.params.PreserveLightness = false;
  assert.deepEqual(primary(bronze), [
    [0, 198, 97],
    [244, 55, 255],
    [103, 3, 0],
  ]);
  assert.deepEqual(primary(blue), [
    [255, 113, 113],
    [0, 196, 0],
    [201, 201, 255],
  ]);
  blue.params.InvertColors = false;
  assert.deepEqual(primary(blue), [
    [230, 11, 11],
    [21, 240, 21],
    [4, 4, 223],
  ]);
});

test("CAP148 unmarked, archived and unsupported switch combination retain HSV", () => {
  const blue = slot("a kind of blue"),
    old = historical(blue);
  assert.deepEqual(primary(old)[0], [28, 247, 247]);
  for (const wrapper of [
    {},
    { legacy10: true },
    { legacy9: true, legacy10: true },
    { archived: true },
  ]) {
    const saved = reopen(graph([{ ...old, ...wrapper }])).layers[0];
    assert.equal(saved.operatorVersion, undefined);
    assert.deepEqual(apply(saved), apply(old));
    assert.equal(
      resetOperator(saved).operatorVersion,
      wrapper.archived ? undefined : 3,
    );
  }
  assert.deepEqual(apply({ ...blue, archived: true }), apply(old));
  blue.operatorVersion = 2; // CAP148 saved fallback before the fourth switch combination was measured.
  blue.params.PreserveLightness = false;
  assert.ok(!operatorFlags(blue)?.hueAxis);
  assert.deepEqual(apply(blue), apply(historical(blue)));
});

test("CAP148 current factories, Add and explicit Reset agree across all active hue slots", () => {
  const active = catalog.flatMap(({ ref, node }) =>
    node.layers.filter((l) => l.id === 4 && l.enabled).map((l) => ({ ref, l })),
  );
  assert.equal(active.length, 8);
  assert.equal(new Set(active.map((x) => x.ref)).size, 7);
  const add = layer(4),
    reset = resetOperator(historical(slot("bronze vessel")));
  assert.equal(add.operatorVersion, 3);
  assert.deepEqual(add.params, reset.params);
  assert.deepEqual(apply(add), apply(reset));
  assert.deepEqual(apply(slot("cute fungus")), apply(slot("a kind of blue")));
  for (const { l } of active) {
    assert.equal(l.operatorVersion, 3);
    assert.ok(operatorFlags(l)?.hueAxis);
    const data = apply(l);
    assert.deepEqual(data, apply(layer(4, l.params)));
    assert.deepEqual(data, apply({ ...reset, params: l.params }));
    assert.deepEqual(data, apply(reopen(graph([l])).layers[0]));
    assert.deepEqual([data[15], data[19]], [128, 0]);
  }
});
