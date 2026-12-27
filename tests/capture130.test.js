import test from "node:test";
import assert from "node:assert/strict";
import { catalog } from "../app/src/recipes.js";
import {
  graph,
  layer,
  operatorFlags,
  pack,
  unpack,
  resetOperator,
} from "../app/src/graph.js";
import { displacementPaper, scanKeys } from "../app/src/mixStock.js";
import { render } from "../app/src/render.js";
import { scaleDraftLength } from "../app/src/proxy.js";
import { checkCatalog, fixture, reopen } from "./operators/contract.js";
const consumer = catalog.find((r) =>
  r.node.layers.some((l) => l.slot === "se085599ffd45"),
).node;
const mapped = consumer.layers[1];
test("44 scan revision is pinned by marker and preserves pre-marker projects", () => {
  const key = displacementPaper;
  assert.deepEqual(scanKeys(graph([consumer])), [key]);
  assert.equal(mapped.params.Scan, key);
  assert.equal(mapped.operatorVersion, 2);
  assert.equal(layer(44, mapped.params).operatorVersion, 2);
  assert.equal(scaleDraftLength(mapped, "Amount"), false);
  assert.equal(scaleDraftLength(layer(44), "Amount"), true);
  assert.deepEqual(operatorFlags(mapped), { scanXY: true });
  const legacy = layer(
    44,
    { Map: "Scan", Scan: key, Amount: 4, Angle: 28 },
    { operatorVersion: undefined },
  );
  const old = reopen(graph([legacy])).layers[0];
  assert.equal(operatorFlags(old), null);
  const src = fixture(51, 35, 1),
    assets = { [key]: fixture(23, 28, 0) };
  assert.deepEqual(
    render(src, graph([old]), null, assets).data,
    render(src, graph([legacy]), null, assets).data,
  );
  const loaded = unpack(pack(graph([mapped]))).g.layers[0];
  assert.deepEqual(loaded, mapped);
  const missing = structuredClone(loaded);
  missing.params.Scan = "unlinked";
  assert.throws(() => render(src, graph([missing])), /Relink scan/);
  assert.equal(resetOperator(loaded).operatorVersion, 2);
  assert.equal(loaded.params.Scan, key);
  assert.equal(loaded.params.Angle, 0);
  assert.equal(loaded.params.Amount, 1);
  assert.equal(layer(44).operatorVersion, undefined);
  assert.equal(
    layer(44, { Map: "Scan", Scan: "custom" }).operatorVersion,
    undefined,
  );
});
test("44 XY normalized vector on an asymmetric ramp, source bilinear and edge in linear light", () => {
  const p = { Map: "Scan", Scan: "map", Amount: 0.5, Angle: 0 };
  for (const [w, h] of [
    [100, 60],
    [200, 120],
  ]) {
    const data = new Uint8ClampedArray(w * h * 4);
    for (let i = 0; i < w * h; i++)
      data.set(
        [i % w, 2 * Math.floor(i / w), i % w === 0 ? 255 : 0, 255],
        i * 4,
      );
    const src = { width: w, height: h, data };
    for (const v of [0, 255]) {
      const assets = {
        map: { width: 1, height: 1, data: Uint8ClampedArray.of(v, v, v, 255) },
      };
      for (const a of [0, 0.5, 1]) {
        const l = layer(44, { ...p, Amount: a }, { operatorVersion: 2 });
        const out = render(src, graph([l]), null, assets).data;
        const i = 4 * ((h / 2) * w + w / 2),
          d = a * 0.1 * (v / 255 - 0.5);
        const expected = Uint8ClampedArray.of(w * (0.5 + d), 2 * h * (0.5 + d));
        assert.deepEqual(out.slice(i, i + 2), expected);
        if (!a) {
          assert.equal(out[2], 231); // sRGB(4/5), corner clamped
          assert.equal(out[i + 2], 0);
        }
      }
    }
  }
});
test("44 factory contract, Add/Reset, roundtrip, isolated and cached prefixes", async () => {
  await import("../scripts/capture/preload.js");
  const { slots, groups } = checkCatalog(44);
  assert.equal(groups.length, 14);
  assert.equal(slots.length, 15);
  assert.equal(slots.filter((s) => s.enabled).length, 14);
  assert.deepEqual(
    slots.filter((s) => s.marker === "2").map((s) => s.slot),
    [mapped.slot],
  );
  for (const s of slots) {
    assert.equal(s.mapping, "OK");
    assert.equal(s.marker, s.add);
    assert.ok(s.pairs.every((p) => !p.drift));
  }
});
