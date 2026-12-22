import { chromium } from "playwright";
import { createServer } from "vite";
import { report } from "../scripts/case.js";
import assert from "node:assert/strict";
const server = await createServer({
  root: "app",
  server: { host: "127.0.0.1", watch: null, hmr: false },
});
const b = await chromium.launch({ channel: process.env.CHANNEL || "chrome" });
try {
  await server.listen();
  const p = await b.newPage();
  await p.goto(server.resolvedUrls.local[0]);
  const results = await p.evaluate(async () => {
    const { layer, graph } = await import("/src/graph.js");
    const { PrefixCache } = await import("/src/accelerate.js");
    const { render } = await import("/src/render.js");
    const src = {
      width: 256,
      height: 256,
      data: new Uint8ClampedArray(256 * 256 * 4).fill(255),
    };
    const bitmap = (v) => {
      const a = new Uint8ClampedArray(2048 * 2048 * 4).fill(v);
      for (let j = 3; j < a.length; j += 4) a[j] = j % 20 === 3 ? 0 : 255;
      return { width: 2048, height: 2048, data: a };
    };
    const rows = [];
    for (let i = 0; i < 3; i++) {
      const cache = new PrefixCache(),
        a = bitmap(250),
        b = bitmap(85);
      for (let [phase, asset] of [
        ["off", a],
        ["first", a],
        ["warm", a],
        ["replacement", b],
      ]) {
        const l = layer(
          75,
          { Source: "Scan", Scan: "s", Mix: 1 },
          { enabled: phase !== "off" },
        );
        const profile = [],
          g = graph([l]),
          start = performance.now();
        const out = render(src, g, null, { s: asset }, null, {
          cache,
          profile,
        });
        rows.push({
          i,
          phase,
          ms: performance.now() - start,
          cacheBytes: cache.bytes,
          profile,
          probe: out.data[4],
        });
      }
    }
    return rows;
  });
  for (let i = 0; i < 3; i++) {
    const [off, first, warm, swap] = results.slice(i * 4, i * 4 + 4);
    assert.equal(off.profile.length, 0);
    assert.ok(warm.profile[0].hit);
    assert.equal(first.probe, warm.probe);
    assert.notEqual(swap.probe, warm.probe);
  }
  report("scan7.json", {
    browser: b.version(),
    decoded: "2048x2048",
    target: "256x256",
    results,
  });
  console.log(results.map((r) => r.ms));
} finally {
  await b.close();
  await server.close();
}
