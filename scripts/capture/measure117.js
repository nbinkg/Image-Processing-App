import fs from "node:fs";
import assert from "node:assert/strict";
import { createCanvas, ImageData } from "@napi-rs/canvas";
import { archive, experiment } from "./study117.js";
import { identity } from "./profiler.js";
import { digest, png } from "./paper.js";
import { write } from "./store.js";
import { cachedFrame, outcome } from "./evaluate.js";
import { graph, layer } from "../../app/src/graph.js";
import { render } from "../../app/src/render.js";
import { ditherSettings } from "../../app/src/dither.js";
import { lock } from "../lock.js";
const start = performance.now(),
  refs = archive();
const series = refs.concat(
  ["steps", "alpha", "quant", "detail", "blind"].map((tag) =>
    experiment(tag, refs),
  ),
);
const out = ".private/cap117/proof/",
  engine = digest(lock.engine);
fs.mkdirSync(out, { recursive: true });
const proof = {
  engine,
  verifiedMs: performance.now() - start,
  rows: [],
  hits: 0,
  renderMs: 0,
  pngMs: 0,
};
for (const { root, data } of series) {
  const { width: w, height: h } = data.input,
    read = (f) => png(fs.readFileSync(root + "/" + f), w, h, true);
  const source = read(data.input.file),
    seriesId = root.split("/").at(-1);
  for (const row of data.cases) {
    assert.equal(row.status, "COMPLETE");
    const key = seriesId + "-" + row.id,
      t = row.target,
      ref = read(row.output.file),
      cut = row.size.excludedXYXY[1];
    const params = ditherSettings(
      {
        Palette: t.edit ? "Custom" : t.palette,
        Swatches: t.edit ? t.swatches : [],
        Scale: t.step,
        Strength: t.strength,
        Colors: t.colors,
        Gamma: t.gamma,
      },
      t,
    );
    const variants = {};
    if (!t.effect) variants.base = [];
    else {
      if (t.pattern !== 2)
        variants.before = [
          layer(30, params, { uid: "solo", operatorVersion: 4 }),
        ];
      variants.after = [layer(30, params, { uid: "solo" })];
      if (t.palette === "Adaptive" && !t.edit)
        variants.fixed = [
          layer(
            30,
            {
              ...params,
              Palette: "Custom",
              Swatches: row.readback.controls[4].inputs
                .slice(0, t.colors)
                .map((x) => x.value),
            },
            { uid: "solo" },
          ),
        ];
    }
    const canvas = createCanvas(
        w * (1 + Object.keys(variants).length),
        cut + 28,
      ),
      ctx = canvas.getContext("2d");
    function put(i, img, title) {
      ctx.putImageData(new ImageData(img.data, w, h), i * w, 28);
      ctx.fillStyle = "white";
      ctx.fillRect(i * w, 0, w, 28);
      ctx.fillStyle = "#151515";
      ctx.font = "14px sans-serif";
      ctx.fillText(title, i * w + 5, 20);
    }
    put(0, ref, "Effect.app");
    const rec = {
      key,
      source: data.input,
      state: identity(row),
      target: t,
      receipt: row.key,
      output: row.output,
      manifest: seriesId,
      profile: row.profile,
    };
    for (const [i, [variant, nodes]] of Object.entries(variants).entries()) {
      const g = graph(nodes),
        palettes = {};
      const { hit, frame, meta } = cachedFrame(
        ".private/cap117/cache",
        { engine, source, graph: g },
        () => ({
          frame: render(source, g, null, {}, null, { palettes }),
          palettes,
        }),
      );
      if (hit) proof.hits++;
      else {
        proof.renderMs += meta.renderMs;
        proof.pngMs += meta.pngMs;
      }
      rec[variant] = { graph: g, ...meta, ...outcome(ref, frame, cut) };
      put(
        i + 1,
        frame,
        {
          before: "v4",
          after: "v5",
          fixed: "v5 + panel swatches",
          base: "Input",
        }[variant],
      );
    }
    fs.writeFileSync(out + key + ".png", canvas.toBuffer("image/png"));
    proof.rows.push(rec);
    console.log(
      key,
      rec.after?.miss,
      rec.before?.mae,
      rec.after?.mae,
      rec.before?.block,
      rec.after?.block,
      rec.fixed?.block,
    );
  }
}
proof.totalMs = performance.now() - start;
write(out + "metrics.json", proof);
fs.writeFileSync(
  out + "index.html",
  `<!doctype html><meta charset=utf-8><title>CAP117 Dither</title><style>body{background:#222;color:white;font:15px system-ui}a{color:#ffa;margin-right:10px}figure{margin:25px 0;overflow:auto}img{display:block;background:repeating-conic-gradient(#777 0 25%,#bbb 25% 50%) 0/16px 16px}</style><h1>CAP117 · Dither</h1>100% · 1 pixel / CSS px · ROI ngoài watermark · <button onclick="document.querySelectorAll('img').forEach(i=>i.style.background='black')">Đen</button><button onclick="document.querySelectorAll('img').forEach(i=>i.style.background='white')">Trắng</button><p>${proof.rows.map((r) => '<a href="#' + r.key + '">' + r.key.slice(10) + "</a>").join("")}</p>${proof.rows.map((r) => '<figure id="' + r.key + '"><a href="' + r.key + '.png">' + r.key + "</a> MAE 8×8 " + (r.before?.block ?? "—") + " → " + (r.after?.block ?? "—") + '<img loading="lazy" src="' + r.key + '.png"></figure>').join("")}`,
);
console.log(proof.rows.length, proof.hits, proof.totalMs);
