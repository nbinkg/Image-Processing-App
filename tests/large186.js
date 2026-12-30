// Use a separate server for each frozen app directory. Large test data stays
// local, and only digests and resource counters leave the browser.
import { createServer } from "vite";
import { chromium } from "playwright";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import assert from "node:assert/strict";
import { decode } from "fast-png";
const lifecycle = process.argv.includes("--lifecycle");
const out = process.env.CAP186_RUN;
if (!out || fs.existsSync(out))
  throw Error("Provide a fresh CAP186_RUN directory");
fs.mkdirSync(out, { recursive: true });
const sha = (data) => createHash("sha256").update(data).digest("hex");
const result = [];
const prior = process.env.CAP185_APP;
const samples = () =>
  execFileSync("ps", ["-axo", "pid=,ppid=,rss=,comm="], { encoding: "utf8" })
    .trim()
    .split("\n")
    .map((l) => l.trim().split(/ +/))
    .filter((r) => r.slice(3).join(" ").includes("Google Chrome"));
for (const root of [prior, "app"].filter(Boolean)) {
  const base = root === prior;
  const server = await createServer({
    root,
    server: { host: "127.0.0.1", watch: null, hmr: false },
    optimizeDeps: { noDiscovery: true },
  });
  const before = new Set(samples().map((r) => r[0]));
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    await server.listen();
    for (const [w, h] of [
      [1920, 1080],
      [3840, 2160],
      [6000, 4000],
    ]) {
      const page = await browser.newPage();
      await page.goto(server.resolvedUrls.local[0] + "src/io.js");
      let peak = 0;
      const sample = () => {
        const rows = samples().filter((r) => !before.has(r[0]));
        const ids = new Set([String(process.pid)]);
        for (let i = 0; i < 5; i++)
          for (const [pid, ppid] of rows) if (ids.has(ppid)) ids.add(pid);
        const rss = rows.reduce(
          (n, [pid, , rss]) => n + (ids.has(pid) ? Number(rss) : 0),
          0,
        );
        peak = Math.max(peak, rss);
      };
      const timer = setInterval(sample, 180);
      try {
        const download =
          lifecycle || (!base && w >= 3840)
            ? page.waitForEvent("download", { timeout: 180000 })
            : null;
        const r = await page.evaluate(
          async ({ w, h, base, lifecycle }) => {
            const { layer, graph } = await import("/src/graph.js"),
              { render } = await import("/src/render.js"),
              { pilot } = await import("/src/pilot.js");
            const hash = async (data) =>
              Array.from(
                new Uint8Array(await crypto.subtle.digest("SHA-256", data)),
                (v) => v.toString(16).padStart(2, "0"),
              ).join("");
            const data = new Uint8ClampedArray(4 * w * h);
            for (let i = 0; i < w * h; i++) {
              const x = i % w,
                y = (i / w) | 0;
              data[4 * i] = (x + 3 * y) & 255;
              data[4 * i + 1] = (x ^ y) & 255;
              data[4 * i + 2] = (x * 7 - y) & 255;
              data[4 * i + 3] = 255;
            }
            const s = { data, width: w, height: h },
              g = graph([
                layer(8),
                layer(13, {
                  InkBlend: "3 · Overlay",
                  Threshold: 113,
                  BlendStrength: 0.64,
                }),
                layer(15),
              ]);
            const t = performance.now();
            const exec = pilot("auto"),
              init = performance.now() - t;
            const one = async (g, ref = false) => {
              const profile = [],
                start = performance.now(),
                rgba = render(s, g, null, {}, null, {
                  executor: ref ? undefined : exec,
                  profile,
                }).data;
              const ms = performance.now() - start;
              return { ms, hash: await hash(rgba), profile };
            };
            const first = await one(g, !lifecycle && base && w === 6000);
            const ret = {
              w,
              h,
              base,
              input: await hash(data),
              init,
              first,
              warm: [],
            };
            if (w === 1920) {
              const group = graph([
                { ...layer(8), opacity: 0.62, blend: "Screen" },
                layer(13),
                layer(15),
              ]);
              ret.wrapped = await one(group);
              ret.wrappedWarm = [];
              for (let j = 0; j < 5; j++)
                for (const [test, target, expected] of [
                  [g, ret.warm, first],
                  [group, ret.wrappedWarm, ret.wrapped],
                ]) {
                  const x = await one(test);
                  if (x.hash !== expected.hash) throw Error("warm mismatch");
                  target.push(x.ms);
                }
            }
            if (lifecycle) {
              const { PrefixCache } = await import("/src/accelerate.js");
              const cache = new PrefixCache();
              g.layers.forEach((l, i) => {
                l.uid = "layer" + i;
              });
              ret.edits = [];
              for (const [index, key] of [
                [0, "Red"],
                [2, "Gamma"],
              ]) {
                for (let i = 0; i < 6; i++) {
                  const update = structuredClone(g),
                    l = update.layers[index];
                  if (i % 2 === 0) l.params[key] = 1.18;
                  const profile = [],
                    start = performance.now();
                  const output = render(s, update, null, {}, null, {
                    executor: exec,
                    profile,
                    cache,
                    active: l.uid,
                  });
                  const ms = performance.now() - start;
                  const digest = await hash(output.data);
                  if ((digest === first.hash) !== !!(i % 2))
                    throw Error("active edit stale");
                  ret.edits.push({ index, ms, profile, hash: digest });
                }
              }
              if (w !== 1920)
                for (let j = 0; j < 5; j++) {
                  const row = await one(g);
                  if (row.hash !== first.hash) throw Error("warm mismatch");
                  ret.warm.push(row.ms);
                }
            }
            if (lifecycle || (!base && w >= 3840)) {
              const { output, sourceFile, pixels } = await import("/src/io.js");
              const source = await sourceFile(
                new File([await output(s, { format: "png" })], "test.png", {
                  type: "image/png",
                }),
              );
              const worker = new Worker("/src/worker.js", { type: "module" });
              let frame;
              const request = (options) =>
                new Promise((resolve, reject) => {
                  worker.onerror = (e) => reject(Error(e.message));
                  worker.onmessage = ({ data }) =>
                    data.error ? reject(Error(data.error)) : resolve(data);
                  worker.postMessage(
                    {
                      token: options ? 2 : 1,
                      backend: "auto",
                      graph: g,
                      options,
                      source: options || frame ? undefined : source,
                      decodedSource: options ? undefined : frame,
                    },
                    !options && frame ? [frame.data.buffer] : [],
                  );
                });
              const start = performance.now();
              if (lifecycle) {
                const main = await pixels(source);
                if (!base) frame = { ...main, data: main.data.slice() };
              }
              const { img, profile } = await request();
              ret.previewMs = performance.now() - start;
              ret.preview = await hash(img.data);
              ret.previewProfile = profile;
              if (
                ret.preview !== first.hash ||
                img.width !== w ||
                img.height !== h
              )
                throw Error("preview differs");
              const at = performance.now();
              const file = await request({ format: "png" });
              ret.exportMs = performance.now() - at;
              ret.exportProfile = file.profile;
              worker.terminate();
              if (file.blob.type !== "image/png") throw Error("MIME");
              const a = document.createElement("a");
              a.href = URL.createObjectURL(file.blob);
              a.download = "proof.png";
              a.click();
            }
            return ret;
          },
          { w, h, base, lifecycle },
        );
        if (download) {
          const file = await download,
            buf = fs.readFileSync(await file.path());
          const { width, height, data, channels, depth } = decode(buf, {
            checkCrc: true,
          });
          assert.deepEqual([width, height, channels, depth], [w, h, 4, 8]);
          assert.equal(sha(data), r.first.hash);
          r.png = { bytes: buf.length, sha: sha(buf), rgba: sha(data) };
        }
        if (!base && prior) {
          const prev = result.find((item) => item.w === w && item.base);
          assert.deepEqual(
            r.edits?.map((x) => x.hash),
            prev.edits?.map((x) => x.hash),
          );
          assert.equal(r.input, prev.input);
          assert.equal(r.first.hash, prev.first.hash);
          assert.equal(r.wrapped?.hash, prev.wrapped?.hash);
        }
        sample();
        r.browserTreeRssKiB = peak;
        result.push(r);
        fs.writeFileSync(
          out + "/results.json",
          JSON.stringify(result, null, 2),
        );
        console.log(
          base ? "baseline" : "current",
          w,
          Math.round(r.first.ms),
          peak,
          r.first.profile.map((p) => p.backend + ":" + p.id),
        );
      } finally {
        clearInterval(timer);
        await page.close();
      }
    }
  } finally {
    await browser.close();
    await server.close();
  }
}
