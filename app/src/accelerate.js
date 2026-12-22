import { rgb, clamp } from "./core.js";
// Prefix outputs are immutable. Source and scan objects are worker-local identities
// for immutable decoded bytes, replaced on source/scan change (including undo).
export class PrefixCache {
  constructor(limit = 160 * 1024 * 1024) {
    this.limit = limit;
    this.entries = new Map();
    this.bytes = 0;
  }
  begin(src, g, assets) {
    const scope = JSON.stringify([g.renderer, g.crop, src.width, src.height]);
    if (
      this.src !== src ||
      this.scope !== scope ||
      Object.keys({ ...assets, ...this.assets }).some(
        (k) => assets[k]?.data !== this.assets?.[k]?.data,
      )
    ) {
      this.entries.clear();
      this.bytes = 0;
      this.safe = null;
      this.src = src;
      this.scope = scope;
      this.assets = assets;
      this.base = g.crop.every((x, i) => x === [0, 0, 1, 1][i]) ? src : null;
    }
  }
  key(prev, node) {
    return (
      prev +
      JSON.stringify(node, (k, v) =>
        ["uid", "name", "originPresetId", "originRevision", "look"].includes(k)
          ? undefined
          : v,
      )
    );
  }
  get(key) {
    const value = this.entries.get(key);
    if (value) {
      this.entries.delete(key);
      this.entries.set(key, value);
    }
    return value;
  }
  set(key, value) {
    if (value.byteLength > this.limit) return;
    this.bytes += value.byteLength;
    this.entries.set(key, value);
    while (this.bytes > this.limit) {
      const oldest = this.entries.keys().next().value;
      this.bytes -= this.entries.get(oldest).byteLength;
      this.entries.delete(oldest);
    }
  }
}
// A mapped unrotated square grid has constant displacement within a tile.
// Integer pitch avoids rounding drift at half-pixel boundaries.
export function mappedGrid(w, h, p) {
  const pitch = Math.min(w, h) / p.Density;
  if (
    p.Layout !== "Mapped" ||
    !Number.isInteger(pitch) ||
    pitch < 1 ||
    p.Aspect ||
    p.Irregularity ||
    p.MergeCutoff ||
    p.Activation !== 1 ||
    p.Rotate ||
    p.Variation ||
    p.Scale !== 1 ||
    p.StretchX !== 1 ||
    p.StretchY !== 1 ||
    p.Hidden ||
    p.HideInvert ||
    p.Marker !== "Off" ||
    p.Guide !== "Lattice" ||
    p.Wrap ||
    !p.ShowVisible
  )
    return;
  const offsets = p.Offsets.trim()
    .split(/ +/)
    .map((s) => s.split(",").map(Number));
  if (offsets.length > 64) return;
  const shifts = offsets.map(([x, y]) => [
    Math.round(pitch * p.UVx * x + 1e-9),
    Math.round(pitch * p.UVy * y + 1e-9),
  ]);
  return { pitch, shifts, ink: rgb(p.Color), columns: Math.ceil(w / pitch) };
}
export function fastGrid(src, w, h, p, config) {
  const { pitch: n, shifts, ink, columns } = config,
    out = new Uint8ClampedArray(src.length);
  const view = new Uint32Array(src.buffer, src.byteOffset, src.byteLength / 4),
    dest = new Uint32Array(out.buffer);
  const reflect = (v, N) => {
    const l = N * 2 - 2 || 1;
    return N - 1 - Math.abs((((v % l) + l) % l) - (N - 1));
  };
  for (let y = 0; y < h; y++) {
    const dy = Math.min(y % n, n - 1 - (y % n), h - 1 - y),
      r = Math.floor(y / n) * columns;
    for (let a = 0; a < columns; a++) {
      const [u, v] = shifts[(r + a) % shifts.length],
        line = reflect(y + v, h) * w;
      for (let x = a * n, end = Math.min(w, x + n); x < end; x++) {
        const f = clamp(p.Stroke / 2 - Math.min(dy, x - a * n, end - 1 - x)),
          j = line + reflect(x + u, w),
          i = y * w + x;
        if (!f) {
          dest[i] = view[j];
          continue;
        }
        const A = src[j * 4 + 3] / 255,
          m = A * (1 - f),
          alpha = m + f;
        for (let k = 0; k < 3; k++)
          out[4 * i + k] = (src[4 * j + k] * A * (1 - f) + ink[k] * f) / alpha;
        out[4 * i + 3] = 255 * alpha;
      }
    }
  }
  return out;
}
