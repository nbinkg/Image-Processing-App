// Local replay only. Uses native receipts and writes measurements outside Git.
import "./preload.js";
import fs from "node:fs";
import assert from "node:assert/strict";
import { encode } from "fast-png";
import { render } from "../../app/src/render.js";
import { layer, graph } from "../../app/src/graph.js";
import * as echo from "../../tests/echo/fixtures.js";
import { png, sha, digest } from "./paper.js";
import { series126, params126 } from "./batch126.js";
import { outcome } from "./evaluate.js";
import { lock } from "../lock.js";
const dir = ".private/cap127/";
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

const sheet = [],
  picks = {
    "blur/prefix": [0, 64],
    "aspect/wide": [0, 64],
    "positive127/positive": [54, 247],
    "photo127/normal": [110, 160],
    "photo127/screen": [110, 160],
  };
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
for (const group of ["blur", "half", "aspect", "positive127", "photo127"]) {
  const { root, data } = series126(group),
    { width: w, height: h } = data.input,
    src = png(file(root, data.input), w, h, true);
  if (data.aba) {
    assert.equal(data.aba.state[0], data.aba.state[2]);
    assert.equal(data.aba.preview[0], data.aba.preview[2]);
    assert.notEqual(data.aba.preview[0], data.aba.preview[1]);
  }
  for (const p of data.profiles)
    if (group.endsWith("127")) report.captureMs += p.openMs + p.addMs;
  for (const row of data.cases) {
    if (group.endsWith("127")) report.captureMs += row.profile.totalMs;
    const key = group + "/" + row.id,
      native = png(file(root, row.output), w, h, true);
    assert.equal(row.status, "COMPLETE");
    assert.equal(row.target.id, 72);

    const params = params126(row.target);
    const a = run(src, [layer(72, params, { operatorVersion: undefined })]);
    const candidate = run(src, [layer(72, params)]);
    const c = compare(key, native, a, candidate, row, params);
    assert.ok(
      c.after.mae < c.before.mae &&
        c.after.alpha === 0 &&
        c.after.max <= (group === "photo127" ? 1 : 3),
      key,
    );
    if (!group.endsWith("127")) report.reused.push(key);
    console.log(key, c.before.mae, c.after.mae, c.after.max, c.after.alpha);
    if (group === "photo127") continue;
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
const width = 3 * 224,
  height = sheet.length * 128,
  pixels = new Uint8Array(width * height * 4);
sheet.forEach(([key, ...imgs], i) => {
  const [x, y] = picks[key];
  imgs.forEach((im, j) => {
    for (let dy = 0; dy < 128; dy++) {
      const pos = ((dy + y) * im.width + x) * 4;
      pixels.set(
        im.data.subarray(pos, pos + 224 * 4),
        ((128 * i + dy) * width + 224 * j) * 4,
      );
    }
  });
});
fs.writeFileSync(dir + "proof.png", encode({ data: pixels, width, height }));
report.crop = picks;
fs.writeFileSync(dir + "blur.json", JSON.stringify(report, null, 2));
console.log(report.captureMs, report.renderMs);
// Replay exact saved snapshots, including seeds and masks. Only the order of
// bilinear resize and render changes between the two Raster columns.
const receipts = JSON.parse(fs.readFileSync(".private/echo105/after.json"));
const replay = JSON.parse(fs.readFileSync(".private/cap124/results.json")).rows;
const readEcho = (n) => {
  assert.equal(sha(fs.readFileSync(echo.file(n))), receipts.files[n]);
  return echo.read(echo.file(n));
};
const origin = readEcho(0),
  dest = echo.resize(origin, false);
const sets = { native: {}, direct: {}, down: {} },
  results = { cases: {}, metrics: {} };
const tick = performance.now();
for (const n of [4, 5, 11, 12]) {
  const row = replay["echo" + n],
    expected = row.results.at(-1);
  const ref = (sets.native[n] = readEcho(n));
  assert.equal(sha(origin.data), row.input);
  assert.equal(sha(ref.data), row.native);
  sets.direct[n] = render(dest, expected.graph);
  sets.down[n] = echo.resize(render(origin, expected.graph), false);
  assert.equal(sha(sets.down[n].data), expected.hash);
  results.cases[n] = {
    graph: expected.graph,
    input: row.input,
    native: row.native,
    direct: sha(sets.direct[n].data),
    down: expected.hash,
  };
}
results.renderResizeReadMs = performance.now() - tick;
for (const name of ["sky", "hat"]) {
  assert.deepEqual(receipts[name], echo[name]);
  for (const [a, b] of [
    [11, 12],
    [5, 4],
  ]) {
    const key = name + a;
    results.metrics[key] = Object.fromEntries(
      Object.entries(sets).map(([path, images]) => [
        path,
        echo.score(images[a], images[b], echo[name]),
      ]),
    );
    console.log(
      key,
      Object.values(results.metrics[key]).map((s) => [
        s.luma.toFixed(3),
        s.rg.toFixed(3),
      ]),
    );
  }
}
fs.writeFileSync(dir + "echo.json", JSON.stringify(results, null, 2));

// Existing prefix and full-stack receipts. The only ablation is the 72 marker.
import { resolveFactory } from "../../app/src/recipes.js";
import { assertReceipt } from "./series.js";
import { chart } from "./paper.js";
const prior = JSON.parse(fs.readFileSync(".private/cap125/review.json"));
const previous = JSON.parse(fs.readFileSync(".private/cap126/results.json"));
const teal = {};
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
    const layers = resolveFactory("preset:teal and peach").node.layers.filter(
      (l) =>
        (l.id !== 20 || name === "teal123") &&
        (l.id !== 61 || row.id === "teal"),
    );
    const old = structuredClone(layers);
    delete old.find((l) => l.id === 72).operatorVersion;
    const a = run(src, old),
      b = run(src, layers),
      native = png(bytes),
      cut = row.size.excludedXYXY[1];
    assert.equal(sha(a.data), previous.cases[key].rgba);
    teal[key] = {
      input: proof.input,
      native: proof.output,
      cut,
      layers,
      rgba: sha(b.data),
      before: outcome(native, a, cut),
      after: outcome(native, b, cut),
    };
    console.log(key, teal[key].before.mae, teal[key].after.mae);
  }
}
fs.writeFileSync(dir + "teal.json", JSON.stringify(teal, null, 2));

// Scope the manual review to exactly four preview changes, reproducing both
// sides from raw inputs. Never write an updated baseline or exempt other rows.
if (process.argv.includes("--review-wave")) {
  const base = ".private/cap118/",
    pinned = JSON.parse(fs.readFileSync(base + "baseline.json"));
  const wave = JSON.parse(
    fs.readFileSync(base + "7-72-" + report.engine.slice(0, 12) + "/wave.json"),
  );
  assert.equal(wave.engine, report.engine);
  const changed = wave.rows.filter((r) => r.regression === "CHANGED_REVIEW");
  assert.deepEqual(
    changed.map((r) => r.key),
    ["7-add", "7-edit", "72-add", "72-edit"],
  );
  const src = png(chart());
  const review = changed.map((row) => {
    const isLevels = row.id === 7,
      add = row.key.endsWith("-add");
    const params = isLevels
      ? { Gamma: add ? 1 : 1.67 }
      : { Radius: add ? 14 : 20.96 };
    assert.equal(row.role, "PREVIEW_ONLY");
    assert.deepEqual(row.graph, graph([layer(row.id, params)]));
    const old = layer(
      row.id,
      isLevels ? { ...params, Black: 24, White: 235 } : params,
      { operatorVersion: undefined },
    );
    const pin = pinned[row.key];
    assert.equal(pin.input, sha(src.data));
    assert.equal(pin.hash, row.hash);
    assert.equal(sha(run(src, [old]).data), pin.rgba);
    assert.equal(sha(run(src, row.graph.layers).data), row.rgba);
    assert.ok(row.deltaBlock < 0);
    const item = {
      key: row.key,
      before: pin.rgba,
      after: row.rgba,
      delta: row.deltaBlock,
    };
    if (isLevels)
      assert.deepEqual(
        item,
        previous.review.find((x) => x.key === row.key),
      );
    return { ...item, old, graph: row.graph };
  });
  const native = wave.rows.filter((r) => r.role === "NATIVE_ROI");
  assert.equal(native.length, 14);
  assert.equal(native.filter((r) => r.id === 7 && r.maxChannel <= 1).length, 6);
  for (const c of Object.values(report.cases))
    assert.ok(
      native.some(
        (r) =>
          r.hash === c.native && r.input === c.input && r.rgba === c.after.rgba,
      ),
    );
  fs.writeFileSync(dir + "review.json", JSON.stringify(review, null, 2));
  console.log(
    "Verified preview deltas and native replay",
    review.length,
    native.length,
  );
}
console.log(
  "Render ms incl Teal and preview review",
  report.renderMs,
  "wall",
  performance.now() - start,
);
