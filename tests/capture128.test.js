import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  graph,
  group,
  layer,
  resetOperator,
  pack,
  unpack,
} from "../app/src/graph.js";
import {
  factoryScan,
  mixSlots,
  mixFiles,
  resolveStock,
  scanKeys,
} from "../app/src/mixStock.js";
import { catalog } from "../app/src/recipes.js";
import { render } from "../app/src/render.js";
import { cachedFrame } from "../scripts/capture/evaluate.js";
const bitmap = (width, height, fn) => ({
  width,
  height,
  data: Uint8ClampedArray.from(
    Array.from({ length: width * height }, (_, i) =>
      fn(i % width, Math.floor(i / width)),
    ).flat(),
  ),
});
const texture = bitmap(9, 5, (x, y) => [
  x * 20,
  y * 50,
  x === 3 ? 255 : 0,
  x === 8 && y === 1 ? 0 : 255,
]);
const source = bitmap(9, 5, () => [30, 20, 10, 255]);
const scan = (Fit = "Tile", Zoom = 1) =>
  layer(
    75,
    { Source: "Scan", Scan: "custom", Fit, Zoom, Mix: 1 },
    { operatorVersion: 3 },
  );
const pixel = (im, x, y) =>
  Array.from(im.data.slice(4 * (y * im.width + x), 4 * (y * im.width + x + 1)));
test("75 local scan pixel centres, alpha, 1px line, zoom and repeat", () => {
  const run = (fit, zoom) =>
    render(source, graph([scan(fit, zoom)]), null, { custom: texture });
  for (const mode of ["Stretch", "Tile", "Fill"]) {
    const img = run(mode, 1);
    for (let y = 0; y < 5; y++)
      for (let x = 0; x < 9; x++)
        assert.deepEqual(
          pixel(img, x, y),
          pixel(x === 8 && y === 1 ? source : texture, x, y),
        );
  }
  // (3+.5)*1.5-.5 = 4.75, then (6+.5)*1.5-.5 wraps to .25.
  assert.deepEqual(pixel(run("Tile", 1.5), 3, 0), [95, 12, 0, 255]);
  assert.equal(pixel(run("Tile", 1.5), 6, 0)[0], 5);
  assert.deepEqual(pixel(run("Stretch", 2), 4, 2), [80, 100, 0, 255]);
  assert.deepEqual(pixel(run("Fill", 2), 2, 2), [60, 100, 255, 255]);
});
test("75 verified stock bindings, project roundtrip, reset and nested visibility", async () => {
  const nodes = catalog
    .flatMap((x) => x.node.layers)
    .filter((x) => x.id === 75);
  assert.equal(nodes.length, 66);
  const local = nodes
    .map((n) => factoryScan(n, mixFiles))
    .filter((n) => n.operatorVersion === 4);
  assert.equal(local.length, 11);
  for (const n of local) {
    const k = "stock:sha256:" + mixSlots[n.slot].sha;
    assert.equal(n.params.Scan, k);
    const g = graph([group("off", [{ ...n, enabled: false }])]);
    assert.deepEqual(scanKeys(g), []);
    assert.deepEqual(scanKeys(unpack(pack(g)).g, true), [k]);
    const copy = resetOperator(structuredClone(n));
    assert.equal(copy.params.Scan, k);
    assert.equal(copy.operatorVersion, 4);
    await assert.rejects(resolveStock(k, null, {}), /Missing stock/);
    await assert.rejects(
      resolveStock(k, { data: "data:image/jpeg;base64,AAAA" }, {}),
      /SHA mismatch/,
    );
  }
  await assert.rejects(resolveStock("stock:other", null, {}), /Unknown stock/);
  const custom = scan();
  assert.equal(factoryScan(custom, mixFiles), custom);
  assert.equal(layer(75).operatorVersion, 2);
});
test("75 same graph and key, cache binds content, bytes, operator and backend", (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "raster128-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const g = graph([scan()]);
  function run(custom, backend = "CPU") {
    const assets = { custom };
    return cachedFrame(
      dir,
      { source, assets, graph: g, engine: "128", backend },
      () => ({ frame: render(source, g, null, assets) }),
    );
  }
  const a = run(texture);
  assert.equal(a.hit, false);
  assert.equal(run(structuredClone(texture)).hit, true);
  const changed = structuredClone(texture);
  changed.data[0] = 200;
  const b = run(changed);
  assert.equal(b.hit, false);
  assert.notEqual(a.meta.rgba, b.meta.rgba);
  assert.equal(run({ ...texture, fileSHA: "new-encoding" }).hit, false);
  assert.equal(run(texture, "reference").hit, false);
  g.layers[0].operatorVersion = 2;
  assert.equal(run(texture).hit, false);
});
test("75 v3 tapers white input and texture over the final encoded interval only", () => {
  const img = bitmap(3, 1, () => [0, 0, 0, 255]);
  img.data.set([254, 254, 254, 255, 255, 255, 254, 255, 255, 255, 255, 255]);
  const black = bitmap(3, 1, () => [0, 0, 0, 255]);
  for (const [a, b, expected] of [
    [img, black, [0, 226, 255]],
    [black, img, [254, 29, 0]],
  ]) {
    const node = scan("Stretch");
    const result = render(a, graph([node]), null, { custom: b });
    for (let i = 0; i < 3; i++) assert.equal(result.data[4 * i], expected[i]);
    node.operatorVersion = 2;
    assert.equal(
      render(a, graph([node]), null, { custom: b }).data[8],
      b.data[8],
    );
  }
});
