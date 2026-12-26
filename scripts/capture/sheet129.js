// Build a local 1:1 proof from the cached wave and the matched prefix receipts.
import { createCanvas, ImageData } from "@napi-rs/canvas";
import fs from "node:fs";
import assert from "node:assert/strict";
import { png, sha, digest } from "./paper.js";
import { lock } from "../lock.js";
const dir = ".private/cap129/",
  wave = ".private/cap118/75-" + digest(lock.engine).slice(0, 12) + "/";
const W = 312,
  H = 92,
  gap = 12,
  pad = 24,
  stride = 126;
const proof = [];
function add(label, src, x, y, old = "v3") {
  const p = wave + "mix128-" + src;
  const get = (s) =>
    png(
      fs.readFileSync(p + s + ".png"),
      960,
      src.includes("Photo") ? 500 : 216,
    );
  const a = get("-" + old),
    b = get("");
  proof.push({ label, ims: [a, a, b], x: [x, x + 480, x + 480], y });
}
add(
  "01   Paper Towel Print   /   Overlay 52%    ·    Tile 1.00    /    v3 → v4",
  "overlay-solo",
  60,
  0,
);
add(
  "02   Receipt   /   Screen 100%    ·    Fill 1.00    /    bản chính CAP128 → v4",
  "receiptPhoto-solo",
  60,
  220,
  "procedural",
);
add(
  "03   Receipt   /   chart    ·    v3 → v4    /    điểm (185, 0) ở hàng đầu tiên",
  "receipt-solo",
  29,
  0,
);
add(
  "04   Receipt   /   ảnh thật    ·    v3 → v4    /    vùng sáng ở cạnh trên",
  "receiptPhoto-solo",
  0,
  0,
);
add(
  "05   Dot Matrix   /   Screen 52%    ·    Tile 1.00    /    v3 → v4",
  "dotPhoto-solo",
  60,
  224,
);
add(
  "06   Bvel Wave   /   Screen 100%    ·    Fill 1.40    /    v3 → v4",
  "bvelPhoto-solo",
  60,
  224,
);
add(
  "07   Contour Lines   /   Stretch    ·    v3 → v4    /    chuyển tiếp vùng trắng",
  "contour-solo",
  168,
  0,
);
const root = ".private/capture/mix129-towel/",
  m = JSON.parse(fs.readFileSync(root + "manifest.json"));
const read = (p) => png(fs.readFileSync(p), 480, 320);
const native = read(root + m.cases.find((r) => r.id === "full").output.file);
const old = read(".private/cap128/local.png"),
  fresh = read(dir + "full.png");
assert.equal(sha(old.data), sha(fresh.data));
proof.push({
  label:
    "08   Paper Towel Print   /   cả 5 lớp    ·    v3 → v4    /    lệch từ Displacement",
  ims: [native, old, fresh],
  x: [85, 85, 85],
  y: 90,
});
const canvas = createCanvas(
  W * 3 + pad * 2 + gap * 2,
  proof.length * stride + 110,
);
const c = canvas.getContext("2d");
c.fillStyle = "#141516";
c.fillRect(0, 0, canvas.width, canvas.height);
function text(s, x, y, font, color = "#fff") {
  c.fillStyle = color;
  c.font = font;
  c.fillText(s, x, y);
}
text(
  "RASTER    /    CAP129      ·      LAYER MIX     75",
  pad,
  32,
  "bold 17px Arial",
);
text(
  "1:1     /     RGB     /     480 × 320   +   480 × 640",
  canvas.width - 275,
  32,
  "13px Arial",
  "#bfc4c8",
);
for (const [j, s] of ["Effect.app", "Raster trước", "Raster sau"].entries())
  text(
    s,
    pad + j * (W + gap),
    65,
    "bold 18px Arial",
    j === 2 ? "#b7ed83" : "#fff",
  );
for (const [i, { label, ims, x, y }] of proof.entries()) {
  const top = pad + stride * i + 82;
  text(label, pad, top - 10, "14px Arial", "#cfd3d6");
  for (const [j, im] of ims.entries()) {
    const tile = new Uint8ClampedArray(W * H * 4);
    for (let k = 0; k < H; k++) {
      const start = ((y + k) * im.width + x[j]) * 4;
      tile.set(im.data.subarray(start, start + W * 4), k * W * 4);
    }
    c.putImageData(new ImageData(tile, W, H), pad + j * (W + gap), top);
  }
}
fs.writeFileSync(dir + "compare.png", canvas.toBuffer("image/png"));
