// Opt-in differential against the actual embedded offline worker.
import { chromium } from "playwright";
import fs from "node:fs";
import { fixture } from "../scripts/capture/fixtures117.js";
import { sha } from "../scripts/capture/paper.js";
import { graph, layer, group } from "../app/src/graph.js";
import { decode, encode } from "fast-png";
import assert from "node:assert/strict";
import { write } from "../scripts/capture/store.js";

const out =
  ".private/cap118/" +
  (process.argv.includes("--before") ? "before" : "after") +
  "/";
fs.mkdirSync(out, { recursive: true });
const b = await chromium.launch({ channel: "chrome" });
const baseline = process.argv.includes("--before");
const fileName = baseline ? ".private/cap118/head/Raster.html" : "Raster.html";
const report = { build: sha(fs.readFileSync(fileName)), rows: [] };
if (baseline)
  assert.equal(
    report.build,
    "689fa9ecf56a6066d794587eff133dd37b92c7b9df0f86d8a4da044973abd1c6",
  );
try {
  const p = await b.newPage();
  await p.context().setOffline(true);
  await p.goto(new URL("../" + fileName, import.meta.url).href);
  await p.waitForFunction(
    () => document.querySelector("#frame")?.dataset.resolution === "full",
  );
  const tests = [
    ["permute", 961, 128, 4],
    ["comb", 1025, 513, 18],
    ["colors", 1153, 768, 2],
    ["permute", 1024, 1024, 4, "crop"],
    ["permute", 1147, 321, 4, "prefix"],
    ["permute", 1147, 321, 4, "group"],
  ];
  const file = ".private/capture/dither118-blind/manifest.json";
  if (fs.existsSync(file)) tests.push(["photo", 1296, 1728, 4]);
  for (const [kind, w, h, Colors, mode] of tests) {
    let bytes;
    if (kind === "photo") {
      const { input } = JSON.parse(fs.readFileSync(file));
      const original = fs.readFileSync(
        ".private/capture/dither118-blind/" + input.file,
      );
      assert.equal(sha(original), input.sha256);
      const src = decode(original),
        data = new Uint8Array(w * h * 4);
      for (let i = 0; i < w * h; i++) {
        const a =
          (Math.floor(i / (w * 3)) * src.width + Math.floor((i % w) / 3)) *
          src.channels;
        data.set([src.data[a], src.data[a + 1], src.data[a + 2], 255], i * 4);
      }
      bytes = Buffer.from(encode({ data, width: w, height: h }));
    } else bytes = fixture(kind, w, h);
    const d = layer(30, { Colors, Scale: 2 }, { uid: "solo" });
    const layers =
      mode === "prefix"
        ? [layer(3, { Exposure: -1 }), d]
        : mode === "group"
          ? [group("inside", [d])]
          : [d];
    const g = graph(layers, mode === "crop" ? [0.015, 0, 0.97, 1] : undefined);
    const r = await p.evaluate(
      async ({ source, graph }) => {
        const job = new Worker(window.__RASTER_OFFLINE__.worker);
        const run = (msg) =>
          new Promise((ok, no) => {
            const tid = setTimeout(() => no(Error("deadline")), 10000);
            job.onerror = (err) => {
              clearTimeout(tid);
              no(Error(err.message));
            };
            job.onmessage = ({ data }) => {
              clearTimeout(tid);
              data.error ? no(Error(data.error)) : ok(data);
            };
            job.postMessage({ graph, ...msg });
          });
        try {
          const f = await run({ source });
          const { img } = await run({ draft: true });
          const colors = new Set(f.palettes.solo);
          let outside = 0;
          const observed = new Set();
          for (let i = 0; i < img.data.length; i += 4) {
            let v =
              "#" +
              ((img.data[i] << 16) + (img.data[i + 1] << 8) + img.data[i + 2])
                .toString(16)
                .padStart(6, "0");
            observed.add(v);
            if (!colors.has(v)) outside++;
          }
          const hash = async (data) =>
            Array.from(
              new Uint8Array(await crypto.subtle.digest("SHA-256", data)),
              (x) => x.toString(16).padStart(2, "0"),
            ).join("");
          const c = document.createElement("canvas");
          c.width = Math.min(320, img.width);
          c.height = Math.min(220, img.height);
          c.getContext("2d").putImageData(
            new ImageData(img.data, img.width, img.height),
            Math.floor((c.width - img.width) / 2),
            Math.floor((c.height - img.height) / 2),
          );
          return {
            preview: c.toDataURL().split(",")[1],
            outside,
            total: img.width * img.height,
            palette: [...colors],
            draftColors: [...observed].slice(0, 18),
            rgba: await hash(f.img.data),
            draft: await hash(img.data),
          };
        } finally {
          job.terminate();
        }
      },
      {
        graph: g,
        source: {
          name: kind + ".png",
          data: "data:image/png;base64," + bytes.toString("base64"),
        },
      },
    );
    fs.writeFileSync(
      out + kind + "-" + w + ".png",
      Buffer.from(r.preview, "base64"),
    );
    delete r.preview;
    report.rows.push({ kind, w, h, mode, graph: g, source: sha(bytes), ...r });
    write(out + "draft.json", report);
    console.log(kind, w, mode || "", r.outside, r.total);
  }
} finally {
  await b.close();
}
const before = ".private/cap118/before/draft.json";
if (!process.argv.includes("--before") && fs.existsSync(before)) {
  const key = (r) => [r.source, r.graph, r.rgba];
  assert.deepEqual(
    report.rows.map(key),
    JSON.parse(fs.readFileSync(before)).rows.map(key),
  );
}
if (!baseline)
  assert.equal(
    report.rows.reduce((n, r) => n + r.outside, 0),
    0,
  );
