// CAP121. Immutable built-in stock. A worker only decodes a requested mode.
// These are material files, not graph assets or user scans. See qa/v101/capture121.md.
import { operatorFlags } from "./graph.js";
const sheets = new Map();
export const paperFiles = {
  White: "black-paper-texture.jpg",
  Black: "white-paper-texture.jpg",
};
export async function preparePaper(layers, load) {
  for (const l of layers) {
    if (!l.enabled || !l.opacity) continue;
    if (l.layers) {
      await preparePaper(l.layers, load);
      continue;
    }
    if (l.id !== 61 || !operatorFlags(l)?.stockPaper) continue;
    const mode = l.params.Mode;
    if (sheets.has(mode)) continue;
    const { width, height, data } = await load(paperFiles[mode]);
    if (
      width !== 2782 ||
      height !== 3840 ||
      data?.length !== width * height * 4
    )
      throw Error("Invalid Paper Scan stock");
    sheets.set(mode, [{ width, height, data }]);
  }
}

// Center bilinear weights. Recompute the footprint when reducing odd dimensions,
// so the last texel is not dropped and the material doesn't drift across levels.
function axis(n, count, zoom) {
  const index = new Int32Array(count),
    fraction = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const u = Math.max(
      0,
      Math.min(n - 1, (((i + 0.5) / count - 0.5) / zoom + 0.5) * n - 0.5),
    );
    index[i] = Math.min(n - 2, Math.floor(u));
    fraction[i] = u - index[i];
  }
  return { index, fraction };
}
function plane({ width, height, data }, w, h, zoom) {
  const x = axis(width, w, zoom),
    y = axis(height, h, zoom),
    s = width * 4;
  return (i, j, k) => {
    const a = x.fraction[i],
      b = y.fraction[j],
      t = k + 4 * (x.index[i] + width * y.index[j]);
    return (
      (1 - b) * ((1 - a) * data[t] + a * data[t + 4]) +
      b * ((1 - a) * data[t + s] + a * data[t + s + 4])
    );
  };
}
function half(im) {
  const width = im.width >> 1,
    height = im.height >> 1;
  const data = new Uint8ClampedArray(width * height * 4),
    sample = plane(im, width, height, 1);
  for (let j = 0, i = 0; j < height; j++)
    for (let x = 0; x < width; x++, i += 4) {
      data[i] = sample(x, j, 0);
      data[i + 1] = sample(x, j, 1);
      data[i + 2] = sample(x, j, 2);
    }
  return { width, height, data };
}
export function stockPlanes(mode, w, h, zoom) {
  const levels = sheets.get(mode);
  if (!levels) throw Error("Missing Paper Scan stock: " + mode);
  const { width, height } = levels[0];
  // Stop before either axis becomes narrower than a bilinear footprint.
  const max = Math.floor(Math.log2(Math.min(width, height))) - 1;
  const lod = Math.min(
    max,
    Math.max(0, Math.log2(Math.max(width / w, height / h) / zoom)),
  );
  const lo = Math.floor(lod),
    hi = Math.ceil(lod),
    f = lod - lo;
  while (levels.length <= hi) levels.push(half(levels.at(-1)));
  return [levels[lo], f ? levels[hi] : null, f];
}
export function stockSampler(mode, w, h, zoom) {
  const [low, high, f] = stockPlanes(mode, w, h, zoom);
  const a = plane(low, w, h, zoom);
  if (!f) return a;
  const b = plane(high, w, h, zoom);
  return (x, y, k) => a(x, y, k) * (1 - f) + b(x, y, k) * f;
}
