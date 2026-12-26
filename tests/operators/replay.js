import "../../scripts/capture/preload.js";
// Optional local audit: git archive 8cd6e1b app/src | tar -xf - -C .private/op106/base
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { decode } from "fast-png";
import { fixture, inputs, sha } from "./contract.js";
import { catalog as oldCatalog } from "../../.private/op106/base/app/src/recipes.js";
import * as old from "../../.private/op106/base/app/src/graph.js";
import { render as baseline } from "../../.private/op106/base/app/src/render.js";
import { catalog } from "../../app/src/recipes.js";
import { graph, pack, unpack, layer } from "../../app/src/graph.js";
import { render } from "../../app/src/render.js";
import originals from "../../app/src/originals.json" with { type: "json" };
import { specs } from "../../app/src/spec.js";
import { execFileSync } from "node:child_process";
import lock from "../../qa/v101/operators/baseline.json" with { type: "json" };
const bytes = (path) =>
  execFileSync("git", ["show", lock.ref + ":" + path], {
    maxBuffer: 16 * 1024 * 1024,
  });
for (const name of execFileSync(
  "git",
  ["ls-tree", "--name-only", "-r", lock.ref, "app/src"],
  { encoding: "utf8" },
)
  .trim()
  .split("\n")) {
  assert.equal(
    sha(bytes(name)),
    sha(readFileSync(".private/op106/base/" + name)),
    name,
  );
}
const oldTeal = JSON.parse(bytes("app/src/originals.json")).port[
  "preset:teal and peach"
];
const changed = new Set(),
  fixtures = [...inputs, fixture(48, 35, 2)];
let runs = 0;
function compare(record, src, label) {
  const saved = JSON.stringify(record),
    before = old.unpack(record).g,
    now = unpack(JSON.parse(saved)).g;
  assert.equal(JSON.stringify(record), saved);
  assert.deepEqual(now, before, label);
  const expected = sha(baseline(src, before).data);
  for (const g of [
    now,
    unpack(JSON.parse(JSON.stringify(pack(now, record.source)))).g,
  ])
    assert.equal(sha(render(src, g).data), expected, label);
  runs++;
  return expected;
}
for (const src of fixtures) {
  for (const { ref, node } of [
    ...oldCatalog,
    { ref: "original", node: oldTeal },
  ]) {
    const expected = compare(
      old.pack(old.graph([node]), { name: "test.png" }),
      src,
      ref,
    );
    const fresh =
      ref === "original"
        ? originals.port["preset:teal and peach"]
        : catalog.find((q) => q.ref === ref).node;
    assert.equal(sha(render(src, graph([fresh])).data), expected, ref);
  }
  for (const [id, s] of specs.entries()) {
    const expected = compare(old.pack(old.graph([old.layer(id)])), src, s.name);
    if (sha(render(src, graph([layer(id)])).data) !== expected) changed.add(id);
  }
}
assert.deepEqual([...changed], [61, 76]);
for (const name of [
  "Echo-v2",
  "Echo-v3",
  "Echo-v4",
  "Echo-v5",
  "Echo-v6",
  "Teal-Original-v8",
]) {
  const doc = JSON.parse(readFileSync("samples/" + name + ".project.json"));
  const src = decode(Buffer.from(doc.source.data.split(",")[1], "base64"));
  compare(doc, src, name);
}
console.log({
  runs,
  changedFreshAdds: [...changed],
  fixtureHashes: fixtures.map((x) => sha(x.data)),
});
