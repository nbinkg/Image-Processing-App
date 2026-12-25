// Offline replay. Same-coordinate comparisons are native-to-native only.
// Raster uses a local seed. Retain marginal distributions and spatial tests.
import assert from "node:assert/strict";
import fs from "node:fs";
import { encode } from "fast-png";
import { render } from "../../app/src/render.js";
import { lock } from "../lock.js";
import { sha, digest, png } from "./paper.js";
import { runPath } from "./session.js";
import { write } from "./store.js";
import { studySeries } from "./noise.js";
import { measure } from "./noise-metrics.js";
import { file, read, resize as echoResize } from "../../tests/echo/fixtures.js";
import {
  A,
  D,
  src,
  scaled,
  files,
  resize,
} from "../../tests/white107/fixtures.js";

function each(base, [x, y, right, bottom], visit) {
  for (let row = y; row < bottom; row++)
    for (let col = x; col < right; col++) visit(4 * (row * base.width + col));
}
function distribution(img, base, box) {
  const m = measure(img, base, box),
    hist = new Uint32Array(511);
  const rgb = [0, 0, 0];
  let black = 0,
    white = 0;
  each(base, box, (i) => {
    for (let c = 0; c < 3; c++) {
      const v = img.data[i + c],
        diff = v - base.data[i + c];
      rgb[c] += diff;
      hist[255 + diff]++;
      black += +(v === 0);
      white += +(v === 255);
    }
  });
  const n = m.count * 3;
  const quantile = (p) => {
    let count = 0;
    return hist.findIndex((v) => (count += v) >= p * n) - 255;
  };
  return {
    ...m,
    rgbBias: rgb.map((x) => x / m.count),
    black: black / n,
    white: white / n,
    p05: quantile(0.05),
    p50: quantile(0.5),
    p95: quantile(0.95),
  };
}
const patches = Array.from({ length: 32 }, (_, k) => {
  if (k < 16) return [32 * k, 80, 32 * k + 32, 176];
  const x = 64 * (k % 8),
    y = k < 24 ? 176 : 240;
  return [x, y, x + 64, y + 64];
});
function describe(img, base, roi) {
  if (roi) return { photo: distribution(img, base, roi) };
  const stats = (box) =>
    distribution(
      img,
      base,
      box.map((x) => (x * base.width) / 512),
    );
  return {
    gray: stats([0, 80, 512, 176]),
    color: stats([0, 176, 512, 304]),
    patches: patches.map(stats),
  };
}
// Test a power-law prediction using the observed anchor, not Raster output.
// Exclude endpoints with no excitation or lost anchor amplitude. Include
// clipped targets in prediction error, but not in the gain fit.
function paired(base, anchor, target, box, power) {
  const a = anchor.target.graph.layers[0].params,
    b = target.target.graph.layers[0].params;
  for (const k of Object.keys(a))
    if (!["Floor", "Amount"].includes(k)) assert.equal(a[k], b[k]);
  assert.equal(a.Floor, 0);
  const gain = (2 ** b.Amount - 1) / (2 ** a.Amount - 1),
    f = Math.min(b.Floor, 0.25);
  const t = Array.from({ length: 256 }, (_, i) => (i / 255) ** power);
  let n = 0,
    xx = 0,
    xy = 0,
    yy = 0,
    xs = 0,
    ys = 0,
    total = 0,
    error = 0;
  each(base, box, (i) => {
    for (let c = 0; c < 3; c++) {
      const u = t[base.data[i + c]],
        v = t[anchor.native.data[i + c]],
        w = target.native.data[i + c];
      if (!v || v === 1 || !u || u === 1) continue;
      const x = (v - u) * gain * (1 + f * (1 / (u * (1 - u)) - 4)),
        y = t[w] - u;
      total++;
      error += Math.abs(
        w - 255 * Math.min(1, Math.max(0, u + x)) ** (1 / power),
      );
      if (!w || w === 255) continue;
      n++;
      xx += x * x;
      xy += x * y;
      yy += y * y;
      xs += x;
      ys += y;
    }
  });
  const den = Math.sqrt((n * xx - xs * xs) * (n * yy - ys * ys));
  return {
    n,
    total,
    slope: xx ? xy / xx : null,
    r: den ? (n * xy - xs * ys) / den : null,
    mae: total ? error / total : null,
  };
}
const report = {
  engine: digest(lock.engine),
  protocol: digest(
    ["measure113", "noise", "noise-metrics"].map((n) =>
      sha(fs.readFileSync(new URL(n + ".js", import.meta.url))),
    ),
  ),
  inputs: {},
  rows: {},
  pairs: {},
};
const groups = {};
for (const tag of ["512", "256", "sweep", "transfer", "photo", "validation"]) {
  const root = runPath("noise111-" + tag),
    { data } = await studySeries(root, tag);
  assert.ok(data.cases.every((r) => r.status === "COMPLETE"));
  report.inputs[tag] = {
    manifest: sha(fs.readFileSync(root + "/manifest.json")),
    input: data.input,
  };
  const img = (f) =>
    png(fs.readFileSync(root + "/" + f), data.input.width, data.input.height);
  groups[tag] = {
    base: img(data.input.file),
    rows: data.cases
      .filter((r) => r.target.mode)
      .map((r) => ({ ...r, native: img(r.output.file) })),
  };
}
const historical = JSON.parse(fs.readFileSync(".private/echo105/after.json"));
report.inputs.echo = [0, 11, 12].map((i) => {
  const hash = sha(fs.readFileSync(file(i)));
  assert.equal(hash, historical.files[i]);
  return hash;
});
report.inputs.holdout = [0, 1, 4].map((i) => files[i].sha);
const dir = ".private/cap113/" + digest(report).slice(0, 16) + "/";
fs.mkdirSync(dir, { recursive: true });
function compare(name, r, base, input = base, downsample = null) {
  const roi = base.height === 720 ? [0, 0, base.width, 572] : null;
  const row = (report.rows[name] = {
    output: r.output,
    state: r.expectedState,
    native: describe(r.native, base, roi),
    variants: {},
  });
  const ref = downsample ? downsample(input) : input;
  for (const rev of [1, 2, 3, 4]) {
    const g = structuredClone(r.target.graph);
    if (rev === 1) delete g.layers[0].operatorVersion;
    else g.layers[0].operatorVersion = rev;
    let out = render(input, g);
    if (downsample) out = downsample(out);
    const bytes = Buffer.from(encode(out)),
      rgba = sha(out.data);
    assert.equal(sha(png(bytes, out.width, out.height).data), rgba);
    const path = name + "-v" + rev + ".png";
    fs.writeFileSync(dir + path, bytes);
    row.variants[rev] = {
      ...describe(out, ref, roi),
      g,
      path,
      sha: sha(bytes),
      rgba,
    };
  }
  // Keep CAP111 criteria separate from bias, color and the photo checks.
  if (!roi)
    for (const v of Object.values(row.variants)) {
      const a = v.gray,
        b = row.native.gray;
      v.withinGrayBounds =
        Math.abs(a.Y - b.Y) < 0.8 &&
        Math.abs(a.RG - b.RG) < 0.5 &&
        Math.abs(a.lag[0] - b.lag[0]) < 0.1;
    }
  if (
    name.startsWith("validation-") ||
    name === "sweep-high" ||
    name.startsWith("transfer-floor")
  ) {
    row.seedProbe = [];
    for (const seed of [5, 17, 27, 41, 89]) {
      const g = structuredClone(row.variants[4].g);
      g.layers[0].params.Seed = seed;
      const im = render(input, g);
      row.seedProbe.push({
        seed,
        stats: Object.fromEntries(
          (roi ? ["photo"] : ["gray", "color"]).map((k) => [
            k,
            measure(im, base, row.native[k].box),
          ]),
        ),
      });
    }
  }
  const key = roi ? "photo" : "gray";
  const fmt = (m) =>
    [m.Y, m.RG, m.bias, m.lag[0]].map((x) => x.toFixed(2)).join("/");
  console.log(
    name,
    ...[row.native, ...Object.values(row.variants)].map((v) => fmt(v[key])),
  );
}
const chart = groups["512"].base,
  refs = {};
for (const [tag, { base, rows }] of Object.entries(groups)) {
  if (base.width === 512) assert.deepEqual(base.data, chart.data);
  if (base.width === 576) assert.deepEqual(base.data, scaled.data);
  for (const r of rows) {
    if (base.width === 512) refs[r.id] = r;
    compare(tag + "-" + r.id, r, base);
  }
}
for (const id of [
  "amount",
  "a170",
  "a217",
  "high",
  "floor",
  "floor02",
  "floor07",
  "floor30",
  "pair",
]) {
  const p = refs[id].target.graph.layers[0].params;
  const anchor =
    p.Floor && p.Amount === refs.high.target.graph.layers[0].params.Amount
      ? "high"
      : "E";
  const fit = (box) =>
    [1, 2.2].map((p) => paired(chart, refs[anchor], refs[id], box, p));
  report.pairs[id] = {
    anchor,
    gray: fit([0, 80, 512, 176]),
    color: fit([0, 176, 512, 304]),
    patches: patches.map(fit),
  };
}
for (const [name, base, native, input, down] of [
  ["holdout", A, D, src, resize],
  [
    "echo",
    read(file(12)),
    read(file(11)),
    read(file(0)),
    (i) => echoResize(i, false),
  ],
]) {
  const r = {
    target: refs.E.target,
    native,
    output: report.inputs[name],
    expectedState: "historical E, no live readback",
  };
  compare(name + "-direct", r, base, down(input));
  compare(name + "-full", r, base, input, down);
}
write(dir + "results.json", report);
console.log(dir);
