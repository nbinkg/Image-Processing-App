// CAP131 checkout in .private/cap132/head, same process and font backend.
import assert from "node:assert/strict";
import fs from "node:fs";
import { execFileSync } from "node:child_process";
import { inputs, fixture, sha, reopen } from "./operators/contract.js";
import { catalog } from "../app/src/recipes.js";
import { graph, operatorFlags } from "../app/src/graph.js";
import original from "../app/src/originals.json" with { type: "json" };
import { render } from "../app/src/render.js";
import { decodeStock } from "../scripts/capture/stock121.js";
import { decodeMix } from "../scripts/capture/mixStock.js";
import "../scripts/capture/preload.js";
const bloomOnly = process.argv.includes("--bloom133");
const dir = bloomOnly ? ".private/cap133/" : ".private/cap132/",
  head = bloomOnly
    ? "7a4eb08c03fd4de0f67949d0e2a0a463c2d6cf98"
    : "23e4a28d2d6bff6f516708526b2caae9c35a26ea",
  root = dir + "head/";
for (const entry of execFileSync("git", ["ls-tree", "-r", head, "app/src"], {
  encoding: "utf8",
})
  .trim()
  .split("\n")) {
  const [info, path] = entry.split("\t");
  assert.equal(
    execFileSync("git", ["hash-object", root + path], {
      encoding: "utf8",
    }).trim(),
    info.split(" ")[2],
    path,
  );
}
const from = (name) => import("../" + root + "app/src/" + name + ".js");
const { catalog: prior } = await from("recipes"),
  { render: old } = await from("render");
const active = (r, id) => r.node.layers.some((l) => l.enabled && l.id === id);
const wave = catalog.filter((r) => active(r, 11) || active(r, 24));
assert.deepEqual(
  [
    wave.filter((r) => active(r, 24)).length,
    wave.filter((r) => active(r, 11)).length,
    wave.filter((r) => active(r, 24) && active(r, 11)).length,
    wave.length,
  ],
  [15, 19, 6, 28],
);
const rows = bloomOnly
  ? prior.filter((r) => active(r, 24))
  : [
      ...prior.filter(
        (r) =>
          wave.some((s) => s.ref === r.ref) ||
          r.node.layers.some((l) => [44, 65, 75].includes(l.id)) ||
          /teal|echo|bridgland/.test(r.ref),
      ),
      { ref: "teal:original", node: original.port["preset:teal and peach"] },
    ];
if (bloomOnly) assert.equal(rows.length, 15);
const nodes = rows.map((r) => r.node);
await (await from("mixStock")).prepareMix(decodeMix);
await (await from("risoStock")).prepareRiso(nodes, decodeStock);
await (await from("paperStock")).preparePaper(nodes, decodeStock);
let results = [];
const sources = [...inputs, fixture(96, 81, 2)];
for (const { ref, node } of rows) {
  const current = catalog.find((r) => r.ref === ref)?.node ?? node;
  const changed = current.layers
    .filter((l, i) => sha(l) !== sha(node.layers[i]))
    .map((l) => l.slot);
  if (!wave.some((r) => r.ref === ref)) assert.deepEqual(current, node, ref);
  if (bloomOnly) {
    if (ref === "preset:msx ascii")
      assert.deepEqual(changed, ["s0624d9e0716d"]);
    else assert.deepEqual(current, node, ref);
  }
  const saved = graph([node]),
    fresh = graph([current]);
  const opened = reopen(saved),
    loaded = reopen(fresh);
  assert.deepEqual(opened, saved);
  assert.deepEqual(loaded, fresh);
  let cases = sources.map((img) => {
    const a = sha(old(img, saved).data);
    assert.equal(sha(render(img, opened).data), a, ref);
    const b = sha(render(img, fresh).data);
    assert.equal(sha(render(img, loaded).data), b, ref);
    if (
      !changed.length ||
      (ref === "preset:msx ascii" &&
        !current.layers.some((l) => l.params?.ToneIndex === 7))
    )
      assert.equal(a, b, ref);
    return { old: a, fresh: b };
  });
  results.push({
    ref,
    changed,
    cases,
    active: current.layers
      .filter((l) => l.enabled && [11, 24].includes(l.id))
      .map((l) => ({
        id: l.id,
        slot: l.slot,
        revision: l.operatorVersion,
        flags: operatorFlags(l),
      })),
  });
}
fs.writeFileSync(
  dir + "regression.json",
  JSON.stringify(
    { head, sources: sources.map((s) => sha(s.data)), results },
    null,
    2,
  ),
);
console.log(
  rows.length,
  "graphs x",
  sources.length,
  "fixtures.",
  results.filter((r) => r.cases.some((c) => c.fresh !== c.old)).length,
  "changed fresh outputs",
);
