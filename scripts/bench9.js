// Time the same saved graph in both revisions before testing the new factory.
import { createCanvas, loadImage } from "@napi-rs/canvas";
import { sha } from "./lock.js";
import fs from "node:fs";
import os from "node:os";
import assert from "node:assert/strict";
globalThis.OffscreenCanvas = createCanvas;
const before = {},
  after = {};
for (const [e, path] of [
  [before, "../.private/v9/old/app/src/"],
  [after, "../app/src/"],
])
  for (const id of ["graph", "render", "recipes", "accelerate"])
    Object.assign(e, await import(path + id + ".js"));
const c = createCanvas(512, 512).getContext("2d");
c.drawImage(await loadImage("samples/portrait7.png"), 0, 0, 512, 512);
const src = c.getImageData(0, 0, 512, 512),
  rows = [];
const run = (e, graph, cache, profile) => {
  let start = performance.now();
  const d = e.render(src, graph, null, {}, null, { cache, profile }).data;
  return { ms: performance.now() - start, rgba: sha(d) };
};
for (const ref of [
  "preset:riso print",
  "preset:faded copy",
  "preset:echo",
  "preset:gameboy camera",
]) {
  const legacy = before.resolveFactory(ref).graph;
  const current = after.resolveFactory(ref).graph;
  const opened = after.unpack(before.pack(legacy)).g;
  const timing = [];
  for (const [label, e, g] of [
    ["v8", before, legacy],
    ["reopen", after, opened],
    ["factory", after, current],
  ]) {
    const times = [];
    for (let i = 0; i < 6; i++) {
      const r = run(e, g);
      if (i) assert.equal(r.rgba, times[0].rgba);
      times.push(r);
    }
    const cache = new e.PrefixCache(512 * 512 * 4 * 2);
    const cold = run(e, g, cache),
      hit = run(e, g, cache);
    assert.equal(hit.rgba, times[0].rgba);
    const edit = structuredClone(g);
    edit.layers[0].layers.at(-1).opacity = 0.71;
    const profile = [];
    const changed = run(e, edit, cache, profile);
    assert.equal(changed.rgba, run(e, edit).rgba);
    const median = times
      .slice(1)
      .map((t) => t.ms)
      .sort((a, b) => a - b)[2];
    const rec = {
      label,
      graph: sha(JSON.stringify(g)),
      times,
      cold,
      hit,
      median,
      changed,
      profile,
    };
    console.log(
      ref,
      label,
      ...[times[0].ms, median, hit.ms, changed.ms].map((v) => v.toFixed(1)),
    );
    timing.push(rec);
  }
  assert.equal(timing[0].times[0].rgba, timing[1].times[0].rgba);
  assert.equal(timing[0].changed.rgba, timing[1].changed.rgba);
  rows.push({ ref, timing });
}
fs.writeFileSync(
  "qa/v9/perf.json",
  JSON.stringify(
    {
      cpu: os.cpus()[0].model,
      node: process.version,
      source: "portrait7",
      size: 512,
      rgba: sha(src.data),
      rows,
    },
    null,
    2,
  ),
);
