import test from "node:test";
import assert from "node:assert/strict";
import {
  layer,
  graph,
  pack,
  unpack,
  resetOperator,
  checkFactoryRevision,
  validate,
} from "../app/src/graph.js";
import { render } from "../app/src/render.js";
import { resolveFactory } from "../app/src/recipes.js";
import { mixSlots } from "../app/src/mixStock.js";

test("Faded Copy resolves current stock scans without a procedural hold", () => {
  const { node, trace } = resolveFactory("preset:faded copy");
  assert.deepEqual(
    node.layers.map((l) => l.id),
    [72, 75, 30, 75],
  );
  for (const [index, slot, hash, fit, zoom, material] of [
    [1, "s85490c7f2701", "1775f6e2", "Tile", 1, "mbb8db95e449f"],
    [3, "sc9ddd3d989c0", "45d1343d", "Fill", 1.4, "m1a7e414490e8"],
  ]) {
    const l = node.layers[index],
      p = l.params;
    assert.equal(l.slot, slot);
    assert.equal(l.operatorVersion, 4);
    assert.equal(layer(75, p).operatorVersion, 4);
    assert.equal(p.Scan, "stock:sha256:" + mixSlots[slot].sha);
    assert.ok(mixSlots[slot].sha.startsWith(hash));
    assert.deepEqual(
      [
        p.Source,
        p.Fit,
        p.Zoom,
        p.InternalBlend,
        p.Mix,
        p.Rotation,
        l.blend,
        l.opacity,
        l.masks,
      ],
      ["Scan", fit, zoom, "Screen", 1, 0, "Normal", 1, []],
    );
    assert.ok(!l.archived && !l.legacy9 && !l.legacy10 && !l.material);
    assert.equal(trace.find((t) => t.slot === slot).revisionPolicy, "standard");
    assert.throws(
      () =>
        checkFactoryRevision({
          id: 75,
          slot,
          material,
          wrapper: { legacy9: true, legacy10: true },
          revisionPolicy: "retain-material",
        }),
      /revision/,
    );
    const loaded = unpack(pack(graph([l]))).g.layers[0];
    assert.deepEqual(loaded, l);
    resetOperator(loaded);
    assert.equal(loaded.operatorVersion, 4);
    assert.equal(loaded.params.Scan, p.Scan);
    assert.equal(loaded.params.UnderShoulder, undefined);
  }
  const p = node.layers[1].params;
  assert.deepEqual(
    [p.Low, p.Shoulder, p.UnderLow, p.UnderShoulder],
    [0.2589, 0.45535, 0.2946, 0.08035],
  );
  assert.equal(node.layers[3].params.UnderShoulder, undefined);
});
test("Independent source and scan widths, explicit zero and legacy linked width", () => {
  const gray = (x) => ({
    width: 1,
    height: 1,
    data: new Uint8ClampedArray([x, x, x, 255]),
  });
  const low = 128 / 255,
    width = 0.4;
  const params = {
    Source: "Scan",
    Scan: "image",
    InternalBlend: "Normal",
    Mix: 1,
    Low: low,
    UnderLow: 100 / 255,
    Shoulder: width,
  };
  const sample = (over, v) =>
    render(
      gray(128),
      graph([layer(75, { ...params, ...over }, { operatorVersion: v })]),
      null,
      { image: gray(80) },
    ).data[0];
  const t = 0.5 - 20 / 255 / width;
  for (const v of [4, 6]) {
    assert.equal(
      sample({}, v),
      Math.round(128 + (80 - 128) * 0.5 * t * t * (3 - 2 * t)),
    );
    assert.equal(sample({ UnderShoulder: 0.08 }, v), 128);
    assert.equal(sample({ UnderShoulder: 0 }, v), 128);
    assert.equal(sample({ UnderLow: 0, UnderShoulder: 0.08 }, v), 104);
  }
  for (const [v, width] of [
    [4, -0.1],
    [6, 1.1],
    [3, 0.2],
  ])
    assert.throws(() =>
      validate(
        graph([
          layer(
            75,
            { ...params, UnderShoulder: width },
            { operatorVersion: v },
          ),
        ]),
      ),
    );
});
