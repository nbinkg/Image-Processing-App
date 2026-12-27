// CAP154 research only. No dependency on factory defaults or private PNGs.
import { encode, decode } from "fast-png";
import { chart147 } from "./chart147.js";

export const bands = [
  ["fit", 0, 60],
  ["primary", 60, 84],
  ["pair", 84, 108],
  ["mixed", 108, 160],
  ["gray", 160, 188],
  ["near", 188, 216],
];
export const levels = [64, 128, 192, 255];
export const vectors = [
  [1, 0, 0],
  [0, 1, 0],
  [0, 0, 1],
  [1, 1, 0],
  [1, 0, 1],
  [0, 1, 1],
];
const near = [
  [128, 124, 132],
  [124, 128, 129],
  [130, 138, 150],
  [128, 129, 128],
  [110, 110, 125],
  [32, 33, 31],
  [192, 188, 196],
  [64, 64, 65],
  [230, 232, 229],
  [16, 15, 17],
];
export function chart154() {
  const img = decode(chart147()),
    base = img.data.slice();
  // Four independent sweeps of each channel. Other channels fixed per sweep.
  for (let y = 0; y < 216; y++)
    for (let x = 0; x < 480; x++) {
      let c;
      if (y < 60) {
        const sweep = Math.floor(y / 5);
        c = [
          [37, 95, 161],
          [113, 119, 83],
          [156, 53, 103],
          [188, 167, 193],
        ][sweep % 4].slice();
        c[Math.floor(sweep / 4)] = Math.floor(x / 2) + 8;
      } else if (y < 108) {
        const j = Math.floor(x / 40);
        c = vectors[(y < 84 ? 0 : 3) + (j % 3)].map(
          (v) => v * levels[Math.floor(j / 3)],
        );
      } else if (y < 160) {
        // Held-out chromatic patches from the same base chart.
        const row = y < 134 ? 100 : 140;
        c = base.slice((row * 480 + x) * 4, (row * 480 + x) * 4 + 3);
      } else if (y >= 188) c = near[Math.floor(x / 48)];
      if (c) img.data.set([...c, 255], (y * 480 + x) * 4);
    }
  return Buffer.from(encode(img));
}

// Mean directional slopes (8 -> 247) in the fit band only. Ignore a pair if
// either reading clips, since its magnitude and potentially sign are unknown.
export function measureSlopes(data) {
  const slopes = [0, 1, 2].map((out) =>
    [0, 1, 2].map((channel) => {
      const samples = [];
      for (let i = 0; i < 4; i++) {
        const row = (4 * channel + i) * 5 + 2;
        const offset = row * 480 * 4 + out;
        const first = data[offset],
          last = data[offset + 479 * 4];
        if (first > 0 && last > 0 && first < 255 && last < 255)
          samples.push((last - first) / 239);
      }
      if (!samples.length) throw Error("no unclipped span");
      return samples;
    }),
  );
  return {
    slopes,
    M: slopes.map((row) =>
      row.map((a) => a.reduce((s, x) => s + x, 0) / a.length),
    ),
  };
}
export function modelPixel(rgb, M, gamma) {
  const linear = rgb.map((x) => (x / 255) ** gamma);
  return M.map((row) =>
    Math.round(
      255 *
        Math.max(
          0,
          Math.min(
            1,
            row.reduce((s, v, i) => s + v * linear[i], 0),
          ),
        ) **
          (1 / gamma),
    ),
  );
}
export function predict(data, M, gamma) {
  const out = data.slice();
  for (let i = 0; i < data.length; i += 4)
    out.set(modelPixel([data[i], data[i + 1], data[i + 2]], M, gamma), i);
  return out;
}
