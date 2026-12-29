import test from "node:test";
import assert from "node:assert/strict";
import { resolveFactory } from "../app/src/recipes.js";
import { layer, graph, resetOperator } from "../app/src/graph.js";
import { render } from "../app/src/render.js";
import { decodeMix } from "../scripts/capture/mixStock.js";
import { expectedDownload } from "../scripts/capture/download.js";
import { sha } from "../scripts/capture/paper.js";
import { reopen } from "./operators/contract.js";

const n = resolveFactory("preset:polaroid 600").node.layers.at(-1);
const key = n.params.Scan;
const pixel = (...rgba) => ({ width: 1, height: 1, data: new Uint8ClampedArray(rgba) });
const source = pixel(20, 40, 180, 255);
function sample(scan, edit, src = source) {
  const l = layer(75, { ...n.params, Zoom: 1, ...edit });
  return [...render(src, graph([l]), null, { [key]: scan }).data];
}
test("CAP172 key projects straight chroma before the RGB curve, not after it", () => {
  const green = pixel(0, 255, 0, 123);
  const cyan = { Key: "#00ffff" };
  assert.deepEqual(sample(green, cyan), [67, 196, 0, 123]);
  assert.deepEqual(sample(green, { ...cyan, Despill: 0 }), [0, 255, 0, 123]);
  assert.deepEqual(sample(green, { Key: "#ff0000" }), [0, 255, 0, 123]);
  assert.deepEqual(sample(green, {}), [20, 40, 180, 123]);
  assert.deepEqual(sample(green, { KeyEnabled: false }), [0, 255, 0, 123]);
  assert.deepEqual(sample(green, { Mix: 0 }), [...source.data]);
  assert.equal(sample(green, cyan, pixel(90,90,90,0))[3], 0);
  // Gray keys have no chroma direction. Replacing the green key must not
  // inject a hue or turn an undefined projection into a black output.
  assert.deepEqual(sample(green, { Key: "#808080" }), [0, 255, 0, 123]);
});
test("CAP172 only fresh alpha stock resolves v9, and existing scans stay readable", async () => {
  assert.equal(n.slot, "seb5bbc590072");
  assert.equal(n.operatorVersion, 9);
  assert.equal(layer(75, n.params).operatorVersion, 9);
  assert.equal(layer(75).operatorVersion, 2);
  assert.equal(layer(75, { ...n.params, Scan: "user" }).operatorVersion, 2);
  assert.deepEqual(n.params.MixCurve, [[0,0],[58.88,45.79],[100,100]]);
  const g = graph([n]);
  assert.deepEqual(reopen(g), g);
  const prior = layer(75, { Source: "Deckle", Scale: 36, Seed: 13 });
  assert.equal(reopen(graph([prior])).layers[0].operatorVersion, 2);
  const reset = resetOperator(structuredClone(n));
  assert.deepEqual([reset.operatorVersion, reset.params.Scan], [9,key]);
  assert.throws(() => render(source, g), /stock|scan/i);
  const scan = await decodeMix(key.slice(13));
  assert.equal(sha(scan.data), "49e1b582f61bdc9ca713c00655e2a6c141a5fef549d3d275879052428a8c8108");
  assert.ok(expectedDownload("raster-earth172-effectapp.png"));
  assert.ok(!expectedDownload("raster-earth172-effectapp.png.bak"));
});
