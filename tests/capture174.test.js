import assert from "node:assert/strict";
import test from "node:test";
import {
  graph,
  layer,
  resetOperator,
  operatorFlags,
  mask,
} from "../app/src/graph.js";
import { specs } from "../app/src/spec.js";
import { contracts } from "../app/src/inspector.js";
import { catalog, resolveFactory } from "../app/src/recipes.js";
import { render } from "../app/src/render.js";
import { wheelHex } from "../app/src/tone.js";
import { supports, pilot } from "../app/src/pilot.js";
import { chains } from "./tone157.js";
import { fixture, inputs, reopen } from "./operators/contract.js";

const run = (l, src = inputs[0]) => render(src, graph([l])).data;
const pixel = (l, rgb) =>
  [
    ...run(l, {
      width: 1,
      height: 1,
      data: new Uint8ClampedArray([...rgb, 255]),
    }),
  ].slice(0, 3);
const current = [3, 8, 10, 15];
test("CAP174 calibrated transfer witnesses and unchanged historical byte boundary", () => {
  const state = (ev) => layer(3, { Exposure: ev, Gamma: 1 });
  const source = fixture(256, 1, 2);
  for (let i = 0; i < 256; i++) source.data.set([i, 255 - i, 129, 255], 4 * i);
  const half = state(-1),
    pair = render(source, reopen(graph([half, state(1)]))).data;
  for (let x = 0; x < 256; x++)
    assert.equal(pair[x * 4], Math.min(255, 2 * Math.ceil(x / 2)));
  assert.equal(
    operatorFlags(layer(3, { Exposure: -1, Gamma: 1, Reinhard: true })),
    null,
  );
  assert.equal(operatorFlags(layer(3, { Exposure: -1, Gamma: 2.2 })), null);
  const gain = layer(8, {
    Red: 1.6,
    Green: 0.55,
    RedMidpoint: 0.38,
    GreenMidpoint: 0.42,
    RedGamma: 1.25,
  });
  assert.deepEqual(pixel(gain, [64, 64, 64]), [25, 83, 64]);
  assert.deepEqual(pixel(gain, [128, 128, 128]), [166, 119, 128]);
  assert.deepEqual(run(layer(8, { RedMidpoint: 0.76 })), run(layer(8)));
  assert.notDeepEqual(
    run(gain),
    run(layer(8, { ...gain.params, RedMidpoint: 0.63 })),
  );
  assert.deepEqual(pixel(layer(15), [255, 0, 0]), [244, 50, 23]);
  assert.deepEqual(
    pixel(
      layer(15, { RedGamma: 0.3, GreenGamma: 1.65, BlueGamma: 3 }),
      [128, 128, 128],
    ),
    [241, 92, 28],
  );
  assert.deepEqual(pixel(layer(10), [150, 60, 40]), [135, 54, 36]);
  assert.deepEqual(
    pixel(
      layer(10, { Contrast: -1.5, Pivot: 0.45, OutputMapping: 0, Gamma: 1 }),
      [150, 60, 40],
    ),
    [193, 77, 52],
  );
  assert.deepEqual(run(layer(10, { Contrast: 0 })), inputs[0].data);
  let clipped = layer(10, { Contrast: 2, Pivot: 0.22, Gamma: 2.24 });
  const levels = [0, 0.48, 1].map((v) => {
    clipped.params.OutputMapping = v;
    return pixel(clipped, [248, 164, 68]);
  });
  assert.ok(levels[0][1] > levels[1][1] && levels[1][1] > levels[2][1]);
  assert.equal(new Set(levels.map((a) => a[2])).size, 1);
});
test("CAP174 canonical factory reachability via Add and Reset, every active tone instance", () => {
  const counts = [];
  for (let id = 0; id < 16; id++) {
    let add = resolveFactory(specs[id].ref).node;
    assert.deepEqual(resetOperator(structuredClone(add)), add);
    const fields = contracts[id].flatMap((g) => g.fields);
    const slots = catalog.flatMap((r) =>
      r.node.layers.filter((l) => l.id === id && l.enabled),
    );
    counts.push(slots.length);
    for (let l of slots) {
      const edited = structuredClone(add);
      for (let { key, widget, control: c } of fields) {
        let v = l.params[key];
        // CAP179 numeric wheel edits retain the polar state alongside the swatch.
        if (id === 0 && l.params.Wheels?.[key]) {
          assert.equal(widget, "wheel");
          const [h, r] = l.params.Wheels[key];
          assert.ok(Number.isInteger(h) && h >= 0 && h <= 360);
          assert.ok(r >= 0 && r <= 1 && Math.round(r * 100) / 100 === r);
          (edited.params.Wheels ??= {})[key] = [h, r];
          edited.params[key] = wheelHex(h, r);
          continue;
        }
        if (c.type === "number") {
          let n = (v - c.min) / c.step;
          assert.ok(
            v >= c.min && v <= c.max && Math.abs(n - Math.round(n)) < 1e-5,
            l.slot + " " + key,
          );
        }
        edited.params[key] = structuredClone(v);
      }
      assert.deepEqual(edited.params, l.params);
      for (let k of ["opacity", "blend", "masks"])
        edited[k] = structuredClone(l[k]);
      if (l.legacy10 || l.legacy9) {
        assert.equal(id, 2);
        continue;
      }
      assert.deepEqual(operatorFlags(edited), operatorFlags(l));
      assert.equal(edited.operatorVersion, l.operatorVersion);
      let [opened] = reopen(graph([edited])).layers;
      for (let s of inputs) assert.deepEqual(run(opened, s), run(l, s), l.slot);
    }
  }
  assert.deepEqual(
    counts,
    [25, 8, 103, 9, 8, 2, 2, 24, 4, 2, 3, 20, 5, 11, 20, 5],
  );
});
test("CAP174 genuine revisions, alpha, masked wrappers, signed and extended controls", () => {
  for (let id of current) {
    const add = layer(id);
    assert.equal(add.operatorVersion, id === 10 ? 3 : 2);
    const old = { ...add };
    delete old.operatorVersion;
    for (let wrapper of [
      { archived: true },
      { legacy10: true },
      { operatorVersion: undefined },
    ]) {
      const l = layer(id, old.params, wrapper);
      assert.equal(l.operatorVersion, undefined);
      if (wrapper.legacy10 && id === 8) {
        assert.equal(operatorFlags(l).legacy10, true);
        assert.deepEqual(run(l), run(reopen(graph([l])).layers[0]));
        assert.notDeepEqual(run(l), run(old));
      } else assert.deepEqual(run(l), run(old));
    }
    const w = layer(
      id,
      {},
      { masks: [mask()], opacity: 0.61, blend: "Screen" },
    );
    const out = run(w, inputs[1]);
    assert.deepEqual(out, run(reopen(graph([w])).layers[0], inputs[1]));
    for (let i = 3; i < out.length; i += 4)
      assert.equal(out[i], inputs[1].data[i]);
  }
  for (let [id, key, extra, coupled] of [
    [0, "Exposure", 0.17],
    [1, "LumaSoftness", 0.015, { HueVsLight: [[0,35],[50,70],[100,35]] }],
    [4, "Hue", -180],
    [5, "Gamma", 0.1],
    [8, "RedGamma", 0.1, { Red: 0.7 }],
    [8, "Gamma", 3],
    [9, "Gamma", 10],
    [10, "Contrast", 3],
    [10, "OutputMapping", 0, { Contrast: 2, Pivot: 0.22 }],
    [11, "Repeat", 12],
    [13, "Offset", -10, { Mode: "Edge" }],
    [14, "Red", -2],
    [15, "RedGamma", 0.1],
  ]) {
    let a = layer(id, coupled),
      before = run(a),
      v = a.params[key];
    a.params[key] = extra;
    let b = run(reopen(graph([a])).layers[0]);
    assert.notDeepEqual(b, before, id + " " + key);
    a.params[key] = v;
    assert.deepEqual(run(a), before);
  }
});
test("CAP174 JS-only transfers split WASM, unchanged Exposure stays eligible", () => {
  const ctx = { width: 32, height: 24, max: 8192 };
  const layers = [
    layer(5),
    layer(3, { Gamma: 1, Exposure: -1 }),
    layer(8),
    layer(10),
    layer(15),
    layer(3, { Exposure: 0.21 }),
  ];
  for (let item of layers.slice(1, -1)) assert.equal(supports(item, ctx), null);
  const g = graph(layers),
    profile = [];
  assert.deepEqual(
    render(inputs[0], g, null, {}, null, { profile, executor: pilot("wasm") }),
    render(inputs[0], g),
  );
  assert.deepEqual(chains(profile), [
    "WASM:5",
    "CPU:3",
    "CPU:8",
    "CPU:10",
    "CPU:15",
    "WASM:3",
  ]);
});
