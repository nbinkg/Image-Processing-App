import { chromium } from "playwright";
import { createServer } from "vite";
import fs from "node:fs";
import { execFileSync } from "node:child_process";
const before = process.argv.includes("--before"),
  root = before ? fs.mkdtempSync("profileBaseline6-") + "/" : "",
  tag = before ? "browser-before" : "browser-after";
if (before) {
  const archive = execFileSync("git", ["archive", "31a17e4", "app"], {
    maxBuffer: 128 * 1024 * 1024,
  });
  execFileSync("tar", ["-xf", "-", "-C", root], { input: archive });
}
const server = await createServer({
  root: process.cwd() + "/" + root + "app",
  optimizeDeps: { include: ["fflate"] },
  server: { host: "127.0.0.1", hmr: false, watch: null },
});
const browser = await chromium.launch({
  channel: process.env.CHANNEL || "chrome",
});
try {
  await server.listen();
  const p = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await p.goto(server.resolvedUrls.local[0]);
  const results = await p.evaluate(async () => {
    const { render } = await import("/src/render.js"),
      { layer, graph } = await import("/src/graph.js"),
      { recipes } = await import("/src/recipes.js");
    const { PrefixCache } = await import("/src/accelerate.js");
    const start = performance.now(),
      img = new Image();
    img.src = "/Fluxform.png";
    await img.decode();
    const canvas = new OffscreenCanvas(3840, 2160),
      ctx = canvas.getContext("2d");
    ctx.drawImage(img, 0, 0, 3840, 2160);
    const src = ctx.getImageData(0, 0, 3840, 2160),
      decodeDrawReadMs = performance.now() - start;
    const rows = [];
    for (const id of ["Shift", 30, 35, 60, 66, 72, "Abstract Comics"]) {
      const g = graph([
        typeof id === "number"
          ? layer(id)
          : recipes.find((r) => r.ref === "preset:" + id.toLowerCase()).node,
      ]);
      const measures = [];
      for (let trial = 0; trial < 3; trial++) {
        const cache = new PrefixCache();
        for (const phase of ["cold", "warm"]) {
          const passes = [];
          globalThis.times = passes;
          const t = performance.now();
          const out = render(src, g, null, {}, null, {
            profile: passes,
            cache,
          });
          measures.push({
            trial,
            phase,
            cacheBytes: cache.bytes,
            heap: performance.memory?.usedJSHeapSize,
            ms: performance.now() - t,
            passes,
            hash: [
              ...new Uint8Array(
                await crypto.subtle.digest("SHA-256", out.data),
              ),
            ]
              .map((n) => n.toString(16).padStart(2, "0"))
              .join(""),
          });
        }
      }
      if (new Set(measures.map((r) => r.hash)).size !== 1)
        throw Error("Cold/warm " + id);
      const stats = (phase) => {
        const m = measures
          .filter((r) => r.phase === phase)
          .map((r) => r.ms)
          .sort((a, b) => a - b);
        return { median: m[1], max: m[2] };
      };
      rows.push({ id, cold: stats("cold"), warm: stats("warm"), measures });
    }
    return { decodeDrawReadMs, rows };
  });
  fs.writeFileSync(
    (process.env.PROFILE_DIR || "qa/v9") + "/" + tag + ".json",
    JSON.stringify({ browser: browser.version(), ...results }, null, 2),
  );
} finally {
  await browser.close();
  await server.close();
  if (before) fs.rmSync(root, { recursive: true });
}
