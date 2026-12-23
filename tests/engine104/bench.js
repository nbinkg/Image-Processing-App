import { build } from "vite";
import { chromium } from "playwright";
import { encode } from "fast-png";
import { execFileSync } from "node:child_process";
import { resolve } from "node:path";
import os from "node:os";
import fs from "node:fs";
import assert from "node:assert/strict";
import { graph, layer } from "../../app/src/graph.js";
import { catalog } from "../../app/src/recipes.js";
import { sha } from "../../scripts/lock.js";
const dir = ".private/r104/",
  tag = process.argv[2] || "before",
  old = tag === "before";
const root = resolve(old ? dir + "old/app/src" : "app/src");
// Time only the full wrapper pass, including its destination allocation.
const bundle = await build({
  configFile: false,
  logLevel: "error",
  resolve: { alias: { engine: root } },
  plugins: [
    {
      name: "measure-composite",
      transform(code, id) {
        if (id !== root + "/render.js") return;
        assert.ok(
          code.includes("      let out = d.slice();") &&
            code.includes("      d = store(out);"),
        );
        return code
          .replace(
            "      let out = d.slice();",
            "      const tc=performance.now(); let out = d.slice();",
          )
          .replace(
            "      d = store(out);",
            "      ctx.compositeMs+=performance.now()-tc; d = store(out);",
          );
      },
    },
  ],
  build: {
    write: false,
    target: "es2022",
    lib: {
      entry: resolve("tests/engine104/bench-worker.js"),
      formats: ["iife"],
      name: "probe",
    },
  },
});
const worker = bundle[0].output[0].code;
const repeatMotion = process.argv.includes("--motion-repeat");
const output = dir + tag + (repeatMotion ? "-repeat" : "") + "-bench.json";
const server = await chromium.launchServer({ channel: "chrome" });
const b = await chromium.connect(server.wsEndpoint());
const median = (a, f) =>
  a.toSorted((a, b) => a - b)[Math.ceil(a.length * f) - 1];
function rss() {
  const list = execFileSync("ps", ["-axo", "pid=,ppid=,rss="], {
    encoding: "utf8",
  })
    .trim()
    .split("\n")
    .map((l) => l.trim().split(/\s+/).map(Number));
  let ids = new Set([server.process().pid]);
  for (let j = 0; j < 5; j++)
    for (let [id, parent] of list) if (ids.has(parent)) ids.add(id);
  return list.reduce((s, [id, , kb]) => s + (ids.has(id) ? kb : 0), 0) / 1024;
}
const result = {
  tag,
  workerSha: sha(worker),
  cpu: os.cpus()[0].model,
  chrome: b.version(),
  rows: [],
};
const preset = (n) => catalog.find((x) => x.number === n).node.layers;
const samples = Number(process.env.SAMPLES || 5);
const cases = [
  preset(13)[0],
  preset(13)[6],
  preset(3)[1],
  layer(42),
  preset(11)[0],
];
let timer;
try {
  const p = await b.newPage();
  await p.goto("about:blank");
  await p.context().setOffline(true);
  // localhost/file is needed for digest in a dedicated worker
  await p.goto(new URL("../../Raster.html", import.meta.url).href);
  await p.waitForFunction(() => document.querySelector("#activity").hidden);
  await p.evaluate((code) => {
    window.benchURL = URL.createObjectURL(
      new Blob([code], { type: "text/javascript" }),
    );
  }, worker);
  for (let width of repeatMotion ? [4096] : [1024, 2048, 4096]) {
    const height = (width * 3) / 4;
    const data = new Uint8Array(width * height * 4);
    for (let y = 0; y < height; y++)
      for (let x = 0; x < width; x++) {
        const i = (y * width + x) * 4;
        data[i] = (x * 256) / width;
        data[i + 1] = (y * 256) / height;
        data[i + 2] = ((x >> 5) ^ (y >> 5)) & 1 ? 245 : 13;
        data[i + 3] = 255;
      }
    const png = Buffer.from(encode({ data, width, height }));
    fs.writeFileSync(dir + "bench" + width + ".png", png);
    const source = {
      name: width + ".png",
      data: "data:image/png;base64," + png.toString("base64"),
    };
    for (const node of cases) {
      if (repeatMotion && node.id !== 68) continue;
      const g = graph([{ ...node, opacity: 0.86 }]);
      let record = {
        width,
        height,
        g,
        id: node.id,
        source: sha(png),
        runs: [],
      };
      let peak = rss();
      timer = setInterval(() => {
        peak = Math.max(peak, rss());
      }, 500);
      const runs = await p.evaluate(
        async ({ g, source, samples, gPixels }) => {
          const w = new Worker(window.benchURL);
          try {
            const runs = [];
            for (let i = 0; i <= samples; i++) {
              const entry = await new Promise((res, rej) => {
                w.onmessage = ({ data }) => {
                  if (data.error) return rej(Error(data.error));
                  // Use transfer.js for RTT. Worker/page clocks can differ.
                  if (data.transfer.length !== gPixels)
                    return rej(Error("transfer length"));
                  delete data.transfer;
                  delete data.at;
                  res(data);
                };
                w.onerror = (e) => rej(Error(e.message));
                w.postMessage({ g, source: i === 0 ? source : null });
              });
              if (i) runs.push(entry);
            }
            return runs;
          } finally {
            w.terminate();
          }
        },
        { g, source, samples, gPixels: width * height * 4 },
      );
      clearInterval(timer);
      record.runs = runs;
      record.peakMiB = Math.round(peak);
      assert.equal(new Set(runs.map((r) => r.digest)).size, 1);
      record.timing = Object.fromEntries(
        Object.keys(runs[0])
          .filter((k) => k.endsWith("Ms"))
          .map((k) => [
            k,
            [0.5, 0.95].map(
              (q) =>
                +median(
                  runs.map((x) => x[k]),
                  q,
                ).toFixed(2),
            ),
          ]),
      );
      result.rows.push(record);
      fs.writeFileSync(output, JSON.stringify(result, null, 1));
      console.log(
        width,
        node.id,
        record.timing.coldMs,
        record.timing.opMs,
        record.peakMiB,
      );
    }
  }
} finally {
  clearInterval(timer);
  await b.close();
  await server.close();
}
