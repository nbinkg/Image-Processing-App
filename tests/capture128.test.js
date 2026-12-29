import { approved168, mix168 } from "./operators/approved168.js";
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
  mixMime,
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
  // Independent of factoryScan: CAP129/132/134/135/142/149/155/161/163/164/165/166 approvals.
  // Pink's v5 key lives directly in the recipe, not in mixSlots.
  const lines =
    "45d1343de7d0945063a1e56336fd4b96d5a181968b3132ebb06d063b2c75f91c";
  const fibres =
    "23a2c73bdf10b1d0b0cac948d925bbc5f85577f3724d1b15caf1d63bcde99562";
  const scratches =
    "d0328a92cba2820c79ec091e91068a8123f28020e4b3b477984dc9e1432fa4e0";
  const approved = [
    ...mix168.map(([slot, , rev, sha]) => [rev, sha, [slot]]),
    [
      4,
      "2cab74c81610de2b24eab7c811db3d225a424e558c22a27a82d41afd85ff3082",
      ["s3e3b3838ce54"],
    ],
    [
      6,
      "aedc8ad6aae37c1ce8e06f3a4e8f18aec27c83eb915adee43ab7b7fa3c51e1ef",
      ["se8a5d6a0c0b5"],
    ],
    [
      4,
      "deda963b2cbf723a1d86ad7c081a43218b5bf7610d0130953c854a4c967d5aec",
      ["sc12ed8dd4336"],
    ],
    [
      6,
      "6221f320118f0b776bbd38bda1c0540b1edf8d2a8e7b875dd71138954ca7d863",
      ["sfe64fc39cff8", "s1e4c90fa61a6"],
    ],
    [
      4,
      "968ba8d0f94ae828af4796ebc122c39e6bfaea7382af166d1875c28eb4558bf1",
      ["sc69b80c4f877"],
    ],
    [4, scratches, ["s6850e65466bc"]],
    [6, scratches, ["s7f326426295c", "s03bc3ff741c0"]],
    [4, fibres, ["s8355f3b1b2fd"]],
    [6, fibres, ["sda3843f191c6"]],
    [
      4,
      "519c6051b7a440b1513af5433c2c4ae7dc74647e4d22d6704d1860e63f7cbf8a",
      ["s35143f7801d4", "sea0e8c1c3f46"],
    ],
    [4, lines, ["s772d96f3fae6", "se429cbfc28c0", "sc9ddd3d989c0"]],
    [
      6,
      "8b6557e2c4897ff90a744125f91c6e9e6afd9fa2e5de9996907fc9748790c845",
      ["s4f5c52f94d06"],
    ],
    [6, lines, ["s189308326316", "s3a9ff7c68b9e"]],
    [7, lines, ["s9a1bf33b0ea6"]],
    [
      4,
      "8b6557e2c4897ff90a744125f91c6e9e6afd9fa2e5de9996907fc9748790c845",
      ["s809230a0457d", "s6f967e8e472f", "s97b0f3ed0421"],
    ],
    [
      5,
      "2e4197884d001d847afd32346a4fe219ba6ed9efb5668c3e1b14ad4a16ca237b",
      ["s300d48466bd9"],
    ],
    [
      4,
      "9eb7d4f16b39938c2545dc892960419ba57463359615889e965b8f8c64929e7d",
      ["sd21234c4be32"],
    ],
    [
      4,
      "af41349de4b49a36d0eb35dc45e65ba52c647e90ace155f769a11caa9f1025d5",
      ["s2501b1f700aa", "s7c7e6b51c85d"],
    ],
    [
      4,
      "70b4ef779ecd26794e00b8c6efc2df2b136749cb8f73034cec5ae9fbf309f976",
      ["s6d2b20465e78", "s3bdfc5d0d269"],
    ],
    [
      4,
      "1775f6e2f8a8797b882c5ec35245de2cb2f878b478ebc0702d9c4ec7114ea175",
      ["s85490c7f2701", "sf3ae420ea708", "s073191f6c9ff"],
    ],
  ];
  approved.push([
    9,
    "2658abebb5e6be236745897c4ebce88fc6821eaad166d1f11ffe736cc5a7dc59",
    ["seb5bbc590072"],
  ]);
  const expected = new Map(
    approved.flatMap(([rev, sha, slots]) =>
      slots.map((slot) => [slot, { rev, sha }]),
    ),
  );
  const hashes = [...new Set(approved.map(([, sha]) => sha))].sort();
  assert.deepEqual(
    Object.keys(mixFiles).sort(),
    [...new Set([...hashes, ...approved168.map((r) => r[3])])].sort(),
  );
  assert.deepEqual(
    Object.keys(mixSlots).sort(),
    [...expected.keys()].filter((slot) => slot !== "s300d48466bd9").sort(),
  );
  const local = nodes.filter(
    (n) => n.params.Source === "Scan" || n.operatorVersion >= 4,
  );
  assert.deepEqual(
    local.map((n) => n.slot).sort(),
    [...expected.keys()].sort(),
  );
  assert.deepEqual(
    scanKeys(graph(local), true).sort(),
    hashes.map((sha) => "stock:sha256:" + sha),
  );
  for (const n of local) {
    const { rev, sha } = expected.get(n.slot);
    const k = "stock:sha256:" + sha;
    if (rev !== 5) assert.equal(mixSlots[n.slot].sha, sha);
    assert.equal(n.operatorVersion, rev, n.slot);
    assert.equal(n.params.Source, "Scan");
    assert.deepEqual(factoryScan(n), n);
    assert.equal(n.params.Scan, k);
    const g = graph([group("off", [{ ...n, enabled: false }])]);
    assert.deepEqual(scanKeys(g), []);
    assert.deepEqual(scanKeys(unpack(pack(g)).g, true), [k]);
    const copy = resetOperator(structuredClone(n));
    assert.equal(copy.params.Scan, k);
    assert.equal(copy.operatorVersion, rev, n.slot);
    await assert.rejects(resolveStock(k, null, {}), /Missing stock/);
    await assert.rejects(
      resolveStock(k, { data: "data:" + mixMime(sha) + ";base64,AAAA" }, {}),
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
