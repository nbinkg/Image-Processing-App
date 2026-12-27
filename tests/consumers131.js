// Compare only CAP131 dependencies and the four locked looks to the
// archived CAP130 renderer on the same hardware and font backend.
import fs from "node:fs";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { inputs, fixture, sha, reopen } from "./operators/contract.js";
import { catalog } from "../app/src/recipes.js";
import original from "../app/src/originals.json" with { type: "json" };
import { graph } from "../app/src/graph.js";
import { render } from "../app/src/render.js";
import { decodeStock } from "../scripts/capture/stock121.js";
import { decodeMix } from "../scripts/capture/mixStock.js";
import "../scripts/capture/preload.js";
const head = "d0ea2375adfaf7630e921ba532f4bb0a61e1306e",
  dir = ".private/cap131/",
  root = dir + "head/";
for (const entry of execFileSync("git", ["ls-tree", "-r", head, "app/src"], {
  encoding: "utf8",
})
  .trim()
  .split("\n")) {
  const [info, file] = entry.split("\t");
  assert.equal(
    execFileSync("git", ["hash-object", root + file], {
      encoding: "utf8",
    }).trim(),
    info.split(" ")[2],
    file,
  );
}
const from = async (name) => import("../" + root + "app/src/" + name + ".js");
const { catalog: older } = await from("recipes"),
  { render: before } = await from("render");
const affected = (list) => [
  ...list.filter(
    (r) =>
      r.node.layers.some((l) => [44, 65, 75].includes(l.id)) ||
      /bridgland|teal|echo/.test(r.ref),
  ),
  { ref: "teal:original", node: original.port["preset:teal and peach"] },
];
const rows = affected(older),
  current = affected(catalog);
assert.deepEqual(
  rows.map((r) => r.node),
  current.map((r) => r.node),
);
const fixtures = [...inputs, fixture(96, 81, 1)],
  results = [];
const nodes = rows.map((r) => r.node);
await (await from("mixStock")).prepareMix(decodeMix);
await (await from("risoStock")).prepareRiso(nodes, decodeStock);
await (await from("paperStock")).preparePaper(nodes, decodeStock);
for (const { ref, node } of rows) {
  const g = graph([node]),
    old = reopen(g);
  const rgba = fixtures.map((src) => {
    const expected = sha(before(src, g).data);
    assert.equal(sha(render(src, old).data), expected, ref);
    return expected;
  });
  results.push({ ref, rgba });
}
const slots = [44, 65, 75].map(
  (id) => nodes.flatMap((n) => n.layers).filter((l) => l.id === id).length,
);
assert.deepEqual(slots, [15, 14, 66]);
fs.writeFileSync(
  dir + "regression.json",
  JSON.stringify(
    { head, slots, fixtures: fixtures.map((f) => sha(f.data)), results },
    null,
    2,
  ),
);
console.log("CAP130 RGBA", results.length, fixtures.length, slots);
