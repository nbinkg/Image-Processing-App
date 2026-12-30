import assert from "node:assert/strict";
import test from "node:test";
import { catalog } from "../app/src/recipes.js";
import { graph, layer, resetOperator, validate } from "../app/src/graph.js";
import { render } from "../app/src/render.js";

import { reopen } from "./operators/contract.js";
import { added168 } from "./operators/approved168.js";
import { chart128 } from "../scripts/capture/mix128.js";
import { png, sha } from "../scripts/capture/paper.js";
import { decodeMix } from "../scripts/capture/mixStock.js";

test("CAP168 factory scans reproduce frozen chart candidates after reopen", async () => {
  const nodes = catalog.flatMap((p) => p.node.layers);
  const chart = png(chart128(), 480, 320);
  assert.equal(new Set(added168.map((r) => r[0])).size, 14);
  for (const hash of new Set(added168.map((r) => r[3]))) {
    const scan = await decodeMix(hash),
      key = "stock:sha256:" + hash;
    for (const [slot, id, revision, h, rgba] of added168) {
      if (h !== hash) continue;
      const l = nodes.find((n) => n.slot === slot);
      assert.deepEqual(
        [l.id, l.params.Scan, l.operatorVersion, l.material],
        [id, key, revision, undefined],
      );
      assert.equal(layer(id, l.params).operatorVersion, revision);
      const g = graph([l]),
        saved = reopen(g);
      assert.deepEqual(saved, g);
      const reset = resetOperator(structuredClone(l));
      assert.deepEqual(
        [reset.params.Scan, reset.operatorVersion],
        [key, revision],
      );
      if (slot === "s0c38aa6de9a1") {
        assert.equal(l.params.Strength, 0);
        assert.deepEqual(
          render(chart, saved, null, { [key]: scan }).data,
          chart.data,
        );
        saved.layers[0].params.Strength = 0.058;
      }
      assert.equal(
        sha(render(chart, saved, null, { [key]: scan }).data),
        rgba,
        slot,
      );
    }
  }
});

test("CAP168 archived contraction interpolates at pixel centers only in its measured branch", () => {
  const l = catalog
    .flatMap((x) => x.node.layers)
    .find((l) => l.slot === "s82b5b87dcae3");
  assert.equal(l.archived, true);
  assert.equal(l.operatorVersion, 3);
  const v2 = { ...l, operatorVersion: 2 };
  assert.deepEqual(reopen(graph([v2])), graph([v2]));
  const old = structuredClone(l);
  delete old.operatorVersion;
  delete old.params.Sampling;
  assert.equal(layer(49, l.params).operatorVersion, undefined);
  assert.deepEqual(reopen(graph([old])), graph([old]));
  const input = { width: 8, height: 8, data: new Uint8ClampedArray(8 * 8 * 4) };
  for (let j = 0; j < 64; j++) input.data.set([(j % 8) * 30, 0, 0, 255], 4 * j);
  const run = (op) => render(input, graph([op])).data;
  const i = 4 * (8 * 3 + 2);
  assert.equal(run(l)[i], Math.round((3.5 - 1.5 / l.params.Scale) * 30));
  assert.equal(run(old)[i], 60);
  // On an 8px canvas the corner is inside the single-pixel antialias band.
  const t = 1 - (3.5 - 4 * l.params.Scale),
    paper = 1 - t * t * (3 - 2 * t);
  assert.deepEqual(Array.from(run(l).slice(0, 4)), [
    ...[240, 237, 230].map((x) => Math.round(x * paper)),
    255,
  ]);
  assert.deepEqual(run(l), run(v2));
  input.data[3] = 0;
  assert.deepEqual(run(v2), run(old));
});
