// Chrome only, one measured device at a time. Keep the frozen Vite app separate.
import { createServer } from "vite";
import { chromium } from "playwright";
import fs from "node:fs";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
const [root, out, prior] = process.argv
  .slice(2)
  .filter((v) => v !== "--presets" && v !== "--graph");
assert.ok(root && out && !fs.existsSync(out), "use a fresh JSON output path");
const server = await createServer({
  root,
  server: { host: "127.0.0.1", watch: null, hmr: false },
  optimizeDeps: { noDiscovery: true },
});
const browser = await chromium.launch({ channel: "chrome" });
const cases = [];
const old = prior ? JSON.parse(fs.readFileSync(prior)) : null;
try {
  await server.listen();
  if (process.argv.includes("--presets")) {
    const p = await browser.newPage();
    await p.goto(server.resolvedUrls.local[0] + "src/io.js");
    const rows = await p.evaluate(async () => {
      const { catalog } = await import("/src/recipes.js");
      const { graph } = await import("/src/graph.js");
      const width = 1920,
        height = 1080;
      const data = new Uint8ClampedArray(width * height * 4);
      for (let i = 0; i < width * height; i++) {
        let v = Math.imul(i, 0x9e3779b1);
        data.set([v & 255, (v >>> 13) & 255, v >>> 24, 255], i * 4);
      }
      const sha = async (a) =>
        Array.from(
          new Uint8Array(await crypto.subtle.digest("SHA-256", a)),
          (v) => v.toString(16).padStart(2, "0"),
        ).join("");
      const rows = [];
      for (const ref of [
        "teal and peach",
        "amber print",
        "twilight",
        "mixed media",
      ]) {
        const node = catalog.find((r) => r.ref === "preset:" + ref).node;
        const times = [],
          profiles = [],
          digests = [];
        const start = performance.now();
        const worker = new Worker("/src/worker.js", { type: "module" });
        try {
          for (let i = 0; i < 6; i++) {
            const t = i === 0 ? start : performance.now();
            const msg = await new Promise((resolve, reject) => {
              const timer = setTimeout(
                () => reject(Error("Worker timeout " + ref)),
                60000,
              );
              worker.onerror = (e) => reject(Error(e.message));
              worker.onmessage = ({ data: d }) => {
                if (d.error || d.token !== i) reject(Error(d.error || "token"));
                if (d.img) {
                  clearTimeout(timer);
                  resolve(d);
                }
              };
              worker.postMessage({
                decodedSource: { width, height, data },
                token: i,
                graph: graph([node]),
                backend: "auto",
              });
            });
            times.push(performance.now() - t);
            profiles.push(msg.profile);
            digests.push(await sha(msg.img.data));
          }
        } finally {
          worker.terminate();
        }
        rows.push({
          ref,
          width,
          height,
          input: await sha(data),
          graph: await sha(
            new TextEncoder().encode(
              JSON.stringify(node, (k, v) => (k === "uid" ? undefined : v)),
            ),
          ),
          times,
          profiles,
          digests,
        });
      }
      return rows;
    });
    for (const row of rows) {
      if (old) {
        const prev = old.find((v) => v.ref === row.ref);
        for (const key of ["graph", "input", "digests"])
          assert.deepEqual(row[key], prev[key], row.ref + " " + key);
      }
      console.log(
        row.ref,
        row.times.map(Math.round),
        row.profiles[1].map((v) => [v.backend, v.id]),
      );
    }
    fs.writeFileSync(out, JSON.stringify(rows));
    await p.close();
  } else
    for (const [w, h] of [
      [1920, 1080],
      [3840, 2160],
      [6000, 4000],
    ]) {
      for (const id of process.argv.includes("--graph")
        ? ["nested", "gradient", "sigma"]
        : w === 6000
          ? ["tail", "soft"]
          : w === 3840
            ? ["tail", "soft", "box", "bookends"]
            : ["tail", "soft", "box", "bookends", "group", "first", "tone"]) {
        const p = await browser.newPage();
        await p.goto(server.resolvedUrls.local[0] + "src/io.js");
        let peak = 0;
        const sample = () => {
          const group = new Set([String(process.pid)]);
          const rows = execFileSync("ps", ["-axo", "pid=,ppid=,rss=,comm="], {
            encoding: "utf8",
          })
            .trim()
            .split("\n")
            .map((l) => l.trim().split(/ +/))
            .filter((r) => r.slice(3).join(" ").includes("Google Chrome"));
          for (let i = 0; i < 6; i++)
            for (const [a, b] of rows) if (group.has(b)) group.add(a);
          peak = Math.max(
            peak,
            rows.reduce((s, [a, , v]) => s + (group.has(a) ? +v : 0), 0),
          );
        };
        const timer = setInterval(sample, 160);
        let r;
        try {
          r = await p.evaluate(
            async ({ w, h, id }) => {
              const { layer, graph, group, mask } =
                await import("/src/graph.js");
              const { pilot } = await import("/src/pilot.js");
              const { render } = await import("/src/render.js");
              const { PrefixCache } = await import("/src/accelerate.js");
              const data = new Uint8ClampedArray(w * h * 4);
              for (let i = 0; i < w * h; i++) {
                let k = i * 4,
                  j = Math.imul(i, 0x9e3779b1);
                data[k] = j & 255;
                data[k + 1] = (j >>> 13) & 255;
                data[k + 2] = j >>> 24;
                data[k + 3] = 255;
              }
              const hash = async (a) =>
                Array.from(
                  new Uint8Array(await crypto.subtle.digest("SHA-256", a)),
                  (x) => x.toString(16).padStart(2, "0"),
                ).join("");
              const src = { width: w, height: h, data };
              const ls =
                id === "nested"
                  ? [
                      layer(8),
                      group("outer", [layer(33), group("inner", [layer(47)])]),
                      layer(15),
                    ]
                  : id === "gradient"
                    ? [
                        layer(33),
                        {
                          ...group("screen", [layer(8), layer(15)]),
                          opacity: 0.65,
                          blend: "Screen",
                          masks: [mask("Gradient")],
                        },
                        layer(47),
                        layer(15),
                      ]
                    : id === "sigma"
                      ? [layer(2), layer(72, { Radius: 2.25 }), layer(15)]
                      : id === "bookends"
                        ? [layer(8), layer(63), layer(44), layer(15)]
                        : id === "group"
                          ? [
                              {
                                ...group("bench", [layer(8), layer(15)]),
                                opacity: 0.65,
                                blend: "Screen",
                                masks: [mask("Gradient")],
                              },
                              layer(7),
                            ]
                          : id === "box"
                            ? [
                                layer(71, {
                                  Strength: 5,
                                  Radius: 2,
                                  Threshold: 1,
                                  Ringing: 0.2,
                                }),
                              ]
                            : id === "soft"
                              ? [
                                  layer(8),
                                  layer(71, { Strength: -0.57, Radius: 2 }),
                                  layer(15),
                                ]
                              : id === "tone"
                                ? [layer(8), layer(3), layer(5), layer(15)]
                                : [layer(8), layer(33), layer(47), layer(15)];
              const pos = id === "first" ? 0 : ls.length - 1;
              ls.forEach((l, i) => (l.uid = "l" + i));
              const g = graph(ls),
                key =
                  id === "first" ? "Red" : id === "box" ? "Strength" : "Gamma";
              const cache = new PrefixCache();
              const exec = pilot("auto"),
                times = [],
                digests = [],
                profiles = [];
              for (let i = 0; i < 6; i++) {
                const edit = structuredClone(g);
                if (i)
                  edit.layers[pos].params[key] =
                    id === "box"
                      ? 5 - i * 0.1
                      : Number((1 + i * 0.06).toFixed(2));
                const profile = [],
                  t = performance.now();
                const result = render(src, edit, null, {}, null, {
                  executor: exec,
                  cache,
                  active: ls[pos].uid,
                  profile,
                });
                times.push(performance.now() - t);
                digests.push(await hash(result.data));
                profiles.push(profile);
              }
              return {
                w,
                h,
                id,
                times,
                profiles,
                digests,
                input: await hash(data),
                wasmBytes: exec.wasmBytes,
                cacheBytes: cache.bytes,
              };
            },
            { w, h, id },
          );
          sample();
        } finally {
          clearInterval(timer);
          await p.close();
        }
        r.peakKiB = peak;
        if (old) {
          const prev = old.find((x) => x.id === id && x.w === w);
          assert.equal(prev.input, r.input);
          assert.deepEqual(r.digests, prev.digests, id);
        }
        cases.push(r);
        fs.writeFileSync(out, JSON.stringify(cases));
        console.log(
          w,
          id,
          r.times.map(Math.round),
          r.profiles[2].map((e) => [
            e.backend ?? "cache",
            e.id,
            e.uploads,
            Math.round(e.ms || 0),
          ]),
          r.wasmBytes,
          r.peakKiB,
        );
      }
    }
} finally {
  await browser.close();
  await server.close();
}
