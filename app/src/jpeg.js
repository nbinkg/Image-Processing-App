// Independent spatial JPEG simulation. Orthonormal separable 8x8 DCT, optional subsampled chroma.
// Frequency weights are Raster's, not an extracted encoder table or bitstream.
import { rand, clamp } from "./core.js";
export const basis = Float64Array.from({ length: 64 }, (_, i) => {
  const u = i >> 3,
    x = i & 7;
  return (
    Math.cos(((2 * x + 1) * u * Math.PI) / 16) * (u ? 0.5 : Math.SQRT1_2 * 0.5)
  );
});
export function transform8(src, tmp, inverse = false) {
  for (const [a, b] of [
    [src, tmp],
    [tmp, src],
  ])
    for (let row = 0; row < 8; row++)
      for (let j = 0; j < 8; j++) {
        let s = 0;
        for (let x = 0; x < 8; x++)
          s += a[row * 8 + x] * basis[inverse ? x * 8 + j : j * 8 + x];
        b[j * 8 + row] = s;
      }
}
export function jpeg(d, w, h, p) {
  const out = d.slice(),
    planes = Array.from({ length: 3 }, () => new Float64Array(64)),
    tmp = new Float64Array(64);
  const tables = planes.map((_, ch) =>
    Float64Array.from({ length: 64 }, (_, i) => {
      const u = i & 7,
        v = i >> 3;
      return (
        1 +
        Math.round(
          p.Compression ** 2 * (5 + (ch ? 2.3 : 1.2) * (u * u + v * v)),
        )
      );
    }),
  );
  // Each chroma DCT spans sixteen source pixels per axis in 4:2:0.
  const chroma = p.Sampling === "4:2:0" ? 2 : 1;
  const widths = [w, Math.ceil(w / chroma), Math.ceil(w / chroma)];
  const values = widths.map(
    (width, k) => new Float32Array(width * Math.ceil(h / (k ? chroma : 1))),
  );
  for (let ch = 0; ch < 3; ch++) {
    const step = ch ? chroma : 1,
      W = widths[ch],
      H = Math.ceil(h / step);
    for (let y = 0; y < H; y += 8)
      for (let x = 0; x < W; x += 8) {
        const bx = Math.floor((x * step) / p.Block),
          by = Math.floor((y * step) / p.Block);
        const a = planes[ch],
          target = p.Target === "Both" || (ch ? "Chroma" : "Luma") === p.Target;
        for (let j = 0; j < 64; j++) {
          let v = 0;
          for (let m = 0; m < step; m++)
            for (let n = 0; n < step; n++) {
              const i =
                4 *
                (Math.min(h - 1, (y + (j >> 3)) * step + m) * w +
                  Math.min(w - 1, (x + (j & 7)) * step + n));
              const r = d[i],
                g = d[i + 1],
                b = d[i + 2];
              v +=
                ch === 0
                  ? 0.299 * r + 0.587 * g + 0.114 * b - 128
                  : ch === 1
                    ? -0.168736 * r - 0.331264 * g + 0.5 * b
                    : 0.5 * r - 0.418688 * g - 0.081312 * b;
            }
          a[j] = v / (step * step);
        }
        transform8(a, tmp);
        for (let j = 0; j < 64; j++) {
          const orig = tables[ch][j],
            damage =
              target && (p.QPosition < 0 || p.QPosition === j)
                ? p.QuantDamage
                : 0;
          const q = orig + (p.QValue - orig) * damage;
          const mismatch = damage && p.Dequantize ? p.Mismatch / 100 : 0;
          const decoder = q + (orig - q) * mismatch;
          let n = Math.round((a[j] * (j ? p.ACGain : 1)) / q);
          if (
            target &&
            rand(bx, by, p.Seed + ch * 64 + j) < p.Corruption * 0.12
          )
            n += Math.round(
              (rand(bx, by, j + p.Seed + 300) - 0.5) * (j ? 9 : 85),
            );
          if (j && Math.hypot(j & 7, j >> 3) > (1 - p.DetailLoss) * 10) n = 0;
          a[j] = n * (p.Dequantize ? decoder : 1);
        }
        if (p.InverseDCT) transform8(a, tmp, true);

        const dropped =
          target && rand(bx, by, p.Seed + 400 + ch) < p.DropBlocks;
        for (let j = 0; j < 64; j++) {
          let xx = x + (j & 7),
            yy = y + (j >> 3);
          if (xx < W && yy < H) values[ch][yy * W + xx] = dropped ? 0 : a[j];
        }
      }
  }
  for (let y = 0, i = 0; y < h; y++)
    for (let x = 0; x < w; x++, i += 4) {
      const k = Math.floor(y / chroma) * widths[1] + Math.floor(x / chroma),
        Y = values[0][y * w + x] + 128,
        Cb = values[1][k],
        Cr = values[2][k];
      out[i] = p.ToRGB ? Y + 1.402 * Cr : Y;
      out[i + 1] = p.ToRGB ? Y - 0.344136 * Cb - 0.714136 * Cr : Cb + 128;
      out[i + 2] = p.ToRGB ? Y + 1.772 * Cb : Cr + 128;
    }
  return out;
}
