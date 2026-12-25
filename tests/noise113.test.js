import test from "node:test";
import assert from "node:assert/strict";
import { decode, encode } from "fast-png";
import {
  graph,
  layer,
  resetOperator,
  checkFactoryRevision,
} from "../app/src/graph.js";
import { render } from "../app/src/render.js";
import { PrefixCache } from "../app/src/accelerate.js";
import { resolveFactory } from "../app/src/recipes.js";
import { inputs, reopen } from "./operators/contract.js";
import { noisePlan, transferPlan } from "../scripts/capture/noise.js";
import { bands } from "../scripts/capture/noise-metrics.js";
import { png } from "../scripts/capture/paper.js";

const plan = noisePlan(512),
  E = plan.cases[0].target.graph.layers[0],
  src = png(plan.bytes);
const op = (p = {}, v = 4) =>
  layer(76, { ...E.params, ...p }, { operatorVersion: v });
const draw = (p) => render(src, graph([op(p)]));

test("CAP113 capture readback targets separate A3 Floor steps, Amount and photo parameters", () => {
  const trial = transferPlan();
  assert.equal(trial.input.sha256, plan.input.sha256);
  assert.deepEqual(
    trial.cases.map((r) => r.target.graph.layers[0].params),
    [
      [3, 0.02],
      [3, 0.07],
      [3, 0.3],
      [1.7, 0],
      [2.17, 0],
      [1.91, 0.02],
    ].map(([Amount, Floor]) => ({ ...E.params, Amount, Floor })),
  );
  const photo = transferPlan({
    width: 576,
    height: 720,
    data: new Uint8Array(576 * 720 * 4),
  });
  for (const [i, name] of ["thermal camera", "vintage print"].entries()) {
    const ref = resolveFactory("preset:" + name).node.layers.find(
      (l) => l.id === 76 && l.enabled,
    );
    assert.deepEqual(photo.cases[i].target.graph.layers[0].params, ref.params);
  }
});

test("CAP113 v4 now standard, revision survives PNG, cache and reopen without migrating old layers", () => {
  assert.equal(E.operatorVersion, 2);
  assert.equal(layer(76).operatorVersion, 4);
  assert.throws(
    () =>
      checkFactoryRevision({
        id: 76,
        wrapper: { operatorVersion: 4 },
        revisionPolicy: "calibrated",
      }),
    /Unreviewed/,
  );
  const p = { Amount: 2.17, Floor: 0.02 },
    fresh = op(p);
  assert.deepEqual(resetOperator(op(p)), layer(76));
  for (const img of inputs) {
    const cache = new PrefixCache(),
      calls = [];
    for (const l of [
      op(p, 3),
      fresh,
      op(p, 2),
      layer(76, p, { operatorVersion: undefined }),
      fresh,
    ]) {
      const g = reopen(graph([l]));
      assert.equal(g.layers[0].operatorVersion, l.operatorVersion);
      const out = render(img, g, null, {}, null, {
        cache,
        onOperator: (o) => calls.push(o),
      });
      assert.deepEqual(out.data, render(img, graph([l])).data);
      assert.deepEqual(
        new Uint8ClampedArray(decode(encode(out)).data),
        out.data,
      );
      for (let j = 3; j < img.data.length; j += 4)
        assert.equal(out.data[j], img.data[j]);
    }
    assert.ok(calls.some((o) => o.flags?.noiseTransfer));
    const legacy = (l) => render(img, graph([{ ...l, legacy10: true }])).data;
    assert.deepEqual(
      legacy(fresh),
      legacy(layer(76, fresh.params, { operatorVersion: undefined })),
    );
  }
});

// Native chart summaries in byte units, excluded bottom band. Check RMS,
// clipping-induced mean and lag separately. No seed-specific pixel target.
test("CAP113 Amount/Floor correct high gain, lift neutral black and retain lag", () => {
  for (const [Amount, Floor, y, rg, bias, lag, black] of [
    [1.25, 0, 6.47, 4.76, -0.17, 0.04, 0],
    [1.7, 0, 10.78, 7.99, -0.59, 0.04, 0],
    [2.17, 0, 17.76, 13.5, -1.75, 0.05, 0],
    [3, 0, 38.37, 29.75, -6.73, 0.07, 0],
    [3, 0.02, 41.43, 31.73, -4.89, 0.09, 30.9],
    [1.25, 0.11, 16.57, 11.94, 0.68, 0.16, 32.03],
    [1.91, 0.02, 17.03, 12.62, -0.61, 0.09, 20.23],
  ]) {
    const { gray: m, steps } = bands(draw({ Amount, Floor }), src);
    for (const [a, b, tol] of [
      [m.Y, y, 0.8],
      [m.RG, rg, 0.5],
      [m.bias, bias, 0.8],
      [m.lag[0], lag, 0.1],
      [steps[0].Y, black, 0.8],
    ]) {
      assert.ok(
        Math.abs(a - b) < tol,
        JSON.stringify({ Amount, Floor, a, b, tol }),
      );
    }
    if (!Floor) {
      assert.equal(steps[0].Y, 0);
      assert.equal(steps[15].Y, 0);
    }
  }
  assert.deepEqual(draw({ Amount: 0, Floor: 0.3 }).data, src.data);
});

test("CAP113 paired unclipped channel residual gain across neutral and color patches", () => {
  const low = draw({ Amount: 1.7 }).data,
    high = draw({ Amount: 2.17 }).data;
  const t = (x) => (x / 255) ** 2.2,
    expected = (2 ** 2.17 - 1) / (2 ** 1.7 - 1);
  for (const [y0, y1] of [
    [80, 176],
    [176, 304],
  ]) {
    let xx = 0,
      xy = 0,
      yy = 0;
    for (let i = y0 * 512 * 4; i < y1 * 512 * 4; i++) {
      if (i % 4 === 3 || !high[i] || high[i] === 255) continue;
      const x = t(low[i]) - t(src.data[i]),
        y = t(high[i]) - t(src.data[i]);
      xx += x * x;
      xy += x * y;
      yy += y * y;
    }
    assert.ok(Math.abs(xy / xx - expected) < 0.01);
    assert.ok(xy / Math.sqrt(xx * yy) > 0.998);
  }
});

// Check distribution tails independently of RMS. Fractions include channels
// already at an endpoint in the input. These are chart regression limits,
// separate from the CAP111 gray promotion criteria.
test("CAP113 high Amount retains asymmetric tails and clipping on color and gray bands", () => {
  const { data } = draw({ Amount: 3 });
  for (const [top, end, black, white, p05, p95] of [
    [80, 176, 0.1613, 0.094, -85, 47],
    [176, 304, 0.119, 0.036, -74, 43],
  ]) {
    const residuals = [];
    let lo = 0,
      hi = 0;
    for (let i = top * 512 * 4; i < end * 512 * 4; i++) {
      if (i % 4 === 3) continue;
      lo += +(data[i] === 0);
      hi += +(data[i] === 255);
      residuals.push(data[i] - src.data[i]);
    }
    const count = residuals.length;
    residuals.sort((a, b) => a - b);
    assert.ok(Math.abs(lo / count - black) < 0.005);
    assert.ok(Math.abs(hi / count - white) < 0.005);
    assert.ok(Math.abs(residuals[Math.ceil(count * 0.05) - 1] - p05) <= 2);
    assert.ok(Math.abs(residuals[Math.ceil(count * 0.95) - 1] - p95) <= 2);
  }
});
