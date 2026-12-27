import assert from "node:assert/strict";
import test from "node:test";
import { catalog } from "../app/src/recipes.js";
import { graph, layer, pack, unpack, resetOperator } from "../app/src/graph.js";
import { render } from "../app/src/render.js";
import { chart144 } from "../scripts/capture/chart144.js";
import { png } from "../scripts/capture/paper.js";
const records = catalog.flatMap((r) =>
  r.node.layers.filter((l) => l.id === 28 && l.enabled),
);
const op = records.find((l) => l.slot === "s8c3c22f9e947");
test("VHS canary parameters stay independent of Add and all nine saved instances round trip", () => {
  assert.equal(records.length, 9);
  assert.equal(new Set(records.map((l) => l.slot)).size, 9);
  const p = op.params;
  assert.deepEqual(
    [
      op.opacity,
      op.blend,
      op.masks,
      p.Resolution,
      p.Saturation,
      p.ColorBlend,
      p.ColorDelay,
      p.Softness,
      p.Sharpening,
    ],
    [1, "Normal", [], 320, 1.35, 0.2, 2, 0.4, 1.44],
  );
  for (const key of "Wobble Bleed Dropout Tracking Crease Noise Distortion Fringing VerticalJump Sparkle Flicker ColorShift".split(
    " ",
  ))
    assert.equal(p[key], 0, key);
  for (const n of records) {
    const g = graph([n]);
    const saved = unpack(JSON.parse(JSON.stringify(pack(g)))).g;
    assert.deepEqual(saved, g);
    assert.equal(n.operatorVersion, layer(28, n.params).operatorVersion);
    resetOperator(saved.layers[0]);
    assert.deepEqual(saved.layers[0].params, layer(28).params);
  }
});
test("Current 480/320 VHS signal: changing delay moves chroma without changing gray, A/B/A restores RGBA", () => {
  const src = png(chart144(), 480, 320);
  const apply = (delay) => {
    const l = structuredClone(op);
    l.params.ColorDelay = delay;
    return render(src, graph([l])).data;
  };
  const a = apply(2),
    b = apply(8);
  assert.deepEqual(a, apply(2));
  for (const y of [16, 40, 136, 180]) {
    const i = y * 480 * 4;
    assert.deepEqual(a.subarray(i, i + 1920), b.subarray(i, i + 1920));
  }
  // Separate local algorithm check, not a target width for a future revision.
  // At x=246 the two delayed taps fall on opposite flat regions of the source.
  const i = 4 * (104 * 480 + 246);
  const rg = (d) => d[i] - d[i + 1];
  assert.ok(Math.abs(rg(b) - rg(a) - 96 * 0.2 * 1.35) <= 2);
  for (const x of [210, 272]) {
    const j = 4 * (104 * 480 + x);
    assert.deepEqual(a.slice(j, j + 4), b.slice(j, j + 4));
  }
});
