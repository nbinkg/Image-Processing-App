import {
  root as resultsRoot,
  scratch,
  identity,
  artifact,
  hash,
} from "../scripts/case.js";
fs.mkdirSync(resultsRoot, { recursive: true });
import { createCanvas, loadImage } from "@napi-rs/canvas";
import { render } from "../app/src/render.js";
import { graph } from "../app/src/graph.js";
import { recipes } from "../app/src/recipes.js";
import { encode, decode } from "fast-png";
import { sha } from "./lock.js";
import fs from "node:fs";
import os from "node:os";
import assert from "node:assert/strict";
const img = await loadImage("app/public/Fluxform.png");
const rows = [];
for (let [width, height] of [
  [1920, 1080],
  [3840, 2160],
]) {
  let c = createCanvas(width, height).getContext("2d");
  c.drawImage(img, 0, 0, width, height);
  let src = c.getImageData(0, 0, width, height);
  for (let r of [recipes[0], recipes[4]]) {
    let t = performance.now(),
      out = render(src, graph([r.node])),
      ms = performance.now() - t;
    t = performance.now();
    let bytes = encode(out),
      pngMs = performance.now() - t;
    let hash = sha(out.data);
    assert.equal(sha(decode(bytes).data), hash);
    rows.push({
      width,
      height,
      name: r.name,
      ms,
      pngMs,
      hash,
      bytes: bytes.length,
      peakRSSKiB: process.resourceUsage().maxRSS,
    });
    console.log(rows.at(-1));
  }
}
fs.writeFileSync(
  resultsRoot + "bench.json",
  JSON.stringify(
    { cpu: os.cpus()[0].model, node: process.version, rows },
    null,
    2,
  ),
);
