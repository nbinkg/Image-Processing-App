import { createCanvas, loadImage } from "@napi-rs/canvas";
import { createHash } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
globalThis.OffscreenCanvas = createCanvas;
const phase = process.argv[2] || "before";
if (!["before", "after", "factory", "final"].includes(phase))
  throw Error("Unknown benchmark phase");
const old = "../.private/v8/v7/app/src/";
const { recipes } = await import(old + "recipes.js");
const v7 = await import(old + "graph.js");
const dir = phase === "before" ? old : "../app/src/";
const { render } = await import(dir + "render.js");
const { unpack, graph } = await import(dir + "graph.js");
const { PrefixCache } = await import(dir + "accelerate.js");
const factory =
  phase === "factory" ? (await import("../app/src/recipes.js")).recipes : null;
const source = await loadImage("samples/portrait7.png");
const sha = (d) => createHash("sha256").update(d).digest("hex");
const results = [];
for (const [width, height, count] of [
  [512, 512, 7],
  [1920, 1080, 3],
  [3840, 2160, 1],
]) {
  const c = createCanvas(width, height).getContext("2d");
  c.drawImage(source, 0, 0, width, height);
  const input = c.getImageData(0, 0, width, height);
  for (const ref of ["riso print", "faded copy"]) {
    const { node } = recipes.find((x) => x.ref === "preset:" + ref);
    const g = factory
      ? graph([
          structuredClone(factory.find((x) => x.ref === "preset:" + ref).node),
        ])
      : unpack(v7.pack(v7.graph([node]))).g;
    const times = [],
      stages = [];
    let output;
    for (let t = 0; t <= count; t++) {
      const profile = [],
        start = performance.now();
      const d = render(input, g, null, {}, null, { profile }).data;
      times.push(performance.now() - start);
      stages.push(profile);
      if (output && output !== sha(d)) throw Error("unstable");
      output = sha(d);
    }
    const cache = new PrefixCache(width * height * 4 * 2),
      profile = [];
    render(input, g, null, {}, null, { cache });
    g.layers[0].layers.at(-1).opacity = 0.71;
    const start = performance.now(),
      edit = render(input, g, null, {}, null, { cache, profile }).data;
    const ms = performance.now() - start;
    results.push({
      width,
      height,
      ref,
      input: sha(input.data),
      output,
      times,
      stages,
      edit: sha(edit),
      ms,
      profile,
      rssPeakKiB: process.resourceUsage().maxRSS,
    });
    console.log(width, ref, times, ms, profile.length);
    fs.writeFileSync(
      "qa/v8/" + phase + ".json",
      JSON.stringify(
        { cpu: os.cpus()[0].model, node: process.version, results },
        null,
        2,
      ),
    );
  }
}
