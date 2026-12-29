import assert from "node:assert/strict";
import test from "node:test";
import {
  graph,
  layer,
  resetOperator,
  mask,
  validate,
  operatorFlags,
} from "../app/src/graph.js";
import { render } from "../app/src/render.js";
import { hueCurve, wheelHex, zoneWeights } from "../app/src/tone.js";
import { inputs, reopen } from "./operators/contract.js";

const pixel = (l, rgb) =>
  [
    ...render(
      {
        width: 1,
        height: 1,
        data: Uint8ClampedArray.from([...rgb, 255]),
      },
      graph([l]),
    ).data,
  ].slice(0, 3);
const chart = [
  [0, 35],
  [20, 68],
  [39, 45],
  [72, 60],
  [100, 35],
];

test("CAP179 crossed boundaries collapse the interior zone without sorting or editing pivots", () => {
  const params = { ShadowLight: 1.5, LightHighlight: 0, ShadowsEV: -1 };
  const l = layer(0, params);
  assert.equal(l.operatorVersion, 5);
  for (const [x, code] of [
    [128, 93],
    [160, 122],
    [192, 166],
  ]) {
    const rgb = pixel(l, [x, x, x]);
    assert.ok(rgb.every((v) => Math.abs(code - v) <= 1));
  }
  for (let ev = -6; ev < 4; ev += 0.125) {
    const w = zoneWeights(ev, { ...l.params, ...operatorFlags(l), Falloff: 2 });
    assert.equal(w[2], 0);
    assert.ok(w.every((v) => v >= 0));
    assert.ok(Math.abs(w.reduce((sum, v) => sum + v) - 1) < 1e-12);
  }
  assert.equal(reopen(graph([l])).layers[0].params.LightHighlight, 0);
  const old = layer(0, params, { operatorVersion: 4 });
  assert.notDeepEqual(pixel(old, [128, 128, 128]), pixel(l, [128, 128, 128]));
  assert.equal(resetOperator(old).operatorVersion, 5);
});

test("CAP179 low-radius wheel stays polar and combined chroma honors zone saturation", () => {
  const pair = [175, 0.01],
    Tint = wheelHex(...pair);
  const l = layer(0, { Wheels: { Tint: pair }, Tint });
  assert.deepEqual(reopen(graph([l])).layers[0].params.Wheels.Tint, pair);
  for (const bad of [[175, 2], [-1, 0.01], [0], ["1", 0.5]])
    assert.throws(
      () => validate(graph([layer(0, { Wheels: { Tint: bad } })])),
      /Wheels/,
    );
  const zero = layer(0, { Tint: "#01ffea", ShadowsSat: 0, Falloff: 0.25 });
  assert.deepEqual(pixel(zero, [64, 64, 64]), [64, 64, 64]);
  assert.equal(resetOperator(l).params.Wheels, undefined);
});

test("CAP179 linear HSV, OKLab and Amount half match the same independent non-neutral patch", () => {
  const rgb = [190, 112, 100];
  for (const [Model, full, half] of [
    ["HSV", [232, 84, 36], [212, 99, 76]],
    ["OKLab", [204, 102, 88], [197, 107, 94]],
  ]) {
    for (const [Amount, target] of [
      [0, rgb],
      [0.5, half],
      [1, full],
    ]) {
      const n = layer(1, {
        Model,
        Amount,
        HueVsSaturation: [
          [0, 65],
          [100, 65],
        ],
      });
      assert.ok(pixel(n, rgb).every((v, i) => Math.abs(v - target[i]) <= 1));
    }
  }
  for (const Model of ["HSV", "OKLab"]) {
    const l = layer(1, { Model, HueVsLight: chart });
    for (let x = 0; x <= 255; x++)
      assert.deepEqual(pixel(l, [x, x, x]), [x, x, x]);
  }
});

test("CAP179 smoothing acts only on the matching curve and wraps at red", () => {
  for (const softness of [0, 0.005, 0.18, 0.35, 1]) {
    const t = hueCurve(chart, softness);
    assert.ok(Math.abs(t[0] - t[255]) < 1e-10);
    assert.ok(t.every((v) => Number.isFinite(v) && v > 0 && v < 255));
  }
  const src = inputs[0];
  for (const Model of ["HSV", "OKLab"]) {
    for (const key of ["HueVsLight", "HueVsHue", "HueVsSaturation"]) {
      const go = (h, l) =>
        render(
          src,
          graph([
            layer(1, { Model, [key]: chart, HueSoftness: h, LumaSoftness: l }),
          ]),
        ).data;
      const base = go(0, 0),
        h = go(0.1, 0),
        l = go(0, 0.18);
      assert.deepEqual(base, key === "HueVsLight" ? h : l);
      assert.notDeepEqual(base, key === "HueVsLight" ? l : h);
      assert.deepEqual(base, go(0, 0));
    }
  }
});

test("CAP179 archived, old and fresh graphs keep distinct revision behavior through Save/Open", () => {
  for (const [id, version, p] of [
    [0, 5, { Tint: "#cc8034", HighlightsEV: -1 }],
    [1, 3, { Model: "OKLab", HueVsLight: chart }],
  ]) {
    for (const wrapper of [
      { archived: true },
      { operatorVersion: version - 1 },
      {},
    ]) {
      const n = layer(id, p, {
        ...wrapper,
        masks: [mask()],
        opacity: 0.6,
        blend: "Screen",
      });
      assert.equal(
        n.operatorVersion,
        wrapper.archived ? undefined : (wrapper.operatorVersion ?? version),
      );
      const g = graph([n]),
        loaded = reopen(g);
      assert.deepEqual(g, loaded);
      for (const src of inputs) {
        const out = render(src, g).data;
        assert.deepEqual(out, render(src, loaded).data);
        for (let i = 3; i < out.length; i += 4)
          assert.equal(out[i], src.data[i]);
      }
    }
  }
});
