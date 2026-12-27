// Offline CAP132 replay. Verify file, state and input before using any ROI.
import fs from "node:fs";
import assert from "node:assert/strict";
import { createCanvas, ImageData } from "@napi-rs/canvas";
import { encode } from "fast-png";
import { png, sha } from "./paper.js";
import { assertReceipt } from "./series.js";
import { render } from "../../app/src/render.js";
import { graph, layer } from "../../app/src/graph.js";
import { resolveFactory } from "../../app/src/recipes.js";
import { brushScan } from "../../app/src/mixStock.js";
import "./preload.js";
const root = ".private/cap132/",
  read = (f) => JSON.parse(fs.readFileSync(f + ".json")),
  old = read(root + "before/results");
const records = {},
  summary = [],
  rows = [];
let count = 0;
for (const name of [
  "pink131",
  "pink132",
  "led132",
  "bloom132",
  "field132",
  "spread132",
  "filter132",
]) {
  const { check, dir } = await import("./pink131.js?batch=" + name);
  const m = read(dir + "/manifest");
  for (const row of m.cases) {
    if (row.status !== "COMPLETE") {
      assert.equal(name + "/" + row.id, "led132/full");
      continue;
    }
    const b = fs.readFileSync(dir + "/" + row.output.file),
      src = fs.readFileSync(dir + "/" + row.input.file);
    assert.equal(sha(src), row.input.sha256);
    assertReceipt(row, b, check);
    const decode = (bytes) => png(bytes, row.input.width, row.input.height);
    const n = decode(b);
    assert.equal(sha(n.data), row.output.rgba);
    records[name + "/" + row.id] = { row, n, src: decode(src) };
    count++;
  }
}
assert.equal("stock:sha256:" + old.key, brushScan);
const base = read(".private/capture/pink131/pink");
for (const i of [2, 5, 6]) assert.equal(base.assets[i].sha, old.key);
const native = (id, b = "pink131") => records[b + "/" + id].n;
const src = records["pink131/d"].src,
  photo = records["pink131/photoD"].src;
const pink = resolveFactory("preset:pink paint brush").node,
  led = resolveFactory("preset:pink led").node;
const before = old.summary.find((r) => r.tag === "Pink-full").after.g.layers[0];
const asset = fs.readFileSync("app/src/mix/" + old.key + ".png");
assert.equal(sha(asset), old.key);
const scratch = { [old.key]: png(asset, 1254, 1254) };
const legacy = (await import("../../.private/cap132/head/app/src/recipes.js"))
  .resolveFactory;
function metric(a, b, cut) {
  let sum = 0,
    max = 0,
    over5 = 0;
  assert.equal(a.width, b.width);
  assert.equal(a.height, b.height);
  for (let i = 0; i < a.width * cut * 4; i++) {
    if (i % 4 === 3) {
      assert.equal(a.data[i], b.data[i]);
      continue;
    }
    const d = Math.abs(a.data[i] - b.data[i]);
    sum += d;
    max = Math.max(max, d);
    over5 += d > 5;
  }
  return { mae: +(sum / (3 * a.width * cut)).toFixed(4), max, over5 };
}
function compare(tag, input, ref, prior, next, cut, roi) {
  let r = { tag, input: sha(input.data), native: sha(ref.data), cut, roi },
    images = [ref];
  for (const [id, obj] of [
    ["before", prior],
    ["after", next],
  ]) {
    let g = graph([obj]),
      t = performance.now(),
      out = render(input, g, null, scratch);
    r[id] = {
      ...metric(ref, out, cut),
      rgba: sha(out.data),
      ms: +(performance.now() - t).toFixed(2),
      g,
    };
    images.push(out);
    if (roi) fs.writeFileSync(root + tag + "-" + id + ".png", encode(out));
  }
  console.log(tag, r.before.mae, r.after.mae, r.after.max);
  summary.push(r);
  if (roi) rows.push({ tag, images, roi });
}
const one = (tag, input, n, i, h, roi) =>
  compare(tag, input, n, before.layers[i], pink.layers[i], h, roi);
const grid = [0, 140],
  face = [35, 318];
for (const isPhoto of [false, true]) {
  const tag = isPhoto ? "Photo-" : "",
    cut = isPhoto ? 500 : 360,
    base = isPhoto ? photo : src;
  const [d, dt, b, g, m, f] = isPhoto
    ? [
        native("photoD"),
        native("photoDT"),
        ...["photoBloom", "photoGrad", "photoMix"].map((id) =>
          native(id, "pink132"),
        ),
        native("photoFull"),
      ]
    : ["d", "dt", "bloom", "grad", "mix", "full"].map((id) => native(id));
  const roi = isPhoto ? face : grid;
  one(tag + "D", base, d, 0, cut);
  if (isPhoto) {
    const dtPair = (n) => ({ ...n, layers: n.layers.slice(0, 2) });
    compare("Photo-DT", base, dt, dtPair(before), dtPair(pink), cut);
  }
  one(tag + "T", d, dt, 1, isPhoto ? 450 : 304, roi);
  one(tag + "B", dt, b, 2, isPhoto ? 405 : 270, roi);
  one(tag + "G", b, g, 3, cut, roi);
  one(tag + "M", g, m, 4, cut);
  one(tag + "Paper", m, f, 5, cut);
  compare(tag + "Pink", base, f, before, pink, cut, isPhoto ? face : [5, 273]);
}
for (const n of [before.layers[1], pink.layers[1]]) {
  // No mutation of catalog defaults.
  assert.equal(n.params.HighlightBoost, 0.23);
}
const off = (n) => ({ ...n, params: { ...n.params, HighlightBoost: 0 } });
compare(
  "T-off",
  native("d"),
  native("noBoost", "pink132"),
  off(before.layers[1]),
  off(pink.layers[1]),
  304,
);
let ledB = native("b", "led132"),
  ledG = native("bg", "led132"),
  ledOld = legacy("preset:pink led").node;
compare("LED-B", src, ledB, ledOld.layers[3], led.layers[3], 360, grid);
compare("LED-G", ledB, ledG, ledOld.layers[4], led.layers[4], 360, grid);
const bg = (n) => ({ ...n, layers: n.layers.slice(3, 5) });
compare("LED-BG", src, ledG, bg(ledOld), bg(led), 360, grid);
const towel = resolveFactory("preset:paper towel print").node;
compare("Towel", photo, native("photoTowel"), towel, towel, 500);
for (const [id, { row, n, src }] of Object.entries(records)) {
  if (!/^(field|bloom|spread|filter)/.test(id)) continue;
  const [, t, Intensity, Knee, Boost, mode, tone] =
    row.readback.panels[0].numbers;
  assert.ok(tone === 0 || tone === 7);
  const params = {
    Threshold: Math.round(t * 255),
    Intensity,
    Knee,
    Composite: mode ? "Add" : "Screen",
  };
  const next =
    tone === 7
      ? resolveFactory("preset:msx ascii").node.layers.find((l) => l.id === 24)
      : id === "bloom132/add"
        ? layer(24)
        : layer(24, { ...params, Boost });
  const prev = legacy("effect:bloom").node;
  if (tone === 7)
    Object.assign(
      prev.params,
      legacy("preset:msx ascii").node.layers.find((l) => l.id === 24).params,
    );
  else if (id !== "bloom132/add") Object.assign(prev.params, params);
  compare(id.replace("/", "-"), src, n, prev, next, 360);
}
fs.writeFileSync(
  root + "results.json",
  JSON.stringify({ count, summary }, null, 2),
);
const c = createCanvas(1488, 60 + rows.reduce((s, r) => s + r.roi[1] + 36, 0)),
  ctx = c.getContext("2d");
ctx.fillStyle = "#151518";
ctx.fillRect(0, 0, c.width, c.height);
ctx.fillStyle = "#fafafa";
ctx.font = "18px sans-serif";
for (const [j, label] of ["Effect.app PNG", "CAP131 trial", "CAP132"].entries())
  ctx.fillText(label, 10 + j * 492, 29);
let y = 48;
for (const {
  tag,
  images,
  roi: [top, h],
} of rows) {
  ctx.fillText(tag + "   y " + top + "–" + (top + h - 1), 10, y + 20);
  for (const [j, a] of images.entries())
    ctx.putImageData(
      new ImageData(a.data, a.width, a.height),
      10 + j * 492,
      y + 26 - top,
      0,
      top,
      a.width,
      h,
    );
  y += 36 + h;
}
fs.writeFileSync(root + "compare.png", c.toBuffer("image/png"));
