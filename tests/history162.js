// Verify the factory7 Portrait7 observation, and distinguish old project
// compatibility from intentionally different, freshly resolved graphs.
import "../scripts/capture/preload.js";
import fs from "node:fs";
import assert from "node:assert/strict";
import { createCanvas } from "@napi-rs/canvas";
import { read } from "./echo/fixtures.js";
import { sha, digest } from "../scripts/capture/paper.js";
import { graph, unpack, pack } from "../app/src/graph.js";
import { recipes } from "../app/src/recipes.js";
import { render } from "../app/src/render.js";
import * as legacy from "../.private/v101/old/app/src/graph.js";
import { recipes as archive } from "../.private/v101/old/app/src/recipes.js";
import { render as prior } from "../.private/v101/old/app/src/render.js";
const start = performance.now(),
  dir = ".private/cap162/";
globalThis.OffscreenCanvas = createCanvas;
const source = read("samples/portrait7.png");
const file = fs.readFileSync("qa/v101/runs/ci-cap161/factory.json");
const { input, checks } = JSON.parse(file);
assert.equal(sha(fs.readFileSync("samples/portrait7.png")), input);
const rows = [];
for (const { ref, node } of recipes) {
  const old = archive.find((p) => p.ref === ref).node;
  const before = legacy.graph([old]),
    fresh = graph([node]);
  const doc = JSON.stringify(legacy.pack(before, { name: "portrait7.png" }));
  const saved = unpack(JSON.parse(doc)).g;
  const a = prior(source, before),
    b = render(source, fresh),
    c = render(source, saved);
  const r = checks.find((c) => c.id === ref);
  const delta = [];
  for (let i = 0; i < Math.max(old.layers.length, node.layers.length); i++) {
    const x = old.layers[i],
      y = node.layers[i];
    if (digest(x ?? null) === digest(y ?? null)) continue;
    delta.push({
      index: i,
      from: [x?.id, x?.operatorVersion ?? "unmarked"],
      to: [y?.id, y?.operatorVersion ?? "unmarked"],
      fields: [
        ...new Set([...Object.keys(x ?? {}), ...Object.keys(y ?? {})]),
      ].filter((k) => JSON.stringify(x?.[k]) !== JSON.stringify(y?.[k])),
    });
  }
  const actual = [a, b, c].map((x) => sha(x.data));
  const expected = [r.prior.sha, r.current.sha, r.prior.sha];
  rows.push({
    ref,
    before: digest(before),
    fresh: digest(fresh),
    project: sha(doc),
    reopened: digest(saved),
    legacyRGBA: actual[0],
    currentRGBA: actual[1],
    savedRGBA: actual[2],
    delta,
    changed: r.current.changed,
    mismatch: actual.map((h, i) => h !== expected[i]),
  });
}
const result = {
  input,
  decoded: sha(source.data),
  factory: sha(file),
  rows,
  elapsed: performance.now() - start,
};
fs.writeFileSync(dir + "history.json", JSON.stringify(result));
console.log(
  result.elapsed,
  rows.length,
  rows.filter((x) => x.changed).length,
  rows.filter((r) => r.mismatch.some(Boolean)).map((x) => [x.ref, x.mismatch]),
);
assert.equal(rows.length, 143);
assert(!rows.some((r) => r.mismatch.some(Boolean)));
