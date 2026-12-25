// Offline replay. No remote requests, user photos and native images stay local.
import fs from "node:fs";
import assert from "node:assert/strict";
import { encode } from "fast-png";
import { createCanvas, ImageData } from "@napi-rs/canvas";
import { graph, layer } from "../../app/src/graph.js";
import { render } from "../../app/src/render.js";
import { screens, ditherSettings } from "../../app/src/dither.js";
import { png, sha, digest } from "./paper.js";
import { study, previous } from "./study116.js";
import { identity } from "./profiler.js";
import { flatStats } from "./screen116.js";
import { lock } from "../lock.js";
import { write } from "./store.js";

const start = performance.now(),
  old = previous();
const series = [
  ...old,
  ...["sweep", "odd", "isolate", "photo", "bands", "hold"].map((k) =>
    study(k, old),
  ),
];
const proof = {
  engine: digest(lock.engine),
  verifyMs: Math.round(performance.now() - start),
  rows: [],
};
const out = ".private/cap116/proof/";
fs.mkdirSync(out, { recursive: true });
function compare(native, data, w, cut) {
  let mae = 0,
    diff = 0,
    alpha = 0,
    black = 0,
    white = 0,
    dx = 0,
    dy = 0;
  for (let i = 0; i < w * cut * 4; i += 4) {
    const a = native[i + 3] / 255,
      b = data[i + 3] / 255;
    alpha += +(a !== b);
    let changed = a !== b;
    for (let c = 0; c < 3; c++) {
      const j = i + c,
        delta = data[j] - native[j],
        m = data[j] * b - native[j] * a;
      if (delta) changed = true;
      mae += Math.abs(delta);
      black += Math.abs(m);
      white += Math.abs(m + 255 * (a - b));
      if (i % (4 * w))
        dx +=
          Math.abs(data[j] - data[j - 4]) - Math.abs(native[j] - native[j - 4]);
      if (i >= 4 * w)
        dy +=
          Math.abs(data[j] - data[j - 4 * w]) -
          Math.abs(native[j] - native[j - 4 * w]);
    }
    diff += +changed;
  }
  const avg = (n) => +(n / (w * cut * 3)).toFixed(4);
  return {
    diff,
    alpha,
    mae: avg(mae),
    black: avg(black),
    white: avg(white),
    dx: avg(dx),
    dy: avg(dy),
  };
}
// Keep the distributable QA example exclusively Raster-rendered. The native
// panels, all photos and their manifests stay under .private.
const sample = createCanvas(1024, 288);
const art = sample.getContext("2d");
for (const { root, data } of series) {
  const tag = root.split("/").pop(),
    { width: w, height: h } = data.input;
  const load = (file) => png(fs.readFileSync(root + "/" + file), w, h, true);
  const src = load(data.input.file);
  for (const row of data.cases) {
    assert.equal(row.status, "COMPLETE");
    const key = tag + "-" + row.id,
      t = row.target,
      cut = row.size.excludedXYXY[1],
      native = load(row.output.file);
    const rec = {
      key,
      identity: identity(row),
      input: row.input,
      output: row.output,
      target: t,
      receiptKey: row.key,
      profile: row.profile,
    };
    const bands = tag.endsWith("-bands");
    if (bands) rec.flat = { native: flatStats(native, t.pattern === 3) };
    const before =
      { 3: "Oblique", 21: "Staggered dots" }[t.pattern] ??
      ([0, 1, 5, 6, 17].includes(t.pattern) ? screens[t.pattern] : null);
    const options = {
      Palette: t.edit ? "Custom" : t.palette,
      Swatches: t.edit ? t.swatches : [],
      Strength: t.strength,
      Scale: t.step,
      Colors: t.colors,
      Gamma: t.gamma,
    };
    const variants = {};
    if (!t.effect) variants.base = null;
    else {
      const params = ditherSettings(options, t);
      if (before) variants.before = { ...params, Pattern: before };
      if (t.pattern !== 2 && screens[t.pattern]) variants.after = params;
      if (t.palette === "Adaptive" && !t.edit)
        variants.frozen = {
          ...params,
          Palette: "Custom",
          Swatches: row.readback.controls[4].inputs
            .slice(0, t.colors)
            .map((x) => x.value),
        };
    }
    const sheet = createCanvas(
        (1 + Object.keys(variants).length) * w,
        cut + 30,
      ),
      ctx = sheet.getContext("2d");
    const put = (im, name, x) => {
      ctx.putImageData(new ImageData(im.data, w, h), x, 30);
      ctx.fillStyle = "#fff";
      ctx.fillRect(x, 0, w, 30);
      ctx.fillStyle = "#202020";
      ctx.font = "14px sans-serif";
      ctx.fillText(name, x + 6, 20);
    };
    put(native, "Effect.app", 0);
    for (const [i, [name, params]] of Object.entries(variants).entries()) {
      const g = graph(
          params
            ? [layer(30, params, { uid: "solo", operatorVersion: 4 })]
            : [],
        ),
        palettes = {};
      const now = performance.now();
      const frame = render(src, g, null, {}, null, { palettes });
      const renderMs = performance.now() - now,
        stamp = performance.now(),
        bytes = Buffer.from(encode(frame)),
        decoded = png(bytes, w, h, true);
      assert.equal(sha(frame.data), sha(decoded.data));
      rec[name] = {
        graph: g,
        palette: palettes.solo,
        rgba: sha(decoded.data),
        sha: sha(bytes),
        renderMs,
        pngMs: performance.now() - stamp,
        ...compare(native.data, decoded.data, w, cut),
      };
      if (bands) {
        rec.flat[name] = flatStats(decoded, t.pattern === 3);
        if (t.pattern !== 0 && ["before", "after"].includes(name)) {
          const x = name === "before" ? 0 : 512,
            y = t.pattern === 3 ? 0 : 144;
          const im = new ImageData(decoded.data, w, h);
          art.putImageData(im, x, y, 0, 0, 512, 64);
          art.putImageData(im, x, y + 64 - 256, 0, 256, 512, 80);
        }
      }
      if (name === "after") fs.writeFileSync(out + key + "-raster.png", bytes);
      put(
        decoded,
        {
          before: "CAP115",
          after: "CAP116",
          base: "Input",
          frozen: "Fixed UI swatches",
        }[name],
        (i + 1) * w,
      );
    }
    if (tag.endsWith("-odd") && t.effect) {
      // Independent hypothesis only. Preserve v4 alpha in the app.
      const pitch = 2 ** (t.step - 1);
      let miss = 0;
      for (let y = 0; y < cut; y++)
        for (let x = 0; x < w; x++) {
          const cx = Math.min(w - 1, x - (x % pitch) + pitch / 2 - 1),
            cy = Math.min(h - 1, y - (y % pitch) + pitch / 2 - 1);
          let a = 0;
          for (let dy = 0; dy < 2; dy++)
            for (let dx = 0; dx < 2; dx++)
              a +=
                src.data[
                  4 *
                    (Math.min(h - 1, cy + dy) * w + Math.min(w - 1, cx + dx)) +
                    3
                ];
          miss += +(Math.round(a / 4) !== native.data[4 * (w * y + x) + 3]);
        }
      rec.alphaHypothesisMiss = miss;
      rec.opaqueTop = compare(
        native.data,
        png(fs.readFileSync(out + key + "-raster.png"), w, h, true).data,
        w,
        64,
      );
    }
    rec.status = !t.effect
      ? "BASE"
      : !rec.after
        ? "UNMAPPED"
        : rec.after.diff === 0
          ? "ROI_EXACT"
          : !before
            ? "NEW_APPROX"
            : rec.after.rgba === rec.before.rgba
              ? "UNCHANGED"
              : rec.after.mae < rec.before.mae
                ? "LOWER_MAE"
                : "REVIEW";
    fs.writeFileSync(out + key + ".png", sheet.toBuffer("image/png"));
    proof.rows.push(rec);
    console.log(
      key,
      rec.status,
      rec.before?.mae,
      rec.after?.mae,
      rec.after?.diff,
      rec.alphaHypothesisMiss ?? "",
    );
  }
}
if (process.argv.includes("--example"))
  fs.writeFileSync("qa/v101/dither116.png", sample.toBuffer("image/png"));
proof.totalMs = Math.round(performance.now() - start);
write(out + "metrics.json", proof);
fs.writeFileSync(
  out + "index.html",
  `<!doctype html><html lang=vi><meta charset="utf-8"><title>CAP116 · Dither</title>
<style>body{background:#232323;color:white;font:15px/1.45 system-ui;margin:20px}figure{margin:20px 0 40px}div{overflow:auto}img{display:block;background:repeating-conic-gradient(#999 0 25%,#bbb 25% 50%) 0/18px 18px}a{color:#ffcf9e;margin-right:14px;display:inline-block}figcaption{margin-bottom:8px}</style>
<h1>CAP116 · Dither</h1><p>Zoom 100% · 1 px / CSS px · đã bỏ dải watermark. Cột Fixed UI swatches dùng màu đọc từ panel để cô lập lỗi Adaptive. Mode mới chưa có CAP115 tương ứng. Kéo ngang để xem hết.</p>
<button onclick="document.querySelectorAll('img').forEach(i=>i.style.background='black')">Đen</button> <button onclick="document.querySelectorAll('img').forEach(i=>i.style.background='white')">Trắng</button>
<nav>${proof.rows.map((r) => '<a href="#' + r.key + '">' + r.key.slice(10) + "</a>").join("")}</nav>
${proof.rows.map((r) => `<figure id="${r.key}"><figcaption>${r.key} · ${r.status} · MAE RGB ${r.before?.mae ?? "—"} → ${r.after?.mae ?? "—"} · <a href="${r.key}.png">PNG</a></figcaption><div><img loading="lazy" src="${r.key}.png" alt="${r.key}"></div></figure>`).join("")}<a href="metrics.json">Graphs + SHA</a></html>`,
);
