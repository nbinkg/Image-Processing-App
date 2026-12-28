// Distinguish a diagnosed historical delta from an unreviewed change.
// The raw delta() gate stays strict for all subsequent commits.
import { pathToFileURL } from "node:url";
import fs from "node:fs";
import assert from "node:assert/strict";
import { sha } from "../scripts/capture/paper.js";
import { delta } from "./delta162.js";
const from = "3fa1386c250c9117ae25bdcd4ba74012cf45c64f";
const to = "6abac9ce042d109c8a0366d8db124c2bcfede8f8";
const root = ".private/cap163/",
  read = (f) => fs.readFileSync(f),
  load = (f) => JSON.parse(read(f));
const old = load("qa/v101/ledger162.json");
const proofs = {};
const data = (prefix) => {
  const file = prefix + "diff-" + from + "-" + to + ".json";
  const raw = read(root + file);
  proofs[file] = sha(raw);
  const result = JSON.parse(raw);
  assert.deepEqual(
    result.versions.map((v) => v.commit),
    [from, to],
  );
  assert.equal(result.versions[1].html, old.build.html);
  assert.equal(result.versions[1].wasm, old.build.wasm);
  assert.deepEqual(result.runtime, old.runtime);
  assert.deepEqual(result.failures, []);
  return result;
};
export function review163(batch) {
  const [a, b] = batch.versions;
  assert.deepEqual([a.commit, b.commit], [from, to]);
  assert.equal(
    a.html,
    "6bef895fd4159d60a09b19bd6ac6b316bf6f98b7d1219441754a7960c1912f1a",
  );
  assert.equal(b.html, old.build.html);
  assert.equal(b.wasm, old.build.wasm);
  const rows = [];

  assert.deepEqual(batch.inputs, old.provenance.fixtures);
  for (const [h, s] of Object.entries(batch.stocks))
    assert.deepEqual(s, old.provenance.browserScans[h]);
  const changes = delta(batch);
  const fixtures = Object.keys(batch.inputs);
  const expected = batch.versions[0].graphs["preset:smudged scan"]
    ? fixtures.map((fixture) => ({
        ref: "preset:smudged scan",
        fixture,
        kind: "fresh",
        graphChanged: true,
        rgbaChanged: true,
      }))
    : [];
  assert.deepEqual(changes, expected);
  for (const ref of Object.keys(batch.versions[0].graphs)) {
    const prior = old.slots.find((s) => s.ref === ref);
    const graphs = batch.versions.map((v) => v.graphs[ref]);
    assert.deepEqual(graphs, [prior.graph159, prior.graph161], ref);
    const state = changes.some((c) => c.ref === ref)
      ? "INTENTIONAL_CAP161_75_V7"
      : "UNCHANGED";
    const jobs = batch.results.filter((r) => r.ref === ref);
    const check = fixtures.map((fixture, i) => {
      const get = (rev, kind) =>
        jobs.find(
          (r) =>
            r.fixture === fixture &&
            r.rev === rev.slice(0, 7) &&
            r.uses.some((u) => u.kind === kind),
        );
      const a = get(from, "fresh"),
        b = get(to, "fresh"),
        c = get(to, "saved:3fa1386");
      assert.deepEqual(
        [a.rgba, b.rgba, c.rgba],
        [prior.fixtures[i][0], prior.fixtures[i][2], a.rgba],
        ref,
      );
      return c.uses.find((x) => x.kind === "saved:3fa1386").project;
    });
    rows.push({
      ref,
      state,
      serialized: "UNCHANGED",
      projectHashes: check,
      native: prior.native,
    });
  }
  return rows;
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const priority = data("priority-"),
    main = data(""),
    originals = data("originals-");
  const [base, head] = main.versions;
  const rows = [...review163(main), ...review163(originals)];
  assert.equal(new Set(rows.map((x) => x.ref)).size, 286);
  for (const b of [main, originals, priority]) {
    for (const k of ["worker", "tree", "html", "recipe"])
      assert.deepEqual(
        b.versions.map((v) => v[k]),
        [base[k], head[k]],
      );
  }
  const result = {
    from,
    to,
    proofs,
    fixtureOrder: Object.keys(main.inputs),
    renderer: main.runtime,
    artifacts: main.versions.map(({ graphs, ...v }) => v),
    fixtures: main.inputs,
    stocks: main.stocks,
    priorityInputs: priority.inputs,
    priority: priority.results,
    link: {
      file: "ledger162.json",
      sha: sha(read("qa/v101/ledger162.json")),
      identity:
        "graph159/graph161 and fixtures[i][0]/[2] verified equal to CAP155/CAP162 respectively",
    },
    times: [priority.elapsed, main.elapsed, originals.elapsed],
    catalogPairs: main.results.length + originals.results.length,
    rows,
  };
  console.log(
    "priority/catalog/graphs",
    priority.results.length,
    result.catalogPairs,
    rows.length,
    result.times,
    rows.filter((x) => x.state !== "UNCHANGED").map((x) => x.ref),
  );
  fs.writeFileSync(
    root + "comparison.json",
    JSON.stringify(result, null, 2) + "\n",
  );
}
