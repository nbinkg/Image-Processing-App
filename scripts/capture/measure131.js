// Offline replay of verified UI receipts. No asset leaves the local QA directory.
import fs from "node:fs";
import assert from "node:assert/strict";
import { createCanvas, ImageData } from "@napi-rs/canvas";
import { encode } from "fast-png";
import { png, sha } from "./paper.js";
import { assertReceipt } from "./series.js";
import { dir, check } from "./pink131.js";
import { graph, layer, operatorFlags } from "../../app/src/graph.js";
import { render } from "../../app/src/render.js";
import { scanMap } from "../../app/src/blur.js";
import { resolveFactory } from "../../app/src/recipes.js";
import "./preload.js";
const read = (name) => JSON.parse(fs.readFileSync(dir + "/" + name + ".json"));
const folder = ".private/cap131/";
fs.mkdirSync(folder, { recursive: true });
const m = read("manifest"),
  panel = read("pink");
const refs = {};
for (const row of m.cases) {
  assert.equal(row.status, "COMPLETE");
  const b = fs.readFileSync(dir + "/" + row.output.file);
  assertReceipt(row, b, check);
  const im = png(b, row.input.width, row.input.height);
  assert.equal(sha(im.data), row.output.rgba);
  assert.equal(
    sha(fs.readFileSync(dir + "/" + row.input.file)),
    row.input.sha256,
  );
  refs[row.id] = im;
}
const key = panel.assets[6].sha;
for (const i of [2, 5, 6]) {
  assert.equal(panel.assets[i].sha, key);
  assert.deepEqual(panel.assets[i].image, [1254, 1254]);
}
const raw = fs.readFileSync(".private/cap128/assets/" + key);
assert.equal(sha(raw), key);
const assets = { [key]: png(raw, 1254, 1254) };
const ref = "preset:pink paint brush",
  prior = resolveFactory(ref).node;
const fresh = structuredClone(prior);
function map(slot, id, operatorVersion, params) {
  const l = fresh.layers.find((l) => l.slot === slot);
  assert.equal(l.id, id);
  l.operatorVersion = operatorVersion;
  delete l.material;
  Object.assign(
    l.params,
    { [id === 75 ? "Source" : "Map"]: "Scan", Scan: key, Fit: "Tile" },
    params,
  );
}
const curve = (i, n) =>
  panel.panels[i].points
    .slice(0, n)
    .map(([x, y]) => [parseFloat(x), +(100 - parseFloat(y)).toFixed(3)]);
const nums = (i) => panel.panels[i].numbers;
map("s3207fa3e0702", 44, 3, {
  Zoom: nums(6)[1],
  MapBlur: nums(6)[2],
  Angle: 0,
  Amount: nums(6)[3],
  MapCurve: curve(6, 2),
});
map("s96e88dbc3534", 65, 2, {
  Radius: 0,
  Zoom: nums(5)[1],
  Strength: nums(5)[2],
  HighlightBoost: nums(5)[3],
  TextureInfluence: nums(5)[4],
  MapCurve: curve(5, 4),
});
map("s300d48466bd9", 75, 5, {
  Mix: nums(2)[1],
  Zoom: nums(2)[2],
  Rotation: nums(2)[3],
  MixCurve: curve(2, 4),
  High: parseFloat(panel.panels[2].points.at(-1)[0]) / 100,
  Shoulder: 0.5,
});
const chart = png(fs.readFileSync(dir + "/" + panel.input.file), 480, 480),
  photo = png(fs.readFileSync(dir + "/" + read("photo").file), 480, 640);
const rows = [],
  summary = [];
function measure(a, b, cut, start = 0) {
  assert.equal(a.width, b.width);
  assert.equal(a.height, b.height);
  let sum = 0,
    count = 0,
    max = 0;
  const hist = new Uint32Array(256);
  for (let i = 4 * start * a.width; i < 4 * cut * a.width; i += 4) {
    let z = 0;
    for (let k = 0; k < 3; k++) {
      let e = Math.abs(a.data[i + k] - b.data[i + k]);
      sum += e;
      z = Math.max(z, e);
    }
    assert.equal(a.data[i + 3], b.data[i + 3]);
    count++;
    hist[z]++;
    max = Math.max(max, z);
  }
  let remain = count * 0.99,
    p99 = 0;
  while ((remain -= hist[p99]) > 0) p99++;
  return { mae: +(sum / count / 3).toFixed(4), p99, max };
}
function row(
  tag,
  src,
  native,
  nodes,
  region,
  cut = native.height === 480 ? 360 : 500,
  custom,
) {
  const images = [native],
    r = { tag, input: sha(src.data), native: sha(native.data), cut, region };
  for (const [col, node] of [
    ["before", prior],
    ["after", fresh],
  ]) {
    const g = graph(nodes(node, col)),
      start = performance.now(),
      im = custom ? custom(src, g, col) : render(src, g, null, assets);
    const ms = +(performance.now() - start).toFixed(1);
    images.push(im);
    r[col] = { ...measure(native, im, cut), rgba: sha(im.data), ms, g };
    if (region || col === "after")
      fs.writeFileSync(folder + tag + "-" + col + ".png", encode(im));
  }
  if (region) rows.push({ tag, images, region });
  summary.push(r);
  console.log(
    tag,
    r.before.mae,
    r.after.mae,
    "p99",
    r.after.p99,
    "max",
    r.after.max,
    r.after.ms,
  );
  return images;
}
const prefix = (n) => (node) => [{ ...node, layers: node.layers.slice(0, n) }];
const single = (i) => (node) => [node.layers[i]];
const grid = [0, 0, 480, 140],
  crop = [0, 46, 480, 225],
  face = [0, 30, 480, 341];
row("D", chart, refs.d, single(0), grid);
const v2 = {
  ...fresh.layers[0],
  operatorVersion: 2,
  params: { ...fresh.layers[0].params },
};
delete v2.params.MapBlur;
const attempt = render(chart, graph([v2]), null, assets);
const diagnostics = { v2: measure(refs.d, attempt, 360) };
for (const [id, l] of [
  ["map0", fresh.layers[0]],
  ["map16", fresh.layers[0]],
  ["texture", fresh.layers[1]],
]) {
  const p = { ...l.params, ...operatorFlags(l) };
  if (id === "map0") p.mapBlur = 0;
  const field = scanMap(480, 480, p, assets);
  const data = new Uint8ClampedArray(480 * 480 * 4);
  for (let j = 0; j < field.length; j++)
    data.set([field[j], field[j], field[j], 255], j * 4);
  diagnostics[id] = measure(refs[id], { data, width: 480, height: 480 }, 360);
}
for (const [id, out] of [
  ["map0", "d0"],
  ["map16", "d"],
]) {
  const l = {
    ...v2,
    params: { ...v2.params, Scan: "debug", Fit: "Fill", Zoom: 1 },
  };
  diagnostics["field-" + id] = measure(
    refs[out],
    render(chart, graph([l]), null, { debug: refs[id] }),
    340,
  );
}
const line = {};
for (const q of [0, 25, 50]) {
  const n = "line" + q;
  line[q] = row(
    n,
    chart,
    refs[n],
    (node) => {
      const l = structuredClone(node.layers[1]);
      Object.assign(l.params, { Strength: q * 0.01, HighlightBoost: 0 });
      return [l];
    },
    q ? [0, 212, 480, 95] : null,
  );
}
function profile(img, zero) {
  const delta = Array.from({ length: 66 }, (_, x) => {
    let z = 0,
      n = 0;
    for (let y = 220; y < 355; y++)
      for (let c of [92, 240, 388])
        for (let sign of [-1, 1]) {
          let i = (y * 480 + c + x * sign) * 4;
          z += img.data[i] - zero.data[i];
          n++;
        }
    return z / n;
  });
  const sum = delta.slice(1).reduce((s, x) => s + x, 0);
  return {
    spread: Math.sqrt(delta.reduce((s, x, i) => s + i * i * x, 0) / sum),
    delta,
  };
}
for (const q of [25, 50])
  diagnostics["profile" + q] = line[q].map((img, i) =>
    profile(img, line[0][i]),
  );
row("T-from-D", refs.d, refs.dt, single(1), grid, 304);
row("DT", chart, refs.dt, prefix(2), null);
row("Bloom-from-DT", refs.dt, refs.bloom, single(2), grid, 270);
row("Bloom", chart, refs.bloom, prefix(3));
row("Gradient-from-Bloom", refs.bloom, refs.grad, single(3));
row("Gradient", chart, refs.grad, prefix(4));
row("Mix-from-Gradient", refs.grad, refs.mix, single(4), crop);
row("Mix", chart, refs.mix, prefix(5));
row("Pink-full", chart, refs.full, prefix(6), crop);
row("Photo-D", photo, refs.photoD, single(0), face);
row("Photo-T-from-D", refs.photoD, refs.photoDT, single(1), face, 450);
row("Photo-DT", photo, refs.photoDT, prefix(2));
row("Photo-Pink", photo, refs.photoFull, prefix(6), face);
const towel = resolveFactory("preset:paper towel print").node;
row("Photo-Paper-Towel", photo, refs.photoTowel, () => [towel], face);
fs.writeFileSync(
  folder + "results.json",
  JSON.stringify({ key, diagnostics, summary }, null, 2),
);
const sheet = createCanvas(
    1488,
    66 + rows.reduce((s, r) => s + r.region[3] + 40, 0),
  ),
  ctx = sheet.getContext("2d");
ctx.fillStyle = "#1a191e";
ctx.fillRect(0, 0, sheet.width, sheet.height);
ctx.fillStyle = "white";
ctx.font = "20px sans-serif";
[
  "Effect.app   •   PNG",
  "Raster   •   CAP130",
  "Raster   •   CAP131 trial",
].forEach((s, i) => ctx.fillText(s, 12 + i * 492, 34));
let y = 55;
ctx.font = "15px sans-serif";
for (const {
  tag,
  images,
  region: [x0, y0, w, h],
} of rows) {
  ctx.fillText(tag + "     y " + y0 + "–" + (y0 + h - 1), 12, y + 19);
  for (const [j, im] of images.entries())
    ctx.putImageData(
      new ImageData(new Uint8ClampedArray(im.data), im.width, im.height),
      12 + j * 492 - x0,
      y + 28 - y0,
      x0,
      y0,
      w,
      h,
    );
  y += 40 + h;
}
fs.writeFileSync(folder + "compare.png", sheet.toBuffer("image/png"));
