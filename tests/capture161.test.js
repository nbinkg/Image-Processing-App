import test from "node:test";
import assert from "node:assert/strict";
import {
  graph,
  layer,
  operatorFlags,
  pack,
  resetOperator,
  unpack,
} from "../app/src/graph.js";
import { resolveFactory } from "../app/src/recipes.js";
import { render } from "../app/src/render.js";
import { fit } from "../scripts/capture/kelvin161.js";

const slot = "s9a1bf33b0ea6";
const sample = () => resolveFactory("preset:smudged scan").node.layers.at(-1);
test("CAP161 Stretch + RGB texture curve is versioned independently from v5/v6 and Tile", () => {
  const l = sample(),
    p = l.params;
  assert.equal(l.slot, slot);
  assert.equal(l.material, undefined);
  assert.deepEqual(
    [
      p.Source,
      p.Fit,
      p.InternalBlend,
      p.Mix,
      p.Rotation,
      p.Zoom,
      p.High,
      p.Shoulder,
      p.UnderShoulder,
    ],
    ["Scan", "Stretch", "Screen", 1, 0, 1.23, 0.783, 0.4904, 0],
  );
  assert.deepEqual(p.MixCurve, [
    [0, 0],
    [27.1, 42.06],
    [60.28, 53.27],
    [100, 100],
  ]);
  assert.equal(l.operatorVersion, 7);
  assert.equal(layer(75, p).operatorVersion, 7);
  assert.deepEqual(operatorFlags(l), {
    stockScan: true,
    exactRotation: true,
    mipUnorm: true,
    stretchUV: true,
    textureCurve: true,
  });
  assert.equal(layer(75, { ...p, Fit: "Tile" }).operatorVersion, 4);
  assert.equal(
    layer(75, { ...p, InternalBlend: "Overlay" }).operatorVersion,
    6,
  );
  assert.equal(
    layer(75, {
      ...p,
      MixCurve: [
        [0, 0],
        [100, 100],
      ],
    }).operatorVersion,
    6,
  );
  assert.equal(layer(75, { ...p, Scan: "custom" }).operatorVersion, 2);
  const reset = resetOperator(structuredClone(l));
  assert.equal(reset.params.Scan, p.Scan);
  assert.equal(reset.operatorVersion, 7);
  assert.deepEqual(reset.params.MixCurve, [
    [0, 0],
    [100, 100],
  ]);
});
test("CAP161 v7 remaps texels before Screen, v6 still maps Mix, saved markers win", () => {
  const l = sample(),
    k = l.params.Scan;
  const scan = (values) => ({
    data: Uint8ClampedArray.from(values.flatMap((x) => [x, x, x, 255])),
    width: values.length,
    height: 1,
  });
  const ramp = [16, 32, 64, 96, 128, 160, 220],
    src = scan(ramp.map(() => 0)),
    assets = { [k]: scan(ramp) };
  function profile(n) {
    const g = graph([n]),
      restored = unpack(pack(g)).g;
    assert.deepEqual(g, restored);
    const pixels = render(src, restored, null, assets).data;
    return [...pixels].filter((_, i) => i % 4 === 0);
  }
  const curved = profile(l);
  assert.deepEqual(curved, [30, 58, 102, 122, 128, 139, 203]);
  assert.deepEqual(profile({ ...l, operatorVersion: 6 }), ramp);
  const prior = structuredClone(l);
  prior.operatorVersion = 5;
  prior.params.Zoom = 1;
  delete prior.params.UnderShoulder;
  assert.deepEqual(profile(prior), curved);
  const gated = structuredClone(l);
  Object.assign(gated.params, { UnderHigh: 0.5, UnderShoulder: 0 });
  assert.deepEqual(profile(gated), [30, 58, 102, 122, 0, 0, 0]);
});
test("CAP161 coefficient bounds reject inconsistent unrounded models and ignore clipped outputs", () => {
  const rows = [
    [[100, 0, 0], [50]],
    [[0, 100, 0], [40]],
    [[0, 0, 100], [10]],
    [[1, 0, 0], [255]],
    [[255, 255, 255], [0]],
  ];
  const { used, intervals } = fit(rows, 0);
  assert.equal(used, 3);
  for (const [i, c] of [0.5, 0.4, 0.1].entries()) {
    assert.ok(Math.abs(intervals[i][0] - (c - 0.005)) < 1e-10);
    assert.ok(Math.abs(intervals[i][1] - (c + 0.005)) < 1e-10);
  }
  assert.ok(fit([...rows, [[100, 0, 0], [52]]], 0).inconsistent);
});
