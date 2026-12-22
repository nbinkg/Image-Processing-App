import fs from "node:fs";
import { execFileSync } from "node:child_process";
import { createCanvas, loadImage } from "@napi-rs/canvas";
import { decode } from "fast-png";
import { createHash } from "node:crypto";
import originals from "../app/src/originals.json" with { type: "json" };
import { recipes } from "../app/src/recipes.js";
globalThis.OffscreenCanvas = createCanvas;
const commits = [
  "fcd4d68",
  "e36fae0",
  "6dad42a",
  "13cbc1e",
  "7966d31",
  "05a2c4b",
  "31a17e4",
];
const sha = (data) => createHash("sha256").update(data).digest("hex");
const dir = "qa/v8/history/";
fs.mkdirSync(dir, { recursive: true });
const engines = [];
for (let i = 0; i <= commits.length; i++) {
  const d = ".private/v8/v" + (i + 1);
  if (i < 7) {
    fs.mkdirSync(d, { recursive: true });
    execFileSync("tar", ["xf", "-", "-C", d], {
      input: execFileSync("git", ["archive", commits[i], "app/src"], {
        maxBuffer: 12000000,
      }),
    });
  }
  const base = "../" + (i < 7 ? d + "/" : "") + "app/src/";
  engines.push(
    Object.assign(
      {},
      ...(await Promise.all(
        ["recipes", "graph", "render"].map((k) => import(base + k + ".js")),
      )),
    ),
  );
}
const current = engines[7],
  prior = engines[6];
const source = "samples/portrait7.png";
const board = createCanvas(96, 128),
  bc = board.getContext("2d");
bc.drawImage(await loadImage(source), 0, 0, 96, 128);
const input = bc.getImageData(0, 0, 96, 128);
const results = [],
  teal = [];
for (const path of [
  "samples/portrait7.png",
  "samples/night7.png",
  "samples/kite6.png",
  "samples/orbital.png",
]) {
  const src = decode(fs.readFileSync(path));
  const ref = "preset:teal and peach";
  const hashes = engines.map((e) =>
    sha(
      e.render(src, e.graph([e.recipes.find((r) => r.ref === ref).node])).data,
    ),
  );
  const original = sha(
    current.render(src, current.graph([originals.port[ref]])).data,
  );
  const migrated = current.render(
    src,
    current.graph([originals.port[ref]]),
  ).data;
  const v1 = engines[0].render(
    src,
    engines[0].graph([engines[0].recipes.find((r) => r.ref === ref).node]),
  ).data;
  const compare = {
    opaque: 0,
    partial: 0,
    hidden: 0,
    alpha: 0,
    black: 0,
    white: 0,
  };
  for (let i = 0; i < migrated.length; i += 4) {
    if (!migrated.subarray(i, i + 4).some((v, k) => v !== v1[i + k])) continue;
    const a = migrated[i + 3],
      b = v1[i + 3];
    compare.alpha += Number(a !== b);
    compare[a === 255 ? "opaque" : a ? "partial" : "hidden"]++;
    for (const bg of [0, 255])
      compare[bg === 0 ? "black" : "white"] += Number(
        [0, 1, 2].some(
          (k) =>
            Math.round((migrated[i + k] * a + bg * (255 - a)) / 255) !==
            Math.round((v1[i + k] * b + bg * (255 - b)) / 255),
        ),
      );
  }
  teal.push({
    compare,
    path,
    width: src.width,
    height: src.height,
    source: sha(src.data),
    hashes,
    original,
    same: original === hashes[0],
  });
}
console.log(
  "Teal",
  teal.map((r) => [r.path, r.same]),
);
const headings = [
  "v1",
  "v2",
  "v3",
  "v4",
  "v5",
  "v6",
  "v7",
  "v8 Match",
  "v8 Original",
];
for (let i = 0; i < recipes.length; i += 12) {
  const sheet = createCanvas(1240, 72 + Math.min(12, recipes.length - i) * 138),
    c = sheet.getContext("2d");
  c.fillStyle = "#18181b";
  c.fillRect(0, 0, sheet.width, sheet.height);
  c.fillStyle = "#f1f2f4";
  c.font = "bold 18px sans-serif";
  c.fillText(
    "RASTER   /   PORTRAIT 7     •     CPU     /     96 × 128",
    18,
    28,
  );
  c.font = "bold 14px sans-serif";
  headings.forEach((k, j) => c.fillText(k, 225 + j * 112, 57));
  for (const [row, r] of recipes.slice(i, i + 12).entries()) {
    const y = 68 + row * 138;
    c.fillStyle = "#eeeeef";
    c.font = "bold 14px sans-serif";
    c.fillText(r.number + "   " + r.name, 15, y + 64, 192);
    let meta = { ref: r.ref, outputs: [] };
    for (const [j, e] of [...engines, current].entries()) {
      const node =
        j === 8
          ? originals.port[r.ref]
          : e.recipes.find((q) => q.ref === r.ref)?.node;
      if (!node) {
        meta.outputs.push(null);
        continue;
      }
      try {
        const graph = e.graph([node]),
          data = e.render(input, graph).data;
        const out = bc.createImageData(96, 128);
        out.data.set(data);
        bc.putImageData(out, 0, 0);
        c.drawImage(board, 225 + j * 112, y);
        meta.outputs.push({
          graph: sha(JSON.stringify(graph)),
          rgba: sha(data),
        });
        if (j < 7) {
          const record = meta.outputs.at(-1);
          try {
            const converted = current.unpack(e.pack(graph)).g;
            record.reopened = sha(current.render(input, converted).data);
            record.preserved = record.reopened === record.rgba;
          } catch (err) {
            record.migrationError = err.message;
          }
        }
        if (j === 6) {
          const g = current.unpack(prior.pack(graph)).g;
          meta.reopened = sha(current.render(input, g).data);
          meta.migrationSame = meta.reopened === sha(data);
        }
      } catch (e) {
        meta.outputs.push({ error: e.message });
      }
    }
    results.push(meta);
  }
  const file = String(i / 12 + 1).padStart(2, "0") + ".jpg";
  fs.writeFileSync(dir + file, sheet.toBuffer("image/jpeg", 93));
  console.log(file);
}
fs.writeFileSync(
  dir + "index.json",
  JSON.stringify(
    {
      source,
      sourceHash: sha(fs.readFileSync(source)),
      input: sha(input.data),
      width: 96,
      height: 128,
      commits,
      headings,
      teal,
      results,
    },
    null,
    2,
  ),
);
console.log(
  "failed",
  results.filter((r) => r.outputs.some((o) => o?.error)).map((x) => x.ref),
  "migration changes",
  results.filter((r) => !r.migrationSame).map((x) => x.ref),
);
const focus = [
  "teal and peach",
  "faded copy",
  "riso print",
  "shift",
  "abstract comics",
  "receipt",
];
const src = decode(fs.readFileSync(source)),
  canvas = createCanvas(1016, 76 + focus.length * 272),
  ctx = canvas.getContext("2d");
ctx.fillStyle = "#17171a";
ctx.fillRect(0, 0, canvas.width, canvas.height);
ctx.fillStyle = "#f8f5f2";
ctx.font = "bold 16px sans-serif";
ctx.fillText("RASTER   /   PORTRAIT 7    ·    180 × 248    /    CPU", 22, 28);
const versions = [0, 6, 7, 8];
for (let [col, j] of versions.entries()) {
  const x = 196 + col * 205;
  ctx.fillStyle = "#e0ee92";
  ctx.fillText(headings[j], x, 60);
  for (const [row, name] of focus.entries()) {
    const ref = "preset:" + name,
      e = engines[Math.min(7, j)];
    const n =
      j === 8 ? originals.port[ref] : e.recipes.find((r) => r.ref === ref).node;
    const pixels = e.render(src, e.graph([n]));
    const data = ctx.createImageData(src.width, src.height);
    data.data.set(pixels.data);
    const y = 74 + row * 272;
    ctx.putImageData(data, x, y);
    if (!col) {
      ctx.fillStyle = "#f8f5f2";
      ctx.fillText(n.name, 22, y + 120, 161);
    }
  }
}
fs.writeFileSync(dir + "focus.png", canvas.toBuffer("image/png"));
fs.writeFileSync(
  dir + "index.html",
  `<!doctype html><html lang="vi"><meta charset=utf-8><title>Raster 0.8 · Portrait7</title><style>body{background:#18181b;color:#eeecea;font:16px/1.6 system-ui;max-width:1240px;margin:3vw auto}a{color:#cdf092;margin-right:16px}img{display:block;max-width:100%;margin:40px 0}</style><h1>Raster 0.8 · Portrait7</h1>Chọn số thứ tự preset. V1–v7 chạy cả engine và recipe lịch sử. Cột Original là công thức v1 chạy trên renderer mới. Dry Brush chưa có ở v1–v2. Ảnh JPEG để xem, hash RGBA để kiểm. <a href="index.json">Dữ liệu</a><p>${Array.from({ length: 12 }, (_, i) => '<a href="#s' + i + '">' + (i * 12 + 1) + "–" + Math.min(143, (i + 1) * 12) + "</a>").join("")}</p><img src="focus.png" alt="Sáu preset ở kích thước gốc">${Array.from({ length: 12 }, (_, i) => '<img id="s' + i + '" src="' + String(i + 1).padStart(2, "0") + '.jpg" alt="Nhóm ' + (i + 1) + '">').join("")}</html>`,
);
