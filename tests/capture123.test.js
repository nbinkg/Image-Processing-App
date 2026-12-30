import { priorPortra } from "./operators/contract.js";
import test from "node:test";
import assert from "node:assert/strict";
import { catalog, resolveFactory } from "../app/src/recipes.js";
import book from "../app/src/recipe-settings.json" with { type: "json" };
import {
  graph,
  layer,
  pack,
  unpack,
  operatorFlags,
  resetOperator,
  checkFactoryRevision,
} from "../app/src/graph.js";
import { grainSampler, prepareRiso } from "../app/src/risoStock.js";
import { decodeStock } from "../scripts/capture/stock121.js";
import { fixture, inputs, sha } from "./operators/contract.js";
import { render } from "../app/src/render.js";
import baseline from "../qa/v101/operators/baseline.json" with { type: "json" };
import { historicalEcho } from "../scripts/capture/historicalEcho.js";
import originals from "../app/src/originals.json" with { type: "json" };
const group = (ref) => resolveFactory("preset:" + ref).node;
test("CAP123 standard is per instance, independent of archived neighbors and accepted historical looks", () => {
  const holds = [];
  for (const { node, ref } of catalog) {
    if (ref === "raster:bridglanddamnman") continue;
    for (const op of node.layers) {
      if (op.legacy9 || op.legacy10) {
        holds.push(op.slot);
        continue;
      }
      assert.equal(
        op.operatorVersion,
        layer(op.id, op.params, { archived: op.archived }).operatorVersion,
        op.slot,
      );
      if (op.id === 58) assert.ok(operatorFlags(op).registeredGrain);
    }
  }
  assert.deepEqual(holds.sort(), [
    "sf093818192a0",
  ]);
  const brief = (name) =>
    group(name).layers.map((l) => [l.id, !!l.archived, l.operatorVersion]);
  assert.deepEqual(brief("cross hatch"), [
    [2, false, 2],
    [60, true, undefined],
  ]);
  assert.deepEqual(brief("teal and peach").slice(-2), [
    [20, true, 2],
    [61, false, 6],
  ]);
  assert.deepEqual(
    brief("echo").map((l) => l[2]),
    [2, 4, 2, 6],
  );
  for (const id of [61, 76, 70]) {
    const node = group("echo").layers.find((l) => l.id === id);
    for (const revisionPolicy of [undefined, "calibrated", "retain-approved"]) {
      assert.throws(
        () =>
          checkFactoryRevision({
            id,
            slot: node.slot,
            wrapper: { operatorVersion: 2 },
            revisionPolicy,
          }),
        /revision/,
      );
    }
  }
  const held = book.presets["preset:abstract comics"].slots.sf093818192a0;
  assert.throws(
    () => checkFactoryRevision({ ...held, slot: "new" }),
    /revision/,
  );
  assert.throws(
    () => checkFactoryRevision({ ...held, material: "new" }),
    /revision/,
  );
});
test("CAP123 approved documents retain the original pixel locks, separate from new factory instances", () => {
  const teal = priorPortra(group("teal and peach"));
  delete teal.layers.find((l) => l.id === 72).operatorVersion;
  delete teal.layers.at(-1).operatorVersion;
  for (const [ref, node] of [
    ["preset:echo", historicalEcho(group("echo"))],
    ["preset:teal and peach", teal],
    ["teal:original", originals.port["preset:teal and peach"]],
    [
      "raster:bridglanddamnman",
      catalog.find((r) => r.ref === "raster:bridglanddamnman").node,
    ],
  ]) {
    const saved = unpack(JSON.parse(JSON.stringify(pack(graph([node]))))).g;
    assert.deepEqual(
      inputs.map((src) => sha(render(src, saved).data)),
      baseline.groups.find((g) => g.ref === ref).rgba,
      ref,
    );
  }
});
test("CAP123 B/C rotate the registered pixel center, repeat and use height on both axes", async () => {
  let tile;
  await prepareRiso(
    [layer(58)],
    async (file) => (tile = await decodeStock(file)),
  );
  const n = tile.width,
    sample = (x, y) => tile.data[4 * (((y + n) % n) * n + ((x + n) % n))];
  for (const [w, h] of [
    [41, 73],
    [73, 41],
  ])
    for (const [plate, phaseX, phaseY] of [
      [1, 0.37, 0.62],
      [2, 0.71, 0.19],
    ]) {
      const angle = (-Math.PI * plate) / 3,
        dx = 1.2,
        dy = -0.7,
        scale = 1.09;
      const stock = grainSampler(w, h, scale, dx, dy, 0, plate, true);
      for (const [x, y] of [
        [0, 0],
        [20, 10],
        [w - 1, h - 1],
      ]) {
        const X = x + 0.5 + dx,
          Y = y + 0.5 - dy;
        const u =
          (Math.cos(angle) * X - Math.sin(angle) * Y + phaseX * h) / scale -
          0.5;
        const v =
          (Math.sin(angle) * X + Math.cos(angle) * Y + phaseY * h) / scale -
          0.5;
        let expected = 0;
        for (const i of [Math.floor(u), Math.floor(u) + 1])
          for (const j of [Math.floor(v), Math.floor(v) + 1])
            expected +=
              sample(i, j) * (1 - Math.abs(u - i)) * (1 - Math.abs(v - j));
        assert.ok(Math.abs(stock(x, y) - (0.5 - expected / 255)) < 1e-10);
      }
    }
  const src = fixture(73, 41, 0);
  const draw = (v, p) => {
    // Compare the sampler with the same historical carbon ink. Fresh Add
    // changed ink D to black in CAP181. Its new default has its own test.
    const l = layer(58, { InkD: "#202020", ...p }, { operatorVersion: v }),
      saved = unpack(pack(graph([l]))).g;
    assert.equal(saved.layers[0].operatorVersion, v);
    assert.equal(resetOperator(structuredClone(l)).operatorVersion, 4);
    return render(src, saved).data;
  };
  for (const version of [2, 3, 4])
    assert.deepEqual(draw(version, { Grain: 0 }), draw(2, { Grain: 0 }));
  for (const Solo of ["A", "D"])
    assert.deepEqual(
      draw(3, { Solo, EnableD: true }),
      draw(4, { Solo, EnableD: true }),
    );
  for (const Solo of ["B", "C"])
    assert.notDeepEqual(draw(3, { Solo }), draw(4, { Solo }));
});
