// Explicit opt-in. Requires the CAP116 source snapshot documented in qa/v101/capture117.md.
// Validate the baseline source before comparing saved graphs on this font backend.
import { execFileSync } from "node:child_process";
import { inputs, fixture, sha } from "./operators/contract.js";
import assert from "node:assert/strict";
import fs from "node:fs";
import { graph, pack } from "../.private/cap117/head/app/src/graph.js";
import { render as baseline } from "../.private/cap117/head/app/src/render.js";
import { catalog as prior } from "../.private/cap117/head/app/src/recipes.js";
import { unpack } from "../app/src/graph.js";
import { render } from "../app/src/render.js";
import { catalog } from "../app/src/recipes.js";
import originals from "../app/src/originals.json" with { type: "json" };
import orig from "../.private/cap117/head/app/src/originals.json" with { type: "json" };
const head = "5ea74abce4dc30fff80f396f4a86fb8a5b47d9e4";
for (const file of execFileSync(
  "git",
  ["ls-tree", "-r", "--name-only", head, "app/src"],
  { encoding: "utf8" },
)
  .trim()
  .split("\n")) {
  assert.equal(
    sha(fs.readFileSync(".private/cap117/head/" + file)),
    sha(
      execFileSync("git", ["show", head + ":" + file], {
        maxBuffer: 8 * 1024 * 1024,
      }),
    ),
    file,
  );
}
assert.deepEqual(orig, originals);
const fixtures = [...inputs, fixture(48, 35, 2), fixture(96, 80, 2)],
  rows = [];
for (const { ref, node } of [
  ...prior,
  { ref: "teal:original", node: orig.port["preset:teal and peach"] },
]) {
  if (!node.layers.some((l) => l.id === 30) && !/bridgland|teal|echo/.test(ref))
    continue;
  const prev = graph([node]),
    loaded = unpack(
      JSON.parse(JSON.stringify(pack(prev, { name: "fixture.png" }))),
    ).g;
  const fresh = graph([
    catalog.find((r) => r.ref === ref)?.node ??
      originals.port["preset:teal and peach"],
  ]);
  const proposed = structuredClone(prev);
  for (const [i, n] of proposed.layers[0].layers.entries())
    if (n.id === 30) {
      const next = fresh.layers[0].layers[i];
      assert.equal(n.operatorVersion, 4);
      n.operatorVersion = 5;
      assert.equal(next.params.Pattern, n.params.Pattern, ref);
    }
  assert.deepEqual(proposed, fresh, ref);
  const saved = unpack(JSON.parse(JSON.stringify(pack(fresh)))).g;
  const rgba = fixtures.map((s) => {
    const old = baseline(s, prev).data;
    assert.deepEqual(render(s, loaded).data, old, ref);
    const next = render(s, fresh).data;
    if (
      !node.layers.some((l) => l.id === 30) ||
      (ref === "preset:gameboy camera" && s === fixtures.at(-1))
    )
      assert.deepEqual(next, old, ref);
    assert.deepEqual(next, render(s, saved).data, ref);
    return { old: sha(old), next: sha(next), changed: sha(old) !== sha(next) };
  });
  rows.push({
    ref,
    graph: sha(prev),
    fresh: sha(fresh),
    dither: proposed.layers[0].layers
      .filter((l) => l.id === 30)
      .map((l) => [l.slot, l.enabled, l.operatorVersion]),
    rgba,
  });
}
assert.equal(rows.length, 20);
assert.equal(rows.flatMap((r) => r.dither).length, 17);
assert.equal(
  rows.flatMap((r) => r.dither).filter((t) => t[2] === 5).length,
  17,
);
console.log(
  rows.length,
  rows.filter((r) => !r.rgba.some((s) => s.changed)).map((r) => r.ref),
  rows.flatMap((r) => r.dither).filter((t) => t[2] === 5).length,
  rows.flatMap((r) => r.rgba).filter((s) => s.changed).length,
);
fs.writeFileSync(
  ".private/cap117/consumers.json",
  JSON.stringify(
    { head, fixtures: fixtures.map((s) => sha(s.data)), rows },
    null,
    2,
  ),
);
