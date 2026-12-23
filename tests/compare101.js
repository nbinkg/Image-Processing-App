// One-time maintenance comparison. See qa/v101/fidelity.md for snapshot extraction.
import fs from "node:fs";
import assert from "node:assert/strict";
import { createCanvas } from "@napi-rs/canvas";
import { decode } from "fast-png";
import { sha } from "../scripts/lock.js";
import { rendererLock } from "../scripts/case.js";
import { graph, layer, pack, unpack } from "../app/src/graph.js";
import { render } from "../app/src/render.js";
import { specs } from "../app/src/spec.js";
import { catalog } from "../app/src/recipes.js";
import originals from "../app/src/originals.json" with { type: "json" };
import manifest from "../qa/v8/prism-manifest.json" with { type: "json" };
import baseline from "../qa/v101/runs/release101-6c76480/lock.json" with { type: "json" };
globalThis.OffscreenCanvas = createCanvas;
const root = ".private/fix101/app/src/";
for (const [name, digest] of Object.entries(baseline.engine))
  assert.equal(sha(fs.readFileSync(root + name + ".js")), digest);
const old = {};
for (const name of ["graph", "render", "recipes"])
  Object.assign(old, await import("../" + root + name + ".js"));
assert.equal(sha(JSON.stringify(old.catalog)), baseline.recipes);
const oldOriginals = JSON.parse(fs.readFileSync(root + "originals.json"));
const ref = "preset:teal and peach";
const pairs = [
  ...specs.map((s) => [s.ref, old.layer(s.id), layer(s.id)]),
  ...catalog.map((r, i) => {
    assert.equal(old.catalog[i].ref, r.ref);
    return [r.ref, old.catalog[i].node, r.node];
  }),
  ["original:teal and peach", oldOriginals.port[ref], originals.port[ref]],
];
const consumers = {};
for (const id of [23, 24, 30, 42])
  consumers[specs[id].ref] = catalog.flatMap((r) =>
    r.node.layers
      .filter((l) => l.id === id)
      .map((l) => [
        r.ref,
        l.params.Palette ?? l.params.Tonemapper ?? l.params.Stone ?? "Star",
      ]),
  );
const report = {
  baseline: "59e7dabff94c1c4a206a25f37b4de62e0a1e1d78",
  build: sha(fs.readFileSync("Raster.html")),
  rendererLock,
  consumers,
  scenes: {},
  glass: [],
  nativeDither: [],
};
const delta = (a, b) => {
  let changes = 0,
    sum = 0,
    max = 0;
  for (let i = 0; i < a.length; i += 4) {
    let diff = 0;
    for (let c = 0; c < 3; c++) {
      const d = Math.abs(a[i + c] - b[i + c]);
      diff += d;
      max = Math.max(max, d);
    }
    changes += +(!!diff || a[i + 3] !== b[i + 3]);
    sum += diff;
  }
  return { changes, max, mae: sum / ((a.length / 4) * 3) };
};
for (const file of ["prism8", "hold101", "lab101"]) {
  const bytes = fs.readFileSync("samples/" + file + ".png"),
    src = decode(bytes);
  assert.equal(src.channels, 4);
  const s = (report.scenes[file] = {
    input: sha(bytes),
    width: src.width,
    height: src.height,
    reopen: 0,
    changes: {},
    teal: {},
  });
  const outputs = [];
  for (const [name, prior, current] of pairs) {
    const g = old.graph([prior]),
      a = old.render(src, g).data;
    const saved = JSON.parse(
      JSON.stringify(
        old.pack(g, file === "prism8" ? undefined : { name: file + ".png" }),
      ),
    );
    const loaded = unpack(saved).g;
    assert.equal(sha(render(src, loaded).data), sha(a), "old " + name);
    s.reopen++;
    const b = render(src, graph([current])).data;
    const before = sha(a),
      after = sha(b);
    outputs.push([name, before, after]);
    if (name.includes("teal and peach") || name.includes("bridgland")) {
      assert.equal(before, after, name);
      s.teal[name] = after;
    }
    if (before !== after) {
      assert.ok(
        current.id === 30 ||
          current.layers?.some(
            (l) => l.id === 30 && l.params.Palette === "Adaptive",
          ),
        "review unexpected change " + name,
      );
      s.changes[name] = { before, after, ...delta(a, b) };
    }
    if (file === "prism8" && name === "effect:dither") {
      assert.equal(s.input, manifest.source);
      for (const record of manifest.records.filter((r) => r.id === name)) {
        const path = "DOTAudit/" + record.file;
        if (!fs.existsSync(path)) continue;
        const png = fs.readFileSync(path);
        assert.equal(sha(png), record.sha256);
        const native = decode(png);
        assert.equal(native.width, 107);
        assert.equal(native.height, 151);
        assert.equal(native.channels, 4);
        const roi = (x) => x.subarray(0, 107 * 130 * 4);
        report.nativeDither.push({
          repeat: record.repeat,
          sha: record.sha256,
          roi: [0, 0, 107, 130],
          before: delta(roi(a), roi(native.data)),
          after: delta(roi(b), roi(native.data)),
        });
      }
    }
  }
  assert.equal(Object.keys(s.teal).length, 3);
  s.digest = sha(JSON.stringify(outputs));
  console.error(file, s.reopen, "legacy exact", Object.keys(s.changes));
}
for (const alpha of [false, true]) {
  const width = 71,
    height = 89;
  const data = Uint8ClampedArray.from({ length: width * height * 4 }, (_, i) =>
    i % 4 === 3 ? (alpha ? i % 251 : 255) : (i * 7 + Math.floor(i / 29)) % 256,
  );
  const src = { width, height, data };
  for (const Stone of specs[42].controls.Stone.options) {
    const g = graph([
      layer(42, { Stone, Clarity: 0.2, Quality: 32, TiltX: 17, Spin: 7 }),
    ]);
    const rgba = sha(old.render(src, g).data);
    assert.equal(sha(render(src, g).data), rgba);
    report.glass.push({ alpha, Stone, rgba });
  }
}
// Optional cross-check of the shipped worker and both full-size QA inputs.
// Same fixture bytes, same catalog IDs, different factory revisions.
if (process.argv[2]) {
  const read = (run, name) =>
    JSON.parse(fs.readFileSync("qa/v101/runs/" + run + "/" + name + ".json"));
  const current = process.argv[2],
    previous = "release101-6c76480";
  const lock = JSON.parse(fs.readFileSync("qa/v101/lock.json"));
  const changes = (report.qa = {});
  for (const name of ["workers", "renders"]) {
    const a = read(previous, name);
    const b = read(current, name);
    assert.equal(a.frozenAt, baseline.frozenAt);
    assert.equal(b.frozenAt, lock.frozenAt);
    const compare = (key, before, after) => {
      assert.equal(Object.keys(before).length, 221);
      assert.deepEqual(Object.keys(before).sort(), Object.keys(after).sort());
      changes[key] = Object.keys(before).filter((k) => before[k] !== after[k]);
    };
    if (name === "workers") {
      const hashes = (row) =>
        Object.fromEntries(
          Object.entries(row.results).map(([k, v]) => [k, v.hash]),
        );
      for (const [key, row] of Object.entries(b.rows)) {
        assert.equal(row.source, a.rows[key].source);
        assert.ok(Object.values(row.results).every((v) => !v.delta));
        compare(key, hashes(a.rows[key]), hashes(row));
      }
    } else {
      for (const key of ["chart", "poster"]) {
        const hashes = (rows) =>
          Object.fromEntries(rows.map((r) => [r.ref, r[key].sha256]));
        assert.ok(b.rows.every((r) => !r[key].rgbaDelta && !r.repeatDelta));
        compare(key, hashes(a.rows), hashes(b.rows));
      }
    }
  }
}
console.log(JSON.stringify(report, null, 2));
