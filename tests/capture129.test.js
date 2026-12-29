import { mix168, revisions168 } from "./operators/approved168.js";
import test from "node:test";
import assert from "node:assert/strict";
import { layer, graph, pack, unpack, resetOperator } from "../app/src/graph.js";
import { render } from "../app/src/render.js";
import { catalog, resolveFactory } from "../app/src/recipes.js";
import {
  mixFiles,
  mixFile,
  mixMime,
  mixSlots,
  prepareMix,
  withMixStock,
  resolveStock,
} from "../app/src/mixStock.js";
import { decodeMix } from "../scripts/capture/mixStock.js";
import fs from "node:fs";
// CAP172 admits only the verified alpha frame, leaving other keys unchanged.
const stockRevisions = new Map([...revisions168, ["seb5bbc590072", 9]]);
const slots = catalog.flatMap((r) => r.node.layers.filter((l) => l.id === 75));
const tex = (width, height, data) => ({
  width,
  height,
  data: Uint8ClampedArray.from(data),
});
test("75 mip ties affect coverage, v3 remains saved and v4 keeps the sampler geometry", () => {
  const source = tex(1, 1, [49, 68, 77, 255]);
  const down = (version, values) =>
    render(
      source,
      graph([
        layer(
          75,
          { Source: "Scan", Scan: "asset", Fit: "Fill", Mix: 1 },
          { operatorVersion: version },
        ),
      ]),
      null,
      {
        asset: tex(
          2,
          2,
          values.flatMap((v) => [v, v, v, 255]),
        ),
      },
    ).data[0];
  assert.equal(down(3, [0, 1, 1, 0]), 0);
  assert.equal(down(4, [0, 1, 1, 0]), 1);
  assert.equal(down(3, [254, 253, 255, 252]), 254);
  assert.equal(down(4, [254, 253, 255, 252]), 253);
  for (const v of [3, 4]) assert.equal(down(v, [19, 99, 151, 203]), 118);
});
test("75 built-in identity is independent of HTML globals, host and project IO", async () => {
  const mapped = slots.filter((l) => mixSlots[l.slot]);
  assert.equal(mapped.length, 32 + mix168.length);
  assert.equal(slots.filter((l) => l.material).length, 33 - mix168.length);
  const ref = "preset:receipt",
    expected = resolveFactory(ref).node;
  try {
    globalThis.__RASTER_OFFLINE__ = { mixFiles: {} };
    assert.deepEqual(resolveFactory(ref).node, expected);
  } finally {
    delete globalThis.__RASTER_OFFLINE__;
  }
  for (const n of mapped) {
    const key = n.params.Scan;
    assert.equal(key, "stock:sha256:" + mixSlots[n.slot].sha);
    const expectedVersion =
      stockRevisions.get(n.slot) ??
      (n.slot === "s9a1bf33b0ea6"
        ? 7
        : [
              "s3a9ff7c68b9e",
              "s189308326316",
              "s4f5c52f94d06",
              "sda3843f191c6",
              "s7f326426295c",
              "s03bc3ff741c0",
              "se8a5d6a0c0b5",
              "sfe64fc39cff8",
              "s1e4c90fa61a6",
            ].includes(n.slot)
          ? 6
          : 4);
    assert.equal(layer(75, n.params).operatorVersion, expectedVersion);
    assert.equal(n.operatorVersion, expectedVersion);
    assert.equal(n.material, undefined);
    for (const version of [3, 4]) {
      const saved = { ...structuredClone(n), operatorVersion: version };
      // v3 predates independent scan widths. Do not write a v4 field into its fixture.
      if (version === 3) {
        delete saved.params.UnderShoulder;
        delete saved.params.SourceLowSoftness;
        delete saved.params.SourceHighSoftness;
        delete saved.params.TextureLowSoftness;
        delete saved.params.TextureHighSoftness;
      }
      const loaded = unpack(pack(graph([saved]))).g.layers[0];
      assert.deepEqual(loaded.params, saved.params);
      assert.equal(loaded.operatorVersion, version);
      assert.equal(resetOperator(loaded).operatorVersion, version);
      assert.equal(loaded.params.Scan, key);
    }
  }
  for (const hash in mixFiles) {
    const key = "stock:sha256:" + hash;
    const file = {
      data:
        "data:" +
        mixMime(hash) +
        ";base64," +
        fs.readFileSync("app/src/mix/" + mixFile(hash)).toString("base64"),
    };
    assert.equal(await resolveStock(key, null, { [hash]: file }), file);
    const own = { ...file, name: "embedded" };
    assert.equal(await resolveStock(key, own, { [hash]: file }), own);
    await assert.rejects(
      resolveStock(
        key,
        { data: "data:" + mixMime(hash) + ";base64,AA==" },
        { [hash]: file },
      ),
      /SHA mismatch/,
    );
  }
  await prepareMix(decodeMix);
  const src = tex(2, 1, [1, 2, 3, 255, 226, 202, 194, 255]);
  for (const n of mapped) {
    const g = graph([n]),
      assets = withMixStock(g, {});
    assert.equal(assets[n.params.Scan].fileSHA, mixSlots[n.slot].sha);
    assert.deepEqual(render(src, g).data, render(src, g, null, assets).data);
  }
});
test("75 isolated contract and prefix for all 66 instances and 41 consumers", async () => {
  await import("../scripts/capture/preload.js");
  const { checkCatalog } = await import("./operators/contract.js");
  const { slots, groups } = checkCatalog(75);
  assert.equal(slots.length, 66);
  assert.equal(groups.length, 41);
  assert.equal(slots.filter((s) => s.enabled).length, 63);
  const stock = slots.filter((s) => s.role === "Scan");
  assert.equal(stock.length, 33 + mix168.length);
  for (const s of stock) {
    assert.equal(
      s.marker,
      stockRevisions.has(s.slot)
        ? String(stockRevisions.get(s.slot))
        : s.slot === "s9a1bf33b0ea6"
          ? "7"
          : s.slot === "s300d48466bd9"
            ? "5"
            : [
                  "s3a9ff7c68b9e",
                  "s189308326316",
                  "s4f5c52f94d06",
                  "sda3843f191c6",
                  "s7f326426295c",
                  "s03bc3ff741c0",
                  "se8a5d6a0c0b5",
                  "sfe64fc39cff8",
                  "s1e4c90fa61a6",
                ].includes(s.slot)
              ? "6"
              : "4",
    );
    assert.equal(s.add, s.marker);
    assert.equal(s.mapping, "OK");
    assert.ok(s.pairs.every((p) => !p.drift));
  }
});
