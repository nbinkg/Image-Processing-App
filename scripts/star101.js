import { performance } from "node:perf_hooks";
import fs from "node:fs";
import { decode } from "fast-png";
import { createCanvas } from "@napi-rs/canvas";
import { binding, atomic } from "./evidence101.js";
import { graph, layer, unpack } from "../app/src/graph.js";
import { render } from "../app/src/render.js";
import { PrefixCache } from "../app/src/accelerate.js";
import { hash } from "./case.js";
import assert from "node:assert/strict";
globalThis.OffscreenCanvas = createCanvas;
const old = {};
for (const f of ["recipes", "render", "graph"])
  Object.assign(old, await import("../.private/v101/old/app/src/" + f + ".js"));
const results = {
  binding: binding(),
  node: process.version,
  consumers: [],
  times: [],
  cases: 0,
};
const src = decode(fs.readFileSync("samples/hold10.png"));
for (const r of old.recipes.filter((r) =>
  r.node.layers.some((l) => l.id === 23),
)) {
  const g = old.graph([r.node]),
    a = old.render(src, g),
    b = render(src, unpack(old.pack(g)).g);
  assert.equal(hash(a.data), hash(b.data));
  results.consumers.push({ ref: r.ref, rgba: hash(a.data) });
}
assert.equal(results.consumers.length, 8);
for (const Rays of [1, 6, 12])
  for (const SampleDensity of [2, 8, 60])
    for (const Colorize of [false, true])
      for (const Angle of [-45, 30, 0]) {
        const params = {
          Rays,
          SampleDensity,
          Colorize,
          Angle,
          Intensity: 4.28,
          Threshold: 15,
          GradientShift: -0.27,
          Knee: 0.39,
          AlternateLength: 0.85,
        };
        assert.equal(
          hash(render(src, graph([layer(23, params)])).data),
          hash(old.render(src, old.graph([old.layer(23, params)])).data),
        );
        results.cases++;
      }
for (const [width, height] of [
  [512, 512],
  [1920, 1080],
  [3840, 2160],
]) {
  const image = {
    width,
    height,
    data: new Uint8ClampedArray(width * height * 4),
  };
  for (let i = 0, j = 0; i < width * height; i++, j += 4) {
    const v = (255 * (i % width)) / width;
    image.data[j] = v;
    image.data[j + 1] = v;
    image.data[j + 2] = (255 * (i / width)) / height;
    image.data[j + 3] = 255;
  }
  const g = old.graph([old.layer(23)]),
    converted = unpack(old.pack(g)).g;
  const sample = {
    width,
    height,
    source: hash(image.data),
    settings: g.layers[0].params,
  };
  for (const [label, fn, doc] of [
    ["before", old.render, g],
    ["after", render, converted],
  ]) {
    const t = performance.now(),
      ctx = { cache: new PrefixCache() },
      a = fn(image, doc, null, {}, null, ctx);
    const cold = performance.now() - t,
      warm = [];
    for (let j = 0; j < 10; j++) {
      const s = performance.now(),
        b = fn(image, doc, null, {}, null, ctx);
      warm.push(performance.now() - s);
      assert.equal(b.data, a.data);
    }
    sample[label] = {
      cold,
      warm,
      rgba: hash(a.data),
      processMaxRSSKiB: process.resourceUsage().maxRSS,
    };
  }
  assert.equal(sample.before.rgba, sample.after.rgba);
  results.times.push(sample);
  console.log(width, sample.before.cold, sample.after.cold);
}
if (process.argv.includes("--maximum")) {
  const width = 3840,
    height = 2160,
    src = {
      width,
      height,
      data: new Uint8ClampedArray(width * height * 4).fill(255),
    };
  const g = graph([layer(23, { Rays: 12, SampleDensity: 60 })]);
  let last = 0,
    calls = 0;
  const t = performance.now(),
    img = render(src, g, null, {}, null, {
      progress: (y) => {
        last = y;
        calls++;
      },
    });
  results.maximum = {
    width,
    height,
    rays: 12,
    density: 60,
    taps: width * height * 720,
    ms: performance.now() - t,
    rgba: hash(img.data),
    last,
    calls,
    processMaxRSSKiB: process.resourceUsage().maxRSS,
  };
  assert.equal(hash(img.data), hash(src.data));
  console.log(results.maximum);
}
atomic("qa/v101/star.json", results);
