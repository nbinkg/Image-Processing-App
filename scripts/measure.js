import assert from "node:assert/strict";
export function measure(
  { width: w, height: h, data: d, channels = 4 },
  id,
  roi = [0, 0, 0, 0],
  chart = false,
) {
  const guides = ["preset:shift", "preset:abstract comics"].includes(id);
  assert.equal(channels, 4);
  assert.equal(w * h * 4, d.length);
  const shift = id === "preset:shift",
    size = Math.min(w, h) / 4,
    [l, t, r, b] = roi;
  assert.ok(0 <= l && l <= r && r <= w && 0 <= t && t <= b && b <= h);
  chart = chart && guides;
  const inside = (x, y) =>
    x >= 0 && y >= 0 && x < w && y < h && !(x >= l && x < r && y >= t && y < b);
  let n = 0,
    black = 0,
    colored = 0,
    mean = 0,
    paper = [],
    pitch = [],
    widths = [],
    runs = 0;
  for (let y = 0; y < h; y++) {
    let last = false;
    for (let x = 0; x < w; x++) {
      if (!inside(x, y)) {
        last = false;
        continue;
      }
      let i = 4 * (y * w + x),
        max = Math.max(d[i], d[i + 1], d[i + 2]),
        min = Math.min(d[i], d[i + 1], d[i + 2]);
      n++;
      black += max < 64;
      colored += max - min > 32;
      mean += (d[i] + d[i + 1] + d[i + 2]) / 3;
      if (!last && max < 64) runs++;
      last = max < 64;
      if (
        chart &&
        x > size * 0.12 &&
        x < size * 0.8 &&
        y > size * 0.08 &&
        y < size * 0.31
      )
        paper.push(d[i + 1]);
      if (
        shift &&
        chart &&
        y === Math.round(size * 0.1875) &&
        x >= size * 1.125 &&
        x < size * 1.86 &&
        inside(x + 1, y) &&
        inside(x - 1, y) &&
        d[i - 3] < d[i + 1] &&
        d[i + 1] >= d[i + 5]
      )
        pitch.push(x);
    }
    if (guides)
      for (let x = size; x < w - 5; x += size) {
        let m = Math.round(x),
          width = 0;
        if (!inside(m - 5, y) || !inside(m + 4, y) || (y >= t && y < b))
          continue;
        for (let j = m - 5; j < m + 5; j++) {
          if (!inside(j, y)) continue;
          let i = 4 * (y * w + j);
          width += shift
            ? Math.min(d[i], d[i + 1], d[i + 2]) > 247
            : Math.max(d[i], d[i + 1], d[i + 2]) < 64;
        }
        widths.push(width);
      }
  }
  const landmarks = [];
  if (chart)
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
      let hits = 0,
        X = 0,
        Y = 0;
      for (
        let y = Math.round((y0 * h) / 512);
        y < Math.round((y1 * h) / 512);
        y++
      )
        for (
          let u = Math.round(((x - 7) * w) / 512);
          u < Math.round(((x + 8) * w) / 512);
          u++
        ) {
          if (!inside(u, y)) continue;
          let i = 4 * (y * w + u);
          if (
            shift
              ? Math.min(d[i], d[i + 1], d[i + 2]) > 161
              : Math.max(d[i], d[i + 1], d[i + 2]) < 80
          ) {
            hits++;
            X += u;
            Y += y;
          }
        }
      landmarks.push({ hits, centroid: hits ? [X / hits, Y / hits] : null });
    }
  assert.ok(n > 0, "Empty comparison ROI");
  let avg = paper.reduce((a, v) => a + v, 0) / paper.length;
  return {
    w,
    h,
    n,
    black,
    colored,
    mean: mean / n,
    runs,
    medianGuide: widths.sort((a, b) => a - b)[widths.length >> 1],
    greenPeakSpacing:
      pitch.length > 1 ? (pitch.at(-1) - pitch[0]) / (pitch.length - 1) : null,
    textureSD: paper.length
      ? Math.sqrt(paper.reduce((a, v) => a + (v - avg) ** 2, 0) / paper.length)
      : null,
    landmarks,
  };
}
export function compare(
  native,
  local,
  id,
  roi = [0, 0, 0, 0],
  chart = false,
  options = {},
) {
  assert.equal(native.width, local.width);
  assert.equal(native.height, local.height);
  return {
    id,
    excluded: roi,
    ...difference(native, local, roi, options),
    native: measure(native, id, roi, chart),
    local: measure(local, id, roi, chart),
  };
}
// ROI coordinates are half open. Geometry and texture use visible luma, raw RGBA
// includes invisible channels. Never use an ignored area as a feature neighbor.
function difference(
  a,
  b,
  [l, t, r, d],
  { region = [0, 0, a.width, a.height], diff, verifiedState = false } = {},
) {
  const w = a.width,
    h = a.height,
    [x0, y0, x1, y1] = region;
  assert.ok(
    [x0, x1, y0, y1, l, t, r, d].every(Number.isInteger) &&
      x0 >= 0 &&
      y0 >= 0 &&
      x1 <= w &&
      y1 <= h,
  );
  const ok = (x, y) =>
    x >= x0 &&
    x < x1 &&
    y >= y0 &&
    y < y1 &&
    !(l <= x && x < r && t <= y && y < d);
  const sum = [0, 0, 0, 0],
    peak = [0, 0, 0, 0],
    changed = [0, 0, 0, 0];
  const stats = () => ({
    meanRGB: [0, 0, 0],
    alphaMass: 0,
    cx: 0,
    cy: 0,
    edgeMass: 0,
    energyX: 0,
    energyY: 0,
    texture: 0,
  });
  const metrics = [stats(), stats()];
  let count = 0,
    pixels = 0,
    visible = 0;
  const Y = (p, i) =>
    ((0.213 * p[i] + 0.715 * p[i + 1] + 0.072 * p[i + 2]) * p[i + 3]) / 255;
  if (diff) {
    assert.equal(diff.length, w * h * 4);
    diff.fill(0);
  }
  for (let y = y0; y < y1; y++)
    for (let x = x0; x < x1; x++) {
      if (!ok(x, y)) continue;
      let i = (y * w + x) * 4,
        any = false;
      count++;
      for (let k = 0; k < 4; k++) {
        const v = Math.abs(a.data[i + k] - b.data[i + k]);
        sum[k] += v;
        peak[k] = Math.max(peak[k], v);
        if (v) {
          changed[k]++;
          any = true;
        }
        if (diff && k < 3) diff[i + k] = Math.min(255, 4 * v);
      }
      if (diff) {
        diff[i + 3] = 255;
        diff[i + 2] = Math.max(
          diff[i + 2],
          Math.abs(a.data[i + 3] - b.data[i + 3]),
        );
      }
      if (any) {
        pixels++;
        if (a.data[i + 3] || b.data[i + 3]) visible++;
      }
      for (let z = 0; z < 2; z++) {
        const p = z ? b.data : a.data,
          m = metrics[z],
          v = Y(p, i),
          alpha = p[i + 3] / 255;
        for (let k = 0; k < 3; k++) m.meanRGB[k] += p[i + k] * alpha;
        m.alphaMass += alpha;
        let dx = ok(x - 1, y) ? v - Y(p, i - 4) : 0,
          dy = ok(x, y - 1) ? v - Y(p, i - 4 * w) : 0;
        const edge = Math.hypot(dx, dy);
        m.edgeMass += edge;
        m.cx += x * edge;
        m.cy += y * edge;
        m.energyX += dx * dx;
        m.energyY += dy * dy;
        if (ok(x + 1, y) && ok(x - 1, y))
          m.texture += Math.abs(Y(p, i - 4) - 2 * v + Y(p, i + 4));
      }
    }
  assert.ok(count, "Empty comparison ROI");
  for (const m of metrics) {
    m.meanRGB = m.meanRGB.map((v) => v / (m.alphaMass || 1));
    m.cx = m.edgeMass ? m.cx / m.edgeMass : null;
    m.cy = m.edgeMass ? m.cy / m.edgeMass : null;
    m.texture /= count;
    m.energyX /= count;
    m.energyY /= count;
  }
  return {
    region,
    count,
    pixels,
    visible,
    changed,
    peak,
    mae: sum.map((v) => v / count),
    features: metrics,
    verdict: verifiedState
      ? count === w * h && !pixels
        ? "PIXEL_EXACT"
        : pixels
          ? "DIFFERENT"
          : "ROI_ONLY"
      : "APPEARANCE_ONLY",
  };
}
