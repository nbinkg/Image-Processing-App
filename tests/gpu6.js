import { chromium } from "playwright";
import { createServer } from "vite";
import fs from "node:fs";
import assert from "node:assert/strict";
const server = await createServer({
  root: "app",
  server: { host: "127.0.0.1", watch: null, hmr: false },
});
const b = await chromium.launch({
  channel: process.env.CHANNEL || "chrome",
  args: [],
});
try {
  await server.listen();
  const p = await b.newPage();
  p.on("console", (m) => console.log(m.text().slice(0, 100)));
  await p.goto(server.resolvedUrls.local[0]);
  const rows = await p.evaluate(async () => {
    const { draftGPU } = await import("/src/gpu.js"),
      { layer, graph } = await import("/src/graph.js"),
      { render } = await import("/src/render.js"),
      { recipes } = await import("/src/recipes.js");
    const gpu = draftGPU();
    let rows = [];
    for (const l of [
      recipes[0].node.layers[3],
      layer(66),
      layer(66, { Catadioptric: 0.95, Strength: 4, Blades: 3 }),
    ]) {
      const w = 320,
        h = 240,
        src = {
          width: w,
          height: h,
          data: Uint8ClampedArray.from({ length: 4 * w * h }, (_, i) =>
            i % 4 === 3
              ? i % 7 === 0
                ? 0
                : i % 11 === 0
                  ? 93
                  : 255
              : (i * 37) % 255,
          ),
        };
      const g = graph([l]),
        cpu = render(src, g),
        profile = [],
        out = render(src, g, null, {}, null, { gpu, profile });
      let delta = 0,
        alpha = 0,
        max = 0;
      for (let i = 0; i < src.data.length; i++) {
        const d = Math.abs(cpu.data[i] - out.data[i]);
        if (d) {
          delta++;
          if (i % 4 === 3) alpha++;
          max = Math.max(max, d);
        }
      }
      rows.push({ id: l.id, profile, delta, alpha, max });
    }
    return rows;
  });
  console.log(rows);
  assert.ok(rows.every((r) => r.max <= 1 && !r.alpha));
  fs.writeFileSync("qa/v6/gpu.json", JSON.stringify(rows, null, 2));
} finally {
  await b.close();
  await server.close();
}
