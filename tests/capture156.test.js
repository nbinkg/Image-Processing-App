import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { cachedFrame } from "../scripts/capture/evaluate.js";
import { sha } from "../scripts/capture/paper.js";
import { graph, layer } from "../app/src/graph.js";
import { render } from "../app/src/render.js";
import { fixture } from "./operators/contract.js";
test("CAP156 disk cache separates execution host, quality, backend, binary and decoded asset", (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "raster156-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const source = fixture(24, 16, 0),
    g = graph([
      layer(75, {
        Source: "Scan",
        Scan: "image",
        Mix: 1,
        InternalBlend: "Normal",
      }),
    ]);
  const asset = { ...fixture(24, 16, 2), fileSHA: "encoded-a" };
  const request = {
    engine: "contract",
    graph: g,
    source,
    assets: { image: asset },
  };
  const use = (patch = {}) => {
    const q = { ...request, ...patch };
    return cachedFrame(root, q, () => ({
      frame: render(q.source, q.graph, null, q.assets),
    }));
  };
  const a = use();
  assert.equal(a.hit, false);
  assert.equal(use().hit, true);
  assert.equal(a.meta.rgba, sha(render(source, g, null, request.assets).data));
  const runtime = { browser: "fixture", renderer: "device", wasm: "build-a" };
  const variants = [
    { runtime },
    { runtime: { ...runtime, browser: "new" } },
    { backend: "WebGL2", runtime },
    { backend: "WASM", runtime },
    { backend: "WASM", runtime: { ...runtime, wasm: "build-b" } },
    { quality: "draft" },
    { assets: { image: { ...asset, fileSHA: "encoded-b" } } },
  ];
  for (const q of variants) assert.equal(use(q).hit, false);
  const changed = structuredClone(asset);
  changed.data.fill(255);
  const b = use({ assets: { image: changed } });
  assert.ok(!b.hit);
  assert.notEqual(b.meta.rgba, a.meta.rgba);
  assert.throws(() => use({ backend: "WebGL2" }), /identity/);
});
test("CAP156 one-pixel regressions retain the JS rounding contract", () => {
  for (const [l, input, expected] of [
    [layer(4, { Hue: 0, Saturation: 1.4 }), [211, 61, 161], [248, 39, 178]],
    [
      layer(14, {
        Red: 0.3,
        Green: 0.59,
        Blue: 0.11,
        Tint: "#ffffff",
        Normalize: true,
      }),
      [200, 55, 255],
      [120, 120, 120],
    ],
    [layer(5, { Red: -0.5, Gamma: 1 }), [1, 0, 0], [1, 0, 0]],
    ...[1, 3].map((n, i) => [
      layer(6, {
        RR: 0.5,
        RG: 0,
        RB: 0,
        OffsetR: 0,
        GR: 0,
        GB: 0,
        BR: 0,
        BG: 0,
        OffsetG: 0,
        OffsetB: 0,
      }),
      [n, 0, 0],
      [2 * i, 0, 0],
    ]),
  ]) {
    const source = {
      data: new Uint8ClampedArray([...input, 255]),
      width: 1,
      height: 1,
    };
    assert.deepEqual([...render(source, graph([l])).data], [...expected, 255]);
  }
});
