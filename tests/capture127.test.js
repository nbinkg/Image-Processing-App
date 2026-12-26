import test from "node:test";
import assert from "node:assert/strict";
import { catalog } from "../app/src/recipes.js";
import {
  graph,
  layer,
  pack,
  unpack,
  resetOperator,
  operatorFlags,
} from "../app/src/graph.js";
import { PrefixCache } from "../app/src/accelerate.js";
import { render } from "../app/src/render.js";

const stripe = (x0, vertical = false) => ({
  width: 97,
  height: 97,
  data: Uint8ClampedArray.from({ length: 97 * 97 * 4 }, (_, i) =>
    i % 4 === 3 || (vertical ? Math.floor(i / 388) : (i >> 2) % 97) === x0
      ? 255
      : 0,
  ),
});
const run = (src, l, cache) =>
  render(src, graph([l]), null, {}, null, { cache }).data;
const mid = 4 * (48 * 97 + 48);

test("CAP127 Gaussian normalized DC, clamped edge, impulse and reciprocal aspect", () => {
  // Independent observations from the isolated lines in batch126/127.
  for (const [Radius, Aspect, x, y, border] of [
    [2.97, 0, 35, 35, 145],
    [4.31, 0, 24, 24, 140],
    [14, 0, 7, 7, 131],
    [4.31, -1.16, 76, 8, 166],
    [4.31, 1.16, 8, 78, 131],
  ]) {
    const op = layer(72, { Radius, Aspect });
    const horizontal = run(stripe(48), op),
      vertical = run(stripe(48, true), op);
    assert.ok(Math.abs(horizontal[mid] - x) <= 2);
    assert.ok(Math.abs(vertical[mid] - y) <= 2);
    assert.ok(Math.abs(run(stripe(0), op)[0] - border) <= 1);
    assert.equal(horizontal[mid - 12], horizontal[mid + 12]);
    const constant = {
      width: 5,
      height: 7,
      data: Uint8ClampedArray.from(
        { length: 140 },
        (_, i) => [36, 88, 142, 113][i % 4],
      ),
    };
    assert.deepEqual(run(constant, op), constant.data);
  }
  const impulse = stripe(-1);
  impulse.data.fill(255, mid, mid + 3);
  assert.equal(run(impulse, layer(72, { Radius: 2.97 }))[mid], 5);
});
test("Gaussian straight RGB and coverage, blend opacity, cache and archived revisions", () => {
  const a = stripe(0);
  for (let i = 0; i < a.data.length; i += 4)
    a.data[i + 3] = i % 388 === 0 ? 128 : 0;
  const fresh = layer(72, { Radius: 2.97 }),
    old = structuredClone(fresh);
  delete old.operatorVersion;
  const cache = new PrefixCache();
  const frame = run(a, fresh, cache);
  assert.deepEqual([...frame.slice(0, 8)], [145, 145, 145, 128, 0, 0, 0, 0]);
  const historical = unpack(JSON.parse(JSON.stringify(pack(graph([old]))))).g
    .layers[0];
  assert.deepEqual(historical, old);
  assert.equal(run(a, historical, cache)[0], 255);
  assert.deepEqual(run(a, fresh, cache), frame);
  for (let i = 4; i < a.data.length; i += 4)
    if (!a.data[i + 3]) a.data[i] = 255;
  assert.deepEqual(run(a, fresh), frame);
  const screen = layer(72, {
    Radius: 2.97,
    InternalBlend: "Screen",
    BlurOpacity: 0.5,
  });
  assert.equal(run(stripe(0), screen)[0], 255);
  assert.equal(run(stripe(0), screen)[4], 55);
  const archived = layer(72, { Radius: 3 }, { archived: true });
  assert.equal(operatorFlags(archived), null);
  assert.equal(resetOperator(archived).params.Radius, 2);
  assert.equal(archived.operatorVersion, undefined);
  assert.deepEqual(resetOperator(old), layer(72));
  assert.equal(old.params.Radius, 14);
});
test("CAP127 all 65 current slots use v2, the literal original stays on boxes", () => {
  const consumers = catalog.filter((r) =>
    r.node.layers.some((l) => l.id === 72),
  );
  const slots = consumers.flatMap((r) =>
    r.node.layers.filter((l) => l.id === 72),
  );
  assert.equal(consumers.length, 49);
  assert.equal(slots.length, 66);
  for (const l of slots) {
    if (l.slot) assert.deepEqual(operatorFlags(l), { gaussianSigma: true });
    else assert.equal(l.operatorVersion, undefined);
  }
  assert.equal(slots.filter((l) => l.operatorVersion === 2).length, 65);
});
