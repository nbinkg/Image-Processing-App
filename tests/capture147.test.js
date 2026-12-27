import assert from "node:assert/strict";
import test from "node:test";
import { resolveFactory } from "../app/src/recipes.js";
import { graph } from "../app/src/graph.js";
import { render } from "../app/src/render.js";
import { reopen } from "./operators/contract.js";
import { chart147, patches } from "../scripts/capture/chart147.js";
import { png } from "../scripts/capture/paper.js";

test("CAP147 Old Painting exposure: dark toe, clipping, channels and saved state", () => {
  const src = png(chart147(), 480, 320);
  const op = resolveFactory("preset:old painting").node.layers.find(
    (l) => l.slot === "s295edca1668a",
  );
  assert.deepEqual(op.params, {
    Exposure: 1.47,
    Gamma: 2.2,
    GamutMapping: 0,
    Reinhard: false,
    ShowClipping: false,
  });
  for (const [gamma, expected, clip] of [
    [2.2, [6, 13, 25, 51, 102, 203], 161],
    [1, [11, 22, 44, 89, 177, 255], 92],
  ]) {
    const l = structuredClone(op);
    l.params.Gamma = gamma;
    const data = render(src, reopen(graph([l]))).data;
    const ramp = (x) => data[4 * (172 * 480 + x)];
    assert.deepEqual([4, 8, 16, 32, 64, 128].map(ramp), expected);
    assert.ok(ramp(clip - 1) < 255);
    assert.equal(ramp(clip), 255);
    for (let i = 0; i < 480 * 216 * 4; i += 4) {
      for (let c = 0; c < 3; c++)
        assert.equal(data[i + c], ramp(src.data[i + c]));
      assert.equal(data[i + 3], 255);
    }
  }
});
test("CAP147 opaque probes are distinct and outside the watermark exclusion", () => {
  const { data } = png(chart147(), 480, 320);
  assert.equal(patches.length, 40);
  assert.deepEqual(patches.slice(16, 18), [
    [150, 60, 40],
    [64, 128, 160],
  ]);
  patches.forEach((rgb, i) => {
    const offset =
      ((Math.floor(i / 10) * 40 + 20) * 480 + (i % 10) * 48 + 24) * 4;
    assert.deepEqual([...data.slice(offset, offset + 4)], [...rgb, 255]);
  });
});
