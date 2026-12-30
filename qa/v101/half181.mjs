import { gaussian } from "../../app/src/blur.js";
import { screenReference } from "../../scripts/capture/measure137.js";
import { rand } from "../../app/src/core.js";
import { encode } from "fast-png";
import fs from "node:fs";
let lin = (x) => ((x / 255 + 0.055) / 1.055) ** 2.4,
  to = (v) =>
    255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055),
  clamp = (v, m = 1) => Math.max(0, Math.min(m, v)),
  smooth = (x) => x * x * (3 - 2 * x);
const f = (t) => (t <= 0 ? 0 : t < 1 ? (t * t) / 2 : t - 0.5);
const G = (t) =>
  t <= 0 ? 0 : t < 1 ? (t * t * t) / 6 : (t * t - t) / 2 + 1 / 6;
function inverse(area, m, line) {
  if (line) {
    let q = 1 / (8 * m);
    return area < q
      ? Math.sqrt((2 * area) / m) - 0.5 / m
      : area > 1 - q
        ? 1 + 0.5 / m - Math.sqrt((2 * (1 - area)) / m)
        : area;
  }
  let lo = -0.5 / m,
    hi = Math.SQRT1_2 + 0.5 / m;
  for (let k = 0; k < 17; k++) {
    let mid = (lo + hi) / 2;
    let sum = 0;
    for (let j = 0; j < 24; j++) {
      let angle = ((j + 0.5) * Math.PI) / 96,
        r = 0.5 / Math.cos(angle),
        x = 0.5 + mid * m,
        z = x - m * r;
      sum += G(x) - G(z) - m * r * f(z);
    }
    if ((sum * 2 * Math.PI) / (24 * m * m) < area) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}
function trial(src, p, options = {}) {
  const w = src.width,
    h = src.height,
    pitch = h / p.Frequency,
    line = p.Shape === "Line",
    angle = (p.KAngle * Math.PI) / 180,
    cs = Math.cos(angle),
    sn = Math.sin(angle);
  const blur = gaussian(src.data, w, h, Math.max(0, pitch / 5 - 0.5));
  const out = new Uint8ClampedArray(src.data.length),
    m = pitch / Math.SQRT2 / (line ? 2 : 1),
    table = Array.from({ length: 256 }, (_, v) => {
      let gray = 1 - v / 255,
        k =
          gray **
          (1.3 - 0.7 * p.Black + (0.04 - 0.12 * p.Black ** 4) * (1 - gray)),
        tone = smooth(k),
        area = clamp(tone + 4 * p.Gain * tone * (1 - tone));
      return inverse(area, m, line);
    });
  const paper = [1, 3, 5].map((i) => parseInt(p.Paper.slice(i, i + 2), 16));
  let t = new Float32Array(4096);
  for (let j = 0; j < 4096; j++) t[j] = to(j / 4095);
  for (let y = 0, i = 0; y < h; y++)
    for (let x = 0; x < w; x++, i += 4) {
      let X = x + 0.5,
        Y = y + 0.5,
        u = Math.abs((((X * cs + Y * sn) / pitch + 100) % 1) - 0.5),
        v = Math.abs((((Y * cs - X * sn) / pitch + 100) % 1) - 0.5);
      let d = line ? 2 * v : Math.sqrt(u * u + v * v),
        midx = Math.max(blur[i], blur[i + 1], blur[i + 2]);
      let a = clamp(0.5 + (table[midx] - d) * m),
        tooth = rand(x, y, p.Seed) + rand(y, x, p.Seed + 21) - 1;
      for (let k = 0; k < 3; k++) {
        let lo = lin(clamp(18 + 18 * tooth, 255)),
          hi = lin(paper[k] * (0.992 + 0.01 * tooth));
        out[i + k] = t[Math.round(((1 - a) * hi + a * lo) * 4095)];
      }
      out[i + 3] = 255;
    }
  return { width: w, height: h, data: out };
}
export { trial };
// QA-only K screen hypothesis. Ignores raggedness, not a production kernel.
import { graph, layer } from "../../app/src/graph.js";
import { render } from "../../app/src/render.js";
import { outcome } from "../../scripts/capture/evaluate.js";
const dir = ".private/half181/";
fs.mkdirSync(dir, { recursive: true });
const rows = {};
for (const [tag, batch = "slot137-"] of [
  ["K"],
  ["shift"],
  [52],
  [56],
  [52, "slot138-"],
  [56, "slot138-"],
]) {
  const { im, src, p, r, cut } = await screenReference(tag, batch);
  const name = typeof tag === "string" ? tag : batch + tag;
  let row = (rows[name] = {
    input: r.input.sha256,
    native: r.output.sha256,
    cut,
    p,
  });
  if (tag === "K" || tag === "shift") {
    row.phase = [];
    for (let band of [2, 3, 4, 5, 6])
      for (let h of [true, false]) {
        let a = 0,
          b = 0;
        for (let y = 80; y < 176; y++)
          for (let x = band * 64 + 16; x < band * 64 + 48; x++) {
            let t = ((h ? x : y) * Math.PI) / 8;
            let v = im.data[(y * im.width + x) * 4];
            a += Math.cos(t) * v;
            b += Math.sin(t) * v;
          }
        row.phase.push((Math.atan2(b, a) * 8) / Math.PI + 0.5);
      }
    console.log(name, row.phase);
  }
  if (tag === "shift") continue;
  let actual = render(src, graph([layer(60, p)])),
    v3 = render(src, graph([layer(60, p, { operatorVersion: 3 })])),
    candidate = trial(src, p);
  let imgs = [im, actual, v3, candidate];
  row.mae = imgs.slice(1).map((img) => outcome(im, img, cut).mae);
  let w = 264,
    h = 180,
    x0 = Math.floor((src.width - w) / 2),
    y0 = Math.floor((cut - h) / 2);
  row.crop = [x0, y0, w, h];
  let data = new Uint8Array(w * h * 4 * 3);
  for (let [j, img] of [im, actual, candidate].entries())
    for (let y = 0; y < h; y++) {
      let i = 4 * ((y0 + y) * src.width + x0);
      data.set(img.data.subarray(i, i + 4 * w), 4 * w * (3 * y + j));
    }
  fs.writeFileSync(
    dir + name + ".png",
    encode({ width: w * 3, height: h, data }),
  );
  console.log(name, row.mae);
}
fs.writeFileSync(dir + "proof.json", JSON.stringify(rows, null, 2));
