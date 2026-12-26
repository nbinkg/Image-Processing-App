import test from "node:test";
import assert from "node:assert/strict";
import {
  layer,
  graph,
  pack,
  unpack,
  resetOperator,
  operatorFlags,
} from "../app/src/graph.js";
import { catalog } from "../app/src/recipes.js";
import { prepareRiso, grainSampler } from "../app/src/risoStock.js";
import { decodeStock } from "../scripts/capture/stock121.js";
import { render } from "../app/src/render.js";
import { fixture } from "./operators/contract.js";
test("CAP122 only fresh standard paper changes, approved graphs retain their own revisions", () => {
  const list = catalog.flatMap(({ node, ref }) =>
    node.layers.filter((l) => l.id === 61).map((l) => [ref, l]),
  );
  assert.equal(list.length, 32);
  for (const [ref, l] of list) {
    const expected =
      ref === "preset:echo"
        ? 2
        : ["preset:teal and peach", "raster:bridglanddamnman"].includes(ref)
          ? undefined
          : 6;
    assert.equal(l.operatorVersion, expected, ref);
    assert.equal(
      unpack(pack(graph([l]))).g.layers[0].operatorVersion,
      expected,
    );
    assert.equal(resetOperator(structuredClone(l)).operatorVersion, 6);
  }
  const old = layer(61);
  delete old.operatorVersion;
  assert.equal(operatorFlags(unpack(pack(graph([old]))).g.layers[0]), null);
});
test("CAP122 trial is scoped, dry stock bypass, repeat, fractional shift and grain scale", async () => {
  const testLayer = (params = {}) => layer(58, params, { operatorVersion: 3 });
  const src = fixture(71, 53, 0),
    a = testLayer({ Grain: 0 });
  let count = 0;
  const load = (name) => {
    count++;
    return decodeStock(name);
  };
  const v2 = { ...a, operatorVersion: 2 };
  const pixels = (l) => render(src, graph([l])).data;
  assert.deepEqual(pixels(a), pixels(v2));
  await prepareRiso(
    [
      a,
      layer(58),
      { ...testLayer(), enabled: false },
      { ...testLayer(), archived: true },
      testLayer({ NormalizedRegistration: false }),
    ],
    load,
  );
  assert.equal(count, 0);
  const b = testLayer();
  await assert.rejects(
    prepareRiso([b], async () => ({ width: 1, height: 1 })),
    /Invalid Risograph/,
  );
  await prepareRiso([{ enabled: true, opacity: 1, layers: [b] }], load);
  await prepareRiso([b], load);
  assert.equal(count, 1);
  assert.equal(layer(58).operatorVersion, undefined);
  assert.equal(operatorFlags({ ...b, legacy10: true })?.stockGrain, undefined);
  assert.deepEqual(pixels(b), pixels(unpack(pack(graph([b]))).g.layers[0]));
  assert.deepEqual(resetOperator(structuredClone(b)), layer(58));
  const c = grainSampler(2048, 30, 1, 0, 0, 0, 0),
    d = grainSampler(65, 30, 1, 0.25, -1, 0, 0);
  assert.equal(c(17, 2), c(1937, 2));
  assert.ok(Math.abs(d(17, 2) - (0.75 * c(17, 3) + 0.25 * c(18, 3))) < 1e-8);
  const g = (x) => grainSampler(80, 80, x, 0, 0, 0, 0),
    fine = g(0.1),
    medium = g(0.18);
  let xx = 0,
    xy = 0,
    yy = 0,
    s = 0,
    t = 0;
  for (let y = 0; y < 80; y++)
    for (let x = 0; x < 80; x++) {
      const a = fine(x, y),
        b = medium(x, y);
      xx += a * a;
      yy += b * b;
      xy += a * b;
      s += a;
      t += b;
    }
  const n = 6400;
  assert.ok(
    Math.abs(
      (xy - (s * t) / n) / Math.sqrt((xx - (s * s) / n) * (yy - (t * t) / n)),
    ) < 0.15,
  );
  assert.ok(xx - (s * s) / n < yy - (t * t) / n);
});
