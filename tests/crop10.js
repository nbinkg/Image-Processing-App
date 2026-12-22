// A one-pixel red frame surrounds the crop. No red can enter either path.
import { createServer } from "vite";
import { chromium } from "playwright";
import { encode } from "fast-png";
import assert from "node:assert/strict";
const server = await createServer({
  root: "app",
  server: { host: "127.0.0.1", port: 5390, hmr: false, watch: null },
});
let browser;
try {
  await server.listen();
  browser = await chromium.launch({ channel: process.env.CHANNEL || "chrome" });
  const page = await browser.newPage();
  await page.goto(server.resolvedUrls.local[0]);
  for (const [width, height] of [
    [1924, 8],
    [8, 1924],
  ]) {
    const data = new Uint8Array(width * height * 4);
    for (let i = 0; i < width * height; i++) {
      const x = i % width,
        y = Math.floor(i / width);
      const edge = !x || !y || x === width - 1 || y === height - 1;
      data.set(edge ? [255, 0, 0, 255] : [0, 255, 0, 255], 4 * i);
    }
    const src =
      "data:image/png;base64," +
      Buffer.from(encode({ width, height, data })).toString("base64");
    const cases = await page.evaluate(
      async ({ width, height, src }) => {
        const { graph } = await import("/src/graph.js");
        const g = graph([]);
        g.crop = [
          1 / width,
          1 / height,
          (width - 2) / width,
          (height - 2) / height,
        ];
        const job = new Worker("/src/worker.js", { type: "module" });
        const cases = [];
        for (const draft of [true, false, true]) {
          const img = await new Promise((resolve, reject) => {
            job.onmessage = ({ data }) =>
              data.error ? reject(Error(data.error)) : resolve(data.img);
            job.onerror = (e) => reject(Error(e.message));
            job.postMessage({
              source: cases.length ? null : { name: "framed.png", data: src },
              graph: g,
              draft,
            });
          });
          cases.push([
            img.width,
            img.height,
            img.data.every((n, i) => n === (i % 2 ? 255 : 0)),
          ]);
        }
        job.terminate();
        return cases;
      },
      { width, height, src },
    );
    assert.deepEqual(
      cases,
      [3, 1, 3].map((step) => [
        Math.ceil((width - 2) / step),
        Math.ceil((height - 2) / step),
        true,
      ]),
    );
    console.log(width, height, cases);
  }
} finally {
  await browser?.close();
  await server.close();
}
