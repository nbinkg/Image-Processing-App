// Differential only. Compare the same font backend on this machine.
import { inputs, fixture, sha } from "./operators/contract.js";
import { catalog } from "../app/src/recipes.js";
import { graph, unpack, pack } from "../app/src/graph.js";
import { render } from "../app/src/render.js";
import { write } from "../scripts/capture/store.js";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import assert from "node:assert/strict";
import originals from "../app/src/originals.json" with { type: "json" };
const head = "1b4d5b25ed1e6ded86ed83a7cfe026b9474c88c6",
  root = ".private/cap118/head/";
for (const entry of execFileSync("git", ["ls-tree", "-r", head, "app/src"], {
  encoding: "utf8",
})
  .trim()
  .split("\n")) {
  const [info, file] = entry.split("\t");
  const hash = execFileSync("git", ["hash-object", root + file], {
    encoding: "utf8",
  }).trim();
  assert.equal(hash, info.split(" ")[2], file);
}
const { render: before } = await import("../" + root + "app/src/render.js");
const { catalog: prior } = await import("../" + root + "app/src/recipes.js");
const old = (
  await import("../" + root + "app/src/originals.json", {
    with: { type: "json" },
  })
).default;
const ids = process.argv.slice(3).map(Number),
  rows = [];
const fixtures = [...inputs, fixture(96, 81, 1), fixture(113, 85, 2)];
for (const { node, ref } of [
  ...prior,
  { node: old.port["preset:teal and peach"], ref: "teal:original" },
]) {
  if (
    !node.layers.some((l) => ids.includes(l.id)) &&
    !/bridgland|teal|echo/.test(ref)
  )
    continue;
  const g = graph([node]);
  const load = unpack(
    JSON.parse(JSON.stringify(pack(g, { name: "fixture.png" }))),
  ).g;
  const current = graph([
    catalog.find((p) => p.ref === ref)?.node ??
      originals.port["preset:teal and peach"],
  ]);
  const row = { ref, old: sha(g), fresh: sha(current), states: [] };
  for (const src of fixtures) {
    const a = sha(before(src, g).data),
      saved = sha(render(src, load).data),
      fresh = sha(render(src, current).data);
    row.states.push({ input: sha(src.data), a, saved, fresh });
  }
  rows.push(row);
}
write(process.argv[2] + "consumers.json", { head, ids, rows });
const failures = rows
  .filter((x) => x.states.some((z) => z.a !== z.saved || z.a !== z.fresh))
  .map((x) => x.ref);
console.log(
  "Consumer graphs",
  rows.length,
  "fixtures",
  fixtures.length,
  "review",
  failures,
);
assert.deepEqual(failures, []);
