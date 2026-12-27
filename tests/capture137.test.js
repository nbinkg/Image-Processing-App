import test from "node:test";
import assert from "node:assert/strict";
import { render } from "../app/src/render.js";
import {
  graph,
  layer,
  operatorFlags,
  resetOperator,
} from "../app/src/graph.js";
import { reopen } from "./operators/contract.js";
import { expectedDownload } from "../scripts/capture/download.js";

const trial = (extra = {}) =>
  layer(
    60,
    {
      C: false,
      M: false,
      Y: false,
      K: true,
      Shape: "Round",
      KAngle: 0,
      KInk: "#000000",
      Frequency: 8,
      Black: 0.5,
      Seed: 0,
      Ragged: 0,
      InkLimit: 3,
      Gain: 0,
      ...extra,
    },
    { operatorVersion: 3 },
  );
const flat = (value) => {
  const data = new Uint8ClampedArray(128 * 128 * 4).fill(value);
  for (let i = 3; i < data.length; i += 4) data[i] = 255;
  return { width: 128, height: 128, data };
};
const pixels = (value, extra) =>
  render(flat(value), graph([trial(extra)])).data;

test("CAP137 trial stays outside defaults, archived, multi-ink and other shapes", () => {
  const n = trial();
  assert.ok(operatorFlags(n).keyScreen);
  assert.ok(operatorFlags(trial({ Shape: "Line" })).keyScreen);
  assert.equal(operatorFlags({ ...n, archived: true }), null);
  for (const p of [
    { K: false },
    { C: true },
    { M: true },
    { Y: true },
    { Shape: "Diamond" },
  ])
    assert.equal(operatorFlags(trial(p)), null);
  assert.deepEqual(operatorFlags({ ...n, operatorVersion: 2 }), {
    areaScreen: true,
  });
  assert.deepEqual(reopen(graph([n])).layers[0], n);
  resetOperator(n);
  assert.equal(n.operatorVersion, layer(60).operatorVersion);
  assert.equal(operatorFlags(n), null);
});
test("CAP137 only enabled ink contributes to limit. Tooth and roughness are independent", () => {
  for (let v of [0, 64, 128, 192, 255]) {
    const clean = pixels(v);
    assert.deepEqual(pixels(v, { InkLimit: 2 }), clean);
    assert.notDeepEqual(pixels(v, { Seed: 1 }), clean);
    if (v === 0 || v === 255) assert.deepEqual(pixels(v, { Ragged: 1 }), clean);
  }
});
test("CAP137 screen phase, line direction and localized roughness", () => {
  const clean = pixels(128),
    rough = pixels(128, { Ragged: 1 }),
    lines = pixels(128, { Shape: "Line" });
  let xy = 0,
    xx = 0,
    yy = 0,
    total = 0;
  for (let y = 0; y < 128; y++)
    for (let x = 0; x < 128; x++) {
      const i = 4 * (y * 128 + x),
        d = rough[i] - clean[i];
      if (y % 16 === 7) assert.ok(lines[i] < 50);
      if (y % 16 === 0) assert.ok(lines[i] > 220);
      if (x % 16 === 7 && y % 16 === 7) assert.ok(clean[i] < 50);
      if (x % 16 === 0 && y % 16 === 0) assert.ok(clean[i] > 220);
      if (x < 127 && clean[i] >= 40 && clean[i] <= 226) {
        const e = rough[i + 4] - clean[i + 4];
        xy += d * e;
        xx += d * d;
        yy += e * e;
        total += Math.abs(d);
      }
    }
  assert.ok(total > 0 && xy / Math.sqrt(xx * yy) > 0.2);
});
test("CAP137 receipt allowlist keeps the source stem narrow", () => {
  assert.ok(expectedDownload("raster-screen137-effectapp (1).png"));
  assert.ok(!expectedDownload("raster-screen137-effectapp.png.crdownload"));
  assert.ok(!expectedDownload("raster-screen138-effectapp.png"));
});
