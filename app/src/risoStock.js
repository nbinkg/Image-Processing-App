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
export function grainSampler(
  w,
  h,
  scale,
  dx,
  dy,
  seed,
  plate,
  registered = false,
) {
  const lod = Math.max(0, Math.min(7, -Math.log2(scale)));
  const lo = Math.floor(lod),
    frac = lod - lo;
  function plane(k) {
    const { n, ink } = level(k),
      step = 1 / (scale * 2 ** k);
    // CAP123. Measured from the plate lattice and two rectangular controls.
    // Register in source pixels, then rotate. Both offsets scale with height.
    // Keep A and the unmeasured optional D on the v3 sampler.
    if (registered && (plate === 1 || plate === 2)) {
      const c = plate === 1 ? 0.5 : -0.5,
        s = Math.sqrt(0.75);
      const offsetX = (plate === 1 ? 0.37 : 0.71) * h + seed * scale;
      const offsetY = (plate === 1 ? 0.62 : 0.19) * h;
      const u0 = ((dx + 0.5) * c + (0.5 - dy) * s + offsetX) * step - 0.5;
      const v0 = ((0.5 - dy) * c - (dx + 0.5) * s + offsetY) * step - 0.5;
      const a = c * step,
        b = s * step;
      return (x, y) => {
        const u = u0 + a * x + b * y,
          v = v0 - b * x + a * y;
        const ix = Math.floor(u),
          iy = Math.floor(v);
        const left = ((ix % n) + n) % n,
          top = ((iy % n) + n) % n;
        const right = left + 1 === n ? 0 : left + 1,
          bottom = top + 1 === n ? 0 : top + 1;
        const fx = u - ix,
          fy = v - iy;
        return (
          (1 - fy) *
            ((1 - fx) * ink[top * n + left] + fx * ink[top * n + right]) +
          fy *
            ((1 - fx) * ink[bottom * n + left] + fx * ink[bottom * n + right])
        );
      };
    }
    // Axis-aligned v3 path, still used by A and the unmeasured D.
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

// Borrow the same mip levels as the reference, including clamped-byte rounding.
export function grainPlanes(scale) {
  const lod = Math.max(0, Math.min(7, -Math.log2(scale))),
    lo = Math.floor(lod),
    frac = lod - lo;
  const { n, ink } = level(lo);
  return {
    n,
    step: 1 / (scale * 2 ** lo),
    frac,
    first: ink,
    second: frac ? level(lo + 1).ink : new Uint8Array(),
  };
}
