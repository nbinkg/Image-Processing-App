import fs from "node:fs";
import assert from "node:assert/strict";
import { createCanvas, ImageData } from "@napi-rs/canvas";
import { decode } from "fast-png";
import { hash } from "./case.js";
import { atomic, binding, read, root } from "./evidence101.js";
import { specs } from "../app/src/spec.js";
import { graph, layer } from "../app/src/graph.js";
import { render } from "../app/src/render.js";
import { adaptivePalette } from "../app/src/draw.js";
const old = {};
for (const file of ["graph", "render"])
  Object.assign(
    old,
    await import("../.private/v101/old/app/src/" + file + ".js"),
  );
const now = { graph, layer, render };
const readFixture = (name) => {
  const bytes = fs.readFileSync("samples/" + name + ".png");
  const im = decode(bytes);
  return { ...im, source: hash(bytes), rgba: hash(im.data) };
};
const chart = readFixture("lab101"),
  hold = readFixture("hold101"),
  portrait = readFixture("portrait7");
const draw = (engine, src, id, params = {}) =>
  engine.render(src, engine.graph([engine.layer(id, params)]));
const samples = (img) => {
  const pixel = (x, y = 24) => [
    ...img.data.slice(4 * (img.width * y + x), 4 * (img.width * y + x) + 3),
  ];
  return {
    gray: [2, 31, 63, 95, 127, 159, 191, 223, 251].map((x) => pixel(x)),
    hues: [19, 59, 104, 147, 189, 229].map((x) => pixel(x, 120)),
    hash: hash(img.data),
  };
};
const report = {
  binding: binding(),
  review:
    "PREVIEW_ONLY · screen samples and local patches, no native pixel assertions",
  plate: {},
  swatches: {},
  stock: {},
  glass: [],
  shift: [],
  vhs: [],
};
const isolated = read(root + "isolated.json");
assert.equal(isolated.input, chart.source);
for (const key of [
  "soloA",
  "soloB",
  "soloC",
  "A+B",
  "no grain",
  ...Object.keys(isolated.data["effect:risograph"]).filter((k) =>
    /^A\d+=/.test(k),
  ),
]) {
  const p = { Grain: 0 };
  if (key.includes("solo")) p.Solo = key.at(-1);
  if (key === "A+B") p.EnableC = false;
  if (key.includes("=")) {
    const [idx, val] = key.slice(1).split("=");
    p.Solo = "A";
    p[["ARed", "AYellow", "AGreen", "ACyan", "ABlue", "AMagenta"][+idx - 5]] =
      +val;
  }
  report.plate[key] = {
    p,
    screen: isolated.data["effect:risograph"][key],
    previous: samples(draw(old, chart, 58, p)),
    current: samples(draw(now, chart, 58, p)),
  };
}
for (let n of [2, 4, 18])
  report.swatches[n] = {
    observedInputs: read(root + "calibration.json").data["effect:dither"][
      "swatches" + n
    ],
    raster: adaptivePalette(chart.data, n),
  };
for (const GrainStock of specs[20].controls.GrainStock.options) {
  const im = draw(now, chart, 20, { GrainStock }),
    zones = [];
  for (const start of [16, 112, 208]) {
    let q = 0,
      s = 0,
      n = 0;
    for (let y = 0; y < 48; y++)
      for (let x = start; x < start + 32; x++) {
        const d = im.data[4 * (chart.width * y + x)] - x;
        s += d;
        q += d * d;
        n++;
      }
    zones.push({ start, mean: s / n, sd: Math.sqrt(q / n - (s / n) ** 2) });
  }
  report.stock[GrainStock] = { hash: hash(im.data), zones };
}
assert.equal(new Set(Object.values(report.stock).map((v) => v.hash)).size, 4);
const canvas = createCanvas(4 * 260, 3 * 218),
  ctx = canvas.getContext("2d");
ctx.fillStyle = "#202124";
ctx.fillRect(0, 0, canvas.width, canvas.height);
ctx.fillStyle = "white";
ctx.font = "13px Arial";
for (const src of [chart, hold, portrait]) {
  const hashes = [];
  for (const [j, Stone] of specs[42].controls.Stone.options.entries()) {
    const img = draw(now, src, 42, { Stone });
    hashes.push(hash(img.data));
    if (src === chart) {
      const x = (j % 4) * 260,
        y = Math.floor(j / 4) * 218;
      ctx.fillText(Stone, x + 4, y + 17);
      ctx.putImageData(
        new ImageData(new Uint8ClampedArray(img.data), img.width, img.height),
        x,
        y + 22,
      );
    }
  }
  report.glass.push({
    source: src.source,
    width: src.width,
    height: src.height,
    hashes,
    distinct: new Set(hashes).size,
  });
  for (let Stretch of [-1, 0, 1.3])
    for (let RedX of [0, -0.1, 0.1])
      for (let BlueX of [0, 0.1]) {
        const o = draw(now, src, 40, { RedX, BlueX, Stretch });
        const delta = [0, 0, 0, 0];
        o.data.forEach((v, i) => (delta[i % 4] += +(v !== src.data[i])));
        if (!RedX && !BlueX) assert.equal(hash(o.data), src.rgba);
        report.shift.push({ source: src.source, Stretch, RedX, BlueX, delta });
      }
}
for (const [key, values] of Object.entries({
  Fringing: [0, 1, 2],
  ColorShift: [0, 0.5, 1],
  Wobble: [0, 1, 2],
  Resolution: [240, 480],
  Softness: [0.4, 0.5, 1],
  Sharpening: [0, 0.25, 1],
  Noise: [0, 0.5, 1],
}))
  for (let value of values) {
    const p = { Seed: 27, [key]: value },
      out = draw(now, chart, 28, p);
    report.vhs.push({ key, p, ...samples(out) });
  }
for (const k of ["soloA", "soloB", "soloC"]) {
  const r = report.plate[k];
  console.log(k, r.screen.gray[0], r.previous.gray[0], r.current.gray[0]);
}
console.log(report.glass.map((g) => [g.width, g.height, g.distinct]));
atomic(root + "operators.json", report);
fs.writeFileSync(root + "stones.png", canvas.toBuffer("image/png"));
