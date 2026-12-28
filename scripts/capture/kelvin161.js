// Offline, zero-intercept RGB matrix hypothesis. Intersection of half-code slabs.
// Each face is clipped by a half-space. Only float arithmetic noise (1e-10
// codes) is ignored. Infeasibility is a result, not a reason to widen slabs.
import assert from "node:assert/strict";
import { chart154, modelPixel, predict, bands } from "./temperature154.js";
import { sha } from "./paper.js";
import {
  receipt,
  read,
  json,
  dir,
  triple,
  errors,
  sheet,
  save,
} from "./color161.js";
import { graph, layer } from "../../app/src/graph.js";
import { render } from "../../app/src/render.js";
import fs from "node:fs";
import { pathToFileURL } from "node:url";
const dot = (v, u) => v[0] * u[0] + v[1] * u[1] + v[2] * u[2];
function unique(vertices) {
  return [
    ...new Map(
      vertices.map((v) => [v.map((x) => x.toFixed(12)).join(), v]),
    ).values(),
  ];
}
function clip(faces, normal, b) {
  const plane = (v) => dot(v, normal) - b;
  const points = faces.flat();
  if (points.every((p) => plane(p) <= 1e-10)) return faces;
  const kept = [],
    cap = [];
  for (const poly of faces) {
    const next = [];
    for (const [i, p] of poly.entries()) {
      const q = poly[(i + 1) % poly.length],
        a = plane(p),
        c = plane(q);
      if (a <= 1e-10) next.push(p);
      if (a <= 1e-10 !== c <= 1e-10) {
        const v = p.map((x, k) => x + (q[k] - x) * (a / (a - c)));
        next.push(v);
        cap.push(v);
      }
    }
    if (next.length) kept.push(unique(next));
  }
  const rim = unique(cap);
  if (rim.length) {
    const off = normal.map(Math.abs).indexOf(Math.max(...normal.map(Math.abs)));
    const i = (off + 1) % 3,
      j = (off + 2) % 3;
    const avg = (k) => rim.reduce((s, v) => s + v[k], 0) / rim.length,
      x = avg(i),
      y = avg(j);
    const angle = (p) => Math.atan2(p[j] - y, p[i] - x);
    kept.push(rim.sort((a, b) => angle(a) - angle(b)));
  }
  return kept;
}
export function fit(samples, k) {
  const cube = Array.from({ length: 8 }, (_, n) =>
    [1, 2, 4].map((b) => (n & b ? 4 : -4)),
  );
  let faces = [
    [0, 1, 3, 2],
    [4, 5, 7, 6],
    [0, 1, 5, 4],
    [2, 3, 7, 6],
    [0, 2, 6, 4],
    [1, 3, 7, 5],
  ].map((ids) => ids.map((i) => cube[i]));
  let used = 0;
  for (const [x, y] of samples) {
    if (!y[k] || y[k] === 255) continue;
    used++;
    faces = clip(
      clip(faces, x, y[k] + 0.5),
      x.map((v) => -v),
      0.5 - y[k],
    );
    if (!faces.length) return { used, inconsistent: { x, y } };
  }
  const vertices = unique(faces.flat());
  assert.ok(
    vertices.length && vertices.every((p) => p.every((v) => Math.abs(v) < 4)),
  );
  const row = [0, 1, 2].map(
    (i) => vertices.reduce((s, v) => s + v[i], 0) / vertices.length,
  );
  for (const [x, y] of samples)
    if (y[k] && y[k] < 255)
      for (const v of vertices)
        assert.ok(Math.abs(dot(x, v) - y[k]) <= 0.500000001);
  return {
    used,
    vertices,
    row,
    intervals: row.map((_, i) => [
      Math.min(...vertices.map((v) => v[i])),
      Math.max(...vertices.map((v) => v[i])),
    ]),
  };
}
// An empty joint intersection must remain visible. Independent slope bounds
// only assume constant slope within a same-background sweep. OLS provides
// a point prediction, never evidence of an exact global matrix.
export function estimate(samples, k) {
  const full = fit(samples, k);
  const usable = samples.filter(([, y]) => y[k] !== 0 && y[k] !== 255);
  const sweeps = [0, 1, 2].map((axis) => {
    const ranges = Array.from({ length: 4 }, (_, j) => {
      const begin = 240 * (4 * axis + j);
      const valid = samples
        .slice(begin, begin + 240)
        .filter(([, y]) => y[k] !== 0 && y[k] !== 255);
      const [x, y] = valid[0],
        [u, v] = valid.at(-1),
        dx = u[axis] - x[axis],
        dy = v[k] - y[k];
      return [(dy - 1) / dx, (dy + 1) / dx];
    });
    return [
      Math.max(...ranges.map((r) => r[0])),
      Math.min(...ranges.map((r) => r[1])),
    ];
  });
  const sum = (f) => usable.reduce((s, [x, y]) => s + f(x, y), 0);
  const m = [0, 1, 2].map((i) =>
    [0, 1, 2]
      .map((j) => sum((x) => x[i] * x[j]))
      .concat(sum((x, y) => x[i] * y[k])),
  );
  for (let i = 0; i < 3; i++) {
    const d = m[i][i];
    m[i] = m[i].map((t) => t / d);
    for (let j = 0; j < 3; j++)
      if (j !== i) {
        const q = m[j][i];
        m[j] = m[j].map((t, k) => t - q * m[i][k]);
      }
  }
  const row = m.map((r) => r[3]);
  const maxResidual = Math.max(
    ...usable.map(([x, y]) => Math.abs(dot(x, row) - y[k])),
  );
  return { used: usable.length, row, intervals: sweeps, full, maxResidual };
}
const unit = [
  [1, 0, 0],
  [0, 1, 0],
  [0, 0, 1],
];
async function load(batch, values) {
  const a = await receipt(batch);
  assert.equal(a.cut, 216);
  assert.deepEqual(a.panel.numbers.slice(0, 4), [100, ...values]);
  assert.deepEqual(
    a.r.readback.layerState
      .filter((l) => l.eye === "Hide layer")
      .map((l) => l.name),
    ["color temperature"],
  );
  assert.deepEqual(
    a.panel.controls.slice(2).map((c) => c.label),
    ["shadow temperature", "highlight temperature", "gamma"],
  );
  const [DarkKelvin, HighlightKelvin, Gamma] = values;
  const current = render(
    a.src,
    graph([
      layer(9, { DarkKelvin, HighlightKelvin, Gamma, Warmth: 0, Tint: 0 }),
    ]),
  ).data;
  return { ...a, current, values };
}
export function sweeps(src, native) {
  const samples = [];
  for (let j = 0; j < 12; j++)
    for (let x = 0; x < 480; x += 2) {
      const i = (480 * (j * 5 + 2) + x) * 4;
      samples.push([triple(src, i), triple(native, i)]);
    }
  return samples;
}
export function diagnose(native, trial) {
  const stats = {};
  for (const [k, y, Y] of bands)
    stats[k] = errors(native, trial, Y, (i) => i >= 1920 * y);
  return stats;
}
const freezePath = dir + "matrix.json";
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const t = performance.now(),
    a = await load("temperature161-a", [6153, 6878, 1]);
  assert.equal(a.meta.input, sha(chart154()));
  const samples = sweeps(a.src.data, a.native),
    fitRows = unit.map((_, k) => estimate(samples, k));
  console.log(fitRows.map((r) => [r.row, r.maxResidual, r.full.inconsistent]));
  const M = fitRows.map((v) => v.row),
    guess = predict(a.src.data, M, 1);
  const y = json("qa/v101/ledger154.json").states[2];
  const source = read(".private/cap152/chart.png");
  assert.equal(sha(source), y.source);
  const { png } = await import("./paper.js"),
    x = png(source, 480, 320).data;
  const frozen = {
    input: a.meta.input,
    native: a.meta.output,
    fitRows,
    encoded: sha(predict(x, M, 1)),
    power: sha(predict(x, M, 2.35)),
    source: y.source,
  };
  if (!fs.existsSync(freezePath))
    fs.writeFileSync(freezePath, JSON.stringify(frozen, null, 2), {
      flag: "wx",
    });
  assert.deepEqual(json(freezePath), frozen);
  const result = {
    freeze: sha(read(freezePath)),
    fit: {
      meta: a.meta,
      params: a.values,
      M,
      intervals: fitRows.map((r) => r.intervals),
      samples: fitRows.map((r) => r.used),
      constraints: fitRows.map((r) => ({
        joint: r.full,
        maxResidual: r.maxResidual,
      })),
      current: errors(a.native, a.current),
      bands: diagnose(a.native, guess),
    },
    rows: [],
  };
  const rows = [{ images: [a.native, a.current, guess, guess], cut: 216 }];
  for (const old of json("qa/v101/ledger154.json").states) {
    const street = old.batch === "tone152-street";
    const state = await load(
      old.batch,
      street
        ? [6153, 6878, 2.35]
        : [8156, 8156, old.batch.endsWith("a") ? 1 : 2.2],
    );
    const { src, meta, native, current, values } = state;
    assert.deepEqual(
      [meta.manifest, meta.state, meta.input, meta.output, sha(current)],
      [old.receipt, old.state, old.source, old.output, old.currentRGBA],
    );
    const pred = [1, values[2]].map((k) =>
      predict(src.data, street ? M : unit, k),
    );
    if (street)
      assert.deepEqual(
        pred.map((v) => sha(v)),
        [frozen.encoded, frozen.power],
      );
    const scores = [current, ...pred].map((v) => errors(native, v));
    console.log(
      old.batch,
      scores.map((s) => [s.mae, s.max]),
    );
    result.rows.push({ meta, params: values, scores });
    rows.push({ images: [native, current, ...pred], cut: 216 });
  }
  console.log(
    "Gamma 1 reserved",
    Object.entries(result.fit.bands).map(([k, v]) => [k, v.mae, v.max]),
  );
  sheet("temp", rows);
  save("temp", { ...result, ms: performance.now() - t });
}
