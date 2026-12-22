// Independent spatial JPEG simulation. Orthonormal separable 8x8 DCT, full-resolution chroma.
// Frequency weights are Raster's, not an extracted encoder table or bitstream.
import { rand, clamp } from "./core.js";
const basis = Float64Array.from({ length: 64 }, (_, i) => {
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
  for (let y = 0; y < h; y += 8)
    for (let x = 0; x < w; x += 8) {
      const bx = Math.floor(x / p.Block),
        by = Math.floor(y / p.Block);
      for (let j = 0; j < 64; j++) {
        const i =
            4 *
            (Math.min(h - 1, y + (j >> 3)) * w + Math.min(w - 1, x + (j & 7))),
          r = d[i],
          g = d[i + 1],
          b = d[i + 2];
        planes[0][j] = 0.299 * r + 0.587 * g + 0.114 * b - 128;
        planes[1][j] = -0.168736 * r - 0.331264 * g + 0.5 * b;
        planes[2][j] = 0.5 * r - 0.418688 * g - 0.081312 * b;
      }
      for (let ch = 0; ch < 3; ch++) {
        const a = planes[ch],
          target = p.Target === "Both" || (ch ? "Chroma" : "Luma") === p.Target;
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
          a[j] = n * (p.Dequantize ? decoder : 1);
        }
        if (p.InverseDCT) transform8(a, tmp, true);
      }
      for (let j = 0; j < 64; j++) {
        let xx = x + (j & 7),
          yy = y + (j >> 3);
        if (xx >= w || yy >= h) continue;
        let i = 4 * (yy * w + xx),
          Y = planes[0][j] + 128,
          Cb = planes[1][j],
          Cr = planes[2][j];
        out[i] = p.ToRGB ? Y + 1.402 * Cr : Y;
        out[i + 1] = p.ToRGB ? Y - 0.344136 * Cb - 0.714136 * Cr : Cb + 128;
        out[i + 2] = p.ToRGB ? Y + 1.772 * Cb : Cr + 128;
      }
    }
  return out;
}
