import assert from "node:assert/strict";
import test from "node:test";
import {
  graph,
  layer,
  resetOperator,
  operatorFlags,
} from "../app/src/graph.js";
import { render } from "../app/src/render.js";
import { fixture, reopen } from "./operators/contract.js";
import { scanMap } from "../app/src/blur.js";
import { resolveStock, mixFiles, mixMime } from "../app/src/mixStock.js";
import { scaleDraftLength } from "../app/src/proxy.js";
const scan = (id, p = {}) =>
  layer(
    id,
    {
      [id === 75 ? "Source" : "Map"]: "Scan",
      Scan: "brush",
      Fit: "Tile",
      Zoom: 1,
      ...p,
    },
    { operatorVersion: { 44: 3, 65: 2, 75: 5 }[id] },
  );
const flat = (w, h, v) => ({
  width: w,
  height: h,
  data: Uint8ClampedArray.from({ length: w * h * 4 }, (_, i) =>
    i % 4 === 3 ? 255 : v,
  ),
});
const assets = { brush: flat(16, 16, 255) };
const run = (src, n, a = assets) => render(src, graph([n]), null, a).data;
test("131 worker dependency resolution rejects missing and corrupt stock", async () => {
  const sha = Object.keys(mixFiles)[0],
    key = "stock:sha256:" + sha;
  await assert.rejects(resolveStock(key, null, {}), /Missing stock/);
  await assert.rejects(
    resolveStock(key, null, { [sha]: { data: "data:" + mixMime(sha) + ";base64,AA==" } }),
    /SHA mismatch/,
  );
});
test("131 explicit scan revisions only, roundtrip, draft travel, reset and bypass", () => {
  const src = fixture(33, 23, 1);
  for (const n of [
    scan(44, { MapBlur: 1.6, Angle: 0, Amount: 0.27 }),
    scan(65, { Strength: 0.083, TextureInfluence: 0.9, Radius: 0 }),
    scan(75),
  ]) {
    assert.notEqual(n.operatorVersion, layer(n.id, n.params).operatorVersion);
    const opened = reopen(graph([n])).layers[0];
    assert.deepEqual(run(src, n), run(src, opened));
    assert.throws(() => run(src, n, {}), /Relink scan/);
    assert.equal(resetOperator(opened).operatorVersion, n.operatorVersion);
    assert.equal(opened.params.Scan, "brush");
    assert.deepEqual(run(src, { ...n, enabled: false }, {}), src.data);
  }
  assert.throws(() => reopen(graph([scan(44, { MapBlur: 51 })])), /MapBlur/);
  assert.throws(
    () => reopen(graph([scan(65, { TextureInfluence: 1.1 })])),
    /TextureInfluence/,
  );
  assert.equal(scaleDraftLength(scan(44), "Amount"), false);
});
test("131 map blur acts on the field and filtered Tile suppresses aliasing", () => {
  const brush = flat(32, 32, 0);
  for (let j = 0; j < brush.data.length; j += 4)
    if ((j / 4) % 4 === 0) brush.data.fill(255, j, j + 3);
  const n = scan(44, { MapBlur: 0, Amount: 0.27 });
  const f = (size, sigma) =>
    scanMap(
      size,
      size,
      { ...n.params, ...operatorFlags(n), mapBlur: sigma },
      { brush },
    );
  const a = f(32, 0),
    b = f(32, 1.6);
  assert.ok(a[16] === 255 && b[16] < a[16] && b[17] > a[17]);
  assert.ok(f(8, 0).every((v) => Math.abs(v - 64) <= 1));
});
test("131 increasing Strength changes normalized line spread at fixed texture, 0 bypasses", () => {
  const src = flat(96, 48, 0);
  for (let y = 0; y < 48; y++)
    src.data.fill(255, 4 * (96 * y + 48), 4 * (96 * y + 49));
  const line = (s) =>
    run(
      src,
      scan(65, {
        Strength: s,
        TextureInfluence: 0.9,
        Radius: 0,
        HighlightBoost: 0,
      }),
    );
  const zero = line(0),
    a = line(0.25),
    b = line(0.5);
  assert.deepEqual(zero, src.data);
  function spread(d) {
    let sum = 0,
      r2 = 0;
    for (let x = 1; x <= 18; x++) {
      const value = d[(96 * 24 + 48 + x) * 4];
      sum += value;
      r2 += value * x * x;
    }
    return Math.sqrt(r2 / sum);
  }
  assert.ok(spread(b) > spread(a) * 1.5);
  assert.ok(a[(96 * 24 + 48) * 4] > b[(96 * 24 + 48) * 4]);
});
test("131 scan RGB curve operates on texture before soft upper gate, legacy v4 stays hard", () => {
  const src = flat(9, 7, 211),
    paper = { brush: flat(16, 16, 240) };
  const n = scan(75, {
    High: 0.81,
    Shoulder: 0.5,
    Mix: 1,
    InternalBlend: "Normal",
  });
  const legacy = { ...n, operatorVersion: 4 };
  assert.equal(run(src, legacy, paper)[0], 211);
  assert.ok(run(src, n, paper)[0] > 211);
  const dark = scan(75, {
    Mix: 0.5,
    InternalBlend: "Normal",
    MixCurve: [
      [0, 0],
      [100, 0],
    ],
  });
  assert.equal(run(src, dark)[0], 106);
});
