import test from "node:test";
import assert from "node:assert/strict";
import { graph, layer, resetOperator } from "../app/src/graph.js";
import { resolveFactory } from "../app/src/recipes.js";
import { render } from "../app/src/render.js";
import { reopen } from "./operators/contract.js";
import { decodeMix } from "../scripts/capture/mixStock.js";
import { chart128 } from "../scripts/capture/mix128.js";
import { png, sha } from "../scripts/capture/paper.js";

const get = () => resolveFactory("preset:receipt scans").node.layers.at(-10);
test("CAP163 verified current Scan Tile and saved Dust remain separate", async () => {
  const n = get(),
    p = n.params;
  assert.equal(n.slot, "s4f5c52f94d06");
  assert.equal(n.material, undefined);
  assert.deepEqual(
    [
      p.Source,
      p.Fit,
      p.Zoom,
      p.InternalBlend,
      p.Mix,
      p.High,
      p.Shoulder,
      p.UnderShoulder,
      p.Rotation,
      p.KeyEnabled,
      p.Matte,
      n.opacity,
      n.blend,
      n.masks,
    ],
    [
      "Scan",
      "Tile",
      1.46,
      "Screen",
      0.52,
      0.7009,
      0.42855,
      0,
      0,
      false,
      false,
      1,
      "Normal",
      [],
    ],
  );
  assert.equal(
    p.Scan,
    "stock:sha256:8b6557e2c4897ff90a744125f91c6e9e6afd9fa2e5de9996907fc9748790c845",
  );
  const stock = await decodeMix(p.Scan.slice(13));
  assert.equal(
    sha(stock.data),
    "ca55f06543e5a45e7860b0b9ade094b1f554365fa9bd37937618a812b695d10c",
  );
  const src = png(chart128(), 480, 320);
  for (const [Zoom, expected] of [
    [1.46, "c793496469c13cbef39f2a87807d1ca8a42ad27dff3ea527b2d3ae8c193c7900"],
    [1.92, "aab563e5b8e4bbf161a3aece68cd78c72857221d6ea23eb9495e8c1c802ce176"],
  ]) {
    const op = Zoom === 1.46 ? n : layer(75, { ...p, Zoom });
    assert.equal(op.operatorVersion, 6);
    assert.equal(resetOperator(structuredClone(op)).operatorVersion, 6);
    const g = graph([op]);
    assert.deepEqual(reopen(g), g);
    assert.equal(sha(render(src, g, null, { [p.Scan]: stock }).data), expected);
  }
  const legacy = layer(
    75,
    {
      Source: "Dust",
      Scale: 36,
      Seed: 9794,
      Mix: 0.52,
      InternalBlend: "Screen",
      Fit: "Tile",
      Zoom: 1.46,
      Key: "#00c745",
      Tolerance: 0.05,
      Softness: 0.1,
      Despill: 1,
    },
    { operatorVersion: 2, slot: n.slot, material: "mdc68b5c20b98" },
  );
  const g = graph([legacy]);
  assert.deepEqual(reopen(g), g);
  assert.equal(
    sha(render(src, reopen(g)).data),
    "d1f2cdf0a9261bed8f7c469326772e64e2975286c4027413d20b760e58acf8bf",
  );
});
test("CAP163 soft source gate contributes above High without changing older v4 projects", () => {
  const n = get(),
    p = n.params;
  const gray = (v) => ({
    width: 1,
    height: 1,
    data: new Uint8ClampedArray([v, v, v, 255]),
  });
  const at = (v, op) =>
    render(gray(v), graph([op]), null, { [p.Scan]: gray(200) }).data[0];
  const saved = reopen(graph([{ ...n, operatorVersion: 4 }])).layers[0];
  assert.equal(saved.operatorVersion, 4);
  assert.equal(at(190, saved), 190);
  assert.ok(at(190, n) > 190);
  assert.equal(at(240, n), 240);
  for (const extra of [
    { High: 1 },
    { Shoulder: 0 },
    { Fit: "Fill" },
    { UnderLow: 0.1 },
    { InternalBlend: "Normal" },
  ])
    assert.equal(layer(75, { ...p, ...extra }).operatorVersion, 4);
});
