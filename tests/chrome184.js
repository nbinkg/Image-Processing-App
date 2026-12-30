import { workerUnion } from "./tone157.js";
import { catalog } from "../app/src/recipes.js";
import { createServer } from "vite";
import { chromium } from "playwright";
import assert from "node:assert/strict";
const server = await createServer({
  root: "app",
  server: { host: "127.0.0.1" },
  optimizeDeps: { noDiscovery: true },
});
const browser = await chromium.launch({ channel: "chrome" });
async function run() {
  await server.listen();
  const page = await browser.newPage();
  await page.goto(server.resolvedUrls.local[0] + "Fluxform.png");
  if (process.argv.includes("--delta")) {
    const t = performance.now();
    const rows = await workerUnion(
      page,
      catalog
        .filter((r) =>
          r.node.layers.some(
            (l) =>
              l.enabled && [0, 1, 23, 25, 64, 67, 68, 69, 70].includes(l.id),
          ),
        )
        .map((r) => r.ref),
      ["js", "auto"],
    );
    rows.ms = performance.now() - t;
    return rows;
  }
  const result = await page.evaluate(async (bench) => {
    const { pilot } = await import("/src/pilot.js"),
      { layer, group, graph, mask } = await import("/src/graph.js"),
      { Device } = await import("/src/generated/raster_web.js"),
      { render } = await import("/src/render.js"),
      { PrefixCache } = await import("/src/accelerate.js");
    const auto = pilot("auto"),
      cpu = pilot("cpu184");
    if (!auto.gl) throw Error("no hardware WebGL2");
    const source = (width, height) => {
      const data = new Uint8ClampedArray(width * height * 4);
      for (let i = 0; i < width * height; i++) {
        const v = Math.imul(i, 0x9e3779b1);
        data.set([v & 255, (v >>> 16) & 255, (v >>> 7) & 255, 255], i * 4);
      }
      return { width, height, data };
    };
    let tests = 0;
    const paths = [];
    const exact = (s, g, e = auto, cache) => {
      const profile = [],
        a = {},
        b = {};
      const d = render(s, g, null, {}, null, { palettes: a }).data;
      const t = render(s, g, null, {}, null, {
        palettes: b,
        profile,
        executor: e,
        cache,
      }).data;
      const j = d.findIndex((v, i) => t[i] !== v);
      if (j !== -1 || JSON.stringify(a) !== JSON.stringify(b))
        throw Error(
          JSON.stringify({ j, w: s.width, a: d[j], b: t[j], profile }),
        );
      tests++;
      return profile;
    };
    const s = source(381, 241);
    const g = graph([
      layer(8),
      layer(33),
      layer(47),
      layer(15),
      layer(13),
      layer(28),
      layer(4),
      layer(6),
    ]);
    paths.push(exact(s, g));
    for (const n of [2, 3, 7, 8, 15, 32]) {
      const test = graph([
        layer(3, { Exposure: -1, Gamma: 1 }),
        layer(33, { Scale: n }),
        layer(47, { Scale: n, Strength: n * 3, Seed: 9999 - n }),
        layer(7, { Invert: true, LumaOnly: false }),
        layer(8),
        layer(15),
      ]);
      const profile = exact(s, test);
      if (
        profile.length !== 1 ||
        profile[0].backend !== "WebGL2" ||
        profile[0].uploads !== 1 ||
        profile[0].reads !== 1
      )
        throw Error(JSON.stringify(profile));
      exact(s, test, cpu);
    }
    const cache = new PrefixCache();
    const wrapped = graph([
      layer(8),
      {
        ...group("Screen", [layer(13), layer(30), layer(9)]),
        opacity: 0.6,
        blend: "Screen",
        masks: [mask()],
      },
      layer(15),
    ]);
    for (const v of [0.6, 0.31, 0.6]) {
      wrapped.layers[1].opacity = v;
      paths.push(exact(s, wrapped, auto, cache));
    }
    const alt = source(137, 95);
    paths.push(exact(alt, wrapped, auto, cache));
    const old = Device.prototype.draw;
    try {
      Device.prototype.draw = function (...args) {
        const x = old.call(this, ...args);
        throw Error("forced after draw");
      };
      paths.push(exact(s, g));
    } finally {
      Device.prototype.draw = old;
    }
    paths.push(exact(s, g));
    const gl = auto.gl,
      ext = gl.getExtension("WEBGL_lose_context");
    if (ext) {
      const event = (type) =>
        new Promise((resolve, reject) => {
          const id = setTimeout(() => reject(Error(type)), 5000);
          gl.canvas.addEventListener(
            type,
            () => {
              clearTimeout(id);
              resolve();
            },
            { once: true },
          );
        });
      const lost = event("webglcontextlost");
      ext.loseContext();
      await lost;
      await new Promise((r) => setTimeout(r, 100));
      paths.push(exact(s, g));
      const restored = event("webglcontextrestored");
      ext.restoreContext();
      await restored;
      paths.push(exact(s, g));
    }
    const measures = [];
    if (bench) {
      const big = source(1920, 1080);
      for (const [name, ls] of [
        ["table-cell", [layer(8), layer(33), layer(47), layer(15)]],
        ["spatial", [layer(40), layer(28), layer(13)]],
        ["projection", [layer(8),layer(63),layer(44),layer(15)]],
      ]) {
        const g = graph(ls);
        exact(big, g);
        exact(big, g, cpu);
        for (const [backend, e] of [
          ["js", null],
          ["cpu184", cpu],
          ["auto", auto],
        ]) {
          const times = [],
            profile = [];
          for (let t = 0; t < 6; t++) {
            const start = performance.now();
            render(big, g, null, {}, null, {
              executor: e,
              profile: t === 0 ? profile : null,
            });
            times.push(performance.now() - start);
          }
          const first = times.shift();
          times.sort((a, b) => a - b);
          measures.push({
            name,
            backend,
            first,
            p50: times[2],
            p95: times[4],
            times,
            profile,
          });
        }
      }
    }
    return { paths, tests, measures, loss: !!ext };
  }, process.argv.includes("--measure"));
  const { paths, loss } = result;
  assert.deepEqual(
    paths[0].map((x) => x.backend),
    ["WebGL2", "WASM", "WebGL2"],
  );
  assert.ok(paths[1].some((x) => x.stage === "composite"));
  assert.ok(paths[5].some((x) => x.retry));
  assert.equal(paths[6][0].backend, "WebGL2");
  if (loss) {
    assert.equal(paths[7][0].backend, "WASM");
    assert.equal(paths[8][0].backend, "WebGL2");
  }
  if (process.argv.includes("--union")) {
    const t = performance.now();
    result.union = await workerUnion(
      page,
      catalog.map((x) => x.ref),
      ["js", "auto"],
    );
    result.union.ms = performance.now() - t;
  }
  return result;
}
try {
  console.log(JSON.stringify(await run()));
} finally {
  await browser.close();
  await server.close();
}
