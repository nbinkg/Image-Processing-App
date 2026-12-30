// git archive 8b3a00e app/src | tar -x -C .private/cap184
import fs from "node:fs";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { catalog } from "../../app/src/recipes.js";
import { render } from "../../app/src/render.js";
import { graph } from "../../app/src/graph.js";
import { pilot } from "../../app/src/pilot.js";
import { fixture, reopen, sha } from "../../tests/operators/contract.js";
import { decodeStock } from "../../scripts/capture/stock121.js";
import { decodeMix } from "../../scripts/capture/mixStock.js";
import "../../scripts/capture/preload.js";
const prior = (m) => import("../../.private/cap184/app/src/" + m + ".js");
const base = "8b3a00eeb1f9a6d36c627f595ee0f4af9cb72031";
const dir = ".private/cap184/";
for (const f of fs
  .readdirSync(dir + "app/src")
  .filter((f) => /\.(js|json)$/.test(f))) {
  const file = "app/src/" + f;
  assert.equal(
    sha(fs.readFileSync(dir + file)),
    sha(execFileSync("git", ["show", base + ":" + file], { maxBuffer: 8e6 })),
    f,
  );
}
const { render: before } = await prior("render");
const { catalog: old } = await prior("recipes");
assert.deepEqual(catalog, old);
const stocks = old.flatMap((r) =>
  r.node.layers.filter((l) => l.enabled && [44, 65, 75].includes(l.id)),
);
assert.equal(stocks.length, 89);
for (const line of fs
  .readFileSync("qa/v101/assets173.csv", "utf8")
  .trim()
  .split("\n")
  .slice(1)) {
  const [id, slot, , , , rev, , , , hash] = line.split(","),
    l = stocks.find((x) => x.slot === slot);
  assert.deepEqual(
    [l.id, l.operatorVersion, l.params.Scan],
    [+id, +rev, "stock:sha256:" + hash],
    slot,
  );
}
const remaining = process.argv.includes("--remaining");
const solo = remaining || process.argv.includes("--textures");
const executor = pilot("cpu184"),
  src = fixture(53, 37, 2);
const scoped = process.argv.includes("--delta");
const rows = solo
  ? stocks
      .filter(
        (l) =>
          !remaining || l.id === 65 || (l.id === 75 && l.operatorVersion === 9),
      )
      .map((node) => ({ ref: node.slot, node }))
  : [
      ...old.filter(
        (r) =>
          !scoped ||
          r.node.layers.some(
            (l) =>
              l.enabled && [0, 1, 23, 25, 64, 67, 68, 69, 70].includes(l.id),
          ),
      ),
      {
        ref: "teal:original",
        node: JSON.parse(fs.readFileSync(dir + "app/src/originals.json")).port[
          "preset:teal and peach"
        ],
      },
    ].filter((r) => !scoped || r.ref !== "teal:original");
const nodes = rows.map((r) => r.node);
await (await prior("mixStock")).prepareMix(decodeMix);
await (await prior("paperStock")).preparePaper(nodes, decodeStock);
await (await prior("risoStock")).prepareRiso(nodes, decodeStock);
const results = [],
  start = performance.now(),
  failures = [];
for (const { ref, node } of rows) {
  const g = graph([node]),
    saved = reopen(g),
    profile = [],
    a = {},
    b = {};
  assert.deepEqual(g, saved);
  const refPixels = before(src, g, null, {}, null, { palettes: a }).data;
  const actual = render(src, saved, null, {}, null, {
    executor,
    profile,
    palettes: b,
  }).data;
  const diff = actual.findIndex((v, i) => v !== refPixels[i]);
  const entry = {
    ref,
    rgba: sha(actual),
    paths: profile.map((x) => [x.backend, x.id, x.stage ?? x.variant ?? null]),
  };
  if (diff >= 0 || profile.some((x) => x.backend === "fallback")) {
    console.error(
      "diff",
      ref,
      diff,
      actual[diff],
      refPixels[diff],
      JSON.stringify(entry.paths),
    );
    failures.push(ref);
  }
  assert.deepEqual(b, a, ref);
  results.push(entry);
}
const log = {
  base,
  ms: performance.now() - start,
  stocks: stocks.length,
  input: sha(src.data),
  failures,
  results,
};
fs.writeFileSync(
  dir +
    (remaining ? "remaining" : solo ? "stock" : scoped ? "delta" : "consumer") +
    ".json",
  JSON.stringify(log),
);
console.log("graphs", rows.length, "ms", log.ms, "failures", failures.length);
assert.equal(failures.length, 0);
