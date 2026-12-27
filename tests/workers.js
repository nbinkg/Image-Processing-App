import {
  root as resultsRoot,
  scratch,
  identity,
  artifact,
  hash,
} from "../scripts/case.js";
fs.mkdirSync(resultsRoot, { recursive: true });
import { createServer } from "vite";
import { chromium } from "playwright";
import fs from "node:fs";
import assert from "node:assert/strict";
import { lock, sha } from "../scripts/lock.js";
const { frozenAt, ...expected } = JSON.parse(
  fs.readFileSync("qa/v101/lock.json"),
);
assert.deepEqual(lock, expected);
const server = await createServer({
  root: "app",
  server: { host: "127.0.0.1", port: 5354, hmr: false, watch: null },
});
let browser;
try {
  await server.listen();
  browser = await chromium.launch({ channel: process.env.CHANNEL || "chrome" });
  let page = await browser.newPage();
  page.on("console", (m) => console.log(m.text()));
  await page.goto(server.resolvedUrls.local[0]);
  let rows = {};
  for (let name of ["offset", "orbital", "atlas3"]) {
    let bytes = fs.readFileSync("samples/" + name + ".png");
    const results = await page.evaluate(
      async (data) => {
        const { graph, layer } = await import("/src/graph.js");
        const { specs } = await import("/src/spec.js");
        const { catalog: recipes } = await import("/src/recipes.js");
        const { bundledMix } = await import("/src/loadMix.js");
        const { scanKeys, resolveStock } = await import("/src/mixStock.js");
        const { pixels } = await import("/src/io.js");
        const job = new Worker("/src/worker.js", { type: "module" });
        const run = (msg) =>
          new Promise((resolve, reject) => {
            job.onmessage = (e) =>
              e.data.error ? reject(Error(e.data.error)) : resolve(e.data);
            job.onerror = (e) => reject(Error(e.message));
            job.postMessage(msg);
          });
        let source = { name: "test.png", data },
          input = await pixels(source),
          results = {};
        for (let s of [...recipes, ...specs]) {
          const g = graph([s.node || layer(s.id)]);
          // The real app resolves each referenced JPEG before dispatch.
          // Both jobs must carry the files, even on a warm worker.
          const assets = {};
          for (const key of scanKeys(g))
            assets[key] = await resolveStock(key, null, bundledMix);
          const { img } = await run({ graph: g, source, assets });
          source = null;
          const { blob } = await run({
            graph: g,
            assets,
            options: { format: "png" },
            mask: { path: "0", index: null },
            draft: true,
          });
          const png = await pixels({
            data: await new Promise((resolve) => {
              let reader = new FileReader();
              reader.onload = () => resolve(reader.result);
              reader.readAsDataURL(blob);
            }),
          });
          if (
            png.width !== input.width ||
            png.height !== input.height ||
            img.data.length !== png.data.length
          )
            throw Error("Dimensions " + s.ref);
          let delta = 0,
            change = 0;
          for (let i = 0; i < img.data.length; i++) {
            delta += img.data[i] !== png.data[i];
            change += png.data[i] !== input.data[i];
          }
          let hash = Array.from(
            new Uint8Array(await crypto.subtle.digest("SHA-256", png.data)),
            (b) => b.toString(16).padStart(2, "0"),
          ).join("");
          results[s.ref] = { delta, change, hash };
          if (delta || !change) console.log(s.ref, delta, change);
        }
        job.terminate();
        return { width: input.width, height: input.height, results };
      },
      "data:image/png;base64," + bytes.toString("base64"),
    );
    rows[name] = { source: sha(bytes), ...results };
    assert.equal(Object.keys(results.results).length, 221);
    assert.ok(Object.values(results.results).every((r) => !r.delta));
    console.log(name, "221 preview / PNG byte checks");
  }
  fs.writeFileSync(
    resultsRoot + "workers.json",
    JSON.stringify({ chrome: browser.version(), frozenAt, rows }, null, 2),
  );
} finally {
  await browser?.close();
  await server.close();
}
