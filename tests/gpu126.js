// Explicit local pilot. No editor switch, default worker or GPU output golden.
import { chromium } from "playwright";
import { createServer } from "vite";
import { printChart } from "../scripts/capture/print120.js";
import assert from "node:assert/strict";
import fs from "node:fs";
import { png, sha } from "../scripts/capture/paper.js";
const server = await createServer({
  root: "app",
  server: { host: "127.0.0.1", watch: null, hmr: false },
});
const browser = await chromium.launch({ channel: "chrome" });
try {
  await server.listen();
  const page = await browser.newPage();
  page.on("console", (m) => {
    if (m.type() === "error") console.error(m.text().slice(0, 250));
  });
  await page.goto(server.resolvedUrls.local[0]);
  const data = await page.evaluate(
    async ({ chart, kite, quick }) => {
      const { render } = await import("/src/render.js"),
        { curveBlurPilot } = await import("/src/curveBlurPilot.js"),
        { graph } = await import("/src/graph.js"),
        { resolveFactory } = await import("/src/recipes.js"),
        { PrefixCache } = await import("/src/accelerate.js");
      const g = graph(
        resolveFactory("preset:teal and peach").node.layers.slice(0, 3),
      );
      const gl = new OffscreenCanvas(1, 1).getContext("webgl2", {
        antialias: false,
        depth: false,
      });
      if (!gl) throw Error("WebGL2 unavailable");
      let uploads = 0,
        reads = 0;
      for (let name of ["texSubImage2D", "readPixels"]) {
        const f = gl[name].bind(gl);
        gl[name] = (...args) => {
          if (name === "readPixels") reads++;
          else uploads++;
          return f(...args);
        };
      }
      const gpu = curveBlurPilot(gl),
        rows = [];
      if (g.layers[1].operatorVersion !== 2 || gpu.accepts(g.layers))
        throw Error("v2 must use CPU");
      // CAP126 stored both Normal curves and the box blur without markers.
      for (const node of g.layers) delete node.operatorVersion;
      const check = (a, b) => {
        let count = 0,
          alpha = 0,
          max = 0,
          sum = 0;
        for (let i = 0; i < a.length; i++) {
          const d = Math.abs(a[i] - b[i]);
          if (d) {
            count++;
            sum += d;
            if (i % 4 === 3) alpha++;
            max = Math.max(max, d);
          }
        }
        return { count, max, alpha, sum };
      };
      const pixel = Uint8ClampedArray.from(atob(chart), (v) => v.charCodeAt(0));
      const files = [];
      function png(out) {
        const c = document.createElement("canvas");
        c.width = out.width;
        c.height = out.height;
        c.getContext("2d").putImageData(
          new ImageData(out.data, c.width, c.height),
          0,
          0,
        );
        return c.toDataURL().split(",")[1];
      }
      const times = (a) => {
        const ordered = a.slice(1).sort((x, y) => x - y);
        return {
          first: a[0],
          p50: ordered[Math.ceil(ordered.length * 0.5) - 1],
          p95: ordered[Math.ceil(ordered.length * 0.95) - 1],
          n: ordered.length,
        };
      };
      for (const [width, height, n] of quick
        ? [[512, 512, 2]]
        : [
            [512, 512, 12],
            [1920, 1080, 8],
            [3840, 2160, 5],
          ]) {
        const src = {
          width,
          height,
          data:
            width === 512
              ? pixel
              : Uint8ClampedArray.from(
                  { length: width * height * 4 },
                  (_, i) => pixel[i % pixel.length],
                ),
        };
        const row = { width, height, textureBytes: width * height * 40 };
        let baseline;
        for (let backend of ["cpu", "gpu"]) {
          const ctx = backend === "cpu" ? {} : { curveBlurPilot: gpu };
          for (let cached of [false, true]) {
            if (cached) ctx.cache = new PrefixCache();
            let ms = [],
              out;
            const u = uploads,
              r = reads;
            for (let i = 0; i <= n; i++) {
              const start = performance.now();
              out = render(src, g, null, {}, null, ctx);
              ms.push(performance.now() - start);
            }
            if (!baseline) baseline = out.data;
            row[backend + (cached ? "Cache" : "")] = {
              ...times(ms),
              uploads: uploads - u,
              reads: reads - r,
              cacheBytes: ctx.cache?.bytes,
              diff: check(baseline, out.data),
            };
            if (
              backend === "gpu" &&
              (uploads - u !== (cached ? 1 : n + 1) ||
                reads - r !== uploads - u)
            )
              throw Error("GPU bypass or extra transfer");
            if (width === 512 && !cached) files.push(png(out));
          }
        }
        rows.push(row);
      }
      const art = {
        width: 320,
        height: 480,
        data: Uint8ClampedArray.from(atob(kite), (v) => v.charCodeAt(0)),
      };
      const photo = check(
        render(art, g).data,
        render(art, g, null, {}, null, { curveBlurPilot: gpu }).data,
      );
      const src = {
        width: 113,
        height: 77,
        data: Uint8ClampedArray.from({ length: 113 * 77 * 4 }, (_, i) =>
          i % 4 === 3 ? (i >> 2) % 256 : (i * 51 + (i % 17)) % 256,
        ),
      };
      const test = () =>
        render(src, g, null, {}, null, { curveBlurPilot: gpu });
      const cpu = () => render(src, g).data;
      const alpha = [];
      for (let r of [1, 2.97, 3]) {
        g.layers[1].params.Radius = r;
        const before = reads,
          diff = check(cpu(), test().data);
        if (reads - before !== 1) throw Error("Silent fallback");
        alpha.push({ r, ...diff });
      }
      const cache = new PrefixCache();
      const draw = (use) =>
        render(src, g, null, {}, null, {
          cache,
          curveBlurPilot: use ? gpu : null,
        }).data;
      draw(true);
      if (check(cpu(), draw(false)).count)
        throw Error("CPU cache contamination");
      const before = reads;
      for (const patch of [
        { Aspect: 0.1 },
        { Radius: 0.5 },
        { Radius: 3.1 },
        { InternalBlend: "Screen" },
      ]) {
        const orig = g.layers[1].params;
        g.layers[1].params = { ...orig, ...patch };
        if (check(cpu(), test().data).count) throw Error("fallback");
        g.layers[1].params = orig;
      }
      g.layers[0].opacity = 0.5;
      if (check(cpu(), test().data).count) throw Error("wrapper");
      g.layers[0].opacity = 1;
      gl.getExtension("WEBGL_lose_context").loseContext();
      await new Promise((r) => setTimeout(r, 60));
      if (
        !gl.isContextLost() ||
        check(cpu(), test().data).count ||
        reads !== before
      )
        throw Error("loss");
      return { rows, alpha, photo, files, contextLoss: true };
    },
    {
      chart: Buffer.from(png(printChart()).data).toString("base64"),
      kite: Buffer.from(
        png(fs.readFileSync("samples/kite6.png"), 320, 480, true).data,
      ).toString("base64"),
      quick: process.argv.includes("--quick"),
    },
  );
  const files = data.files.map((s) => Buffer.from(s, "base64"));
  delete data.files;
  const decoded = files.map((f) => png(f).data);
  data.png = decoded.map(sha);
  assert.equal(
    decoded[0].filter((v, i) => v !== decoded[1][i]).length,
    data.rows[0].gpu.diff.count,
  );
  data.browser = browser.version();
  fs.mkdirSync(".private/cap127", { recursive: true });
  const stem =
    ".private/cap127/legacy-" + (process.argv.includes("--quick") ? "quick" : "gpu");
  fs.writeFileSync(stem + ".json", JSON.stringify(data, null, 2));
  files.forEach((f, i) => fs.writeFileSync(stem + i + ".png", f));
  console.log(JSON.stringify(data));
  // Distinguish a promising timing from a lossless result. Preserve the
  // measured limits on the QA machine, including the known KITE miss.
  assert.equal(data.png[0], data.png[1]);
  for (const row of data.rows) {
    assert.equal(row.gpu.diff.count, 0);
    assert.equal(row.gpuCache.diff.count, 0);
  }
  for (const row of data.alpha) assert.equal(row.count, 0);
  assert.equal(data.photo.alpha, 0);
  assert.ok(data.photo.max <= 1 && data.photo.count <= 2);
} finally {
  await browser.close();
  await server.close();
}
