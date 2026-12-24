import fs from "node:fs";
import assert from "node:assert/strict";
import {
  src,
  A,
  B,
  C,
  D,
  scaled,
  measure,
  resize,
  run,
  op,
  dir,
} from "./fixtures.js";
import { read, file, resize as echoResize, score } from "../echo/fixtures.js";
const noise = (img, Seed) => run(img, op(76, 2, { Seed }));
const roi = [0, 0, 576, 572],
  originalROI = [0, 0, 736, Math.round((572 * 920) / 720)];
// RMS propagation under separable bilinear sampling. Independent neighbors
// retain sum(w^2) of variance. v2 also has a weak horizontal/vertical tail.
function variance(source, target, count, r) {
  let s = 0;
  for (let i = 0; i < count; i++) {
    const x = ((i + 0.5) * source) / target - 0.5,
      t = x - Math.floor(x);
    s += (1 - t) ** 2 + t * t + 2 * t * (1 - t) * r;
  }
  return s / count;
}
function attenuation(m) {
  return Math.sqrt(
    variance(736, 576, 576, m.rho[0]) * variance(920, 720, 572, m.rho[1]),
  );
}
const seeds = [];
for (const Seed of [27, 41, 103]) {
  const full = noise(src, Seed),
    small = noise(scaled, Seed),
    down = resize(full);
  const raw = measure(full, src, originalROI),
    direct = measure(small, scaled);
  const reduced = measure(down, scaled),
    predicted = attenuation(raw);
  const nearest = { data: down.data.slice(), width: 576, height: 720 };
  const baseline = structuredClone(nearest);
  for (let y = 0, i = 0; y < 720; y++)
    for (let x = 0; x < 576; x++, i += 4) {
      const j =
        4 *
        (Math.floor(((x + 0.5) * 736) / 576) +
          736 * Math.floor(((y + 0.5) * 920) / 720));
      for (let k = 0; k < 4; k++) {
        nearest.data[i + k] = full.data[j + k];
        baseline.data[i + k] = src.data[j + k];
      }
    }
  const control = measure(nearest, baseline);
  const ratio = reduced.luma / raw.luma;
  assert.ok(Math.abs(ratio - predicted) < 0.01);
  assert.ok(Math.abs(control.luma / raw.luma - 1) < 0.02);
  seeds.push({ Seed, raw, direct, reduced, control, predicted, ratio });
}
const bands = [];
const images = [D, noise(scaled, 27), resize(noise(src, 27))];
for (const start of [0, 32, 64, 96, 128, 160, 192, 224]) {
  const sums = images.map(() => [0, 0]);
  let n = 0;
  for (let i = 0; i < 4 * 576 * 572; i += 4) {
    const a = A.data,
      t = a[i] * 0.2126 + a[i + 1] * 0.7152 + a[i + 2] * 0.0722;
    if (t < start || t >= start + 32) continue;
    n++;
    for (let j = 0; j < sums.length; j++) {
      const b = images[j].data,
        r = b[i] - a[i],
        g = b[i + 1] - a[i + 1],
        z = b[i + 2] - a[i + 2];
      sums[j][0] += (0.2126 * r + 0.7152 * g + 0.0722 * z) ** 2;
      sums[j][1] += (r - g) ** 2;
    }
  }
  if (n)
    bands.push({
      start,
      n,
      rms: sums.map((row) => row.map((v) => Math.sqrt(v / n))),
    });
}
function paper(img) {
  const a = A.data,
    b = img.data;
  let n = 0,
    dx = 0,
    sum = [0, 0, 0],
    squares = [0, 0, 0],
    nEdge = 0,
    abs = 0;
  const lift = (i) => (b[i] - a[i]) / (0.77 * (255 - a[i]));
  for (let y = 1; y < 572; y++)
    for (let x = 1; x < 575; x++) {
      const i = 4 * (y * 576 + x),
        k = i + 1;
      const edge =
        Math.abs(a[k] - a[k + 4]) +
        Math.abs(a[k] - a[k - 4]) +
        Math.abs(a[k] - a[k - 2304]);
      if (edge >= 40) {
        nEdge++;
        abs += Math.abs(b[k] - C.data[k]);
      }
      if (edge > 5 || a[k] >= 64 || Math.max(a[i], a[i + 1], a[i + 2]) > 240)
        continue;
      n++;
      for (let j = 0; j < 3; j++) {
        sum[j] += lift(i + j);
        squares[j] += lift(i + j) ** 2;
      }
      dx += (lift(k) - lift(k + 4)) ** 2;
    }
  return {
    n,
    mean: sum.map((s) => s / n),
    sd: squares.map((s, i) => Math.sqrt(s / n - (sum[i] / n) ** 2)),
    dx: Math.sqrt(dx / n),
    nEdge,
    maeVsCOnEdges: abs / nEdge,
  };
}
const stock = { B: paper(B), C: paper(C) };
for (let name of [
  "B2-full",
  "B3-full",
  "B3-direct",
  "C-screen",
  "C2-full",
  "C3-full",
  "C3-direct",
])
  stock[name] = paper(read(dir + name + ".png"));
const echo = [];
const old = read(file(0)),
  ref = read(file(13)),
  paired = read(file(6)),
  target = read(file(5));
for (const revision of [1, 2, 3]) {
  const l = op(61, revision);
  echo.push({
    revision,
    full: score(echoResize(run(old, l), false), ref),
    direct: score(run(echoResize(old, false), l), ref),
    paired: score(run(paired, l), target),
  });
}
fs.writeFileSync(
  "qa/v101/white107/diagnostics.json",
  JSON.stringify({ roi, originalROI, seeds, bands, stock, echo }, null, 1) +
    "\n",
);
for (const q of seeds)
  console.log(
    q.Seed,
    ...[
      q.raw.luma,
      q.direct.luma,
      q.reduced.luma,
      q.control.luma,
      q.predicted,
      q.ratio,
    ].map((x) => x.toFixed(4)),
  );
for (const [k, m] of Object.entries(stock))
  console.log(k, m.dx.toFixed(4), m.maeVsCOnEdges.toFixed(3));
for (const b of bands)
  console.log(
    b.start,
    b.n,
    ...b.rms.map((r) => r.map((v) => v.toFixed(2)).join("/")),
  );
