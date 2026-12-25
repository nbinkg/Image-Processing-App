import assert from "node:assert/strict";
import test from "node:test";
import {
  graph,
  layer,
  resetOperator,
  checkFactoryRevision,
} from "../app/src/graph.js";
import { catalog } from "../app/src/recipes.js";
import { render } from "../app/src/render.js";
import { PrefixCache } from "../app/src/accelerate.js";
import { inputs, reopen } from "./operators/contract.js";
import { noisePlan, followupPlan } from "../scripts/capture/noise.js";
import { verify, expected } from "../scripts/capture/ui.js";
import { png } from "../scripts/capture/paper.js";
import { encode, decode } from "fast-png";

const plan = noisePlan(512);
const E = plan.cases[0].target.graph.layers[0];
const candidate = (params = {}) =>
  layer(76, { ...E.params, ...params }, { operatorVersion: 3 });
const apply = (src, l, ctx) => render(src, graph([l]), null, {}, null, ctx);
test("CAP111 plan isolates one control per export and checks both readbacks, layer state and speed", () => {
  const { cases } = plan;
  assert.deepEqual(
    cases.slice(1).map((r) => {
      const p = r.target.graph.layers[0].params;
      return Object.keys(p).filter((k) => p[k] !== E.params[k]);
    }),
    [["Amount"], ["Size"], ["Size"], ["Chroma"], ["Mids"]],
  );
  const item = cases[0].target;
  const labels = [
    "Blend",
    "Opacity",
    "amount",
    "size",
    "floor",
    "chroma",
    "shadow",
    "mid-tone",
    "highlight",
    "speed",
  ];
  const state = {
    canvas: 1,
    format: "PNG",
    maskCount: 0,
    layerState: [{ name: "noise", eye: "Hide layer", group: false, masks: 0 }],
    controls: ["Normal", 100, 1.25, 0.5, 0, 0.46, 1, 0.5, 0.8, 0].map(
      (value, order) => ({
        label: labels[order],
        order,
        text: order ? labels[order] : "Blend\nNormal",
        inputs: order
          ? ["number", "range"].map((type) => ({
              type,
              value: String(value),
              disabled: false,
            }))
          : [],
      }),
    ),
  };
  verify(state, item);
  for (const change of [
    (s) => (s.controls[9].inputs[1].value = "1"),
    (s) => (s.controls[2].inputs[0].value = "0.9"),
    (s) => (s.layerState[0].eye = "Show layer"),
    (s) => (s.controls[5].label = "size"),
    (s) => (s.maskCount = 1),
  ]) {
    const bad = structuredClone(state);
    change(bad);
    assert.throws(() => verify(bad, item), /BLOCKED/);
  }
  assert.deepEqual(expected(noisePlan(256).cases[1].target), expected(item));
});
test("CAP111 candidate is explicit only. Legacy, Echo, Reset, cache and lossless PNG survive revision changes", () => {
  assert.equal(E.operatorVersion, 2);
  assert.throws(
    () =>
      checkFactoryRevision({
        id: 76,
        wrapper: { operatorVersion: 3 },
        revisionPolicy: "calibrated",
      }),
    /Unreviewed/,
  );
  assert.equal(layer(76).operatorVersion, 4);
  assert.equal(
    catalog
      .flatMap((x) => x.node.layers)
      .filter((l) => l.id === 76 && l.operatorVersion === 3).length,
    0,
  );
  const old = layer(76, E.params, { operatorVersion: undefined });
  for (const src of inputs) {
    const cache = new PrefixCache(),
      l = candidate(),
      calls = [];
    const fresh = apply(src, l, { onOperator: (o) => calls.push(o) });
    assert.equal(calls[0].flags.correlatedNoise, true);
    assert.notDeepEqual(fresh.data, apply(src, E).data);
    assert.deepEqual(
      new Uint8ClampedArray(decode(encode(fresh)).data),
      fresh.data,
    );
    for (const n of [old, E, l, E, old, l]) {
      const saved = reopen(graph([n]));
      assert.equal(saved.layers[0].operatorVersion, n.operatorVersion);
      assert.deepEqual(
        render(src, saved, null, {}, null, { cache }).data,
        apply(src, n).data,
      );
    }
    assert.deepEqual(
      apply(src, { ...l, legacy10: true }).data,
      apply(src, { ...old, legacy10: true }).data,
    );
    resetOperator(l);
    assert.deepEqual(l, layer(76));
  }
});

// Independent summaries from the Free exports. Compare residual statistics,
// never individual seeds. ROI excludes the entire bottom band.
function response(width, params) {
  const { bytes } = width === 512 ? plan : noisePlan(width);
  const src = png(bytes, width, width),
    im = apply(src, candidate(params));
  let sum = 0,
    rg = 0,
    lag = 0,
    n = 0;
  for (let y = (80 * width) / 512; y < (176 * width) / 512; y++) {
    let previous = 0;
    for (let x = 0; x < width; x++) {
      const i = 4 * (y * width + x),
        d = (k) => im.data[i + k] - src.data[i + k],
        v = 0.2126 * d(0) + 0.7152 * d(1) + 0.0722 * d(2);
      sum += v * v;
      rg += (d(0) - d(1)) ** 2;
      lag += previous * v;
      previous = v;
      n++;
    }
  }
  return [Math.sqrt(sum / n), Math.sqrt(rg / n), lag / sum];
}
test("CAP111 gray steps retain measured energy, chroma and spatial lag bands at two sizes", () => {
  const targets = [
    [512, {}, 6.47, 4.76, 0.04],
    [512, { Amount: 0.63 }, 2.55, 1.9, 0.04],
    [512, { Size: 1 }, 4.15, 4.85, 0.57],
    [512, { Size: 2 }, 4.81, 5.16, 0.78],
    [512, { Chroma: 0 }, 11.07, 0, 0.04],
    [512, { Mids: 0 }, 3.15, 2.33, 0.04],
    [256, {}, 6.5, 4.83, 0.05],
    [256, { Size: 2 }, 4.93, 5.07, 0.78],
  ];
  for (const [width, p, y, rg, lag] of targets) {
    const [a, b, c] = response(width, p);
    assert.ok(
      Math.abs(a - y) < 0.8 &&
        Math.abs(b - rg) < 0.5 &&
        Math.abs(c - lag) < 0.1,
      JSON.stringify({ width, p, a, b, c }),
    );
    if (!rg) assert.equal(b, 0);
  }
});
test("CAP111 neutral endpoints, plateaus, color headroom, alpha and deterministic seed", () => {
  const src = structuredClone(inputs[0]);
  const patches = [
    [0, 0, 0],
    [255, 255, 255],
    [128, 128, 128],
    [43, 43, 43],
    [221, 221, 221],
    [128, 255, 0],
  ];
  for (let i = 0; i < src.data.length; i += 4)
    src.data.set([...patches[(i / 4) % 6], i % 20 ? 128 : 255], i);
  const draw = (p) => apply(src, candidate(p)).data;
  const a = draw({ Mids: 0 }),
    b = draw({ Chroma: 0 }),
    energies = [0, 0, 0, 0, 0, 0];
  for (let i = 0; i < a.length; i += 4) {
    const j = (i / 4) % 6;
    assert.equal(a[i + 3], src.data[i + 3]);
    energies[j] += Math.abs(a[i] - src.data[i]);
    if (j === 5) {
      assert.equal(b[i + 1], 255);
      assert.equal(b[i + 2], 0);
    }
  }
  assert.deepEqual(energies.slice(0, 3), [0, 0, 0]);
  assert.ok(energies[3] > 0 && energies[4] > 0);
  assert.deepEqual(draw({ Amount: 0 }), src.data);
  assert.deepEqual(draw({ Chroma: 0 }), b);
  assert.notDeepEqual(draw({ Chroma: 0, Seed: 7 }), b);
});

test("CAP112 has seven isolated live catalog values and one paired photo at the Echo setting", () => {
  const active = catalog.flatMap((x) =>
    x.node.layers.filter((l) => l.id === 76 && l.enabled && x.node.enabled),
  );
  assert.equal(active.length, 40);
  const sweep = followupPlan();
  assert.equal(sweep.input.sha256, plan.input.sha256);
  assert.equal(new Set(sweep.cases.map((r) => r.key)).size, 7);
  for (const { target } of sweep.cases) {
    const p = target.graph.layers[0].params;
    const changes = Object.keys(p).filter((k) => p[k] !== E.params[k]);
    assert.equal(changes.length, 1);
    const [k] = changes;
    assert.ok(active.some((l) => l.params[k] === p[k]));
    assert.equal(
      expected(target).filter((v, j) => v !== expected(plan.cases[0].target)[j])
        .length,
      1,
    );
  }
  const photo = followupPlan({
    width: 576,
    height: 720,
    data: new Uint8ClampedArray(576 * 720 * 4).fill(255),
  });
  assert.equal(photo.cases.length + sweep.cases.length, 8);
  assert.deepEqual(photo.cases[0].target.graph, plan.cases[0].target.graph);
  assert.deepEqual(photo.cases[0].size.excludedXYXY, [0, 572, 576, 720]);
  assert.throws(
    () => followupPlan({ width: 736, height: 920 }),
    /BLOCKED_SIZE/,
  );
});
test("CAP112 stored Noise size remains continuous for old, approved and candidate projects", () => {
  for (const size of [0.5, 0.68, 1.49, 3, 3.01, 9.5, 12]) {
    for (const wrapper of [
      {},
      { operatorVersion: 2 },
      { operatorVersion: 3 },
      { legacy10: true },
    ]) {
      const l = layer(76, { ...E.params, Size: size }, wrapper);
      const saved = reopen(graph([l]));
      assert.equal(saved.layers[0].params.Size, size);
      assert.deepEqual(render(inputs[1], saved).data, apply(inputs[1], l).data);
    }
  }
});
