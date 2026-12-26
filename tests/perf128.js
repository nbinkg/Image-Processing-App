// macOS serial smoke on the built worker. Never accept arbitrary large radii at 4K.
import { chromium } from "playwright";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import assert from "node:assert/strict";
import { graph, layer } from "../app/src/graph.js";
import { gaussianWeights } from "../app/src/blur.js";
import { sha } from "../scripts/capture/paper.js";
assert.equal(process.platform, "darwin");
const dir = ".private/cap128/";
fs.mkdirSync(dir, { recursive: true });
const files = fs
  .readdirSync("dist/assets")
  .filter((x) => /^worker-.*\.js$/.test(x));
assert.equal(files.length, 1);
const js = fs.readFileSync("dist/assets/" + files[0], "utf8");
const taps = (w, h, r, a) =>
  w *
  h *
  (gaussianWeights(r * Math.exp(a)).length +
    gaussianWeights(r / Math.exp(a)).length -
    2);
const result = {
  worker: sha(js),
  extremeWorkOnly: taps(3840, 2160, 50, 2),
  cases: [],
};
const server = await chromium.launchServer({ channel: "chrome" });
const rss = () => {
  const ids = new Set([server.process().pid]);
  const rows = execFileSync("ps", ["-axo", "pid=,ppid=,rss="], {
    encoding: "utf8",
  })
    .trim()
    .split("\n")
    .map((l) => l.trim().split(/\s+/).map(Number));
  for (let i = 0; i < 4; i++)
    for (const [pid, ppid] of rows) if (ids.has(ppid)) ids.add(pid);
  return Math.round(
    rows.reduce((s, [pid, , m]) => s + (ids.has(pid) ? m : 0), 0) / 1024,
  );
};
try {
  const b = await chromium.connect(server.wsEndpoint());
  result.chrome = b.version();
  for (const [w, h, r, a] of [
    [512, 512, 14, 0],
    [128, 128, 50, 2],
    [1920, 1080, 14, 0],
    [3840, 2160, 14, 0],
  ]) {
    const work = taps(w, h, r, a),
      prev = result.cases.at(-1);
    if (
      w === 3840 &&
      (prev.full.ms * 4 > 5500 ||
        prev.peakMiB > 1900 ||
        /CPU_Speed_Limit = [0-9]{1,2}\b/.test(
          execFileSync("pmset", ["-g", "therm"], { encoding: "utf8" }),
        ))
    ) {
      result.hold = { w, h, work };
      break;
    }
    const page = await b.newPage();
    await page.context().setOffline(true);
    const baseMiB = rss();
    let peakMiB = baseMiB;
    const timer = setInterval(() => {
      peakMiB = Math.max(peakMiB, rss());
    }, 100);
    console.log("start", w, h, work);
    try {
      const measures = await page.evaluate(
        async ({ js, g, w, h }) => {
          const url = URL.createObjectURL(
            new Blob([js], { type: "text/javascript" }),
          );
          const c = document.createElement("canvas");
          c.width = w;
          c.height = h;
          const ctx = c.getContext("2d"),
            gr = ctx.createLinearGradient(0, 0, w, h);
          gr.addColorStop(0, "#7b2098");
          gr.addColorStop(0.5, "#f4bd27");
          gr.addColorStop(1, "#5fa897");
          ctx.fillStyle = gr;
          ctx.fillRect(0, 0, w, h);
          ctx.fillStyle = "#fff";
          for (let i = 0; i < w; i += 23) ctx.fillRect(i, 16, 3, h / 2);
          const source = { name: "gradient.png", data: c.toDataURL() },
            options = { format: "png" };
          let worker,
            token = 0,
            stale = 0;
          const rows = {};
          async function job(key, args, stop = false) {
            const start = performance.now(),
              id = ++token;
            worker ??= new Worker(url);
            return new Promise((resolve, reject) => {
              const timer = setTimeout(() => {
                worker.terminate();
                reject(Error("deadline " + key));
              }, 12000);
              let events = 0;
              worker.onerror = (e) => {
                clearTimeout(timer);
                reject(Error(e.message));
              };
              worker.onmessage = ({ data: d }) => {
                if (d.token !== id) {
                  stale++;
                  return;
                }
                if (d.progress !== undefined) {
                  events++;
                  if (!stop || !d.progress) return;
                  const t = performance.now();
                  worker.terminate();
                  worker = null;
                  rows.cancel = {
                    progress: d.progress,
                    msToProgress: t - start,
                    terminateCallMs: performance.now() - t,
                  };
                  clearTimeout(timer);
                  resolve();
                  return;
                }
                clearTimeout(timer);
                if (d.error || stop)
                  return reject(Error(d.error || "cancel missed"));
                rows[key] = {
                  ms: performance.now() - start,
                  events,
                  hit: d.profile?.some((p) => p.hit),
                  bytes: d.blob?.size,
                  width: d.img?.width,
                };
                resolve(d);
              };
              worker.postMessage({
                interactive: true,
                heartbeat: true,
                graph: g,
                token: id,
                ...args,
              });
            });
          }
          async function check(blob, img) {
            const bm = await createImageBitmap(blob);
            if (bm.width !== w || bm.height !== h) throw Error("size");
            ctx.drawImage(bm, 0, 0);
            bm.close();
            const bytes = ctx.getImageData(0, 0, w, h).data;
            for (let i = 0; i < bytes.length; i++)
              if (bytes[i] !== img.data[i]) throw Error("RGBA mismatch " + i);
          }
          try {
            await job("draft", { draft: true, source });
            await job("draftWarm", { draft: true });
            worker.terminate();
            worker = null;
            const { img } = await job("full", { source });
            await job("warm", {});
            const e = await job("encode", { options, full: img });
            await check(e.blob, img);
            worker.terminate();
            worker = null;
            const out = await job("coldExport", { source, options });
            await check(out.blob, img);
            const warm = await job("warmExport", { options });
            await check(warm.blob, img);
            if (w === 1920) {
              await job("cancel", { options }, true);
              await job("retry", { source });
            }
            return { ...rows, stale, checkedExports: 3 };
          } finally {
            worker?.terminate();
            URL.revokeObjectURL(url);
          }
        },
        { js, w, h, g: graph([layer(72, { Radius: r, Aspect: a })]) },
      );
      assert.equal(measures.stale, 0);
      const row = { w, h, r, a, work, baseMiB, peakMiB, ...measures };
      result.cases.push(row);
      console.log(JSON.stringify(row));
      fs.writeFileSync(dir + "perf.json", JSON.stringify(result, null, 2));
    } finally {
      clearInterval(timer);
      await page.close();
    }
  }
  fs.writeFileSync(dir + "perf.json", JSON.stringify(result, null, 2));
} finally {
  await server.close();
}
