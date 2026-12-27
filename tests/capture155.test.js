import assert from "node:assert/strict";
import test from "node:test";
import { graph, resetOperator, layer } from "../app/src/graph.js";
import { resolveFactory } from "../app/src/recipes.js";
import { scanKeys } from "../app/src/mixStock.js";
import { render } from "../app/src/render.js";
import { reopen, inputs } from "./operators/contract.js";
import { chart155 } from "../scripts/capture/hardMix155.js";
import { png, sha } from "../scripts/capture/paper.js";
import { decodeMix } from "../scripts/capture/mixStock.js";

const hash = "1775f6e2f8a8797b882c5ec35245de2cb2f878b478ebc0702d9c4ec7114ea175";
const key = "stock:sha256:" + hash;
const slot = (name, id) =>
  resolveFactory("preset:" + name).node.layers.find((l) => l.slot === id);

test("CAP155 approved Hard Mix slots share flecks, not the Dust family", async () => {
  const scan = await decodeMix(hash);
  assert.equal(
    sha(scan.data),
    "a2706b4963feb56d5c490ce8a17ee9bd94f587bb8248386205b6bcc89dbbfb17",
  );
  const src = png(chart155(), 480, 320);
  const nodes = [slot("faded copy", "s85490c7f2701")];
  for (const [name, id, fit, zoom] of [
    ["gritty risograph", "sf3ae420ea708", "Tile", 1],
    ["dot matrix", "s073191f6c9ff", "Fill", 5],
  ]) {
    const n = slot(name, id);
    nodes.push(n);
    const p = n.params;
    assert.deepEqual(
      [n.enabled, n.operatorVersion, n.material, n.blend, n.opacity, n.masks],
      [true, 4, undefined, "Normal", 1, []],
    );
    assert.deepEqual(
      [p.Source, p.Scan, p.Fit, p.Zoom, p.Rotation, p.InternalBlend, p.Mix],
      ["Scan", key, fit, zoom, 0, "Hard Mix", 1],
    );
    assert.deepEqual(
      [
        p.Low,
        p.High,
        p.UnderLow,
        p.UnderHigh,
        p.Shoulder,
        p.SourceLowSoftness,
        p.KeyEnabled,
        p.Matte,
        p.MixCurve,
      ],
      [
        0,
        1,
        0,
        1,
        0,
        undefined,
        false,
        false,
        [
          [0, 0],
          [100, 100],
        ],
      ],
    );
    const g = graph([n]),
      a = render(src, reopen(g), null, { [key]: scan });
    assert.deepEqual(
      a.data,
      render(src, graph([layer(75, p)]), null, { [key]: scan }).data,
    );
    assert.equal(resetOperator(structuredClone(n)).params.Scan, key);
    const old = layer(
      75,
      {
        Source: "Dust",
        Scale: 36,
        Seed: 7422,
        Mix: 1,
        InternalBlend: "Hard Mix",
        Fit: fit,
        Zoom: zoom,
      },
      { slot: id, material: "mbb8db95e449f" },
    );
    const saved = reopen(graph([old]));
    assert.deepEqual(saved.layers[0], old);
    assert.deepEqual(scanKeys(saved), []);
    assert.deepEqual(
      render(inputs[1], saved).data,
      render(inputs[1], graph([old])).data,
    );
  }
  assert.deepEqual(scanKeys(graph(nodes)), [key]);
  const off = slot("bvel wave", "s4fe4428ccb2e");
  assert.deepEqual(
    [off.enabled, off.params.Source, off.operatorVersion],
    [false, "Dust", 2],
  );
  assert.notEqual(slot("dot matrix", "s6f967e8e472f").params.Scan, key);
});
