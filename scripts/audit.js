import "./capture/preload.js";
import {
  root as resultsRoot,
  scratch,
  identity,
  artifact,
  hash,
} from "../scripts/case.js";
fs.mkdirSync(resultsRoot, { recursive: true });
import { createCanvas } from "@napi-rs/canvas";
import { decode, encode } from "fast-png";
import fs from "node:fs";
import assert from "node:assert/strict";
import { lock, sha } from "./lock.js";
import { specs } from "../app/src/spec.js";
import { layer, graph, pack, unpack } from "../app/src/graph.js";
import { render } from "../app/src/render.js";
import { catalog as recipes } from "../app/src/recipes.js";
globalThis.OffscreenCanvas = createCanvas;
let { frozenAt, ...expected } = JSON.parse(fs.readFileSync("qa/v101/lock.json"));
assert.deepEqual(lock, expected, "Renderer changed after holdout freeze");
const dir = "effect-still-codex-handoff-v2-qa/";
if (!fs.existsSync(dir + "reference-manifest.json")) {
  console.log("BLOCKED_REFERENCE · private chart and poster unavailable");
  process.exit(0);
}
let manifest = JSON.parse(fs.readFileSync(dir + "reference-manifest.json"));
for (let [file, rec] of Object.entries({
  ...manifest.records,
  ...manifest.documentation,
}))
  assert.equal(sha(fs.readFileSync(dir + file)), rec.sha256, file);
let fixtures = ["calibration", "poster-holdout"].map((k) =>
  decode(fs.readFileSync(dir + "inputs/effect-" + k + "-v1.png")),
);
let rows = [];
fs.mkdirSync(scratch, { recursive: true });
const same = (x, y) => Buffer.compare(Buffer.from(x), Buffer.from(y)) === 0;
const started = new Date().toISOString();
for (let r of [...recipes, ...specs]) {
  let isPreset = !!r.node,
    node = r.node || layer(r.id),
    g = graph([node]),
    row = { ref: r.ref, name: r.name };
  let old;
  for (let [index, src] of fixtures.entries()) {
    let start = performance.now(),
      out = render(src, g),
      ms = performance.now() - start;
    if (index === 0) old = out;
    let file = encode(out),
      png = decode(file);
    assert.equal(src.width, png.width);
    assert.equal(src.height, png.height);
    assert.ok(same(out.data, png.data));
    let changed = 0,
      transparent = 0,
      min = 255,
      max = 0;
    for (let i = 0; i < out.data.length; i += 4) {
      if (out.data[i + 3] < 255) transparent++;
      if (
        out.data[i] !== src.data[i] ||
        out.data[i + 1] !== src.data[i + 1] ||
        out.data[i + 2] !== src.data[i + 2] ||
        out.data[i + 3] !== src.data[i + 3]
      )
        changed++;
      let y =
        out.data[i] * 0.213 + out.data[i + 1] * 0.715 + out.data[i + 2] * 0.072;
      min = Math.min(min, y);
      max = Math.max(max, y);
    }
    if (!changed || max - min < 2)
      console.log("inspect", index, r.name, changed, min, max);
    if (r.id === 37) assert.equal(changed, 0);
    if (isPreset && [1, 5].includes(r.number) && index === 1)
      artifact(
        identity(
          r.ref,
          sha(fs.readFileSync(dir + "inputs/effect-poster-holdout-v1.png")),
          g,
          src.width,
          src.height,
        ),
        "holdout",
        file,
      );
    row[index ? "poster" : "chart"] = {
      sha256: sha(png.data),
      ms,
      changed,
      transparent,
      min,
      max,
      rgbaDelta: 0,
    };
  }
  let restored = unpack(JSON.parse(JSON.stringify(pack(g)))).g;
  assert.ok(same(render(fixtures[0], restored).data, old.data), r.name);
  row.repeatDelta = 0;
  rows.push(row);
  if (rows.length % 25 === 0) console.log(rows.length);
}
assert.equal(rows.length, 221);
fs.writeFileSync(
  resultsRoot + "renders.json",
  JSON.stringify(
    {
      frozenAt,
      started,
      finished: new Date().toISOString(),
      node: process.version,
      platform: process.platform,
      arch: process.arch,
      rows,
    },
    null,
    2,
  ),
);
console.log("PASS full-size PNG and A/B/A restoration", rows.length);
