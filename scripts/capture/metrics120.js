import { sha } from "./paper.js";
import { createCanvas, ImageData } from "@napi-rs/canvas";
import assert from "node:assert/strict";
import { decode } from "fast-png";
import fs from "node:fs";
// Read verified wave outputs only. Private PNG and CSV are never published here.
import path from "node:path";
const root = process.argv[2];
const write = (file, buf) => fs.writeFileSync(path.join(root, file), buf);
function read(id, tag) {
  const row = find(id, tag);
  const manifest = JSON.parse(fs.readFileSync(row.manifest + "/manifest.json"));
  const r = manifest.cases[0];
  assert.equal(r.key, row.receipt);
  assert.equal(r.input.sha256, row.input);
  const bytes = fs.readFileSync(row.manifest + "/" + r.output.file);
  assert.equal(sha(bytes), row.hash);
  return {
    r,
    src: manifest.input,
    ref: decode(bytes),
    cut: r.size.excludedXYXY[1],
  };
}
const wave = JSON.parse(fs.readFileSync(path.join(root, "wave.json")));
const rows = wave.rows.filter((r) => r.key.startsWith("print120-"));
assert.ok(
  rows.length && rows.some((r) => r.id === 58) && rows.some((r) => r.id === 60),
  "Run qa:wave -- --scope=58,60 first",
);
const local = (r) => {
  const im = decode(
    fs.readFileSync(".private/cap117/cache/" + r.cache + ".png"),
  );
  assert.equal(sha(im.data), r.rgba);
  return im;
};
const table = [
  "case,role,inputSHA,sourceRGBA,stateSHA,nativeSHA,rasterRGBA,width,height,roiBottomExclusive,MAE,block8,peakRGBA,alphaMAE,patchNativeMean,patchLocalMean,patchNativeRMS,patchLocalRMS,patchNativeLag,patchLocalLag,areaNative,areaLocal",
];
function patch(im) {
  // Gray 128. Horizontal lag excludes the step at x=320. Red<128 is
  // a diagnostic threshold for K geometry, not the native ink formula.
  let sum = 0,
    sq = 0,
    d = 0,
    n = 0,
    black = 0;
  for (let y = 80; y < 176; y++)
    for (let x = 256; x < 319; x++) {
      const i = (y * 512 + x) * 4 + 1,
        v = im.data[i];
      sum += v;
      sq += v * v;
      d += (v - im.data[i + 4]) ** 2;
      n++;
      if (im.data[i - 1] < 128) black++;
    }
  const mu = sum / n,
    v = sq / n - mu ** 2;
  return [
    mu,
    Math.sqrt(Math.max(0, v)),
    v ? 1 - d / (2 * n * v) : NaN,
    black / n,
  ].map((x) => (Number.isFinite(x) ? +x.toFixed(4) : ""));
}
const find = (id, tag) =>
  rows.find((r) => r.key === "print120-" + id + "-" + tag);
const count = [0, 0],
  spent = [0, 0],
  receipts = new Set();
for (const row of rows) {
  const tag = row.manifest.split("-").at(-1);
  const { r, src, ref, cut } = read(row.id, tag);
  const out = local(row),
    isolated = row.key.includes("isolated");
  assert.equal(r.output.sha256, row.hash);
  if (!receipts.has(row.receipt)) {
    const j = row.id === 58 ? 0 : 1;
    count[j]++;
    spent[j] += r.profile.totalMs;
    receipts.add(row.receipt);
  }
  const measure = src.width === 512 && !r.target.prefix;
  const [a, b] = measure
    ? [ref, out].map(patch)
    : [Array(4).fill(""), Array(4).fill("")];
  const q = a.flatMap((x, i) => [x, b[i]]);
  table.push(
    [
      row.key.slice(9),
      row.role,
      row.input,
      row.sourceRGBA,
      row.state,
      row.hash,
      row.rgba,
      src.width,
      src.height,
      cut - (isolated ? 16 : 0),
      row.metrics.mae,
      row.metrics.block,
      row.peak,
      row.metrics.alpha,
      ...q,
    ].join(","),
  );
  if (
    row.role === "CANDIDATE" &&
    [
      "K",
      "gain",
      "angle",
      "shape1",
      "shape2",
      "shape3",
      "shape4",
      "shape5",
      "shape6",
      "grain",
      "large",
      "hard",
      "contrast",
      "max",
    ].includes(tag)
  )
    console.log(tag, q.map((x) => Number(x).toFixed(2)).join(" "));
}
console.log(count, spent);
write("metrics120.csv", table.join("\n") + "\n");
for (const [name, panels] of Object.entries({
  proof: [
    [58, "plain", 165, 213],
    [58, "kiteDry"],
    [58, "kite"],
    [58, "large", 160, 84],
    [60, "K", 162, 66],
    [60, "kiteK"],
    [60, "kite"],
    [60, "hold"],
  ],
  screens: [
    "K",
    "shape1",
    "shape2",
    "shape3",
    "shape4",
    "shape5",
    "shape6",
    "gain",
    "lineAngle",
  ].map((t) => [60, t, 144, 75]),
  prefix: [
    [58, "prefix"],
    [58, "full"],
    [60, "prefix"],
    [60, "full"],
  ],
})) {
  const prefix = name === "prefix",
    w = 288,
    h = name === "screens" ? 88 : 132,
    canvas = createCanvas(w * (prefix ? 2 : 3), (h + 24) * panels.length),
    ctx = canvas.getContext("2d");
  ctx.fillStyle = "#161619";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = "#eee";
  ctx.font = "13px monospace";
  for (const [j, [id, tag, x = 20, y = 130]] of panels.entries()) {
    const { ref } = read(id, tag),
      top = j * (h + 24);
    for (let [k, im] of [
      ref,
      local(find(id, tag)),
      ...(prefix ? [] : [local(find(id, tag + "-v2"))]),
    ].entries()) {
      ctx.fillText(
        [
          id + " " + tag + " / Native",
          prefix ? "Raster factory" : "CAP119 / mapped",
          "v2 / trial",
        ][k],
        k * w + 5,
        top + 17,
      );
      ctx.putImageData(
        new ImageData(new Uint8ClampedArray(im.data), im.width, im.height),
        k * w - x,
        top + 24 - y,
        x,
        y,
        w,
        h,
      );
    }
  }
  write(name + ".png", canvas.toBuffer("image/png"));
}
