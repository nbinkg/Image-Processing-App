import fs from "node:fs";
import { createHash } from "node:crypto";
import { decode, encode } from "fast-png";
import { render } from "../app/src/render.js";
import { graph } from "../app/src/graph.js";
import { recipes } from "../app/src/recipes.js";
const dir = "effect-still-codex-handoff-v2-qa/",
  manifest = JSON.parse(fs.readFileSync(dir + "reference-manifest.json"));
const read = (file, hash) => {
  let b = fs.readFileSync(dir + file);
  if (createHash("sha256").update(b).digest("hex") !== hash) throw Error(file);
  return decode(b);
};
fs.mkdirSync(".private", { recursive: true });
let report = {};
for (let [file, rec] of Object.entries(manifest.records)) {
  let src = read(rec.corresponding_input, rec.input_sha256),
    native = read(file, rec.sha256),
    shift = file.includes("shift"),
    r = recipes[shift ? 0 : 4],
    g = graph([r.node]);
  let start = performance.now(),
    out = render(src, g),
    ms = performance.now() - start;
  fs.writeFileSync(".private/" + r.number + ".png", encode(out));
  let [l, t, a, b] =
    rec.watermark.comparison_exclusion_roi_xyxy_pixels_half_open;
  function measure({ data: d }) {
    let isLine = (x, y) => {
      let i = (y * 512 + x) * 4;
      return shift
        ? Math.min(...d.slice(i, i + 3)) > 247
        : Math.max(...d.slice(i, i + 3)) < 64;
    };
    let n = 0,
      colored = 0,
      black = 0,
      mean = 0,
      widths = [],
      edges = [],
      white = 0,
      profile = [];
    for (let y = 0; y < 512; y++) {
      for (let x = 0; x < 512; x++) {
        if (y >= t && y < b && x >= l && x < a) continue;
        let i = (y * 512 + x) * 4,
          m = Math.max(d[i], d[i + 1], d[i + 2]),
          z = Math.min(d[i], d[i + 1], d[i + 2]);
        n++;
        black += m < 64;
        colored += m - z > 32;
        mean += (d[i] + d[i + 1] + d[i + 2]) / 3;
        white += z > 215;
        if (y === 24 && x >= 144 && x < 238) profile.push(d[i + 1]);
      }
      if (y >= t && y < b) continue;
      for (let x of [128, 256, 384]) {
        let w = 0;
        for (let j = -5; j < 5; j++) w += Number(isLine(x + j, y));
        widths.push(w);
      }
    }
    let row = [];
    for (let y = 4; y < 124; y++) {
      let v = 0;
      for (let x = 4; x < 124; x++) {
        let i = (512 * y + x) * 4;
        v += d[i] + d[i + 1] + d[i + 2];
      }
      row.push(v / 360);
    }
    for (let j = 1; j < row.length; j++)
      edges.push([j + 4, Math.abs(row[j] - row[j - 1])]);
    let landmarks = [];
    for (let [x, y0, y1] of shift
      ? [
          [9, 49, 83],
          [71, 49, 83],
          [136, 140, 171],
          [266, 275, 310],
        ]
      : [
          [313, 37, 62],
          [15, 161, 193],
          [280, 263, 292],
        ]) {
      let hits = [];
      for (let y = y0; y < y1; y++)
        for (let u = x - 7; u <= x + 7; u++) {
          let i = (y * 512 + u) * 4;
          if (
            shift
              ? Math.min(d[i], d[i + 1], d[i + 2]) > 161
              : Math.max(d[i], d[i + 1], d[i + 2]) < 80
          )
            hits.push([u, y]);
        }
      landmarks.push({
        window: [x - 7, y0, x + 8, y1],
        pixels: hits.length,
        centroid: hits.length
          ? [0, 1].map((k) => hits.reduce((s, p) => s + p[k], 0) / hits.length)
          : null,
      });
    }
    let pitch = [];
    for (let j = 1; j < profile.length - 1; j++)
      if (profile[j - 1] < profile[j] && profile[j] >= profile[j + 1])
        pitch.push(j);
    return {
      landmarks,
      n,
      colored,
      black,
      white,
      mean: mean / n,
      medianGuide: widths.sort((a, b) => a - b)[Math.floor(widths.length / 2)],
      topLeftRowTransitions: edges.sort((a, b) => b[1] - a[1]).slice(0, 3),
      greenPeakSpacingTopSecondCell:
        shift && pitch.length > 1
          ? (pitch.at(-1) - pitch[0]) / (pitch.length - 1)
          : null,
    };
  }
  report[r.name] = {
    ms,
    excluded: [l, t, a, b],
    native: measure(native),
    local: measure(out),
  };
}
console.log(report);
fs.writeFileSync("qa/chart.json", JSON.stringify(report, null, 2));
