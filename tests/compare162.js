// Fail closed on a changed graph or pixel, even if factory7.firstField is empty.
// The sole admitted transition is pinned to the approved asset, graph, build,
// and native solo receipts. A new change requires a separate evidence review.
import fs from "node:fs";
import { delta } from "./delta162.js";
import assert from "node:assert/strict";
import { sha, digest } from "../scripts/capture/paper.js";
import { render } from "../app/src/render.js";
import { catalog } from "../app/src/recipes.js";
import { graph } from "../app/src/graph.js";
import { read } from "./echo/fixtures.js";
import "../scripts/capture/preload.js";
const root = ".private/cap162/",
  load = (f) => JSON.parse(fs.readFileSync(f)),
  local = (f) => load(root + f + ".json");
const baseline = load("qa/v101/runs/ci-cap161/workers.json");
const cap = load("qa/v101/ledger161.json");
const sample = local("priority"),
  catalogRun = local("catalog"),
  history = local("history"),
  receipts = local("receipts");
// Only the matched, deterministic solo ROIs are exact native gates.
// Preserve full-stack residuals and the non-aligned resize as diagnostics.
const game = local("game");
assert.equal(
  game.graph,
  sample.versions.at(-1).graphs["preset:gameboy camera"],
);
for (const m of [
  game.small["Raster #30"],
  game.large["Input resized first, then Raster Dither"],
  game.exactBase,
]) {
  assert.deepEqual([m.n, m.max, m.alpha, m.offGrid, m.colors], [0, 0, 0, 0, 4]);
}
for (const id of ["dither115-screen", "dither117-blind"]) {
  const m = receipts.dither.find((r) => r.batch === id).tests.baseline;
  assert.equal(m.changes + m.alpha, 0);
}
assert.equal(game.native[1].cases[0].source, receipts.source.input);
for (const { name, manifest, cases } of game.native) {
  const dir = ".private/capture/" + name + "/";
  const bytes = fs.readFileSync(dir + "manifest.json");
  assert.equal(sha(bytes), manifest);
  for (const row of cases) {
    const r = JSON.parse(bytes).cases.find((c) => c.id === row.id);
    assert.deepEqual(
      [
        r.status,
        sha(fs.readFileSync(dir + r.input.file)),
        sha(fs.readFileSync(dir + r.output.file)),
        digest(r.readback),
      ],
      ["COMPLETE", row.source, row.native, row.state],
    );
  }
}
const prev = await import("../.private/cap162/e24bd57/app/src/recipes.js");
const errors = [],
  counts = {},
  rows = [];
function check(r, cond, issue) {
  if (!cond) errors.push({ ref: r.ref, fixture: r.fixture, rev: r.rev, issue });
}
function get(s, rev, ref, fixture, mode = "js", use = "fresh") {
  const matches = s.results.filter(
    (r) =>
      r.rev === rev &&
      r.mode === mode &&
      r.fixture === fixture &&
      r.ref === ref &&
      r.uses.some((x) => x.kind === use),
  );
  assert.equal(
    matches.length,
    1,
    JSON.stringify({ rev, ref, fixture, mode, use }),
  );
  return matches[0];
}
assert.equal(catalogRun.versions.length, 3);
assert.equal(
  catalogRun.runtime.chrome,
  baseline.chrome,
  "Review baseline runtime",
);
assert.equal(catalogRun.versions[2].html, cap.build.html);
assert.equal(catalogRun.versions[2].wasm, cap.build.wasm);
assert.deepEqual(catalogRun.runtime, sample.runtime);
assert.equal(history.rows.length, 143);
for (const h of history.rows)
  check(h, !h.mismatch.some(Boolean), "Historical replay drift");
for (const s of [sample, catalogRun]) {
  assert.equal(s.failures.length, 0);
  for (const r of s.results) {
    check(r, r.preview === r.rgba, "Preview/export mismatch");
    if (r.mode !== "js") {
      const js = get(s, r.rev, r.ref, r.fixture);
      check(r, js.graph === r.graph && js.rgba === r.rgba, "Backend drift");
    }
    for (const use of r.uses)
      if (use.kind.startsWith("saved:")) {
        const origin = get(s, use.kind.slice(6), r.ref, r.fixture);
        check(r, origin.rgba === r.rgba, "Saved pixel drift " + origin.rev);
        if (s === catalogRun)
          check(r, r.graph === origin.graph, "Saved graph drift");
      }
  }
}
for (const v of catalogRun.versions) {
  const p = sample.versions.find((x) => x.commit === v.commit);
  assert.equal(p.html, v.html);
  assert.equal(p.worker, v.worker);
  assert.equal(p.tree, v.tree);
  for (const k of Object.keys(v.graphs))
    if (p.graphs[k]) assert.equal(v.graphs[k], p.graphs[k]);
}
const refs = Object.keys(catalogRun.versions[0].graphs);
assert.equal(refs.length, 145);
const names = Object.keys(catalogRun.inputs);
assert.deepEqual(names, ["offset", "orbital", "atlas3"]);
for (const key of names) {
  const r = catalogRun.inputs[key],
    b = baseline.rows[key];
  assert.deepEqual([r.sha, r.width, r.height], [b.source, b.width, b.height]);
  assert.equal(sha(read(r.file).data), r.rgba);
}
const verified = receipts.protected.filter((c) => c.batch === "smudged161-61");
assert.equal(verified.length, 2);
for (const item of verified) {
  const evidence = cap.index.find(
    (x) => x.batch === item.batch && x.id === item.id,
  );
  assert.equal(evidence.status, "PASS_NATIVE_VISUAL");
  for (const k of ["manifest", "input", "output", "state", "rgba"])
    assert.equal(item[k], evidence[k]);
  const c = Object.values(cap.smudged.cases).find(
    (x) => x.ref === item.batch + "/" + item.id,
  );
  assert.equal(item.raster, c.rgba.candidate);
}
for (const ref of refs) {
  const historical = history.rows.find((r) => r.ref === ref);
  const graphs = catalogRun.versions.map((v) => v.graphs[ref]);
  const tests = names.map((key) =>
    catalogRun.versions.map((v) =>
      get(catalogRun, v.commit.slice(0, 7), ref, key),
    ),
  );
  const diffs = [];
  for (const [i, [a, b, c]] of tests.entries()) {
    const oracle = baseline.rows[names[i]].results[ref];
    for (const [j, x] of [a, b, c].entries())
      check(x, x.graph === graphs[j], "Graph key mismatch");
    check(a, a.rgba === b.rgba && graphs[0] === graphs[1], "CAP159→160 drift");
    if (ref !== "original:teal")
      check(c, c.rgba === oracle.hash && !oracle.delta, "CAP161 workers drift");
    if (b.rgba !== c.rgba) diffs.push(names[i]);
  }
  const changed = diffs.length || new Set(graphs).size > 1;
  let status = changed ? "UNEXPECTED_REGRESSION" : "UNCHANGED";
  let first;
  if (changed && ref === "preset:smudged scan") {
    const a = prev.catalog.find((r) => r.ref === ref).node,
      b = catalog.find((r) => r.ref === ref).node;
    assert.deepEqual(a.layers.slice(0, 2), b.layers.slice(0, 2));
    const last = b.layers[2];
    assert.deepEqual(
      [
        a.layers[2].operatorVersion,
        last.operatorVersion,
        last.slot,
        last.params.Scan,
      ],
      [2, 7, cap.smudged.slot, "stock:sha256:" + cap.smudged.stock],
    );
    assert.equal(graphs[1], digest(graph([a])));
    assert.equal(graphs[2], digest(graph([b])));
    first = names.map((key) => {
      const x = read(catalogRun.inputs[key].file);
      const prefixes = [1, 2, 3].map((end) =>
        [a, b].map((node) =>
          sha(
            render(x, graph([{ ...node, layers: node.layers.slice(0, end) }]))
              .data,
          ),
        ),
      );
      assert.deepEqual(
        prefixes.map(([p, q]) => p === q),
        [true, true, false],
      );
      return prefixes;
    });
    status = "INTENTIONAL_SHARED_ROOT_CAP161_SOLO";
  }
  if (status === "UNEXPECTED_REGRESSION") errors.push({ ref, diffs, graphs });
  counts[status] = (counts[status] || 0) + 1;
  const native =
    {
      "preset:echo": "NEAR historical full, unknown seed",
      "preset:gameboy camera": "NEAR full, exact solo on matched photo",
      "preset:smudged scan": "SOLO_ONLY",
      "preset:pink paint brush": "APPROVED_PHOTO",
      "preset:crumpled paper": "APPROVED_CHART_PHOTO",
      "preset:paper towel print": "PHOTO_REPLAY",
      "preset:faded copy": "APPROVED_PHOTO",
    }[ref] ?? "NO_MATCHED_NATIVE_IN_GATE";
  rows.push({
    ref,
    status,
    native,
    graphs,
    rgba: tests.map((t) => t.map((r) => r.rgba)),
    diffs,
    first,
    portrait7: historical && {
      changed: historical.changed,
      classification: historical.changed
        ? "DIFFERENT_OR_UNVERIFIED_STATE"
        : "UNCHANGED",
      saved: !historical.mismatch[2],
    },
  });
}
// The Original selector has a second graph for 142 refs. Teal was
// measured above. Compare the others against their own serialized versions.
const originals = local("originals-catalog");
assert.deepEqual(originals.inputs, catalogRun.inputs);
assert.deepEqual(originals.runtime, catalogRun.runtime);
for (const [i, v] of originals.versions.entries()) {
  const expected = catalogRun.versions[i];
  for (const key of ["commit", "worker", "tree", "recipe", "html", "renderer"])
    assert.equal(v[key], expected[key]);
}
for (const idx of [1, 2]) {
  const pair = {
    ...originals,
    versions: [originals.versions[0], originals.versions[idx]],
    results: originals.results.filter(
      (r) => r.rev !== originals.versions[3 - idx].commit.slice(0, 7),
    ),
  };
  errors.push(...delta(pair));
}
for (const ref of Object.keys(originals.versions[0].graphs)) {
  const graphs = originals.versions.map((v) => v.graphs[ref]);
  const rgba = names.map((name) =>
    originals.versions.map(
      (v) => get(originals, v.commit.slice(0, 7), ref, name).rgba,
    ),
  );
  const diffs = names.filter((_, i) => new Set(rgba[i]).size !== 1);
  const status =
    diffs.length || new Set(graphs).size !== 1
      ? "UNEXPECTED_REGRESSION"
      : "UNCHANGED";
  counts[status] = (counts[status] || 0) + 1;
  rows.push({ ref, status, native: "RASTER_ORIGINAL", graphs, rgba, diffs });
}
assert.equal(new Set(rows.map((x) => x.ref)).size, 286);
fs.writeFileSync(
  root + "gate.json",
  JSON.stringify({ counts, errors, rows }, null, 2),
);
console.log(counts, errors.slice(0, 5));
assert.equal(errors.length, 0);
