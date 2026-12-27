import test from "node:test";
import assert from "node:assert/strict";
import { graph, layer, pack, unpack, resetOperator } from "../app/src/graph.js";
import { render } from "../app/src/render.js";
import { catalog } from "../app/src/recipes.js";
const scan = (values) => ({
  width: values.length,
  height: 1,
  data: Uint8ClampedArray.from(values.flatMap((x) => [x, x, x, 255])),
});
const source = scan([128, 128, 128, 128]);
function red(version, params, texture = scan([10, 60, 120, 220])) {
  const n = layer(
    75,
    {
      Source: "Scan",
      Scan: "test",
      InternalBlend: "Normal",
      Mix: 1,
      Fit: "Stretch",
      ...params,
    },
    { operatorVersion: version },
  );
  return [...render(source, graph([n]), null, { test: texture }).data].filter(
    (_, i) => i % 4 === 0,
  );
}
test("Stretch v6 uses full UV, Fill and legacy still respond to zoom", () => {
  const base = red(6, { Zoom: 1 });
  assert.deepEqual(red(6, { Zoom: 1.4 }), base);
  assert.notDeepEqual(red(4, { Zoom: 1.4 }), base);
  assert.notDeepEqual(red(6, { Fit: "Fill", Zoom: 1.4 }), base);
});
test("high gate has coverage beyond its soft midpoint on v6, hard legacy cutoff preserved", () => {
  const p = { UnderHigh: 0.1, Shoulder: 0.5, Zoom: 1 };
  const gray = scan([30, 30, 30, 30]);
  assert.equal(red(4, p, gray)[0], 128);
  const t = (0.1 - 30 / 255) / 0.5 + 0.5;
  assert.equal(
    red(6, p, gray)[0],
    Math.round(128 + (30 - 128) * t * t * (3 - 2 * t)),
  );
});
test("CAP135 pairs keep panel zoom, stock and revision through Save/Open and Reset", () => {
  const slots = catalog.flatMap((x) => x.node.layers);
  for (const [ids, sha, zoom, mix, revision] of [
    [["s3a9ff7c68b9e", "s189308326316"], "45d1343", 1.4, 1, 6],
    [["s2501b1f700aa", "s7c7e6b51c85d"], "af41349", 1, 0.89, 4],
    [["s6d2b20465e78", "s3bdfc5d0d269"], "70b4ef", 1.3, 1, 4],
  ])
    for (const id of ids) {
      const n = slots.find((l) => l.slot === id),
        p = n.params;
      assert.ok(p.Scan.startsWith("stock:sha256:" + sha));
      assert.deepEqual(
        [n.operatorVersion, p.Zoom, p.Mix, p.Fit, p.InternalBlend],
        [
          revision,
          zoom,
          mix,
          revision === 6 ? "Stretch" : "Fill",
          revision === 6 ? "Overlay" : "Screen",
        ],
      );
      if (revision === 6)
        assert.deepEqual(
          [p.Low, p.UnderHigh, p.Shoulder],
          [0.5446, 0.0982, 0.5],
        );
      const loaded = unpack(pack(graph([n]))).g.layers[0];
      assert.deepEqual(loaded, n);
      resetOperator(loaded);
      assert.equal(loaded.operatorVersion, revision);
      assert.equal(loaded.params.Scan, p.Scan);
    }
});
