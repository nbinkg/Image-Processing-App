import "./capture/preload.js";
import { PrefixCache } from "../app/src/accelerate.js";
import fs from "node:fs";
import assert from "node:assert/strict";
import { createCanvas } from "@napi-rs/canvas";
import { decode, encode } from "fast-png";
import { recipes } from "../app/src/recipes.js";
import { graph } from "../app/src/graph.js";
import { render } from "../app/src/render.js";
import { compare } from "./measure.js";
import { lock } from "./lock.js";
import { hash, identity, report, artifact } from "./case.js";
import { privateChart } from "./inputs.js";
globalThis.OffscreenCanvas = createCanvas;
const { frozenAt, ...expected } = JSON.parse(
  fs.readFileSync("qa/v101/lock.json"),
);
assert.deepEqual(lock, expected);
const root = "../.private/v101/old/app/src/";
let old = null;
if (fs.existsSync(".private/v101/old/app/src/render.js"))
  old = Object.assign(
    {},
    ...(await Promise.all(
      ["recipes", "graph", "render"].map((f) => import(root + f + ".js")),
    )),
  );
let set = new Set(
  [
    "riso print",
    "teal and peach",
    "emulsion lift",
    "polaroid 600",
    "faded copy",
    "bad signal",
    "smudged scan",
    "neon split",
    "receipt",
    "receipt scans",
    "shift",
    "abstract comics",
    "echo",
    "polaroid transfer",
    "chromatic light streaks",
    "abstract frames",
    "dry brush",
  ].map((s) => "preset:" + s),
);
const rows = [];
for (const file of [
  "samples/tidal4.png",
  "samples/arc5.png",
  "samples/kite6.png",
  "samples/orbital.png",
  privateChart,
]) {
  if (!fs.existsSync(file)) continue;
  const bytes = fs.readFileSync(file),
    input = hash(bytes),
    raw = decode(bytes),
    src = { ...raw, data: new Uint8ClampedArray(raw.data) },
    { width, height } = src;
  for (const { node, ref } of recipes.filter((r) => set.has(r.ref))) {
    const g = graph([node]),
      meta = identity(ref, input, g, width, height),
      baseline = render(src, g),
      again = render(src, structuredClone(g));
    const b = hash(baseline.data);
    assert.equal(hash(again.data), b);
    const oldNode = old?.recipes.find((r) => r.ref === ref).node;
    const cache = new PrefixCache(),
      previousCache = new PrefixCache();
    let prefix = [],
      firstDelta = null;
    for (let j = 0; j < node.layers.length; j++) {
      let top = node.layers[j],
        partial = graph(node.layers.slice(0, j + 1)),
        step = render(src, partial, null, {}, null, { cache });
      const withOff = structuredClone(partial);
      withOff.layers[j].enabled = !top.enabled;
      const altered = render(src, withOff, null, {}, null, { cache }),
        restored = render(src, partial);
      assert.equal(hash(step.data), hash(restored.data));
      let roi = { changed: 0, unchanged: 0, box: [width, height, -1, -1] };
      for (let i = 0; i < step.data.length; i += 4) {
        let x = (i / 4) % width,
          y = Math.floor(i / 4 / width);
        if (
          step.data[i] === altered.data[i] &&
          step.data[i + 1] === altered.data[i + 1] &&
          step.data[i + 2] === altered.data[i + 2] &&
          step.data[i + 3] === altered.data[i + 3]
        ) {
          roi.unchanged++;
          continue;
        }
        roi.changed++;
        let a = roi.box;
        a[0] = Math.min(x, a[0]);
        a[1] = Math.min(y, a[1]);
        a[2] = Math.max(x + 1, a[2]);
        a[3] = Math.max(y + 1, a[3]);
      }
      if (!roi.changed) roi.box = null;
      const previous =
        old &&
        old.render(
          src,
          old.graph(oldNode.layers.slice(0, j + 1)),
          null,
          {},
          null,
          { cache: previousCache },
        );
      const sameV8 = previous ? hash(previous.data) === hash(step.data) : null;
      if (firstDelta === null && sameV8 === false) firstDelta = j + 1;
      prefix.push({
        render: j + 1,
        effect: top.name,
        enabled: top.enabled,
        state: hash(JSON.stringify(partial)),
        hash: hash(step.data),
        roi,
        sameV8,
      });
    }
    let v8 = null;
    if (old) {
      const previous = old.render(src, old.graph([oldNode]));
      const diff = new Uint8Array(width * height * 4);
      const m = compare(previous, baseline, ref, undefined, false, { diff });
      v8 = {
        firstDelta,
        changed: m.pixels,
        features: m.features,
        dark: [m.native.black, m.local.black],
        runs: [m.native.runs, m.local.runs],
      };
      artifact(meta, "v8diff", encode({ width, height, data: diff }));
    }
    for (const [repeat, image] of [
      [1, baseline],
      [2, again],
    ]) {
      const key = identity(ref, input, g, width, height, { repeat });
      const png = encode(image);
      assert.equal(hash(decode(png).data), b);
      artifact(key, "local", png);
      rows.push({
        ...key,
        fixture: file.split("/").at(-1),
        hash: b,
        prefix: repeat === 1 ? prefix : undefined,
        v8: repeat === 1 ? v8 : undefined,
        status: "LOCAL_PASS",
        native: "BLOCKED_REFERENCE",
      });
    }
    console.log(file, ref, firstDelta);
  }
}
assert.equal(new Set(rows.map((x) => x.key)).size, rows.length);
report("outcome.json", rows);
