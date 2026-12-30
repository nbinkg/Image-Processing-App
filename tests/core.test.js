import { chartPath } from "../scripts/inputs.js";
import test from "node:test";
import assert from "node:assert/strict";
import { core } from "../app/src/core.js";
import { defaults, priorGridDefaults } from "../app/src/spec.js";
import { decode, encode } from "fast-png";
import fs from "node:fs";
const chart = decode(fs.readFileSync(chartPath()));
const go = (id, d, p = {}, w = 512, h = w) =>
  core(id, d, w, h, { ...defaults(id), ...p });
test("chart → four passes → decoded RGBA", () => {
  let d = new Uint8ClampedArray(chart.data);
  for (let id of [2, 13, 60, 35]) d = go(id, d);
  assert.deepEqual(
    decode(encode({ width: 512, height: 512, data: d })).data,
    new Uint8Array(d),
  );
});
test("Curves & threshold on ramp", () => {
  let d = new Uint8ClampedArray(1024).map((_, i) =>
    i % 4 === 3 ? 255 : i >> 2,
  );
  let r = go(
    2,
    d,
    {
      Master: [
        [0, 100],
        [100, 0],
      ],
    },
    256,
    1,
  );
  for (let i = 0; i < 256; i++) assert.equal(r[i * 4], 255 - i);
  for (let t of [80, 119, 199]) {
    let x = go(13, d, { Threshold: t }, 256, 1);
    assert.equal(x.findIndex((v, i) => i % 4 === 0 && v === 255) / 4, t);
    let edge = go(13, d, { Threshold: t, Mode: "Edge", Outline: 3 }, 256, 1);
    assert.equal(edge.filter((v, i) => i % 4 === 0 && v < 128).length, 6);
  }
});
test("Halftone pitch and ink", () => {
  function measure(Frequency, Gain) {
    let d = go(
      60,
      new Uint8ClampedArray(512 ** 2 * 4).map((_, i) =>
        i % 4 === 3 ? 255 : 180,
      ),
      {
        C: false,
        M: false,
        Y: false,
        KAngle: 0,
        KInk: "#000000",
        Paper: "#ffffff",
        Frequency,
        Gain,
      },
    );
    let starts = [],
      count = 0;
    for (let i = 0; i < d.length; i += 4)
      if (d[i] < 128) {
        count++;
        if (i < 2048 && d[i - 4] >= 128) starts.push(i / 4);
      }
    return [
      (starts.at(-1) - starts[0]) / (starts.length - 1),
      count / 512 ** 2,
    ];
  }
  let a = measure(32, 0),
    b = measure(64, 0),
    c = measure(32, 0.15);
  console.log("pitch coverage", a, b, c);
  assert.equal(a[0], 16);
  assert.equal(b[0], 8);
  assert.equal(c[0], 16);
  assert.ok(c[1] - a[1] > 0.09);
});
test("Grid UV, guide width and shared edges", () => {
  let d = new Uint8ClampedArray(512 ** 2 * 4).map((_, i) =>
    i % 4 === 3 ? 255 : (i / 4) % 128,
  );
  let v = (UVx, Stroke, Guide = "Lattice") =>
    go(35, d, { ...priorGridDefaults, UVx, UVy: 0, Stroke, Guide, Gap: 0 })
      .slice(64 * 2048, 65 * 2048)
      .filter((_, i) => i % 4 === 0);
  let a = v(0, 2),
    b = v(0.4, 2),
    c = v(0.4, 6);
  assert.notEqual(a[64], b[64]);
  assert.equal(b[64], c[64]);
  for (let [x, n] of [
    [a, 2],
    [b, 2],
    [c, 6],
  ])
    assert.equal(x.slice(110, 145).filter((v) => v === 255).length, n);
  assert.deepEqual(v(0.4, 6, "Frames"), c);
  console.log("x64 source offsets", a[64], b[64], c[64]);
});
