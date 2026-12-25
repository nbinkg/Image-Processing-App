// Replay verified CAP115 receipts without re-export. Each row has an explicit
// old graph, current graph and (Adaptive only) an isolated fixed-ink control.
import fs from "node:fs";
import { createCanvas, ImageData } from "@napi-rs/canvas";
import { encode } from "fast-png";
import assert from "node:assert/strict";
import { ditherSeries } from "./dither.js";
import { ditherSettings } from "../../app/src/dither.js";
import { layer, graph } from "../../app/src/graph.js";
import { render } from "../../app/src/render.js";
import { png, sha, digest } from "./paper.js";
import { lock } from "../lock.js";

function compare(native, r, w, h) {
  let diff = 0,
    mae = 0,
    edges = 0,
    smoothed = 0;
  for (let y = 0; y < h; y += 8)
    for (let x = 0; x < w; x += 8) {
      const sum = [0, 0, 0];
      for (let j = y; j < y + 8; j++)
        for (let i = x; i < x + 8; i++) {
          let pos = (j * w + i) * 4,
            changed = false;
          for (let k = 0; k < 4; k++) {
            const u = pos + k,
              t = r[u] - native[u];
            changed ||= t !== 0;
            if (k < 3) {
              mae += Math.abs(t);
              sum[k] += t;
              if (i)
                edges +=
                  Math.abs(r[u] - r[u - 4]) -
                  Math.abs(native[u] - native[u - 4]);
            }
          }
          if (changed) diff++;
        }
      smoothed += sum.reduce((a, b) => a + Math.abs(b), 0);
    }
  const avg = (x) => Number((x / (w * h * 3)).toFixed(4));
  return { diff, mae: avg(mae), block8: avg(smoothed), deltaX: avg(edges) };
}
const out = ".private/cap115/proof";
fs.mkdirSync(out, { recursive: true });
const list = [];
for (const tag of [
  "quant",
  "screen",
  "photo",
  "grid",
  "small",
  "field",
  "patterns",
  "sampling",
]) {
  const { root, data } = ditherSeries(tag);
  for (const row of data.cases) {
    assert.equal(row.status, "COMPLETE");
    const {
      width: w,
      height: h,
      excludedXYXY: [, cut],
    } = row.size;
    const src = png(fs.readFileSync(root + "/" + row.input.file), w, h);
    const native = png(fs.readFileSync(root + "/" + row.output.file), w, h);
    const t = row.target,
      key = tag + "-" + row.id;
    const swatches = row.readback.controls[4].inputs
      .slice(0, t.colors)
      .map((c) => c.value);
    const adaptive = t.palette === "Adaptive" && !t.edit;
    const custom = t.edit || ["Monochrome", "Crystals"].includes(t.palette);
    const base = {
      Scale: t.step,
      Colors: t.colors,
      Strength: t.strength,
      Gamma: t.gamma,
      Palette: custom ? "Custom" : t.palette,
      Swatches: custom ? swatches : [],
      Distance: ["RGB", "Perceptual", "OKLab"][t.distance],
      Pattern: { 5: "Cross grid", 21: "Staggered dots" }[t.pattern] ?? "Bayer",
    };
    if (tag === "screen" && row.id === "receipt") base.Distance = "Luma";
    const after = ditherSettings(
      {
        ...base,
        Palette: t.edit ? "Custom" : t.palette,
        Swatches: t.edit ? swatches : [],
      },
      t,
    );
    // Freeze the historical mode names for CAP115 replay.
    if (t.pattern === 3) after.Pattern = "Oblique";
    if (t.pattern === 21) after.Pattern = "Staggered dots";
    const variants = {
      before: layer(30, base, { operatorVersion: 3 }),
      after: layer(30, after, { operatorVersion: 4 }),
    };
    if (adaptive)
      variants.frozen = layer(
        30,
        {
          ...after,
          Palette: "Custom",
          Swatches: swatches,
        },
        { operatorVersion: 4 },
      );
    const sheet = createCanvas(3 * w, cut + 32),
      ctx = sheet.getContext("2d");
    function put(title, i, im) {
      ctx.putImageData(new ImageData(im.data, w, h), i * w, 32);
      ctx.fillStyle = "white";
      ctx.fillRect(i * w, 0, w, 32);
      ctx.fillStyle = "#222";
      ctx.font = "15px sans-serif";
      ctx.fillText(title, i * w + 6, 21);
    }
    put("Effect.app   " + key, 0, native);
    const result = {
      key,
      input: row.input,
      receipt: row.key,
      native: row.output,
      swatches,
    };
    for (const [name, node] of Object.entries(variants)) {
      const g = graph([{ ...node, uid: "solo" }]),
        palettes = {};
      const image = render(src, g, null, {}, null, { palettes });
      if (name !== "before" && (!adaptive || name === "frozen"))
        assert.deepEqual(palettes.solo, swatches);
      const bytes = Buffer.from(encode(image));
      assert.equal(sha(png(bytes, w, h).data), sha(image.data));
      fs.writeFileSync(out + "/" + key + "-" + name + ".png", bytes);
      result[name] = {
        graph: g,
        palette: palettes.solo,
        rgba: sha(image.data),
        png: sha(bytes),
        ...compare(native.data, image.data, w, cut),
      };
      if (name !== "frozen")
        put(
          name === "before" ? "Raster v3" : "Raster v4",
          name === "before" ? 1 : 2,
          image,
        );
    }
    fs.writeFileSync(out + "/" + key + ".png", sheet.toBuffer("image/png"));
    list.push(result);
    console.log(
      key,
      result.before.mae,
      result.after.mae,
      result.after.diff,
      result.after.block8,
      result.after.deltaX,
      result.frozen?.mae ?? "",
    );
  }
}
fs.writeFileSync(
  out + "/metrics.json",
  JSON.stringify({ engine: digest(lock.engine), list }, null, 2),
);

// Existing PRISM exports are appearance controls only. They predate full
// readback and have a separate ROI. Identical repeats are not new evidence.
const legacy = JSON.parse(fs.readFileSync("qa/v8/prism-manifest.json"));
const records = legacy.records.filter((r) => r.id === "effect:dither"),
  nativePath = (r) =>
    (process.env.RASTER_PRISM_DIR || "DOTAudit") + "/" + r.file;
const proof = [];
if (records.length && records.every((r) => fs.existsSync(nativePath(r)))) {
  const bytes = fs.readFileSync("samples/prism8.png");
  assert.equal(sha(bytes), legacy.source);
  const width = 107,
    height = 151,
    cut = 130;
  const src = png(bytes, width, height),
    canvas = createCanvas(width * 3, cut),
    ctx = canvas.getContext("2d");
  for (const r of records) {
    const buf = fs.readFileSync(nativePath(r));
    assert.equal(sha(buf), r.sha256);
    const native = png(buf, width, height);
    ctx.putImageData(new ImageData(native.data, width, height), 0, 0);
    const row = {
      ...r,
      source: legacy.source,
      roi: [0, 0, width, cut],
      status: "APPEARANCE_ONLY",
    };
    for (const version of [3, 4]) {
      const graphState = graph([
        layer(30, version === 3 ? { Pattern: "Bayer" } : {}, {
          operatorVersion: version,
        }),
      ]);
      const image = render(src, graphState),
        rgba = png(Buffer.from(encode(image)), width, height).data;
      assert.equal(sha(rgba), sha(image.data));
      let mae = 0,
        diff = 0;
      for (let pos = 0; pos < cut * width * 4; pos += 4) {
        let error = 0;
        for (let c = 0; c < 3; c++)
          error += Math.abs(rgba[pos + c] - native.data[pos + c]);
        mae += error;
        if (error) diff++;
      }
      row["v" + version] = {
        graph: graphState,
        sha: sha(rgba),
        mae: mae / (width * cut * 3),
        diff,
      };
      ctx.putImageData(
        new ImageData(rgba, width, height),
        width * (version - 2),
        0,
      );
    }
    proof.push(row);
  }
  fs.writeFileSync(out + "/prism.json", JSON.stringify(proof, null, 2));
  fs.writeFileSync(out + "/prism.png", canvas.toBuffer("image/png"));
}
const table = list.toSorted(
  (a, b) =>
    Number(!a.key.startsWith("photo-")) - Number(!b.key.startsWith("photo-")),
);
fs.writeFileSync(
  out + "/index.html",
  `<!doctype html><html lang="vi"><meta charset="utf-8"><title>CAP115 · Dither</title>
<style>body{background:#212125;color:#eee;font:16px/1.5 system-ui;margin:24px}a{color:#f6cb88}figure{margin:24px 0 40px}figure div{overflow:auto}img{display:block}figcaption{margin-bottom:10px}nav{max-width:1100px}nav a{display:inline-block;margin:0 16px 4px 0}</style>
<h1>CAP115 · Dither</h1><p>Effect.app · Raster v3 · Raster v4. Mỗi pixel ảnh chiếm một CSS pixel khi zoom 100%. Kéo ngang nếu màn hình hẹp.</p>
<p>Solo, Normal 100%, crop đầy đủ, không mask. Đã loại dải dưới chứa watermark. Game dùng bốn màu và thông số Dither của Gameboy Camera. Seed hãng chưa biết.</p>
<nav>${table.map((x) => '<a href="#' + x.key + '">' + x.key + "</a>").join("")}</nav>
${table.map(({ key, before, after, input }) => `<figure id="${key}"><figcaption><strong>${key}</strong> · ${input.width} × ${input.height} · MAE RGB ${before.mae} → ${after.mae} · MAE màu trung bình ô 8×8 ${before.block8} → ${after.block8} · ${after.diff ? after.diff + " pixel khác" : "ROI_EXACT"} · <a href="${key}.png">Ảnh</a></figcaption><div><img loading="lazy" alt="${key}" src="${key}.png"></div></figure>`).join("")}
${proof.length ? '<h2>PRISM · tham khảo ngoại hình, hai lần xuất giống hệt</h2><img src="prism.png" alt="PRISM">' : ""}
<p><a href="metrics.json">Graph, hash và số đo</a></p></html>`,
);
