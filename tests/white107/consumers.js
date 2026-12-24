// Baseline: mkdir -p .private/white107/base && git archive b5cee1b app/src | tar -xf - -C .private/white107/base
import fs from "node:fs";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { inputs, fixture, sha } from "../operators/contract.js";
import { catalog as old } from "../../.private/white107/base/app/src/recipes.js";
import { render as baseline } from "../../.private/white107/base/app/src/render.js";
import { catalog } from "../../app/src/recipes.js";
import { graph, pack, unpack } from "../../app/src/graph.js";
import { render } from "../../app/src/render.js";
const head = "b5cee1be72b504bccf848a8d3deab905ce6019f5";
for (const f of execFileSync(
  "git",
  ["ls-tree", "--name-only", "-r", head, "app/src"],
  { encoding: "utf8" },
)
  .trim()
  .split("\n")) {
  assert.equal(
    sha(
      execFileSync("git", ["show", head + ":" + f], {
        maxBuffer: 16 * 1024 * 1024,
      }),
    ),
    sha(fs.readFileSync(".private/white107/base/" + f)),
  );
}
const fixtures = [...inputs, fixture(48, 35, 2)],
  rows = [];
assert.deepEqual(old, catalog);
for (const x of old) {
  const operators = x.node.layers.filter(
    (l) => l.id === 76 || (l.id === 61 && l.params.Mode === "White"),
  );
  if (!operators.length || x.number === 144 || x.ref === "preset:echo")
    continue;
  const saved = pack(graph([x.node]), { name: "qa.png" });
  const loaded = unpack(JSON.parse(JSON.stringify(saved))).g;
  const rgba = fixtures.map((s) => {
    const before = sha(baseline(s, graph([x.node])).data);
    assert.equal(sha(render(s, loaded).data), before, x.ref);
    return before;
  });
  rows.push({
    ref: x.ref,
    instances: operators.map((l) => [
      l.id,
      l.slot,
      l.enabled,
      l.operatorVersion ?? "unmarked",
    ]),
    rgba,
  });
}
assert.equal(rows.length, 54);
fs.writeFileSync(
  "qa/v101/white107/consumers.json",
  JSON.stringify(
    { head, fixtures: fixtures.map((s) => sha(s.data)), rows },
    null,
    1,
  ) + "\n",
);
console.log(
  rows.length,
  "unchanged factory graphs /",
  rows.length * fixtures.length,
  "RGBA comparisons",
);
