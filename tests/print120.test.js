import test from "node:test";
import assert from "node:assert/strict";
import os from "node:os";
import path from "node:path";
import fs from "node:fs";
import { fixture } from "./operators/contract.js";
import { render } from "../app/src/render.js";
import { graph, layer } from "../app/src/graph.js";
import {
  cachedFrame,
  writePair,
  outcome,
} from "../scripts/capture/evaluate.js";
import { draftParams, scaleDraftLength } from "../app/src/proxy.js";
import { sampler } from "../app/src/spatial.js";
import { defaults } from "../app/src/spec.js";
test("CAP120 crop dimensions and native, raster, ROI invalidate paired evidence independently", (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "wave120-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const source = fixture(64, 48, 1),
    g = graph([], [0.25, 0.25, 0.5, 0.5]);
  const query = { source, graph: g, engine: "qa" };
  const a = cachedFrame(dir, query, () => ({ frame: render(source, g) }));
  const b = cachedFrame(dir, query, () => assert.fail("not a hit"));
  assert.equal(a.hit, false);
  assert.equal(b.hit, true);
  assert.deepEqual([b.frame.width, b.frame.height], [32, 24]);
  assert.deepEqual(b.frame.data, a.frame.data);
  const expected = {
    width: 32,
    height: 24,
    data: new Uint8ClampedArray(32 * 24 * 4),
  };
  for (let y = 0; y < 24; y++) {
    const start = ((12 + y) * 64 + 16) * 4;
    expected.data.set(source.data.subarray(start, start + 32 * 4), y * 32 * 4);
  }
  for (const { frame } of [a, b]) {
    const result = outcome(expected, frame, 24);
    assert.equal(result.mae, 0);
    assert.equal(result.alpha, 0);
    assert.equal(result.miss, 0);
  }
  const file = path.join(dir, "pair.png");
  let state = { native: "a", raster: b.meta.rgba, roi: [0, 0, 32, 24] };
  const call = () =>
    writePair(file, state, () => Buffer.from(JSON.stringify(state)));
  assert.ok(call());
  assert.ok(!call());
  for (let change of [
    { native: "b" },
    { raster: "new" },
    { roi: [0, 0, 32, 20] },
  ]) {
    Object.assign(state, change);
    assert.ok(call());
    assert.ok(!call());
  }
});
test("CAP120 Ink bleed scan Tile and Paper Scan use a single draft scale", () => {
  const scan = fixture(8, 8, 0),
    p = { ...defaults(59), Map: "Scan", Scan: "s", Fit: "Tile", Zoom: 2 };
  const full = sampler(128, 128, p, { s: scan }),
    draft = sampler(64, 64, draftParams(59, p, 0.5), { s: scan });
  assert.equal(draftParams(59, p, 0.5).Zoom, 1);
  for (let y = 0; y < 64; y++)
    for (let x = 0; x < 64; x++) {
      assert.equal(full(2 * x, 2 * y), draft(x, y));
      assert.equal(draft(x, y), draft(x % 8, y % 8));
    }
  assert.equal(draftParams(59, { ...p, Fit: "Fill" }, 0.5).Zoom, 2);
  const flat = (w) => ({
    width: w,
    height: w,
    data: new Uint8ClampedArray(w * w * 4).fill(128),
  });
  const l = layer(
      61,
      { Scale: 70, TextureScale: 2, Distortion: 0 },
      { operatorVersion: undefined },
    ),
    d = structuredClone(l);
  if (scaleDraftLength(l, "Scale")) d.params.Scale *= 0.5;
  const a = render(flat(128), graph([l])),
    b = render(flat(64), graph([d]));
  for (let j = 0; j < 4096; j++)
    for (let k = 0; k < 4; k++)
      assert.equal(
        a.data[8 * ((j >> 6) * 128 + (j % 64)) + k],
        b.data[4 * j + k],
      );
  assert.ok(scaleDraftLength({ ...l, legacy9: true }, "Scale"));
});
import { operatorFlags, resetOperator } from "../app/src/graph.js";
import { printParams, native } from "../scripts/capture/print120.js";
const trial = (id, extra = {}) =>
  layer(
    id,
    {
      ...printParams({
        id,
        values: native[id],
        mode: "Still",
        dimensions: [512, 512],
      }),
      ...extra,
    },
    { operatorVersion: 2 },
  );
test("CAP120 experimental plates stay out of default, legacy and archived paths", () => {
  for (const id of [58, 60]) {
    const l = trial(id);
    assert.ok(operatorFlags(l));
    assert.equal(operatorFlags({ ...l, archived: true }), null);
    assert.equal(operatorFlags({ ...l, legacy9: true }).legacy9, true);
    resetOperator(l);
    assert.equal(l.operatorVersion, layer(id).operatorVersion);
    if (id === 58) assert.ok(operatorFlags(l).registeredGrain);
    else assert.equal(operatorFlags(l), null);
  }
});
test("CAP120 dry plate transfer, subpixel registration and overprint", () => {
  const src = {
    width: 2,
    height: 2,
    data: new Uint8ClampedArray(
      [0, 255, 128, 255].flatMap((v) => [v, v, v, 255]),
    ),
  };
  const plate = {
    Grain: 0,
    EnableB: false,
    EnableC: false,
    InkA: "#000000",
    Paper: "#ffffff",
  };
  const red = (p) =>
    Array.from(render(src, graph([trial(58, { ...plate, ...p })])).data).filter(
      (_, i) => i % 4 === 0,
    );
  assert.deepEqual(red({}), [32, 223, 128, 223]);
  assert.equal(red({ ShiftAX: 0.25 })[0], 128);
  assert.equal(red({ ShiftAY: 0.25 })[2], 80);
  assert.equal(red({ EnableB: true, InkB: "#000000", ShiftY: 0 })[0], 4);
});
test("CAP120 K pitch follows height on both orientations. Ink coverage increases with gain", () => {
  for (let [width, height] of [
    [64, 96],
    [96, 64],
  ]) {
    const src = {
      width,
      height,
      data: new Uint8ClampedArray(4 * width * height).fill(128),
    };
    for (let i = 3; i < src.data.length; i += 4) src.data[i] = 255;
    const pitch = height / 8;
    const raster = (Gain) =>
      render(
        src,
        graph([
          trial(60, {
            Frequency: 8,
            C: false,
            M: false,
            Y: false,
            KAngle: 0,
            Gain,
            Ragged: 0,
          }),
        ]),
      ).data;
    const a = raster(0),
      b = raster(0.2);
    const black = (d, x, y) => d[(width * y + x) * 4] < 128;
    let m = 0,
      n = 0;
    for (let y = 0; y < height; y++)
      for (let x = 0; x < width; x++) {
        if (x + pitch < width)
          assert.equal(black(a, x, y), black(a, x + pitch, y));
        m += black(a, x, y);
        n += black(b, x, y);
      }
    assert.ok(n > m && m > 0);
  }
});
test("CAP120 screen responds to a step before the boundary and preserves alpha in transparent mode", () => {
  const src = {
    width: 64,
    height: 80,
    data: new Uint8ClampedArray(64 * 80 * 4),
  };
  for (let i = 0; i < src.data.length; i += 4) {
    src.data.fill((i / 4) % 64 < 32 ? 96 : 160, i, i + 3);
    src.data[i + 3] = 255;
  }
  const op = trial(60, {
    Frequency: 5,
    Shape: "Line",
    C: false,
    M: false,
    Y: false,
    KAngle: 0,
    Gain: 0,
    Ragged: 0,
    Opaque: false,
  });
  const screen = render(src, graph([op])).data;
  const mean = (x) =>
    Array.from({ length: 80 }, (_, y) => screen[(64 * y + x) * 4]).reduce(
      (a, b) => a + b,
    ) / 80;
  assert.ok(mean(20) < mean(31) && mean(31) < mean(32) && mean(32) < mean(44));
  for (let i = 3; i < src.data.length; i += 4) src.data[i] = (i >> 2) % 256;
  for (const op of [
    trial(58, { Opaque: false }),
    trial(60, { Opaque: false, Frequency: 5 }),
  ]) {
    const a = render(src, graph([op])).data;
    assert.deepEqual(
      a.filter((v, i) => i % 4 === 3),
      src.data.filter((v, i) => i % 4 === 3),
    );
  }
});
