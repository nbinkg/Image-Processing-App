import test from "node:test";
import assert from "node:assert/strict";
import { catalog, resolveFactory } from "../app/src/recipes.js";
import {
  graph,
  layer,
  pack,
  unpack,
  resetOperator,
  operatorFlags,
} from "../app/src/graph.js";
import { render } from "../app/src/render.js";
import { PrefixCache } from "../app/src/accelerate.js";
import { fixture, sha, priorPortra } from "./operators/contract.js";
import { specs, grainControl } from "../app/src/spec.js";
import panels from "../qa/v101/panels125.json" with { type: "json" };
const stock = "Kodak Portra 800";
const fresh = () => resolveFactory("preset:teal and peach").node.layers[3];
const run = (src, op, cache) =>
  render(src, graph([op]), null, {}, null, { cache }).data;
test("CAP125 exactly four measured Type 14 archives, other stocks and Add retain historical operators", () => {
  const found = [];
  for (const { node, ref } of catalog)
    for (const l of node.layers.filter((l) => l.id === 20)) {
      const p = panels[ref.slice(7)];
      if (!p) {
        assert.notEqual(l.params.GrainStock, stock);
        assert.equal(l.operatorVersion, undefined);
        continue;
      }
      const v = l.params;
      assert.ok(l.archived && l.enabled);
      assert.deepEqual([l.blend, l.opacity, l.masks], ["Normal", 1, []]);
      assert.deepEqual(
        [p.controls[0], p.opacity, p.masks, p.controls[2]],
        ["Blend\nNormal", 100, 0, "Type\n" + stock],
      );
      assert.deepEqual(
        [14, v.Amount, v.Highlights, v.Mids, v.Shadows],
        p.values.slice(0, 5),
      );
      assert.equal(
        p.order.toReversed()[node.layers.indexOf(l)].name,
        "film grain (archived)",
      );
      assert.equal(l.operatorVersion, 2);
      assert.equal(v.GrainStock, stock);
      assert.equal(v.RelativeScale, false);
      assert.ok(operatorFlags(l).portraGrain);
      assert.equal(
        resolveFactory(ref).trace.find((t) => t.slot === l.slot).fields
          .GrainStock.source,
        "CAP125_TYPE_14",
      );
      found.push(ref.slice(7));
    }
  assert.deepEqual(found.sort(), Object.keys(panels).sort());
  const current = layer(20);
  assert.deepEqual(resolveFactory("effect:film grain").node, current);
  assert.equal(current.params.GrainStock, "Raster");
  assert.equal(current.operatorVersion, undefined);
  assert.deepEqual(resetOperator(layer(20, { Amount: 1 })), current);
  assert.ok(
    !grainControl(current, specs[20].controls.GrainStock).options.includes(
      stock,
    ),
  );
});
test("CAP125 revision travels with an editable archived graph, explicit reset and cache invalidation", () => {
  const op = fresh(),
    src = fixture(71, 83, 1),
    cache = new PrefixCache();
  const before = priorPortra({ layers: [structuredClone(op)] }).layers[0];
  const a = run(src, before, cache),
    b = run(src, op, cache);
  assert.notEqual(sha(a), sha(b));
  assert.deepEqual(run(src, before, cache), a);
  for (const layer of [op, before]) {
    for (const source of [undefined, { name: "test.png" }]) {
      const snap = unpack(
        JSON.parse(JSON.stringify(pack(graph([layer]), source))),
      ).g;
      assert.deepEqual(snap.layers[0], layer);
      assert.deepEqual(render(src, snap).data, run(src, layer));
    }
  }
  assert.equal(
    resetOperator(structuredClone(before)).operatorVersion,
    undefined,
  );
  const edited = structuredClone(op);
  edited.params.Amount = 0;
  // Bypass preserves raw RGB. The renderer passes normalized invisible samples to active operators.
  const visible = src.data.slice();
  for (let i = 0; i < visible.length; i += 4)
    if (!visible[i + 3]) visible.fill(0, i, i + 3);
  assert.deepEqual(run(src, { ...op, enabled: false }), src.data);
  assert.deepEqual(run(src, edited), visible);
  edited.params.GrainStock = "Fuji Pro 160S";
  assert.ok(!operatorFlags(edited)?.portraGrain);
  const reset = resetOperator(edited);
  assert.equal(reset.params.GrainStock, stock);
  assert.ok(operatorFlags(reset).portraGrain);
  assert.deepEqual(run(src, op, cache), b);
  for (let i = 3; i < b.length; i += 4) assert.equal(b[i], src.data[i]);
});
test("CAP125 fixed pixel pitch, chroma and tone on a gray patch, independent of the seed position", () => {
  const op = fresh(),
    src = fixture(128, 128, 0);
  for (let i = 0; i < src.data.length; i += 4)
    src.data.set([128, 128, 128, 255], i);
  function stats(source) {
    const data = run(source, op);
    let xy = 0,
      power = 0,
      rg = 0,
      n = 0;
    for (let i = 4; i < data.length; i += 4) {
      if ((i >> 2) % source.width === 0) continue;
      const g = data[i + 1] - 128;
      xy += g * (data[i - 3] - 128);
      power += g * g;
      rg += (data[i] - data[i + 1]) ** 2;
      n++;
    }
    return [Math.sqrt(power / n), xy / power, Math.sqrt(rg / n)];
  }
  for (const seed of [27, 81]) {
    op.params.Seed = seed;
    const [r, l, c] = stats(src);
    assert.ok(r > 3 && r < 4.4 && l > 0.58 && l < 0.75 && c > 2.2 && c < 3.6);
    const [half, pitch] = stats({
      width: 64,
      height: 64,
      data: src.data.slice(0, 64 * 64 * 4),
    });
    assert.ok(Math.abs(half - r) < 0.4 && Math.abs(pitch - l) < 0.07);
    op.params.Amount = 0.24;
    assert.ok(Math.abs(stats(src)[0] / r - 0.5) < 0.04);
    op.params.Amount = 0.48;
  }
});
