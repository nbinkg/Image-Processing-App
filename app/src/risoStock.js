// Licensed monochrome plate grain. Pixel-space repeat and registration
// measured independently of the source image (CAP122).
import { operatorFlags } from "./graph.js";
export const risoFile = "riso-pattern.webp";
const levels = [];
export async function prepareRiso(layers, load) {
  if (levels.length) return;
  for (const layer of layers) {
    if (!layer.enabled || !layer.opacity) continue;
    if (layer.layers) await prepareRiso(layer.layers, load);
    else if (
      layer.id === 58 &&
      layer.params.Grain &&
      operatorFlags(layer)?.stockGrain
    ) {
      const { width, height, data } = await load(risoFile);
      if (
        width !== 1920 ||
        height !== 1920 ||
        data.length !== width * height * 4
      )
        throw Error("Invalid Risograph stock");
      const ink = new Uint8Array(width * height);
      for (let i = 0; i < ink.length; i++) ink[i] = data[4 * i];
      levels[0] = { n: width, ink };
    }
    if (levels.length) return;
  }
}
function level(k) {
  if (!levels.length) throw Error("Missing Risograph stock");
  while (levels.length <= k) {
    const { n: w, ink: a } = levels.at(-1),
      n = w / 2,
      ink = new Uint8ClampedArray(n * n);
    for (let y = 0, i = 0; y < n; y++)
      for (let x = 0, j = 2 * y * w; x < n; x++, j += 2)
        ink[i++] = (a[j] + a[j + 1] + a[j + w] + a[j + w + 1]) * 0.25;
    levels.push({ n, ink });
  }
  return levels[k];
}
// Precompute both axes once per registered plate. The plate, including
// its grain, moves together. Seed is a Raster-only translation.
function axis(count, shift, step, n) {
  const a = new Uint16Array(count),
    b = new Uint16Array(count),
    f = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const u = (i + 0.5 + shift) * step - 0.5,
      lo = Math.floor(u);
    a[i] = ((lo % n) + n) % n;
    b[i] = (a[i] + 1) % n;
    f[i] = u - lo;
  }
  return { a, b, f };
}
export function grainSampler(w, h, scale, dx, dy, seed, plate) {
  const lod = Math.max(0, Math.min(7, -Math.log2(scale)));
  const lo = Math.floor(lod),
    frac = lod - lo;
  function plane(k) {
    const { n, ink } = level(k),
      step = 1 / (scale * 2 ** k);
    // Add chart: A, B and C are decorrelated. Use distinct origins on
    // the same tile. Only A's absolute phase is verified.
    const halfTile = levels[0].n * 0.5;
    const X = axis(w, dx + (seed + halfTile * (plate & 1)) * scale, step, n);
    const Y = axis(h, -dy + halfTile * (plate >> 1) * scale, step, n);
    return (x, y) => {
      const top = Y.a[y] * n,
        bottom = Y.b[y] * n,
        left = X.a[x],
        right = X.b[x],
        u = X.f[x],
        v = Y.f[y];
      return (
        (1 - v) * ((1 - u) * ink[top + left] + u * ink[top + right]) +
        v * ((1 - u) * ink[bottom + left] + u * ink[bottom + right])
      );
    };
  }
  const a = plane(lo);
  if (!frac) return (x, y) => 0.5 - a(x, y) / 255;
  const b = plane(lo + 1);
  return (x, y) => 0.5 - ((1 - frac) * a(x, y) + frac * b(x, y)) / 255;
}
