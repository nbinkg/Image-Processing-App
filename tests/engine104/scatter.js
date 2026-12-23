import fs from "node:fs";
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { encode, decode } from "fast-png";
import { graph, layer } from "../../app/src/graph.js";
import { sha } from "../../scripts/lock.js";
const dir = ".private/r104/";
fs.mkdirSync(dir, { recursive: true });
const width = 96,
  height = 64,
  data = new Uint8ClampedArray(width * height * 4);
for (let y = 0; y < height; y++)
  for (let x = 0; x < width; x++) {
    const v = (x * 255) / (width - 1),
      c = ((x >> 3) ^ (y >> 3)) & 1;
    data.set(
      y < 20
        ? [v, v, v, 255]
        : y < 40
          ? [v, c * 235, 255 - v, 255]
          : [
              (x * 37) % 256,
              (y * 71) % 256,
              255 * c,
              x < 10 ? 0 : x < 22 ? 127 : 255,
            ],
      4 * (y * width + x),
    );
  }
const src = { width, height, data },
  bytes = encode(src);
const input = sha(bytes),
  source = {
    name: "field6.png",
    data: "data:image/png;base64," + Buffer.from(bytes).toString("base64"),
  };
fs.writeFileSync(dir + "field6.png", bytes);
const swapBytes = encode({
  ...src,
  data: Uint8Array.from(data, (x, i) => (i % 4 === 3 ? x : 255 - x)),
});
const swap = {
  name: source.name,
  data: "data:image/png;base64," + Buffer.from(swapBytes).toString("base64"),
};
fs.writeFileSync(dir + "swap.png", swapBytes);
const b = await chromium.launch({ channel: "chrome" });
const out = {
  chrome: b.version(),
  html: sha(fs.readFileSync("Raster.html")),
  input,
  rows: [],
  errors: [],
};
const save = () =>
  fs.writeFileSync(dir + "scatter.json", JSON.stringify(out, null, 1));
try {
  const p = await b.newPage();
  await p.context().setOffline(true);
  await p.goto(new URL("../../Raster.html", import.meta.url).href);
  await p.waitForFunction(() => document.querySelector("#activity").hidden);
  const graphs = Array.from({ length: 4 }, (_, i) =>
    graph([
      layer(
        43,
        {
          SizeMode: "Range",
          Seed: [27, 28, 27, 27][i],
          ...(i >= 2 ? { Shape: "Sprite", Scan: "sprite" } : {}),
        },
        { uid: "scatter" },
      ),
    ]),
  );
  out.graphs = graphs;
  const prior = new Map();
  for (let block = 0; block < 20; block++) {
    const results = await p.evaluate(
      async ({ block, source, swap, graphs }) => {
        const w = new Worker(window.__RASTER_OFFLINE__.worker);
        const encoder =
          block % 2 ? new Worker(window.__RASTER_OFFLINE__.worker) : w;
        let token = block * 100;
        const run = async (args, worker = w) =>
          new Promise((res, rej) => {
            const t = ++token,
              tm = setTimeout(() => rej(Error("timeout " + t)), 5000);
            worker.onmessage = ({ data }) => {
              if (data.token !== t || data.error)
                rej(Error(data.error || "token mismatch"));
              clearTimeout(tm);
              res(data);
            };
            worker.postMessage({ ...args, token: t });
          });
        const results = [];
        // Mirror main.paint on the same canvas after deliberately dirtying it.
        const canvas = document.createElement("canvas"),
          ctx = canvas.getContext("2d");

        try {
          for (let i of [0, 0, 1, 0, 2, 2, 3, 2]) {
            const assets = i >= 2 ? { sprite: i === 2 ? source : swap } : {};
            const args = { graph: graphs[i], assets };
            const full = await run({
              ...args,
              source: results.length ? null : source,
              interactive: true,
            });
            const reuse = await run({
              full: full.img,
              options: { format: "png" },
            });
            const fresh = await run(
              {
                ...args,
                source: encoder === w ? null : source,
                options: { format: "png" },
              },
              encoder,
            );
            ctx.scale(2, 3);
            ctx.globalAlpha = 0.25;
            ctx.globalCompositeOperation = "multiply";
            canvas.width = full.img.width;
            canvas.height = full.img.height;
            const reset =
              ctx.getTransform().isIdentity &&
              ctx.globalAlpha === 1 &&
              ctx.globalCompositeOperation === "source-over";
            ctx.putImageData(
              new ImageData(full.img.data, canvas.width, canvas.height),
              0,
              0,
            );
            const read = ctx.getImageData(
              0,
              0,
              canvas.width,
              canvas.height,
            ).data;
            let opaqueMismatch = 0,
              partialMismatch = 0;
            for (let k = 0; k < read.length; k++)
              if (read[k] !== full.img.data[k]) {
                if (full.img.data[k - (k % 4) + 3] === 255) opaqueMismatch++;
                else partialMismatch++;
              }
            results.push({
              canvas: { reset, opaqueMismatch, partialMismatch },
              separate: encoder !== w,
              block,
              i,
              tokens: [full.token, reuse.token, fresh.token],
              hit: !!full.profile[0]?.hit,
              reused: reuse.reused,
              preview: Array.from(full.img.data),
              recompute: Array.from(
                new Uint8Array(await fresh.blob.arrayBuffer()),
              ),
              reuse: Array.from(new Uint8Array(await reuse.blob.arrayBuffer())),
            });
          }
        } finally {
          if (encoder !== w) encoder.terminate();
          w.terminate();
        }
        return results;
      },
      { block, source, swap, graphs },
    );
    for (const { preview, recompute, reuse, ...r } of results) {
      const img = Uint8Array.from(preview);
      const key = r.i;
      const log = {
        ...r,
        seed: graphs[key].layers[0].params.Seed,
        asset: key === 2 ? input : key === 3 ? sha(swapBytes) : null,
        preview: sha(img),
      };
      assert.equal(r.reused, true);
      for (const [name, arr] of [
        ["reuse", reuse],
        ["recompute", recompute],
        ["repeat", null],
      ]) {
        const other = arr
          ? decode(Uint8Array.from(arr)).data
          : (prior.get(key) ?? img);
        log[name] = sha(other);
        if (log[name] !== log.preview) {
          const diff = Uint8Array.from(img, (v, i) => Math.abs(v - other[i]));
          const stem = "scatter-" + r.tokens[0] + "-" + name;
          for (const [k, d] of Object.entries({ preview: img, other, diff }))
            fs.writeFileSync(
              dir + stem + "-" + k + ".png",
              encode({ width, height, data: d }),
            );
          out.errors.push({
            stem,
            channels: diff.filter(Boolean).length,
            max: Math.max(...diff),
            ...log,
          });
        }
      }
      prior.set(key, img);
      out.rows.push(log);
    }
    save();
  }
  console.log(
    out.rows.length,
    "full, reused PNG, recomputed PNG. hits",
    out.rows.filter((x) => x.hit).length,
    "differences",
    out.errors.length,
    "first",
    out.rows[0].preview,
  );
  assert.equal(out.rows.length, 160);
  assert.ok(out.rows.every((r) => r.canvas.reset && !r.canvas.opaqueMismatch));
  assert.notEqual(sha(prior.get(2)), sha(prior.get(3)));
  assert.equal(out.errors.length, 0);
} finally {
  save();
  await b.close();
}
