// Deterministic diagnostic images. Coordinates in source pixels. No external assets.
import { encode } from "fast-png";
export function fixture(kind, w = 256, h = w) {
  const data = new Uint8Array(w * h * 4);
  const inks = [
    [0, 0, 0],
    [245, 10, 10],
    [20, 240, 80],
    [25, 50, 220],
    [240, 210, 50],
    [65, 15, 160],
    [0, 180, 240],
    [255, 255, 255],
  ];
  for (let i = 0; i < w * h; i++) {
    const x = i % w,
      y = (i / w) | 0;
    const pos =
      kind === "permute"
        ? (i * 1013 + 123) % (w * h)
        : kind === "columns"
          ? x * h + y
          : i;
    const b = Math.floor((pos * 32) / (w * h));
    const c = [11, 18, 23, 26, 28, 30, 31, 32].findIndex((n) => b < n);
    const g = Math.floor((x * 256) / w);
    let rgb,
      a = 255;
    switch (kind) {
      case "colors":
      case "permute":
      case "columns":
        rgb = inks[c];
        break;
      case "comb":
        rgb = [(x & 1) * 255, (x & 2) * 127, x & 4 ? 252 : 0];
        break;
      case "step":
        rgb = [x & 8 ? 248 : 0, x & 16 ? 248 : 0, x & 32 ? 248 : 0];
        break;
      case "gray":
        rgb = [g, g, g];
        break;
      case "sparse":
        rgb = Array(3).fill(b < 23 ? 0 : b < 28 ? 128 : 255);
        break;
      case "cube":
        rgb = [(x % 16) * 17, (((x >> 4) + y) % 16) * 17, ((y >> 4) % 16) * 17];
        break;
      case "texture":
        rgb = Array(3).fill(128 + (x >> 5) * 4 - 16);
        break;
      case "blur":
        rgb = Array(3).fill(
          (x === w >> 2 && y === h >> 2) || x >= w / 2 ? 255 : 0,
        );
        break;
      case "distortion":
        rgb = [g, Math.floor((256 * y) / h), x % 16 && y % 16 ? 0 : 255];
        break;
      case "alpha": {
        // Thin stems and counters at four scales, soft edges and hidden RGB.
        const z = 1 + ((y >> 5) % 4),
          u = Math.floor(x / z) % 12,
          v = Math.floor(y / z) % 8;
        const ink =
          v < 7 &&
          (u === 1 ||
            u === 5 ||
            (u > 1 && u < 5 && [0, 3].includes(v)) ||
            u === 8 ||
            (u === 9 && v === 0));
        a =
          y < 128
            ? ink
              ? 255
              : u === 2
                ? 96
                : 0
            : y < 192
              ? (x * 3 + y) % 256
              : 255;
        rgb = [(x * 5 + y) % 256, ((x ^ y) * 3) % 256, 255 - g];
        break;
      }
      case "quant":
        rgb = [g, (y * 5 + 3 * x) % 256, (x * 17 + 11 * y) % 256];
        break;
      default:
        throw Error("UNKNOWN_FIXTURE");
    }
    data.set([...rgb, a], 4 * i);
  }
  return Buffer.from(encode({ width: w, height: h, data }));
}
