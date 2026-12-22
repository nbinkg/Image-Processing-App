// Bind optional local evidence only to the same graph, inputs and engine.
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { root, report, rendererLock, hash, run } from "./case.js";
const read = (name) => JSON.parse(readFileSync("qa/v8/" + name + ".json"));
const stages = read("stages"),
  bounds = read("contracts"),
  knots = read("knots"),
  prism = read("prism-reference"),
  manifest = read("prism-manifest"),
  history = read("history/index"),
  native = read("native-curves"),
  offline = read("offline8"),
  dither = JSON.parse(readFileSync(root + "dither-live.json"));
assert.equal(bounds.rendererLock, rendererLock);
assert.deepEqual(bounds.failures, []);
assert.deepEqual(stages.failures, []);
assert.equal(stages.fixtures.length, 2);
for (const fixture of stages.fixtures) {
  assert.equal(fixture.input, hash(readFileSync(fixture.path)));
  assert.equal(fixture.rows.length, 220);
  for (const r of fixture.rows) {
    assert.equal(r.state.rendererLock, rendererLock);
    assert.equal(r.state.graph, hash(JSON.stringify(stages.graphs[r.ref])));
  }
}
for (const test of ["combined", "reset"])
  assert.equal(
    offline.rows.find((r) => r.test === test).png,
    native.tests[test].sha,
  );
assert.equal(prism.input, manifest.source);
assert.equal(prism.input, stages.fixtures[0].input);
assert.equal(prism.observations.length, 7);
const rows = {};
for (const [id, graph] of Object.entries(stages.graphs)) {
  const runs = stages.fixtures.map((f) => f.rows.find((r) => r.ref === id));
  const proof = (rows[id] = {
    stages: runs.map((r) => ({
      key: r.state.key,
      firstDelta: r.firstDelta,
      stages: r.stages.length,
    })),
    curves: knots.rows
      .filter((k) => k.ref === id)
      .map((k) => ({ slot: k.slot, geometry: k.geometry })),
    dither: dither.rows
      .filter((d) => d.ref === id)
      .map((d) => ({
        slot: d.slot,
        step: d.live.pixelStep,
        match: d.sameNominalStep,
      })),
  });
  const tests = bounds.fixtures[0].rows.find((r) => r.ref === id)?.bounds;
  if (tests)
    proof.bounds = {
      n: tests.length,
      changed: tests.filter((t) => t.changed).length,
    };
  if (id === "effect:curves")
    proof.chart = {
      reset: native.tests.reset.metrics[0],
      combined: native.tests.combined.metrics[0],
    };
  const h = history.results.find((r) => r.ref === id);
  if (h) {
    const [v1, , , , , , v7, match, original] = h.outputs;
    assert.equal(match.graph, hash(JSON.stringify(graph)));
    proof.original = v1
      ? original.rgba === v1.rgba
        ? "RGBA = v1"
        : "RGBA ≠ v1"
      : "absent in v1";
    proof.reopen = v7.reopened === v7.rgba;
  }
  const p = prism.observations.find((r) => r.ref === id);
  if (!p) continue;
  assert.equal(p.repeat, true);
  assert.equal(p.runs.length, 2);
  for (const [i, r] of p.runs.entries()) {
    assert.equal(r.key.split("|")[4], rendererLock);
    assert.equal(r.key.split("|")[3], runs[0].state.graph);
    assert.equal(r.localRGBA, runs[0].rgba);
    assert.equal(
      r.nativeFile,
      manifest.records.find((m) => m.id === id && m.repeat === i + 1).sha256,
    );
  }
  proof.prism = { keys: p.runs.map((r) => r.key), roi: p.runs[0].roi };
}
assert.equal(Object.values(rows).filter((r) => r.prism).length, 7);
report("supplement8.json", { rendererLock, run, rows });
