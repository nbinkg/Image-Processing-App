// Reuse PNG receipts offline. Never upload, export, or modify a native case.
import fs from "node:fs";
import assert from "node:assert/strict";
import { sha } from "./paper.js";
import { screenReference } from "./measure137.js";
import { run, patch, sheet, diagnostic } from "./footprint138.js";
import { outcome } from "./evaluate.js";
import { render } from "../../app/src/render.js";
import { layer, graph } from "../../app/src/graph.js";
const dir = ".private/cap138/";
const { freeze, chart, cases } = JSON.parse(
  fs.readFileSync("qa/v101/ledger138.json"),
);
for (const [file, hash] of Object.entries(freeze.files))
  assert.equal(sha(fs.readFileSync(file)), hash);
const prior = JSON.parse(
  fs.readFileSync(".private/cap137/results.json"),
).results;
assert.equal(prior.length, 16);
const results = [],
  rows = [],
  checks = new Map();
const candidate = (a) => run(a, freeze.mode, freeze.n);
for (const { tag, sha: expected } of freeze.rows) {
  const a = await diagnostic(tag),
    b = run(a, 0, 1),
    c = candidate(a);
  const locked = chart.find((r) => r.slot === tag + "-ui2");
  assert.equal(a.r.input.sha256, locked.input);
  assert.equal(a.r.output.sha256, locked.native);
  assert.equal(a.cut, locked.cut);
  assert.equal(sha(c.data), expected);
  rows.push([[a.im, b, c], 0, 320]);
}
for (const record of [...prior, { tag: "holdK" }]) {
  const { tag } = record,
    a = await screenReference(tag),
    b = run(a, 0, 1),
    c = candidate(a);
  const locked = cases.find((r) => r.tag === tag);
  assert.equal(a.r.input.sha256, locked.input);
  assert.equal(a.r.output.sha256, locked.native);
  assert.equal(a.cut, locked.cut);
  if (tag !== "holdK") {
    assert.equal(a.r.input.sha256, record.input);
    assert.equal(a.r.output.sha256, record.native);
    assert.equal(sha(b.data), record.metrics[3].rgba);
    assert.deepEqual(a.p, record.p);
    assert.equal(a.cut, record.cut);
  }
  const imgs = [a.im, b, c];
  const info = {
    tag,
    input: a.r.input.sha256,
    native: a.r.output.sha256,
    params: a.p,
    cut: a.cut,
    sha: imgs.map((x) => sha(x.data)),
    mae: imgs.slice(1).map((x) => outcome(a.im, x, a.cut).mae),
  };
  if (tag === 56) {
    info.patches = Object.fromEntries(
      Object.entries({
        hat: [188, 30, 110, 60],
        cheek: [276, 134, 41, 46],
        shirt: [165, 354, 140, 53],
      }).map(([name, box]) => [name, imgs.map((im) => patch(im, ...box))]),
    );
  }
  if (tag === 52)
    info.patches = [0, 1, 2, 3, 4, 5, 6, 7].map((i) =>
      imgs.map((im) => patch(im, 16 + i * 64, 80, 32, 96)),
    );
  if (["K", "rough", "seed137", "cap137"].includes(tag)) checks.set(tag, imgs);
  if (tag === 52 || tag === 56 || tag === "holdK" || tag === "rough")
    rows.push([imgs, 0, tag === "rough" ? 192 : tag === 52 ? 192 : a.cut]);
  results.push(info);
  console.log(tag, ...info.mae);
}
const responses = {};
for (const key of ["rough", "seed137", "cap137"])
  responses[key] = checks
    .get("K")
    .map((a, i) => outcome(a, checks.get(key)[i], 416).mae);
assert.deepEqual(responses.cap137, [0, 0, 0]);
assert.ok(responses.seed137.every((v) => v > 0));
sheet("compare", rows);
const timing = {};
for (const tag of [56, 52]) {
  const a = await diagnostic(tag);
  const g = graph([layer(60, a.p, { operatorVersion: 3 })]);
  const bench = { v3: [], candidate: [] };
  for (let i = 0; i < 6; i++) {
    for (const key of i % 2 ? ["candidate", "v3"] : ["v3", "candidate"]) {
      const start = performance.now();
      const im = key === "v3" ? render(a.src, g) : candidate(a);
      const ms = performance.now() - start;
      if (i) bench[key].push(ms);
      if (key === "candidate")
        assert.equal(sha(im.data), freeze.rows.find((r) => r.tag === tag).sha);
    }
  }
  timing[tag] = bench;
}
fs.writeFileSync(
  dir + "results.json",
  JSON.stringify({ results, responses, timing }, null, 2),
);
