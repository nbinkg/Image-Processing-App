import { test } from "node:test";
import assert from "node:assert/strict";
import {
  layer,
  graph,
  operatorFlags,
  resetOperator,
  checkFactoryRevision,
  pack,
  unpack,
} from "../app/src/graph.js";
import { render } from "../app/src/render.js";
import { PrefixCache } from "../app/src/accelerate.js";
import { fixture } from "./operators/contract.js";
import { expected } from "../scripts/capture/ui.js";
import { decodeStock } from "../scripts/capture/stock121.js";
import { preparePaper, stockSampler } from "../app/src/paperStock.js";
const trial = (Mode, params = {}) =>
  layer(61, { Mode, Distortion: 0, ...params }, { operatorVersion: 6 });
test("Paper Scan readback binds textureMode and guards legacy projects", () => {
  for (const [idx, mode] of ["White", "Black"].entries()) {
    const node = trial(mode);
    const target = { graph: graph([node]), mode, effect: "Paper scan" };
    assert.equal(expected(target)[2], idx);
    assert.throws(() => expected({ ...target, mode: idx ? "White" : "Black" }));
    assert.equal(operatorFlags(node).stockPaper, true);
    assert.ok(!operatorFlags({ ...node, legacy10: true })?.stockPaper);
    assert.equal(unpack(pack(target.graph)).g.layers[0].operatorVersion, 6);
    checkFactoryRevision({ id: 61 });
    assert.throws(() => checkFactoryRevision({ id: 61, wrapper: node }));
    node.operatorVersion = 5;
    assert.throws(() => checkFactoryRevision({ id: 61, wrapper: node }));
    resetOperator(node);
    assert.deepEqual(node.params, layer(61).params);
    assert.equal(node.operatorVersion, 6);
  }
});
test("Two licensed stocks, no silent fallback, centered UV, opacity, pivot, displacement and saved state", async () => {
  const src = fixture(73, 53, 0),
    nodes = ["White", "Black"].map((m) => trial(m));
  let calls = [];
  const load = async (name) => {
    calls.push(name);
    return decodeStock(name);
  };
  await preparePaper(
    [
      { ...layer(61), operatorVersion: undefined },
      { ...nodes[0], enabled: false },
    ],
    load,
  );
  assert.deepEqual(calls, []);
  assert.throws(() => render(src, graph(nodes)), /Missing Paper Scan/);
  await preparePaper([{ layers: nodes, enabled: true, opacity: 1 }], load);
  await preparePaper(nodes, load);
  assert.deepEqual(calls, [
    "black-paper-texture.jpg",
    "white-paper-texture.jpg",
  ]);
  const cache = new PrefixCache();
  for (const {
    params: { Mode },
  } of nodes) {
    const run = (p) =>
      render(src, graph([trial(Mode, p)]), null, {}, null, { cache }).data;
    const original = run({});
    assert.deepEqual(run({ Amount: 0 }), src.data);
    const pivot = run({ Contrast: 0, Amount: 0.6, Brightness: 0.8 });
    for (let i = 0; i < src.data.length; i++) {
      const v = src.data[i];
      if (i % 4 === 3) {
        assert.equal(original[i], v);
        continue;
      }
      assert.ok(Mode === "White" ? original[i] >= v : original[i] <= v);
      assert.ok(
        Math.abs(
          pivot[i] - (Mode === "White" ? v + 0.3 * (255 - v) : v * 0.7),
        ) <= 0.51,
      );
    }
    assert.deepEqual(run({ DistortionScale: 770 }), original);
    const zero = run({ Amount: 0, Distortion: 1 });
    const neutral = run({ Contrast: 0, Distortion: 1 });
    for (let i = 0; i < zero.length; i++)
      if (i % 4 !== 3)
        assert.ok(
          Math.abs(neutral[i] - (zero[i] + (Mode === "White" ? 255 : 0)) / 2) <=
            1,
        );
    const a = stockSampler(Mode, 73, 53, 1),
      b = stockSampler(Mode, 219, 159, 1 / 3);
    for (let k = 0; k < 3; k++)
      assert.ok(Math.abs(a(36, 26, k) - b(109, 79, k)) < 1e-4);
    const alpha = fixture(45, 61, 1),
      g = graph([trial(Mode, { Distortion: 2 })], [0, 0, 1, 1]);
    const out = render(alpha, g);
    assert.deepEqual(render(alpha, unpack(pack(g)).g).data, out.data);
    for (let i = 3; i < alpha.data.length; i += 4) {
      assert.equal(out.data[i], alpha.data[i]);
      if (!alpha.data[i]) alpha.data.fill(255, i - 3, i);
    }
    const altered = render(alpha, g);
    for (let i = 0; i < alpha.data.length; i += 4)
      if (alpha.data[i + 3])
        assert.deepEqual(
          altered.data.subarray(i, i + 4),
          out.data.subarray(i, i + 4),
        );
    assert.deepEqual(run({}), original);
  }
});
