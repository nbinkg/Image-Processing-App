import assert from "node:assert/strict";
import test from "node:test";
import { catalog } from "../app/src/recipes.js";
import { graph, layer, resetOperator, validate } from "../app/src/graph.js";
import { render } from "../app/src/render.js";
import { blackPaperSHA, mixFile, resolveStock } from "../app/src/mixStock.js";
import { reopen } from "./operators/contract.js";
import { approved167 } from "./operators/approved167.js";
import { chart128 } from "../scripts/capture/mix128.js";
import { png, sha } from "../scripts/capture/paper.js";
import { decodeMix } from "../scripts/capture/mixStock.js";

test("CAP167 factory scans reproduce frozen chart candidates after reopen", async () => {
  const nodes = catalog.flatMap((p) => p.node.layers);
  const chart = png(chart128(), 480, 320);
  assert.equal(new Set(approved167.map((r) => r[0])).size, 32);
  for (const hash of new Set(approved167.map((r) => r[3]))) {
    const scan = await decodeMix(hash),
      key = "stock:sha256:" + hash;
    for (const [slot, id, revision, h, rgba] of approved167) {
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
      assert.equal(
        sha(render(chart, saved, null, { [key]: scan }).data),
        rgba,
        slot,
      );
    }
  }
});

test("CAP167 white endpoint opts in separately on source and scan", () => {
  const gray = (x) => ({
    width: 1,
    height: 1,
    data: new Uint8ClampedArray([x, x, x, 255]),
  });
  const sample = (x, y, p = {}) => {
    const op = layer(
      75,
      {
        Source: "Scan",
        Scan: "test",
        InternalBlend: "Normal",
        Mix: 1,
        Low: 0,
        High: 1,
        UnderLow: 0,
        UnderHigh: 1,
        Shoulder: 0,
        UnderShoulder: 0,
        ...p,
      },
      { operatorVersion: 4 },
    );
    const g = graph([op]);
    validate(g);
    return render(gray(x), g, null, { test: gray(y) }).data[0];
  };
  assert.equal(sample(255, 55), 255);
  assert.equal(sample(255, 55, { TextureHighSoftness: 0.25 }), 255);
  assert.equal(sample(255, 55, { SourceHighSoftness: 0.25 }), 155);
  assert.equal(sample(55, 255, { TextureHighSoftness: 0.25 }), 155);
  assert.equal(sample(55, 255, { SourceHighSoftness: 0.25 }), 55);
  for (const x of [224, 240, 250, 254]) {
    const u = Math.min(1, 0.5 + (1 - x / 255) / 0.25);
    assert.equal(
      sample(x, 55, { SourceHighSoftness: 0.25 }),
      Math.round(x + (55 - x) * u * u * (3 - 2 * u)),
    );
  }
  for (const key of [
    "SourceHighSoftness",
    "TextureLowSoftness",
    "TextureHighSoftness",
  ])
    assert.throws(() => sample(255, 55, { [key]: 0.51 }));
});

test("CAP167 paper alias cannot stand in for unverified embedded bytes", async () => {
  const k = "stock:sha256:" + blackPaperSHA,
    ref = { workerStock: blackPaperSHA };
  assert.equal(mixFile(blackPaperSHA), "../paper/black-paper-texture.jpg");
  assert.equal(await resolveStock(k, undefined, { [blackPaperSHA]: ref }), ref);
  await assert.rejects(
    resolveStock(k, { ...ref }, { [blackPaperSHA]: ref }),
    /Invalid stock/,
  );
});
