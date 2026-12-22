import assert from "node:assert/strict";
export function measure(
  { width: w, height: h, data: d, channels = 4 },
  id,
  roi,
  chart = false,
) {
  assert.ok(["preset:shift", "preset:abstract comics"].includes(id));
  assert.equal(channels, 4);
  assert.equal(w * h * 4, d.length);
  const shift = id === "preset:shift",
    size = Math.min(w, h) / 4,
    [l, t, r, b] = roi;
  assert.ok(0 <= l && l <= r && r <= w && 0 <= t && t <= b && b <= h);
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
    for (let x = size; x < w - 5; x += size) {
      let m = Math.round(x),
        width = 0;
      if (!inside(m - 5, y) || !inside(m + 4, y) || (y >= t && y < b)) continue;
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
export function compare(native, local, id, roi, chart) {
  assert.equal(native.width, local.width);
  assert.equal(native.height, local.height);
  return {
    id,
    excluded: roi,
    native: measure(native, id, roi, chart),
    local: measure(local, id, roi, chart),
  };
}
