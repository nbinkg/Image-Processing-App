import { createServer } from "vite";
import { chromium } from "playwright";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import assert from "node:assert/strict";
const server = await createServer({
  root: "app",
  logLevel: "error",
  server: { host: "127.0.0.1", port: 0, hmr: false, watch: null },
  plugins: [
    {
      name: "scan-probe",
      enforce: "pre",
      transform(code, id) {
        if (id.endsWith("/src/worker.js"))
          return (
            code +
            `
let decodes=0
const bitmap=self.createImageBitmap.bind(self),post=self.postMessage.bind(self)
self.createImageBitmap=(...args)=>{decodes++;return bitmap(...args)}
self.postMessage=(v,...args)=>post({...v,decodes,retained:[...scans.values()].reduce((n,b)=>n+b.data.byteLength,0)},...args)`
          );
      },
    },
  ],
});
let browser,
  timer,
  peak = 0;
try {
  await server.listen();
  browser = await chromium.launch({ channel: "chrome" });
  const page = await browser.newPage(),
    cdp = await browser.newBrowserCDPSession();
  await page.route("**/bench.html", (r) =>
    r.fulfill({ contentType: "text/html", body: "<html></html>" }),
  );
  await page.goto(server.resolvedUrls.local[0] + "bench.html");
  const pids = (await cdp.send("SystemInfo.getProcessInfo")).processInfo.map(
    (p) => String(p.id),
  );
  timer = setInterval(() => {
    const rss = execFileSync("ps", ["-o", "rss=", "-p", pids.join(",")], {
      encoding: "utf8",
    });
    peak = Math.max(
      peak,
      rss
        .trim()
        .split(/\s+/)
        .reduce((s, v) => s + Number(v), 0) / 1024,
    );
  }, 50);
  const runs = await page.evaluate(
    async (data) => {
      const { graph } = await import("/src/graph.js"),
        { catalog } = await import("/src/recipes.js"),
        { scanKeys } = await import("/src/mixStock.js"),
        { bundledMix } = await import("/src/loadMix.js");
      const w = new Worker("/src/worker.js", { type: "module" }),
        g = graph(
          structuredClone(
            catalog
              .find((r) => r.ref === "preset:tracing paper")
              .node.layers.filter((l) => l.id === 75),
          ),
        );
      const runs = [];
      for (let i = 0; i < 11; i++) {
        if (i >= 6 && i <= 8) g.layers[1].params.Mix -= 0.01;
        if (i >= 9) g.layers.pop();
        const assets = Object.fromEntries(
          scanKeys(g).map((k) => [k, bundledMix[k.split(":")[2]]]),
        );
        const t = performance.now();
        const { img, decodes, retained } = await new Promise(
          (resolve, reject) => {
            w.onerror = (e) => reject(Error(e.message));
            w.onmessage = ({ data: r }) =>
              r.error ? reject(Error(r.error)) : r.img && resolve(r);
            w.postMessage({
              token: i + 1,
              source: i ? null : { name: "chart.png", data },
              graph: g,
              assets,
            });
          },
        );
        const ms = performance.now() - t;
        const hash = Array.from(
          new Uint8Array(await crypto.subtle.digest("SHA-256", img.data)),
          (n) => n.toString(16).padStart(2, "0"),
        ).join("");
        runs.push({ ms, decodes, retained, hash });
      }
      w.terminate();
      return runs;
    },
    "data:image/png;base64," +
      fs
        .readFileSync(process.argv[2] || "samples/offset.png")
        .toString("base64"),
  );
  console.log(JSON.stringify({ peak, runs }));
  if (!process.argv.includes("--baseline")) {
    assert.equal(runs[0].decodes, 2);
    assert.equal(runs[9].decodes, 2);
    assert.equal(runs[10].retained, 0);
    assert.ok(runs[9].retained < runs[0].retained);
    assert.ok(runs[0].retained <= 96 * 1024 ** 2);
    assert.equal(new Set(runs.slice(0, 6).map((r) => r.hash)).size, 1);
  }
} finally {
  clearInterval(timer);
  await browser?.close();
  await server.close();
}
