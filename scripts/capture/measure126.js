// Local replay only. Uses native receipts and writes measurements outside Git.
import "./preload.js";
import fs from "node:fs";
import assert from "node:assert/strict";
import { encode } from "fast-png";
import { render } from "../../app/src/render.js";
import { layer, graph } from "../../app/src/graph.js";
import { resolveFactory } from "../../app/src/recipes.js";
import { plan, printParams } from "./print120.js";
import { chart, png, sha, digest } from "./paper.js";
import { assertReceipt } from "./series.js";
import { series125 } from "./portra125.js";
import { series126, params126 } from "./batch126.js";
import { outcome } from "./evaluate.js";
import { lock } from "../lock.js";
const dir = ".private/cap126/";
fs.mkdirSync(dir, { recursive: true });
const start = performance.now(),
  report = {
    engine: digest(lock.engine),
    reused: [],
    captureMs: 0,
    renderMs: 0,
    cases: {},
  };
const file = (root, info) => {
  const bytes = fs.readFileSync(root + "/" + info.file);
  assert.equal(sha(bytes), info.sha256);
  return bytes;
};
const run = (src, layers) => {
  const t = performance.now(),
    r = render(src, graph(layers));
  report.renderMs += performance.now() - t;
  return r;
};
// Review only the two documented preview deltas. Do not change CAP118 or
// exempt any other operator. Reconstruct both old hashes from the old range.
if (process.argv.includes("--review-wave")) {
  const path = ".private/cap118/";
  const wave = JSON.parse(
    fs.readFileSync(
      path + "7-19-24-72-" + report.engine.slice(0, 12) + "/wave.json",
    ),
  );
  const pinned = JSON.parse(fs.readFileSync(path + "baseline.json"));
  const src = png(chart());
  assert.equal(wave.engine, report.engine);
  const changed = wave.rows.filter((r) => r.regression === "CHANGED_REVIEW");
  assert.deepEqual(
    changed.map((r) => r.key),
    ["7-add", "7-edit"],
  );
  report.review = changed.map((row) => {
    const Gamma = row.key === "7-add" ? 1 : 1.67;
    assert.equal(row.role, "PREVIEW_ONLY");
    assert.deepEqual(row.graph, graph([layer(7, { Gamma })]));
    assert.equal(pinned[row.key].input, sha(src.data));
    assert.equal(pinned[row.key].hash, row.hash);
    const old = layer(
      7,
      { Gamma, Black: 24, White: 235 },
      { operatorVersion: undefined },
    );
    assert.equal(sha(run(src, [old]).data), pinned[row.key].rgba);
    assert.equal(sha(run(src, row.graph.layers).data), row.rgba);
    assert.ok(row.deltaBlock < 0);
    return {
      key: row.key,
      before: pinned[row.key].rgba,
      after: row.rgba,
      delta: row.deltaBlock,
    };
  });
  const others = wave.rows.filter(
    (r) => r.role === "PREVIEW_ONLY" && r.id !== 7,
  );
  assert.equal(others.length, 9);
  assert.ok(others.every((r) => r.regression === "UNCHANGED"));
  const levels = wave.rows.filter((r) => r.role === "NATIVE_ROI" && r.id === 7);
  assert.equal(levels.length, 6);
  assert.ok(levels.every((r) => r.maxChannel <= 1));
}
const prior = JSON.parse(fs.readFileSync(".private/cap125/review.json"));
for (const name of ["chart", "half", "photo"])
  for (const row of series125(name).data.cases) {
    const key = "portra125-" + name + "/" + row.id;
    assert.equal(row.output.sha256, prior.records[key].output);
    report.reused.push(key);
  }
for (const name of ["teal123", "teal124"]) {
  const root = ".private/capture/" + name,
    m = JSON.parse(fs.readFileSync(root + "/manifest.json"));
  const src = png(file(root, m.input));
  for (const row of m.cases) {
    const key = name + "/" + row.id,
      proof = prior.records[key],
      bytes = file(root, row.output);
    assert.equal(m.input.sha256, proof.input);
    assert.equal(row.output.sha256, proof.output);
    assertReceipt(row, bytes, (s) => assert.equal(digest(s), proof.state));
    report.reused.push(key);
    const ls = resolveFactory("preset:teal and peach").node.layers.filter(
      (l) =>
        (l.id !== 20 || name === "teal123") &&
        (l.id !== 61 || row.id === "teal"),
    );
    const result = run(src, ls);
    if (name === "teal123")
      assert.equal(
        sha(result.data),
        prior.metrics[
          row.id === "teal" ? "Teal / full factory" : "Teal / before Paper"
        ].hashes[2],
      );
    report.cases[key] = {
      rgba: sha(result.data),
      ...outcome(png(bytes), result, 416),
    };
  }
}
const sheet = [],
  picks = {
    "levels/input": [60, 215],
    "photo/reverse": [80, 140],
    "photo/gamma": [110, 250],
    "blur/prefix": [0, 68],
    "aspect/wide": [0, 68],
    "60/rough": [124, 100],
    "60/capped": [205, 195],
  };
const print = {};
function compare(key, native, a, b, row, params) {
  const cut = row.size.excludedXYXY[1],
    stats = (x) => {
      let max = 0;
      for (let i = 0; i < cut * native.width * 4; i++)
        max = Math.max(max, Math.abs(native.data[i] - x.data[i]));
      return { rgba: sha(x.data), max, ...outcome(native, x, cut) };
    };
  const c = (report.cases[key] = {
    params,
    input: row.input.sha256,
    native: row.output.sha256,
    cut,
    before: stats(a),
    after: stats(b),
  });
  if (picks[key]) sheet.push([key, native, a, b]);
  return c;
}
for (const group of ["levels", "reverse", "photo", "blur", "half", "aspect"]) {
  const { root, data } = series126(group),
    { width: w, height: h } = data.input,
    src = png(file(root, data.input), w, h);
  if (data.aba) {
    assert.equal(data.aba.state[0], data.aba.state[2]);
    assert.equal(data.aba.preview[0], data.aba.preview[2]);
    assert.notEqual(data.aba.preview[0], data.aba.preview[1]);
  }
  for (const p of data.profiles) report.captureMs += p.openMs + p.addMs;
  for (const row of data.cases) {
    report.captureMs += row.profile.totalMs;
    const key = group + "/" + row.id,
      native = png(file(root, row.output), w, h),
      { id, values: v } = row.target;
    if (id === 7) {
      const params = params126(row.target);
      // Old UI rejects midpoint 4. No simulated old frame for those cases.
      const b = run(src, [layer(7, params)]),
        a =
          params.Gamma > 3
            ? b
            : run(src, [layer(7, params, { operatorVersion: undefined })]);
      const c = compare(key, native, a, b, row, params);
      if (params.Gamma > 3) c.before = null;
      if (key === "levels/input") {
        const old = layer(
          7,
          { ...params, Invert: true },
          { operatorVersion: undefined },
        );
        const double = run(src, [old]);
        c.previousDoubleInvert = outcome(native, double, 416);
        sheet.find(([id]) => id === key)[2] = double;
      }
      assert.ok(c.after.max <= 1, key);
    } else {
      const params = params126(row.target),
        a = run(src, [layer(72, params)]);
      const candidate = run(src, [
        layer(72, { ...params, Radius: v[0] - 0.5 }),
      ]);
      const c = compare(key, native, a, candidate, row, params);
      c.hypothesis = "R = Strength - 0.5, same 6 boxes. Not promoted.";
      c.lines = [native, a, candidate].map(({ data: d }) => {
        const at = (x, y) => d[(y * w + x) * 4],
          k = 512 / w;
        const line = (x, y, vertical) =>
          Array.from({ length: Math.floor(38 / k) }, (_, i) =>
            at(x / k + (vertical ? 0 : i), y / k + (vertical ? i : 0)),
          );
        return {
          x: line(76, 150, false),
          y: line(52, 96, true),
          border: line(0, 150, false),
          impulse: at(38 / k, 150 / k),
        };
      });
    }
  }
}
for (const tag of ["K", "rough", "add", "capped"]) {
  const { root, data } = plan(60, tag),
    row = data.cases[0],
    native = png(file(root, row.output)),
    src = png(file(root, row.input)),
    p = printParams(row.target);
  const a = run(src, [layer(60, p)]),
    b = run(src, [layer(60, p, { operatorVersion: 2 })]);
  compare("60/" + tag, native, a, b, row, p);
  print[tag] = [native, a, b];
  report.reused.push("60/" + tag);
}
for (const [a, b] of [
  ["K", "rough"],
  ["add", "capped"],
])
  report[a + "-" + b] = print[a].map((x, i) => outcome(x, print[b][i], 416));
const width = 3 * 256,
  height = sheet.length * 112,
  data = new Uint8ClampedArray(width * height * 4);
report.rows = sheet.map(([key, ...images], i) => {
  const [x, y] = picks[key];
  images.forEach((im, j) => {
    for (let k = 0; k < 112; k++) {
      const pos = 4 * ((k + y) * im.width + x);
      data.set(
        im.data.subarray(pos, pos + 1024),
        4 * ((i * 112 + k) * width + j * 256),
      );
    }
  });
  return { key, x, y };
});
fs.writeFileSync(dir + "proof.png", encode({ width, height, data }));
report.ms = performance.now() - start;
fs.writeFileSync(dir + "results.json", JSON.stringify(report, null, 2));
console.log(report.renderMs, report.ms, report.captureMs);
