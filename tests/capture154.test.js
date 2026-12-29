import assert from "node:assert/strict";
import test from "node:test";
import {
  chart154,
  measureSlopes,
  modelPixel,
  predict,
} from "../scripts/capture/temperature154.js";
import { png, sha } from "../scripts/capture/paper.js";
import { layer, graph, resetOperator } from "../app/src/graph.js";
import { catalog } from "../app/src/recipes.js";
import { render } from "../app/src/render.js";
import { reopen, inputs } from "./operators/contract.js";

test("CAP154 frozen chart separates directional probes from held-out colors", () => {
  const bytes = chart154();
  assert.equal(
    sha(bytes),
    "14bc3c1b2a9413dadc581dfeb6b6cab309661a5b318927b9752e8a9583a062ba",
  );
  const { data } = png(bytes, 480, 320);
  const { M } = measureSlopes(data);
  assert.deepEqual(M, [
    [1, 0, 0],
    [0, 1, 0],
    [0, 0, 1],
  ]);
  for (const gamma of [1, 2.2]) {
    const expected = predict(data, M, gamma);
    assert.equal(
      sha(expected.slice(0, 480 * 216 * 4)),
      "55fdfc495f3bfc4a935d9d731c477a93b9cf008c52ac385c073b518f1b6b5ecd",
    );
  }
  data.fill(0, 480 * 60 * 4);
  assert.deepEqual(measureSlopes(data).M, M);
});

test("CAP154 diagnostic preserves negative slopes, excludes clipped probes and clamps before inverse gamma", () => {
  const data = png(chart154(), 480, 320).data;
  for (let i = 0; i < 480 * 60 * 4; i += 4) data[i + 1] = 255 - data[i];
  // Deliberately clip one R sweep for the G coefficient.
  data[2 * 480 * 4 + 1] = 0;
  const { M, slopes } = measureSlopes(data);
  assert.equal(slopes[1][0].length, 3);
  assert.deepEqual(M[1], [-1, 0, 0]);
  const m = [
    [1, 1, 0],
    [0, -1, 0],
    [0.25, 0.25, 0],
  ];
  assert.deepEqual(modelPixel([200, 200, 0], m, 1), [255, 0, 100]);
  assert.deepEqual(modelPixel([200, 200, 0], m, 2), [255, 0, 141]);
  // An identity output at gamma 1 alone cannot exclude small contributions.
  const tiny = [
    [1, 0, 0],
    [0.0002, 1, 0],
    [0, 0, 1],
  ];
  assert.deepEqual(modelPixel([255, 0, 0], tiny, 1), [255, 0, 0]);
  assert.ok(modelPixel([255, 0, 0], tiny, 2.2)[1] > 0);
});

test("CAP154 historical unmarked Temperature graphs survive until explicit reset", () => {
  const slots = catalog.flatMap((x) => x.node.layers.filter((l) => l.id === 9));
  assert.deepEqual(slots.map((l) => l.slot).sort(), [
    "s52975e0179d0",
    "s7818d05a082f",
  ]);
  for (const l of slots) {
    assert.equal(l.operatorVersion, 2);
    // CAP154 factory snapshots, before the CAP176 Kelvin mapping.
    const historical = { ...l, params: {
      Warmth: l.slot === "s7818d05a082f" ? -.52 : .4, Tint: 0,
      DarkKelvin: 6500, HighlightKelvin: 6500, Gamma: 1,
    }};
    delete historical.operatorVersion;
    const g = graph([historical]),
      saved = reopen(g);
    assert.deepEqual(saved, g);
    assert.equal(saved.layers[0].operatorVersion, undefined);
    for (const source of inputs)
      assert.deepEqual(render(source, saved).data, render(source, g).data);
    assert.deepEqual(resetOperator(saved.layers[0]).params, layer(9).params);
  }
});
