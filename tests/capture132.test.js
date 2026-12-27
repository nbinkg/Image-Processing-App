import test from "node:test";
import assert from "node:assert/strict";
import {
  graph,
  layer,
  operatorFlags,
  resetOperator,
} from "../app/src/graph.js";
import { render } from "../app/src/render.js";
import { resolveFactory } from "../app/src/recipes.js";
import { brushScan, scanKeys } from "../app/src/mixStock.js";
import { fixture, reopen } from "./operators/contract.js";
import { wedge } from "../scripts/capture/bloom132.js";
import { png } from "../scripts/capture/paper.js";
import "../scripts/capture/preload.js";
const pink = resolveFactory("preset:pink paint brush").node;
const warm = (s, n) => render(s, graph([n])).data;
test("one registered brush binds all three scans, with distinct revisions and a portable graph", () => {
  const g = graph([pink]);
  assert.deepEqual(scanKeys(g), [brushScan]);
  for (const [i, id, v] of [
    [0, 44, 3],
    [1, 65, 3],
    [4, 75, 5],
  ]) {
    const l = pink.layers[i];
    assert.equal(l.id, id);
    assert.equal(l.operatorVersion, v);
    assert.equal(l.params.Scan, brushScan);
    assert.equal(layer(id, l.params).operatorVersion, v);
    const r = resetOperator(structuredClone(l));
    assert.equal(r.operatorVersion, v);
    assert.equal(r.params.Scan, brushScan);
  }
  const src = fixture(48, 36, 1);
  assert.deepEqual(render(src, g).data, render(src, reopen(g)).data);
});
test("Bloom 4 preserves old v3 and alpha, resets consistently, zero gain/factor bypasses", () => {
  const s = fixture(49, 47, 1),
    fresh = layer(24);
  const { Boost, Threshold, Knee, Intensity } = fresh.params;
  assert.deepEqual([Boost, Threshold, Knee, Intensity], [0.6, 204, 0.4, 1.5]);
  assert.deepEqual(
    resetOperator(layer(24, { Threshold: 4 }, { operatorVersion: 3 })),
    fresh,
  );
  assert.deepEqual(resolveFactory("effect:bloom").node, fresh);
  for (const key of ["Intensity", "Boost"]) {
    const l = layer(24, { [key]: 0 });
    const flat = fixture(49, 47, 0);
    assert.deepEqual(warm(flat, l), flat.data);
  }
  const l = pink.layers[2],
    current = warm(s, l);
  assert.equal(l.params.Boost, 0.85);
  assert.deepEqual(warm(s, layer(24, l.params)), current);
  const saved = reopen(graph([{ ...l, operatorVersion: 3 }])).layers[0];
  assert.equal(saved.operatorVersion, 3);
  assert.equal(operatorFlags(saved).linearBloom, undefined);
  assert.equal(operatorFlags(l).linearBloom, true);
  for (let i = 3; i < current.length; i += 4)
    assert.equal(s.data[i], current[i]);
  const hidden = structuredClone(s);
  for (let i = 0; i < s.data.length; i += 4)
    if (!s.data[i + 3]) hidden.data.fill(255, i, i + 3);
  assert.deepEqual(warm(hidden, l), current);
});
test("Bloom 4 linear factor, falloff and knee follow the measured step response", () => {
  const s = png(wedge(), 480, 480),
    p = { Knee: 0.4, Threshold: 48, Intensity: 1.08, Boost: 0.85 };
  const at = (d, x) => d[4 * (239 * 480 + x)];
  const a = warm(s, layer(24, p)),
    b = warm(s, layer(24, { ...p, Intensity: 0.54 })),
    hard = warm(s, layer(24, { ...p, Knee: 0 }));
  for (const [x, ref, half] of [
    [199, 130, 94],
    [190, 96, 69],
    [180, 77, 54],
    [160, 57, 39],
  ]) {
    // Native wedge is measured on either side of the same bright patch.
    assert.ok(Math.abs(at(a, x) - ref) <= 6, x);
    assert.ok(Math.abs(at(b, x) - half) <= 6, x);
  }
  assert.ok(at(hard, 199) > at(a, 199));
  assert.ok(
    at(a, 199) > at(a, 190) &&
      at(a, 190) > at(a, 180) &&
      at(a, 180) > at(a, 160),
  );
  // A serialized CAP132 fallback must not acquire the new transfer.
  const msx = layer(
    24,
    { Threshold: 207, Intensity: 2.94, Knee: 0.4, Boost: 1, UnresolvedTone: 7 },
    { operatorVersion: 4 },
  );
  assert.equal(operatorFlags(msx).linearBloom, false);
});
test("gradient geometry and segment mode reach both chains", () => {
  const g = pink.layers[3],
    led = resolveFactory("preset:pink led").node.layers[4];
  assert.deepEqual(
    g.params.Stops.map((x) => x.at),
    [0, 0.14, 0.28, 0.43, 0.65, 0.84, 1],
  );
  assert.ok(g.params.Stops.slice(0, -1).every((x) => x.mode === "Smooth"));
  assert.deepEqual(
    led.params.Stops.map((x) => x.at),
    [0.103, 0.603, 0.978],
  );
  assert.equal(led.params.Stops[0].mid, 0.455);
  assert.equal(led.params.Stops[1].mode, "Linear");
});
