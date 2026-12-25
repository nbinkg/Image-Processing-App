// Local, one photo and a single offline worker. Measure worker round trips,
// excluding disk writes. A fresh graph between repeats avoids full-frame hits.
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { createCanvas, loadImage } from "@napi-rs/canvas";
import fs from "node:fs";
import { decode } from "fast-png";
import { file } from "./echo/fixtures.js";
import { sha } from "../scripts/capture/paper.js";
import { noisePlan } from "../scripts/capture/noise.js";
import { write } from "../scripts/capture/store.js";
const cap118 = process.argv.includes("--dither118");
const cap117 = cap118 || process.argv.includes("--dither117");
const cap116 = process.argv.includes("--dither116");
const dither = cap117 || cap116 || process.argv.includes("--dither115");
const cap113 = process.argv.includes("--cap113");
const cap114 = process.argv.includes("--cap114");
const dir = cap118
  ? ".private/cap118/after/"
  : cap117
    ? ".private/cap117/"
    : cap116
      ? ".private/cap116/"
      : dither
        ? ".private/cap115/"
        : cap114
          ? ".private/cap114/"
          : cap113
            ? ".private/cap113/"
            : ".private/cap112/";
fs.mkdirSync(dir, { recursive: true });
const path = file(0),
  src = fs.readFileSync(path);
assert.equal(
  sha(src),
  JSON.parse(fs.readFileSync(".private/echo105/after.json")).files[0],
);
const canvas = createCanvas(1536, 2048);
canvas.getContext("2d").drawImage(await loadImage(src), 0, 0, 1536, 2048);
const bytes = canvas.toBuffer("image/png"),
  browser = await chromium.launch({ channel: "chrome" });
const result = {
  input: sha(bytes),
  source: sha(src),
  build: sha(fs.readFileSync("Raster.html")),
  chrome: browser.version(),
  rows: [],
};
try {
  const page = await browser.newPage();
  await page.context().setOffline(true);
  await page.goto(new URL("../Raster.html", import.meta.url).href);
  await page.waitForFunction(
    () =>
      document.querySelector("#activity")?.hidden &&
      document.querySelector("#frame")?.dataset.resolution === "full",
  );
  const graph = noisePlan(512).cases[0].target.graph;
  if (dither) {
    const { layer } = await import("../app/src/graph.js");
    graph.layers[0] = layer(30);
  }
  if (cap114) {
    const { layer } = await import("../app/src/graph.js");
    graph.layers[0] = layer(76);
  }
  for (const v of cap118
    ? [5]
    : cap117
      ? [4, 5]
      : cap116
        ? ["Oblique", "Oblique 256", "Staggered dots", "Clustered print"]
        : dither
          ? [3, 4]
          : cap114
            ? [1, 4]
            : cap113
              ? [1, 2, 3, 4]
              : [1, 2, 3]) {
    const layer = graph.layers[0];
    if (cap116) {
      layer.operatorVersion = 4;
      Object.assign(layer.params, {
        Pattern: v,
        Palette: "Monochrome",
        Colors: 2,
        Scale: 1,
        Gamma: 1,
        Distance: "Perceptual",
        Strength: 2,
      });
      assert.equal(layer.operatorVersion, 4);
    } else {
      if (dither) layer.params.Pattern = v === 3 ? "Bayer" : "Random";
      if (v === 1) delete layer.operatorVersion;
      else layer.operatorVersion = v;
    }
    const timing = await page.evaluate(
      async ({ graph, source }) => {
        const job = new Worker(window.__RASTER_OFFLINE__.worker);
        const time = (msg) =>
          new Promise((resolve, reject) => {
            const timer = setTimeout(() => {
              reject(Error("deadline"));
            }, 30000);
            job.onerror = (e) => {
              clearTimeout(timer);
              reject(Error(e.message));
            };
            job.onmessage = ({ data }) => {
              clearTimeout(timer);
              if (data.error) reject(Error(data.error));
              else resolve({ ...data, ms: performance.now() - start });
            };
            const start = performance.now();
            job.postMessage(msg);
          });
        const samples = {
          draft: [],
          full: [],
          warm: [],
          encode: [],
          recompute: [],
        };
        const options = { format: "png" };
        try {
          const cold = await time({ graph, source });
          const { width, height } = cold.img;
          await time({ draft: true, graph });
          await time({ graph, options, full: cold.img });
          await time({ graph, options });
          const edited = structuredClone(graph);
          const control = graph.layers[0].id === 30 ? "Gamma" : "Amount";
          const amounts = [-3, -2, -1, 1, 2].map((offset) =>
            Number((graph.layers[0].params[control] + offset / 100).toFixed(2)),
          );
          let preview, exported, cached, draft;
          for (let i = 0; i < 5; i++) {
            edited.layers[0].params[control] = amounts[i];
            draft = await time({ graph: edited, draft: true });
            samples.draft.push(draft.ms);
            preview = await time({ graph: edited });
            const warm = await time({ graph: edited });
            for (const msg of [draft, preview])
              if (
                !msg.profile.some(
                  (r) =>
                    r.id === graph.layers[0].id &&
                    r.backend === "CPU" &&
                    !r.hit,
                )
              )
                throw Error("unexpected cache hit");
            if (!warm.profile.some((r) => r.hit))
              throw Error("expected preview hit");
            samples.full.push(preview.ms);
            samples.warm.push(warm.ms);
            // Always export the unchanged reference settings, not the last drag.
            preview = await time({ graph });
            cached = await time({ options, full: preview.img, graph });
            if (!cached.reused) throw Error("expected reuse");
            samples.encode.push(cached.ms);
            exported = await time({ graph, options });
            samples.recompute.push(exported.ms);
          }
          const hash = async (bitmap) =>
            Array.from(
              new Uint8Array(await crypto.subtle.digest("SHA-256", bitmap)),
              (v) => v.toString(16).padStart(2, "0"),
            ).join("");
          const asURL = (blob) =>
            new Promise((ok, fail) => {
              const r = new FileReader();
              r.onload = () => ok(r.result);
              r.onerror = fail;
              r.readAsDataURL(blob);
            });
          return {
            width,
            height,
            draft: [draft.img.width, draft.img.height],
            cold: cold.ms,
            samples,
            amounts,
            rgba: await hash(preview.img.data),
            coldRGBA: await hash(cold.img.data),
            cached: await asURL(cached.blob),
            exported: await asURL(exported.blob),
          };
        } finally {
          job.terminate();
        }
      },
      {
        graph,
        source: {
          name: "photo.png",
          data: "data:image/png;base64," + bytes.toString("base64"),
        },
      },
    );
    assert.equal(timing.coldRGBA, timing.rgba);
    for (const key of ["cached", "exported"]) {
      const img = decode(Buffer.from(timing[key].split(",")[1], "base64"));
      assert.deepEqual([img.width, img.height], [1536, 2048]);
      assert.equal(sha(img.data), timing.rgba);
      delete timing[key];
    }
    const medians = Object.fromEntries(
      Object.entries(timing.samples).map(([k, values]) => [
        k,
        Number(values.toSorted((a, b) => a - b)[2].toFixed(1)),
      ]),
    );
    result.rows.push({ v, graph: structuredClone(graph), ...timing, medians });
    console.log(v, timing.cold, timing.draft, medians);
    write(dir + "perf.json", result);
  }
} finally {
  await browser.close();
}
