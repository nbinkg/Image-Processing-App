// QA only. Instrument a private copy of the pinned CAP137 core. P0 must
// reproduce render() exactly before considering either integration rule.
import fs from "node:fs";
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
import { sha } from "./paper.js";
import { clamp } from "../../app/src/core.js";
import { gaussian } from "../../app/src/blur.js";
import { graph, layer } from "../../app/src/graph.js";
import { render } from "../../app/src/render.js";
import { screenReference } from "./measure137.js";
import { chart138, tones } from "./chart138.js";
import { encode } from "fast-png";
import { outcome } from "./evaluate.js";
const dir = ".private/cap138/";
fs.mkdirSync(dir, { recursive: true });
const source = fs.readFileSync("app/src/core.js", "utf8");
assert.equal(
  sha(source),
  "73697e73609835ca7dd00627d198d46c2f7b34cd30914a0445954f2d6f6d96b2",
);
const start = source.indexOf(
    "      const ink =",
    source.indexOf("function keyScreen("),
  ),
  end = source.indexOf("      const tooth =", start);
assert.ok(start > 0 && end > start);
const ramp = source.slice(start, end).trim().slice("const ink =".length).trim();
const hook = `
  const sample = (threshold) => ${ramp}
  const ink=p.footprint(x,y,area,displacement,threshold,rank,sample,q,X,Y,pitch);
`;
fs.writeFileSync(
  dir + "probe.mjs",
  source.slice(0, start) + hook + source.slice(end),
);
const { core } = await import(pathToFileURL(dir + "probe.mjs"));
export function run(a, mode, n, crop) {
  const { src, p } = a,
    w = src.width,
    h = src.height;
  const l = layer(60, p, { operatorVersion: 3 });
  const params = { ...l.params, areaScreen: true, keyScreen: true };
  const d = gaussian(src.data, w, h, Math.max(0, h / (5 * p.Frequency) - 0.5));
  const count = n * n;
  params.footprint = (x, y, area, warp, t, rank, ramp, q, X, Y, pitch) => {
    if (mode === 0) return ramp(t);
    if (crop && !crop(x, y)) return 0;
    if (area === 0 || area === 1) return area;
    let ink = 0,
      lo = 0,
      hi = 0;
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) {
        const u = X + (i + 0.5) / n - 0.5,
          v = Y + (j + 0.5) / n - 0.5;
        const r = rank(
          (u * q.c + v * q.s) / pitch,
          (v * q.c - u * q.s) / pitch,
        );
        ink += mode === 2 ? Number(r < area + warp) : ramp(r);
        if (mode === 3) {
          // One candidate: normalize P1 over the *same* footprint using the
          // two one-sided limits. No transfer/phase or ink changes.
          lo += clamp(0.5 - r * pitch * 0.45);
          hi += clamp(0.5 + (1 - r) * pitch * 0.45);
        }
      }
    return mode === 3 ? clamp((ink - lo) / (hi - lo)) : ink / count;
  };
  const data = core(60, d, w, h, params);
  if (mode === 0) assert.equal(sha(data), sha(render(src, graph([l])).data));
  return { data, width: w, height: h };
}
export function patch(im, x, y, w, h) {
  const s = [0, 0, 0],
    sq = [0, 0, 0],
    n = w * h;
  let dark = 0;
  for (let j = y; j < y + h; j++)
    for (let i = x; i < x + w; i++) {
      const k = 4 * (j * im.width + i);
      for (let c = 0; c < 3; c++) {
        const v = im.data[k + c];
        s[c] += v;
        sq[c] += v * v;
      }
      dark += +(im.data[k] < 128);
    }
  return {
    rgb: s.map((v) => v / n),
    sigma: sq.map((v, c) => Math.sqrt(Math.max(0, v / n - (s[c] / n) ** 2))),
    dark: dark / n,
  };
}
export function sheet(file, rows) {
  const width = Math.max(...rows.map(([imgs]) => imgs[0].width * imgs.length)),
    height = rows.reduce((s, [, , h]) => s + h + 4, 0);
  let data = new Uint8Array(width * height * 4).fill(255),
    top = 0;
  for (const [imgs, y, h] of rows) {
    for (let [j, a] of imgs.entries())
      for (let i = 0; i < h; i++) {
        const pos = 4 * a.width * (i + y);
        data.set(
          a.data.subarray(pos, pos + 4 * a.width),
          4 * ((top + i) * width + j * a.width),
        );
      }
    top += h + 4;
  }
  fs.writeFileSync(dir + file + ".png", encode({ width, height, data }));
}
export async function diagnostic(tag) {
  const a = await screenReference(tag, "slot138-");
  const b = await screenReference(tag);
  assert.deepEqual(a.p, { ...b.p, Ragged: 0 });
  assert.deepEqual(a.r.size, b.r.size);
  assert.equal(a.r.input.sha256, sha(chart138(a.src.width, a.src.height)));
  return a;
}
function phase(im, p) {
  const pitch = im.height / p.Frequency,
    t = (p.KAngle * Math.PI) / 180;
  let result = [];
  for (const [cx, cy] of [
    [-Math.sin(t), Math.cos(t)],
    [Math.cos(t), Math.sin(t)],
  ]) {
    let u = 0,
      v = 0,
      n = 0;
    const mean = patch(im, 108, 108, 72, 72).rgb[0];
    for (let y = 108; y < 180; y++)
      for (let x = 108; x < 180; x++) {
        const arg = (2 * Math.PI * ((x + 0.5) * cx + (y + 0.5) * cy)) / pitch;
        const r = im.data[4 * (x + im.width * y)] - mean;
        u += r * Math.cos(arg);
        v += r * Math.sin(arg);
        n++;
      }
    result.push({
      px: (Math.atan2(v, u) * pitch) / (2 * Math.PI),
      amp: Math.hypot(u, v) / n,
    });
  }
  return result;
}
export function analyze(im, a) {
  const diff = (x, y, w, h) => {
    let sum = 0;
    for (let j = y; j < y + h; j++)
      for (let i = x; i < x + w; i++)
        for (let c = 0; c < 3; c++) {
          const k = (j * im.width + i) * 4 + c;
          sum += Math.abs(im.data[k] - a.im.data[k]);
        }
    return sum / (3 * w * h);
  };
  const wedges = tones.map((tone, i) => ({
    tone,
    ...patch(im, 12 + (i % 5) * 96, 12 + 96 * (i >= 5), 72, 72),
  }));
  for (let p of wedges)
    p.cover =
      (wedges[9].rgb[0] - p.rgb[0]) / (wedges[9].rgb[0] - wedges[0].rgb[0]);
  return {
    wedges,
    phase: phase(im, a.p),
    edge: diff(0, 192, 480, 64),
    colors: diff(0, 256, 480, 64),
    mae: outcome(a.im, im, a.cut).mae,
  };
}
if (import.meta.url === pathToFileURL(process.argv[1] || "").href) {
  const report = {},
    rows = [];
  for (let t of [56, 52]) {
    const a = await diagnostic(t),
      imgs = [a.im],
      result = { native: analyze(a.im, a) };
    report[t] = {
      sha: a.r.input.sha256,
      output: a.r.output.sha256,
      params: a.p,
      roi: a.cut,
      result,
    };
    for (const mode of [0, 1, 2]) {
      const start = performance.now(),
        im = run(a, mode, mode ? 4 : 1);
      const ms = performance.now() - start;
      imgs.push(im);
      const info = (result["P" + mode] = {
        ...analyze(im, a),
        ms,
        sha: sha(im.data),
      });
      if (mode) {
        // Only 10 interior 32-square crops plus a thin edge strip for convergence.
        const selected = (x, y) =>
          x < 480 &&
          ((y < 192 &&
            x % 96 >= 32 &&
            x % 96 < 64 &&
            y % 96 >= 32 &&
            y % 96 < 64) ||
            (y >= 192 && y < 256 && x < 96));
        const fine = run(a, mode, 8, selected);
        let abs = 0,
          n = 0,
          mae8 = 0;
        for (let y = 0; y < 256; y++)
          for (let x = 0; x < 480; x++)
            if (selected(x, y)) {
              let k = (y * im.width + x) * 4;
              abs += Math.abs(im.data[k] - fine.data[k]);
              mae8 += Math.abs(fine.data[k] - a.im.data[k]);
              n++;
            }
        info.fine = {
          n,
          deltaR: abs / n,
          mae8: mae8 / n,
          wedges: tones.map((tone, i) =>
            patch(fine, 32 + (i % 5) * 96, 32 + 96 * (i >= 5), 32, 32),
          ),
        };
      }
    }
    rows.push([imgs, 0, 320]);
    for (let [m, r] of Object.entries(result))
      console.log(
        t,
        m,
        r.mae,
        r.edge.toFixed(2),
        r.fine?.deltaR.toFixed(2),
        r.wedges
          .map((v) => v.rgb[0].toFixed(1) + "/" + v.sigma[0].toFixed(1))
          .join(" "),
      );
  }
  sheet("diagnostic", rows);
  fs.writeFileSync(dir + "diagnostic.json", JSON.stringify(report, null, 2));
}
