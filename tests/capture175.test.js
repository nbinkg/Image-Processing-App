import assert from "node:assert/strict";
import test from "node:test";
import {
  layer,
  resetOperator,
  operatorFlags,
  graph,
  mask,
} from "../app/src/graph.js";
import { render } from "../app/src/render.js";
import { catalog } from "../app/src/recipes.js";
import { contracts, included, randomize } from "../app/src/inspector.js";
import { inputs, reopen } from "./operators/contract.js";

const ramp = (...codes) => ({
  width: codes.length,
  height: 1,
  data: new Uint8ClampedArray(codes.flatMap((x) => [x, x, x, 255])),
});
const run = (l, src = inputs[0]) => render(src, graph([l])).data;
const neutral = {
  Reverse: false,
  Edges: false,
  Repeat: 1,
  ShadowOffset: 0,
  MidtoneOffset: 0,
  HighlightOffset: 0,
  Gradient: "1",
};

test("Thermal offsets precede lookup, invert precedes offsets and phase follows repeat", () => {
  const rgb = (x, p) =>
    [...run(layer(12, { ...neutral, ...p }), ramp(x))].slice(0, 3);
  assert.deepEqual(rgb(64, { ShadowOffset: 0.25 }), [192, 0, 0]);
  assert.deepEqual(rgb(128, { MidtoneOffset: -0.25 }), [128, 0, 0]);
  assert.deepEqual(
    rgb(0, { HighlightOffset: -0.25, Reverse: true }),
    [255, 127, 0],
  );
  assert.deepEqual(rgb(0, { Gradient: "3" }), [0, 0, 128]);
  assert.deepEqual(rgb(255, { Gradient: "8" }), [251, 238, 238]);
  assert.deepEqual(rgb(16, { Repeat: 2, Phase: 0.2 }), [166, 0, 0]);
  assert.deepEqual(rgb(255, { Phase: 0.1 }), [255, 255, 255]);
  const n = layer(12, { ...neutral, Edges: true, EdgeRange: 0.5 });
  assert.deepEqual(
    [...run(n, ramp(0, 0, 17, 17))].filter((_, i) => i % 4 === 1),
    [0, 14, 14, 0],
  );
  const impulse = {
    width: 3,
    height: 3,
    data: ramp(20, 255, 20, 136, 136, 136, 136, 136, 136).data,
  };
  assert.deepEqual([...run(n, impulse).slice(16, 19)], [255, 62, 48]);
});
test("Thermal historical controls stay editable, explicit reset uses its revision policy", () => {
  const visible = (l) =>
    contracts[12]
      .flatMap((g) => g.fields)
      .filter((f) => included(l, f))
      .map((f) => f.key);
  for (const wrapper of [
    { operatorVersion: undefined },
    { legacy10: true },
    { archived: true },
  ]) {
    const old = layer(
      12,
      { Gradient: "Linear", Edges: true, Shadows: "#35a310" },
      wrapper,
    );
    assert.ok(
      visible(old).includes("Shadows") &&
        !visible(old).includes("ShadowOffset"),
    );
    assert.equal(old.params.ShadowOffset, undefined);
    delete old.operatorVersion; // An unmarked JSON graph has no such own property.
    assert.deepEqual(reopen(graph([old])).layers[0], old);
    const copy = structuredClone(old);
    randomize(copy);
    assert.equal(copy.params.ShadowOffset, undefined);
    assert.deepEqual(reopen(graph([copy])).layers[0], copy);
    const reset = resetOperator(old);
    assert.equal(reset.operatorVersion, wrapper.archived ? undefined : 2);
  }
  assert.ok(visible(layer(12)).includes("EdgeRange"));
  assert.ok(!visible(layer(12, { Edges: false })).includes("EdgeRange"));
  assert.ok(!visible(layer(12)).includes("Middle"));
  const slots = catalog.flatMap((r) =>
    r.node.layers.filter((x) => x.id === 12),
  );
  assert.deepEqual(
    slots.map((l) => [l.slot, l.params.Gradient, l.params.HighlightOffset]),
    [
      ["sd82e81ac15b3", "1", -0.01],
      ["s032df003a711", "8", -0.22],
      ["sc290a0fe82dc", "3", 0.1],
      ["seaada0bf8075", "3", -0.05],
      ["s45c8d2052800", "1", 0],
    ],
  );
  for (const slot of slots) assert.ok(operatorFlags(slot).thermalMap);
});
test("Contrast pivot normalization and overflow are distinct; marked v2 remains historical", () => {
  const p = { Contrast: 2, Gamma: 1, Pivot: 0.22, OutputMapping: 0 };
  const l = layer(10, p),
    old = layer(10, p, { operatorVersion: 2 });
  const gray = ramp(64, 96, 128, 160);
  const red = (l) => [...run(l, gray)].filter((_, i) => i % 4 === 0);
  assert.deepEqual(red(l), [88, 186, 232, 249]);
  assert.deepEqual(red(old), [86, 174, 222, 245]);
  assert.deepEqual(red(reopen(graph([old])).layers[0]), red(old));
  assert.equal(resetOperator(old).operatorVersion, 3);
  const color = {
    width: 1,
    height: 1,
    data: new Uint8ClampedArray([248, 164, 68, 255]),
  };
  for (const [OutputMapping, green] of [
    [0, 219],
    [1, 174],
  ]) {
    assert.deepEqual(
      [...run(layer(10, { ...p, Gamma: 2.24, OutputMapping }), color)],
      [255, green, 91, 255],
    );
  }
});
test("Thermal and Contrast controls survive masked alpha edits and reversible changes", () => {
  for (const [id, k, values] of [
    [10, "Pivot", [0, 0.22, 1]],
    [10, "Contrast", [-2, 0.7, 3]],
    [12, "Gradient", ["8", "1", "Linear"]],
    [12, "Repeat", [0.1, 2, 16]],
    [12, "EdgeRange", [0.15, 0.51, 2]],
  ]) {
    const l = layer(
      id,
      {},
      { blend: "Screen", opacity: 0.7, masks: [mask("Shape")] },
    );
    const src = inputs[1],
      a = run(l, src),
      v = l.params[k];
    for (const x of values) {
      l.params[k] = x;
      const b = run(reopen(graph([l])).layers[0], src);
      assert.notDeepEqual(b, a);
      for (let i = 3; i < b.length; i += 4) assert.equal(b[i], src.data[i]);
    }
    l.params[k] = v;
    assert.deepEqual(run(l, src), a);
  }
});
