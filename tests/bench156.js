// Serial, production UI and dedicated Chrome. Never dispatch a draft in place of a full frame.
import { chromium } from "playwright";
import { preview } from "vite";
import fs from "node:fs";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { decode, encode } from "fast-png";
import { layer, graph, pack } from "../app/src/graph.js";
import { render } from "../app/src/render.js";
import { png, sha } from "../scripts/capture/paper.js";
import { catalog } from "../app/src/recipes.js";
import { decodeMix } from "../scripts/capture/mixStock.js";
import { mixFile, mixMime } from "../app/src/mixStock.js";
// Native capture receipts retain their 8 MiB guard. A local, high-entropy
// UHD PNG may exceed it. Validate its geometry before decoding, then check
// CRC, bit depth, channel count and every byte against the opaque JS oracle.
function downloadedRGBA(blob, width, height) {
  if (blob.length <= 8 * 1024 * 1024) return png(blob, width, height).data;
  assert.ok(blob.length < width * height * 5, "oversized PNG");
  assert.equal(blob.subarray(0, 8).toString("hex"), "89504e470d0a1a0a");
  assert.deepEqual(
    [blob.readUInt32BE(16), blob.readUInt32BE(20)],
    [width, height],
  );
  const image = decode(blob, { checkCrc: true });
  assert.deepEqual(
    [image.depth, image.channels, image.data.length],
    [8, 4, width * height * 4],
  );
  return image.data;
}
const slot = process.argv.includes("--xy")
  ? "se085599ffd45"
  : process.argv.includes("--hard")
    ? "sf3ae420ea708"
    : null;
const stock =
  slot && catalog.flatMap((p) => p.node.layers).find((l) => l.slot === slot);
const migrated = process.argv.includes("--noise")
  ? layer(76)
  : process.argv.includes("--ordered")
    ? catalog
        .flatMap((p) => p.node.layers)
        .find((l) => l.slot === "s6cf12846455e")
    : null;
const decoded = {},
  assets = {};
if (slot) {
  const key = stock.params.Scan,
    hash = key.slice(13),
    name = mixFile(hash);
  decoded[key] = await decodeMix(hash);
  assets[key] = {
    name,
    data:
      "data:" +
      mixMime(hash) +
      ";base64," +
      fs.readFileSync("app/src/mix/" + name, "base64"),
  };
}
const srv = await preview({
  root: "app",
  build: { outDir: "../dist" },
  preview: { host: "127.0.0.1" },
});
const blur = process.argv.includes("--blur");
const family = process.argv.includes("--tone");
const rows = [],
  count = process.env.SHORT ? 2 : 20;
const stats = (values) => {
  const a = values.slice().sort((a, b) => a - b),
    pick = (p) => +a[Math.ceil(p * a.length) - 1].toFixed(2);
  return { n: a.length, p50: pick(0.5), p95: pick(0.95), max: pick(1) };
};
function rss(pid) {
  const procs = execFileSync("ps", ["-axo", "pid=,ppid=,rss="], {
      encoding: "utf8",
    })
      .trim()
      .split("\n")
      .map((x) => x.trim().split(/\s+/).map(Number)),
    ids = new Set([pid]);
  for (let i = 0; i < 6; i++)
    for (const [a, b] of procs) if (ids.has(b)) ids.add(a);
  return procs.reduce((s, [id, , kb]) => s + (ids.has(id) ? kb : 0), 0);
}
try {
  for (const [width, height] of [
    [1920, 1080],
    [3840, 2160],
  ]) {
    if (process.argv.includes("--uhd") && width !== 3840) continue;
    const data = new Uint8ClampedArray(width * height * 4);
    for (let j = 0; j < data.length; j += 4) {
      const x = (j / 4) % width,
        y = Math.floor(j / 4 / width);
      data[j] = x & 255;
      data[j + 1] = y & 255;
      data[j + 2] = (x + y) & 255;
      data[j + 3] = 255;
    }
    const bytes = Buffer.from(encode({ width, height, data })),
      source = {
        name: "bench156.png",
        data: "data:image/png;base64," + bytes.toString("base64"),
      };
    const g = graph(
      stock || migrated
        ? [
            layer(5, {}, { uid: "start" }),
            stock ?? migrated,
            layer(6, {}, { uid: "end" }),
          ]
        : blur
          ? [
              layer(5, {}, { uid: "start" }),
              layer(71, { Strength: -1 }),
              layer(72, { Radius: 2.97 }),
              layer(24),
              layer(6, {}, { uid: "end" }),
            ]
          : family
            ? [
                layer(14, {}, { uid: "start" }),
                layer(2, {
                  Master: [
                    [0, 0],
                    [50, 43],
                    [100, 100],
                  ],
                }),
                layer(4, { Hue: 27, Saturation: 1.09 }),
                layer(11),
                layer(5, {}, { uid: "end" }),
              ]
            : [layer(5, {}, { uid: "start" }), layer(6, {}, { uid: "end" })],
    );
    const doc = Buffer.from(JSON.stringify(pack(g, source)));
    const expected = sha(
      render({ width, height, data }, g, null, decoded).data,
    );
    for (const backend of ["js", "wasm", "webgl2"]) {
      const server = await chromium.launchServer({ channel: "chrome" }),
        browser = await chromium.connect(server.wsEndpoint()),
        pid = server.process().pid;
      let peakKiB = 0,
        timer;
      const sample = () => (peakKiB = Math.max(peakKiB, rss(pid)));
      try {
        const page = await browser.newPage({
          viewport: { width: 1440, height: 920 },
        });
        page.setDefaultTimeout(25000);
        await page.addInitScript(() => {
          window.receipts = [];
          window.Worker = class extends Worker {
            constructor(...args) {
              super(...args);
              this.addEventListener("message", ({ data }) => {
                if (data.img || data.blob)
                  window.receipts.push({
                    ms: performance.now() - this.t,
                    p: data.profile,
                    reused: data.reused,
                    draft: data.draft,
                  });
              });
            }
            postMessage(v, ...args) {
              this.t = performance.now();
              super.postMessage(v, ...args);
            }
          };
        });
        await page.goto(
          srv.resolvedUrls.local[0] +
            (backend === "js" ? "" : "?rasterBackend=" + backend),
        );
        const ready = async (name) =>
          page.waitForFunction(
            (n) =>
              (!n || document.querySelector("#filename").textContent === n) &&
              document.querySelector("#activity")?.hidden &&
              document.querySelector("#frame")?.dataset.resolution === "full",
            name,
          );
        await ready();
        const baselineKiB = rss(pid);
        timer = setInterval(sample, 250);
        const [f] = await Promise.all([
          page.waitForEvent("filechooser"),
          page.click("#open"),
        ]);
        const start = performance.now();
        await f.setFiles({
          name: "pilot.json",
          mimeType: "application/json",
          buffer: doc,
        });
        await ready(source.name);
        const cold = performance.now() - start;
        const first = await page.evaluate(() => window.receipts.at(-1));
        const expectedBackend = { js: "CPU", wasm: "WASM", webgl2: "WebGL2" }[
          backend
        ];
        assert.equal(
          first.p[0].backend,
          expectedBackend,
          JSON.stringify(first),
        );
        if (family && backend === "webgl2")
          assert.deepEqual(
            first.p.map((p) => p.backend + ":" + p.id),
            ["WebGL2:14/2", "WASM:4", "WebGL2:11/5"],
          );
        if (blur && backend === "webgl2")
          assert.deepEqual(
            first.p.map((p) => p.backend + ":" + p.id),
            ["WebGL2:5/71", "WASM:72/24", "WebGL2:6"],
          );
        if (stock && backend === "webgl2")
          assert.deepEqual(
            first.p.map((p) => p.backend + ":" + p.id),
            stock.id === 75 && width === 1920
              ? ["WebGL2:5/75/6"]
              : ["WebGL2:5", "WASM:" + stock.id, "WebGL2:6"],
          );
        if (migrated && backend === "webgl2") {
          const ordered = migrated.id === 30 && width === 1920;
          assert.deepEqual(
            first.p.map((p) => p.backend + ":" + p.id),
            ordered
              ? ["WebGL2:5/30/6"]
              : ["WebGL2:5", "WASM:" + migrated.id, "WebGL2:6"],
          );
          for (const p of first.p.filter((x) => x.backend === "WebGL2"))
            assert.deepEqual([p.uploads, p.reads], [1, 1]);
        }
        const sets = [];
        for (const [uid, field, b] of [
          ["start", "Red", family ? 0.3 : 0.4],
          ["end", family ? "Red" : "RR", family ? 0.4 : -0.5],
        ]) {
          await page.click(
            '.layer[data-path="' +
              (uid === "start" ? 0 : g.layers.length - 1) +
              '"] [data-op=select]',
            { timeout: 2500 },
          );
          const samples = await page.evaluate(
            async ({ field, b, count }) => {
              const rows = [];
              for (let j = 0; j < count + 2; j++) {
                const range = document.querySelector(
                  'input[type=range][data-field="params.' + field + '"]',
                );
                if (!range) throw Error("Missing slider " + field);
                const prev = receipts.length;
                const ms = await new Promise((ok, bad) => {
                  const frame = document.querySelector("#frame"),
                    timeout = setTimeout(
                      () => bad(Error(field + " full timeout")),
                      15000,
                    );
                  const obs = new MutationObserver(() => {
                    if (
                      prev < receipts.length &&
                      frame.dataset.resolution === "full" &&
                      document.querySelector("#activity").hidden
                    ) {
                      obs.disconnect();
                      clearTimeout(timeout);
                      ok(performance.now() - t);
                    }
                  });
                  obs.observe(frame, {
                    attributes: true,
                    attributeFilter: ["data-resolution"],
                  });
                  const t = performance.now();
                  range.value = (b - (count + 1 - j) * 0.01).toFixed(2);
                  for (const event of ["input", "change"])
                    range.dispatchEvent(new Event(event, { bubbles: true }));
                });
                rows.push({ ms, worker: receipts.at(-1) });
              }
              return rows.slice(2);
            },
            { field, b, count },
          );
          for (const r of samples) {
            assert.ok(!r.worker.draft);
            if (family || blur || stock || migrated) {
              assert.equal(r.worker.p.at(-1).backend, expectedBackend);
              assert.ok(!r.worker.p.some((p) => p.backend === "fallback"));
            }
            assert.ok(
              r.worker.p.some((x) => x.backend === expectedBackend) ||
                r.worker.p.some((x) => x.hit),
              JSON.stringify(r.worker),
            );
          }
          sets.push({
            field,
            cacheHits: samples.filter((r) => r.worker.p.at(-1)?.hit).length,
            frame: stats(samples.map((x) => x.ms)),
            worker: stats(samples.map((x) => x.worker.ms)),
            samples,
          });
        }
        // Uncached encode in a separate worker, including source decode and transfer.
        const recompute = await page.evaluate(
          async ({ graph, source, backend, url, assets }) => {
            const rows = [];
            for (let i = 0; i < 3; i++) {
              const start = performance.now(),
                worker = new Worker(url, { type: "module" });
              try {
                const data = await new Promise((ok, bad) => {
                  worker.onmessage = ({ data }) =>
                    data.error ? bad(Error(data.error)) : ok(data);
                  worker.onerror = bad;
                  worker.postMessage({
                    graph,
                    assets,
                    backend,
                    source,
                    options: { format: "png" },
                  });
                });
                if (data.blob.type !== "image/png") throw Error("MIME");
                const buf = await data.blob.arrayBuffer();
                const ms = performance.now() - start;
                const digest = Array.from(
                  new Uint8Array(await crypto.subtle.digest("SHA-256", buf)),
                  (b) => b.toString(16).padStart(2, "0"),
                ).join("");
                rows.push({ ms, profile: data.profile, hash: digest });
              } finally {
                worker.terminate();
              }
            }
            return rows;
          },
          {
            graph: g,
            assets,
            source,
            backend,
            url:
              "/assets/" +
              fs
                .readdirSync("dist/assets")
                .find((f) => f.startsWith("worker-") && f.endsWith(".js")),
          },
        );
        for (const r of recompute)
          assert.equal(r.profile[0].backend, expectedBackend);
        const exports = [];
        for (let j = 0; j < (process.env.SHORT ? 1 : 5); j++) {
          await page.selectOption("#quickFormat", "png");
          await page.click("#export");
          const t = performance.now();
          const [file] = await Promise.all([
            page.waitForEvent("download"),
            page.locator("#go").evaluate((b) => b.click()),
          ]);
          const parts = [];
          for await (const buf of await file.createReadStream())
            parts.push(buf);
          const blob = Buffer.concat(parts),
            ms = performance.now() - t;
          assert.equal(sha(downloadedRGBA(blob, width, height)), expected);
          for (const r of recompute) assert.equal(r.hash, sha(blob));
          exports.push({
            bytes: blob.length,
            ms,
            ...(await page.evaluate(() => ({ worker: receipts.at(-1) }))),
          });
        }
        sample();
        const row = {
          width,
          height,
          backend,
          browser: browser.version(),
          slot,
          ...(migrated && { operator: migrated.id, params: migrated.params }),
          source: sha(bytes),
          graph: sha(JSON.stringify(g)),
          rgba: expected,
          cold,
          first,
          sets,
          recompute,
          uncached: stats(recompute.map((r) => r.ms)),
          export: stats(exports.map((x) => x.ms)),
          exports,
          baselineKiB,
          peakKiB,
        };
        rows.push(row);
        console.log(
          width,
          backend,
          cold.toFixed(1),
          first.p[0],
          sets.map((x) => x.frame),
          row.export,
          peakKiB,
        );
        if (process.env.RASTER_PROOF)
          fs.writeFileSync(
            process.env.RASTER_PROOF,
            JSON.stringify(rows, null, 2),
          );
      } finally {
        clearInterval(timer);
        await browser.close();
        await server.close();
      }
    }
    if (process.env.SHORT) break;
  }
} finally {
  await srv.close();
}
