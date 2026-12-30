import {
  namedInks,
  printSampler,
  calibratedSampler,
  sampledPalette,
} from "./dither.js";
function ranked(score) {
  const tile = new Float32Array(64);
  Array.from(tile, (_, i) => i)
    .sort((a, b) => score(a % 8, a >> 3) - score(b % 8, b >> 3))
    .forEach((i, rank) => (tile[i] = (rank + 0.5) / 64));
  return tile;
}
// Independent periodic screens ranked by distance. A second lattice
// translated half a cell gives alternating rows without phase seams.
const staggered = ranked((x, y) => {
  const a = Math.min(x, 8 - x),
    b = Math.min(y, 8 - y);
  return Math.min(a * a + b * b, (4 - a) ** 2 + (4 - b) ** 2);
});
const crossGrid = ranked((x, y) => {
  const a = Math.abs((x % 4) - 1.5),
    b = Math.abs((y % 4) - 1.5);
  return Math.abs(a - b) * 4 + a + b;
});
const tiles = {
  Dots: ranked((x, y) => (x - 3.5) ** 2 + (y - 3.5) ** 2),
  Bars: ranked((x, y) => x * 8 + y),
};
import { lum, clamp, rgb, rand, rad } from "./core.js";
import { mix, hue, lab } from "./tone.js";
const bayer = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
// Use exact RGB populations for sparse artwork. Cap dense photographs
// deterministically without losing a rare colour to stride sampling.
// Empty bins never contribute. Tiny palettes need not repeat swatches.
export function adaptivePalette(
  data,
  count,
  legacy = false,
  compact = false,
  legacy11 = false,
  rangeAxis = false,
) {
  const bins = new Map();
  const stable = !legacy && !legacy11;
  let opaque = false;
  for (let i = 0; i < data.length; i += 4) {
    const a = data[i + 3];
    if (!a) continue;
    const key =
      !legacy && !compact
        ? (data[i] << 16) | (data[i + 1] << 8) | data[i + 2]
        : (data[i] >> 3) * 1024 + (data[i + 1] >> 3) * 32 + (data[i + 2] >> 3);
    let bin = bins.get(key);
    // Only a new distinct colour can overflow the exact histogram.
    if (!compact && !legacy && bins.size >= 65536 && (!stable || !bin))
      return adaptivePalette(data, count, false, true, legacy11, rangeAxis);
    if (!bin) bins.set(key, (bin = [0, 0, 0, 0, key]));
    if (stable) {
      if (a === 255) opaque = true;
      if (a > 1) bin[5] = 1;
    }
    for (let c = 0; c < 3; c++) bin[c] += data[i + c] * a;
    bin[3] += a;
  }
  if (!bins.size) return [[0, 0, 0]];
  function box(list) {
    const lo = [255, 255, 255],
      hi = [0, 0, 0],
      sum = [0, 0, 0, 0],
      squares = [0, 0, 0];
    for (const v of list) {
      for (let c = 0; c < 3; c++) {
        // Measure compact range in bucket coordinates. Sub-bin centroids
        // still determine the means, but cannot break a range tie.
        const coord =
          rangeAxis && compact ? (v[4] >> (10 - 5 * c)) & 31 : v[c] / v[3];
        lo[c] = Math.min(lo[c], coord);
        hi[c] = Math.max(hi[c], coord);
        sum[c] += v[c];
        squares[c] += (v[c] * v[c]) / v[3];
      }
      sum[3] += v[3];
    }
    const spans = hi.map((v, c) =>
        legacy
          ? v - lo[c]
          : v === lo[c]
            ? 0
            : Math.max(0, squares[c] / sum[3] - (sum[c] / sum[3]) ** 2),
      ),
      span = Math.max(...spans);
    return {
      list,
      // v4 splits the broadest RGB range, prioritizing green on ties.
      // Keep the variance-weighted box selection, independent of the split axis.
      axis: rangeAxis
        ? [1, 0, 2].reduce((a, b) => (hi[b] - lo[b] > hi[a] - lo[a] ? b : a))
        : spans.indexOf(span),
      weight: sum[3],
      score: span * sum[3],
      mean: sum.slice(0, 3).map((v) => Math.round(v / sum[3])),
    };
  }
  let entries = [...bins.values()];
  if (stable) {
    // Suppress alpha=1 fringe bins against opaque artwork by sample alpha,
    // never by how many times that fringe appears.
    if (opaque) entries = entries.filter((b) => b[5]);
  } else if (!legacy && entries.some((b) => b[3] >= 255))
    entries = entries.filter((b) => b[3] > 1);
  if (!legacy && entries.length <= count)
    return entries
      .map((row) => row.slice(0, 3).map((n) => Math.round(n / row[3])))
      .sort(byLuma);
  if (stable) {
    // Canonicalize both order and common multiplicity before computing
    // moments. Compact bins can have fractional RGB means, so include
    // their weighted sums as well as mass in the common divisor.
    entries.sort((a, b) => a[4] - b[4]);
    let unit = 0;
    for (const row of entries) {
      for (let c = compact ? 0 : 3; c <= 3; c++) {
        let n = row[c];
        while (n) [unit, n] = [n, unit % n];
      }
      if (unit === 1) break;
    }
    if (unit > 1)
      for (const row of entries) for (let c = 0; c <= 3; c++) row[c] /= unit;
  }
  const boxes = [box(entries)];
  while (boxes.length < count) {
    boxes.sort((a, b) => b.score - a.score);
    const { list, axis, weight, score } = boxes[0];
    if (!score) break;
    list.sort((a, b) => a[axis] / a[3] - b[axis] / b[3] || a[4] - b[4]);
    let i = 0,
      mass = 0;
    while (mass < weight / 2 && i < list.length - 1) mass += list[i++][3];
    // Keep a single unit intact. Revised masses are in reduced histogram
    // units, whereas old graphs use two opaque samples (2 * 255).
    if (!legacy && mass > weight / 2 && list[i - 1][3] >= (stable ? 2 : 510)) {
      const bin = list[i - 1],
        remain = mass - weight / 2;
      const split = (n) => bin.map((x, k) => (k >= 4 ? x : (x * n) / bin[3]));
      list.splice(i - 1, 1, split(bin[3] - remain), split(remain));
    }
    boxes.splice(0, 1, box(list.slice(0, i)), box(list.slice(i)));
  }
  return boxes.map((b) => b.mean).sort(byLuma);
}
const byLuma = (a, b) =>
  lum(a, 0) - lum(b, 0) || a[0] - b[0] || a[1] - b[1] || a[2] - b[2];
// Resolve at this layer's input. Keep swatch order separate from the
// luminance search order and never infer Adaptive from the final canvas.
export function sampledAdaptive(p, w, h) {
  return (
    p.dither5 &&
    (p.adaptiveCounts ? p.Colors >= 2 && p.Colors <= 18 : [2, 4, 18].includes(p.Colors)) &&
    w >= 64 &&
    h >= 64 &&
    !["Indexed", "Luma"].includes(p.Distance)
  );
}
export function resolvePalette(p, d, w, h) {
  let palette, a, b;
  {
    const swatches = {
      Elevate: "211641 5643cd fa6181 ffb55c fff4dd",
      Primaries: "121219 253bea e72229 ffe117 ffffff",
      Neon: "0a051a 8526fa ff2872 23fbd2 cafa03",
      Glacier: "091731 354c83 68a3ca a8e5ef f1f5ff",
      Ochre: "281b15 693512 d4832d f8c368 fff4dc",
      Carbon: "0c1118 384250 657179 a5a8ac e9e7dc",
      Sunset: "210c32 462951 903354 d8495f ff8950 ffc566 ffe2ab",
      Game: "123834 2d574c 479671 84be58 d6ed87",
      Forest: "10221b 404229 12675a 4d874a 879e64 e3c57c dff3bc",
      Mono: "101010 303030 585858 777777 a0a0a0 d9d9d9 ffffff",
      Ocean: "101037 1e225e 513986 005e87 0084aa 1bafb5 37ebff",
    };
    if (p.Palette === "Custom" && p.Swatches?.length >= 1) {
      palette = p.Swatches.map(rgb);

      a = palette[0];
      b = palette.at(-1);
    } else if (
      (p.dither4 || !swatches[p.Palette]) &&
      Object.hasOwn(namedInks, p.Palette)
    ) {
      palette = namedInks[p.Palette]
        .split(" ")
        .slice(0, p.Colors)
        .map((v) => rgb("#" + v));
      a = palette[0];
      b = palette.at(-1);
    } else if (swatches[p.Palette]) {
      const base = swatches[p.Palette].split(" ").map((v) => rgb("#" + v));
      palette = Array.from({ length: p.Colors }, (_, i) => {
        const u = (i * (base.length - 1)) / (p.Colors - 1),
          j = Math.floor(u);
        return base[j].map((v, k) =>
          Math.round(mix(v, base[Math.min(j + 1, base.length - 1)][k], u - j)),
        );
      });
      a = palette[0];
      b = palette.at(-1);
    } else {
      a = rgb(p.Dark);
      b = rgb(p.Light);
    }
  }
  // v7 uses one ordered sampler across the measured 2–18 range.
  // Earlier graphs preserve their count-dependent split.
  if (p.Palette === "Adaptive")
    palette = sampledAdaptive(p, w, h)
      ? sampledPalette(d, w, h, p.Colors, 64, p.centeredTies)
      : adaptivePalette(d, p.Colors, p.legacy10, false, p.legacy11, p.dither4);
  if (p.Palette === "Adaptive v7") {
    let samples = [];
    const stride = Math.max(1, Math.ceil(d.length / (4 * 32000)));
    for (let i = 0; i < d.length; i += 4 * stride)
      if (d[i + 3]) samples.push(i);
    samples.sort((i, j) => lum(d, i) - lum(d, j));
    palette = Array.from({ length: p.Colors }, (_, i) => {
      let j =
        samples[Math.floor((i * (samples.length - 1)) / (p.Colors - 1))] || 0;
      return d.subarray(j, j + 3);
    });
    a = palette[0];
    b = palette.at(-1);
  }

  return { palette, a, b };
}
export function paletteHex(p, palette, a, b) {
  const colors =
    palette ??
    Array.from({ length: p.Colors }, (_, i) =>
      a.map((x, k) => Math.round(mix(x, b[k], i / (p.Colors - 1)))),
    );
  return colors.map(
    (c) => "#" + Array.from(c, (n) => n.toString(16).padStart(2, "0")).join(""),
  );
}
export function staticPalette(p) {
  if (p.Palette.startsWith("Adaptive")) return [];
  const { palette, a, b } = resolvePalette(p);
  return paletteHex(p, palette, a, b);
}
function oklab(r, g, b) {
  const lin = (v) => {
    v = clamp(v / 255);
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  return lab(lin(r), lin(g), lin(b));
}
// CAP115 • geometry and tonal amplitudes measured on independent ramps.
// Rank the two lattices analytically. Ties and random phases are approximate.
const dotScreen = ranked((x, y) => {
  const a = Math.abs(x - 1.5),
    b = Math.abs(y - 1.5);
  const dx = Math.min(a, 8 - a),
    dy = Math.min(b, 8 - b);
  return Math.min(dx * dx + dy * dy, (4 - dx) ** 2 + (4 - dy) ** 2);
});
function screenValue(pattern, u, v, q, seed) {
  switch (pattern) {
    case "Random":
      return rand(u, v, seed);
    case "Staggered dots":
      return dotScreen[(v % 8) * 8 + (u % 8)];
    case "Checker":
      return (u + v) % 2 ? 0.7 : 0.3;
    case "Bayer":
      return q - 0.5 / 16;
    case "Bayer 8":
      return threshold(pattern, u, v, q) - 0.5 / 64;
    case "Bayer 16":
      return threshold(pattern, u, v, q) - 0.5 / 256;
    default:
      return threshold(pattern, u, v, q);
  }
}
function quarterGamma(p) {
  return Float64Array.from(
    { length: 1021 },
    (_, i) => (p.Invert ? 1 - i / 1020 : i / 1020) ** (1 / p.Gamma),
  );
}

// v5 fixed palette only. Keep the same palette order and transfer functions
// for the inspector, JS cells and both opt-in backends.
export function orderedParameters(p, w, h) {
  const palette = staticPalette(p);
  const phase = bayer.map((rank) => {
    const f = screenValue(p.Pattern, 0, 0, (rank + 0.5) / 16, p.Seed);
    return ((f - 0.5) * p.Strength) / 10;
  });
  return {
    palette,
    values: [
      w,
      h,
      ...palette.flatMap((c) => Array.from(rgb(c))),
      ...phase,
      ...quarterGamma(p),
    ],
  };
}

export function retroPalette(p) {
  return (p.Mode === "Double Hi-Res"
            ? [
                "#000000",
                "#992050",
                "#663322",
                "#c9c9c9",
                "#335dde",
                "#35a57a",
                "#343398",
                "#8e49ee",
                "#267032",
                "#808080",
                "#f45c29",
                "#b4cd24",
                "#5889ff",
                "#45e2d3",
                "#f6cd37",
                "#ffffff",
              ]
            : p.Mode === "Color"
              ? [
                  "#130924",
                  "#692fff",
                  "#e74e20",
                  "#43b922",
                  "#44d9ff",
                  "#fffbf0",
                ]
              : ["#031c0b", "#74ff90"]
          ).map(rgb);
}
export function retroTile(p){
  return Array.from({length:64},(_,i)=>{
    const u=i%8,v=i>>3;
    const rank=bayer[(u%4)+4*(v%4)];
    if(p.Pattern==="Weave")return (rank*4+2*((u>>2)%2)+((v>>2)%2)+.5)/64;
    return tiles[p.Pattern]?.[i]??(rank+.5)/16;
  });
}
export function bitmap(id, d, w, h, p, onPalette) {
  let o = d.slice(),
    n = p.Scale,
    colors = id === 26 ? retroPalette(p) : null;
  let palette, a, b;
  if (id === 30) {
    ({ palette, a, b } = resolvePalette(p, d, w, h));
    // Quantize against the same RGB8 stops the inspector exposes. Otherwise
    // an unexpanded custom ramp silently falls back to encoded projection.
    if ((p.resolveRamp || p.dither4) && !palette)
      palette = paletteHex(p, null, a, b).map(rgb);
    if (
      palette &&
      (p.Palette === "Custom" ||
        (!p.legacy9 && p.Palette.startsWith("Adaptive")))
    )
      p = { ...p, Colors: palette.length };
    onPalette?.(paletteHex(p, palette, a, b));
  }
  if (id === 30 && p.Distance === "Luma") {
    if (!palette)
      palette = Array.from({ length: p.Colors }, (_, i) =>
        a.map((x, k) => Math.round(mix(x, b[k], i / (p.Colors - 1)))),
      );
    palette.sort(byLuma);
  }
  const labs =
    p.Distance === "OKLab" && palette ? palette.map((c) => oklab(...c)) : null;
  // Luma and Indexed are Raster extensions with their historical transfer.
  const calibrated = p.dither4 && !["Luma", "Indexed"].includes(p.Distance);
  const revised = calibrated && p.dither5;
  const centreAlpha = revised && [2, 4, 8].includes(n);
  const calibratedScreen = revised && calibratedSampler(p.Pattern);
  const screen = calibratedScreen || (id === 30 && printSampler(p.Pattern));
  const centered = calibrated && n > 1;
  const levels = palette?.map((c) => lum(c, 0));
  const gamma =
    id === 30 && palette && p.Distance !== "Indexed"
      ? Float64Array.from(
          { length: 256 },
          (_, i) => (p.Invert ? 1 - i / 255 : i / 255) ** (1 / p.Gamma),
        )
      : null;
  // Equal coverage gives quarter-byte increments. Keep fractional samples
  // through gamma. The unequal-alpha case below uses the full ratio.
  const quarters = centered && n % 2 === 0 ? quarterGamma(p) : null;
  for (let y = 0, i = 0; y < h; y++)
    for (let x = 0; x < w; x++, i += 4) {
      // Dither is constant over the cell, including its threshold and seed.
      // v5 uses cell coverage at native pitches. Saved revisions keep destination alpha.
      if (id === 30 && n > 1 && (x % n || y % n)) {
        const anchor = i - (x % n ? 4 : w * 4);
        o[i] = o[anchor];
        o[i + 1] = o[anchor + 1];
        o[i + 2] = o[anchor + 2];
        if (centreAlpha) o[i + 3] = o[anchor + 3];
        continue;
      }
      let u = (x / n) | 0,
        v = (y / n) | 0,
        j =
          (v * n * w +
            (p.Raster43
              ? clamp(
                  Math.round(((u * n - w / 2) * 4 * h) / (3 * w) + w / 2),
                  w - 1,
                )
              : u * n)) *
          4,
        t = lum(d, j) / 255,
        q = (bayer[(u % 4) + 4 * (v % 4)] + 0.5) / 16;
      if (id === 30 && !p.legacy10 && !d[j + 3] && n > 1) {
        // A transparent cell origin carries no pigment. Resolve a covered
        // anchor inside this cell only, preserving each destination alpha.
        find: for (let dy = y; dy < Math.min(y + n, h); dy++)
          for (let dx = x; dx < Math.min(x + n, w); dx++) {
            const a = 4 * (dy * w + dx);
            if (d[a + 3]) {
              j = a;
              t = lum(d, j) / 255;
              break find;
            }
          }
      }
      if (id === 26 && p.Mode === "Double Hi-Res") {
        u = Math.floor(
          ((p.Raster43
            ? clamp(((x - w / 2) * 4 * h) / (3 * w) + w / 2, w - 1)
            : x) *
            560) /
            w,
        );
        j = 4 * (v * n * w + Math.floor((u * w) / 560));
        t = lum(d, j) / 255;
      }
      if (id === 27) {
        const scale = p.BitmapWidth ? Math.max(w, h) / p.BitmapWidth : n;
        u = Math.floor(x / scale);
        v = Math.floor(y / scale);
        const sample = (x, y) =>
          lum(
            d,
            4 * (clamp(Math.floor(y), h - 1) * w + clamp(Math.floor(x), w - 1)),
          ) / 255;
        const sx = u * scale,
          sy = v * scale;
        t = sample(sx, sy);
        const width = p.Blur || 1,
          avg =
            (sample(sx - width, sy) +
              sample(sx + width, sy) +
              sample(sx, sy + width) +
              sample(sx, sy - width)) /
            4;
        const edge =
          Math.abs(t - sample(sx + p.EdgeWidth, sy)) +
          Math.abs(t - sample(sx, sy + p.EdgeWidth));
        t = (p.Blur ? avg : t) + p.Sharpen * (t - avg);
        if (p.Edges === "Shade" && edge > p.EdgeThreshold) t *= 0.5;
        q = (bayer[(u % 4) + 4 * (v % 4)] + 0.5) / 16;
        const thr = tiles[p.Pattern]?.[(v % 8) * 8 + (u % 8)];
        const level = clamp(
          mix(0.5, t, p.Contrast) +
            0.5 -
            p.Threshold +
            (rand(u, v, p.Seed) - 0.5) * p.Grain,
        );
        const density = p.Patterns.reduce((a, b) =>
          Math.abs(b - 37 * level) < Math.abs(a - 37 * level) ? b : a,
        );
        const pattern =
          p.Pattern === "Weave"
            ? (bayer[(u % 4) + 4 * (v % 4)] * 4 +
                2 * ((u >> 2) % 2) +
                ((v >> 2) % 2) +
                0.5) /
              64
            : thr;
        o.set(
          rgb(
            !(p.Edges === "Ink" && edge > p.EdgeThreshold) &&
              density / 37 > pattern
              ? p.Paper
              : p.Ink,
          ),
          i,
        );
      }
      if (id === 26) {
        q =
          p.Pattern === "Checker"
            ? (u + v) % 2
            : p.Pattern === "Lines"
              ? (v % 4) / 4
              : q;
        if (p.Mode !== "Mono" && colors.length > 2) {
          let best = Infinity,
            color;
          const target =
            (t + (q - 0.5) * p.Dither * 0.28) * 255 * 2 ** p.Exposure;
          for (const ink of colors) {
            const diff = ink.reduce(
              (s, v, k) =>
                s +
                (v -
                  target -
                  (d[j + k] - t * 255) * p.Saturation * 2 ** p.Exposure) **
                  2,
              0,
            );
            const err = mix((lum(ink, 0) - target) ** 2, diff / 3, p.Priority);
            if (err < best) {
              color = ink;
              best = err;
            }
          }
          for (let k = 0; k < 3; k++)
            o[i + k] = color[k] * (v % 2 ? 1 - p.Scanlines : 1);
          continue;
        }
        t = clamp(t * 2 ** p.Exposure * (v % 2 ? 1 - p.Scanlines : 1));
        o.set(
          colors[
            Math.round(
              clamp(t + (q - 0.5) * p.Dither * 0.6) * (colors.length - 1),
            )
          ],
          i,
        );
      }
      if (id === 30 && palette && p.Distance !== "Indexed") {
        const f = screen
          ? screen(u, v)
          : calibrated
            ? screenValue(p.Pattern, u, v, q, p.Seed)
            : p.Pattern === "Random"
              ? rand(u, v, p.Seed)
              : threshold(p.Pattern, u, v, q);
        const offset = ((f - 0.5) * p.Strength) / (calibrated ? 10 : p.Colors);
        const luma = p.Distance === "Luma",
          grey = luma
            ? 255 * ((p.Invert ? 1 - t : t) ** (1 / p.Gamma) + offset)
            : 0;
        let r = gamma[d[j]],
          g = gamma[d[j + 1]],
          b = gamma[d[j + 2]];
        if (centered) {
          // Pixel centers in a full cell. Clamp only the trailing partial
          // cell. Transparent taps cannot contribute hidden RGB.
          const cx = Math.min(w - 1, x + Math.floor((n - 1) / 2)),
            cy = Math.min(h - 1, y + Math.floor((n - 1) / 2)),
            dx = n % 2 === 0 && cx + 1 < w ? 4 : 0,
            dy = n % 2 === 0 && cy + 1 < h ? w * 4 : 0,
            a0 = (cy * w + cx) * 4;
          const a1 = a0 + dx,
            a2 = a0 + dy,
            a3 = a2 + dx;
          const m0 = d[a0 + 3],
            m1 = d[a1 + 3],
            m2 = d[a2 + 3],
            m3 = d[a3 + 3],
            mass = m0 + m1 + m2 + m3;
          if (centreAlpha) {
            o[i + 3] = mass / 4;
            if (!o[i + 3]) {
              o[i] = o[i + 1] = o[i + 2] = 0;
              continue;
            }
          }
          // With v5, sample straight RGB and coverage independently. The
          // renderer already clears hidden colour in zero-alpha taps.
          if ((centreAlpha || mass === 1020) && quarters) {
            r = quarters[d[a0] + d[a1] + d[a2] + d[a3]];
            g = quarters[d[a0 + 1] + d[a1 + 1] + d[a2 + 1] + d[a3 + 1]];
            b = quarters[d[a0 + 2] + d[a1 + 2] + d[a2 + 2] + d[a3 + 2]];
          } else if (mass) {
            const gain = 1 / (mass * 255),
              power = 1 / p.Gamma;
            const sr =
                (d[a0] * m0 + d[a1] * m1 + d[a2] * m2 + d[a3] * m3) * gain,
              sg =
                (d[a0 + 1] * m0 +
                  d[a1 + 1] * m1 +
                  d[a2 + 1] * m2 +
                  d[a3 + 1] * m3) *
                gain,
              sb =
                (d[a0 + 2] * m0 +
                  d[a1 + 2] * m1 +
                  d[a2 + 2] * m2 +
                  d[a3 + 2] * m3) *
                gain;
            r = (p.Invert ? 1 - sr : sr) ** power;
            g = (p.Invert ? 1 - sg : sg) ** power;
            b = (p.Invert ? 1 - sb : sb) ** power;
          }
        }
        r = 255 * (r + offset);
        g = 255 * (g + offset);
        b = 255 * (b + offset);
        // Keep fractional levels. Clamp the perturbed target before the
        // nearest-colour search, without touching the swatches themselves.
        if (p.boundedDither) {
          r = clamp(r, 255);
          g = clamp(g, 255);
          b = clamp(b, 255);
        }
        let best = Infinity,
          index = 0;
        if (labs) {
          const pixel = oklab(r, g, b);
          for (let k = 0; k < labs.length; k++) {
            const ink = labs[k];
            const err =
              (ink[0] - pixel[0]) ** 2 +
              (ink[1] - pixel[1]) ** 2 +
              (ink[2] - pixel[2]) ** 2;
            if (err < best) {
              best = err;
              index = k;
            }
          }
        } else {
          for (let k = 0; k < palette.length; k++) {
            const ink = palette[k],
              dr = (r - ink[0]) ** 2,
              dg = (g - ink[1]) ** 2,
              db = (b - ink[2]) ** 2;
            const err = luma
              ? (grey - levels[k]) ** 2
              : p.Distance === "RGB"
                ? dr + dg + db
                : p.dither4
                  ? dr * 0.299 + dg * 0.587 + db * 0.114
                  : dr * 0.213 + dg * 0.715 + db * 0.072;
            if (
              err < best ||
              (calibratedScreen && f === 1 && err === best && p.Strength > 0)
            ) {
              best = err;
              index = k;
            }
          }
        }
        const color = palette[index];
        o[i] = color[0];
        o[i + 1] = color[1];
        o[i + 2] = color[2];
        continue;
      }
      if (id === 30) {
        if (p.Distance !== "Indexed") {
          let dot = 0,
            norm = 0;
          for (let k = 0; k < 3; k++) {
            let weight = p.Distance === "RGB" ? 1 : [0.213, 0.715, 0.072][k];
            dot += weight * (b[k] - a[k]) * (d[j + k] - a[k]);
            norm += weight * (b[k] - a[k]) ** 2;
          }
          t = clamp(dot / (norm || 1));
        }
        if (p.Invert) t = 1 - t;
        let f =
          p.Pattern === "Checker"
            ? (u + v) % 2
            : p.Pattern === "Lines"
              ? (v % 4) / 4
              : p.Pattern === "Dots"
                ? Math.hypot((u % 4) - 1.5, (v % 4) - 1.5) / 2.3
                : p.Pattern === "Bayer"
                  ? q
                  : p.Pattern === "Random"
                    ? rand(u, v, p.Seed)
                    : threshold(p.Pattern, u, v, q);
        const last = (palette?.length ?? p.Colors) - 1;
        let l =
          last === 0
            ? 0
            : clamp(
                Math.round(t ** (1 / p.Gamma) * last + (f - 0.5) * p.Strength) /
                  last,
              );
        for (let k = 0; k < 3; k++)
          o[i + k] = palette
            ? palette[Math.round(l * last)][k]
            : mix(a[k], b[k], l);
      }
    }
  return o;
}
function keyDistance(r, g, b, key, space) {
  if (space !== "Hue + lightness")
    return Math.hypot(r - key[0], g - key[1], b - key[2]) / 442;
  const h = Math.abs(hue(r, g, b) - hue(...key));
  const light =
    (Math.max(r, g, b) +
      Math.min(r, g, b) -
      Math.max(...key) -
      Math.min(...key)) /
    510;
  return Math.hypot(2 * Math.min(h, 1 - h), light) / Math.SQRT2;
}
export function draw(id, d, w, h, p, base, assets, plan = null) {
  const canvas = new OffscreenCanvas(w, h),
    c = canvas.getContext("2d");
  if (id !== 73 && id !== 74) {
    c.fillStyle = p.Paper;
    c.fillRect(0, 0, w, h);
  }
  if (id === 73) {
    c.translate(w * p.CenterX, h * p.CenterY);
    c.rotate(p.Rotation * rad);
    c.textAlign = p.Alignment.toLowerCase();
    c.letterSpacing = p.LetterSpacing + "px";
    const fontSize = p.RelativeSize ? Math.min(w, h) * p.RelativeSize : p.Size;
    c.textBaseline = p.Anchor.toLowerCase();
    c.font =
      (p.Italic ? "italic " : "") +
      (p.Weight === "Bold" ? "bold " : "normal ") +
      fontSize +
      "px " +
      p.Font;
    c.fillStyle = p.Color;
    c.strokeStyle = p.Outline;
    let lines = p.Text.split(/\n|\\n/);
    lines.forEach((text, j) => {
      let y = (j - (lines.length - 1) / 2) * fontSize * p.LineHeight;
      if (p.Stroke) {
        c.lineWidth = p.Stroke;
        c.strokeText(text, 0, y);
      }
      c.fillText(text, 0, y);
    });
  } else if (id === 74) {
    let previous = null,
      count = 0;
    const stride = Math.max(2, Math.ceil(Math.max(w, h) / 512)),
      nx = Math.ceil(w / stride),
      ny = Math.ceil(h / stride),
      bits = new Uint8Array(plan ? 0 : nx * ny),
      key = rgb(p.Key);
    for (let j = 0; j < bits.length; j++) {
      let i = ((j % nx) + ((j / nx) | 0) * w) * stride * 4;
      bits[j] =
        d[i + 3] > 0 &&
        Math.hypot(d[i] - key[0], d[i + 1] - key[1], d[i + 2] - key[2]) <=
          442 * p.Tolerance
          ? 1
          : 0;
    }
    if (p.DebugMask) {
      for (let j = 0; j < bits.length; j++) {
        c.fillStyle = bits[j] ? "white" : "black";
        c.fillRect((j % nx) * stride, ((j / nx) | 0) * stride, stride, stride);
      }
    }
    c.lineWidth = p.Stroke;
    c.strokeStyle = c.fillStyle = p.Color;
    for (let j = 0; j < (plan?(plan.length-1)/4:bits.length); j++)
      if (plan || bits[j]) {
        let list = [j],
          l = nx,
          t = ny,
          r = 0,
          b = 0;
        if(plan)[l,t,r,b]=plan.subarray(1+j*4,5+j*4);
        else {
        bits[j] = 0;
        for (let q of list) {
          let x = q % nx,
            y = (q / nx) | 0;
          l = Math.min(l, x);
          r = Math.max(r, x);
          t = Math.min(t, y);
          b = Math.max(b, y);
          for (let z of [
            x ? q - 1 : -1,
            x < nx - 1 ? q + 1 : -1,
            q - nx,
            q + nx,
          ])
            if (bits[z]) {
              bits[z] = 0;
              list.push(z);
            }
        }
        }
        if (plan || list.length >= p.Minimum) {
          if (p.Box === "Circle") {
            c.beginPath();
            c.arc(
              ((l + r + 1) * stride) / 2,
              ((t + b + 1) * stride) / 2,
              (Math.hypot(r - l + 1, b - t + 1) * stride) / 2,
              0,
              Math.PI * 2,
            );
            c.stroke();
          } else if (p.Box === "Corners") {
            for (let x of [l, r + 1])
              for (let y of [t, b + 1]) {
                c.beginPath();
                c.moveTo(
                  (x + (x === l ? 1 : -1) * (r - l + 1) * 0.25) * stride,
                  y * stride,
                );
                c.lineTo(x * stride, y * stride);
                c.lineTo(
                  x * stride,
                  (y + (y === t ? 1 : -1) * (b - t + 1) * 0.25) * stride,
                );
                c.stroke();
              }
          } else
            c.strokeRect(
              l * stride,
              t * stride,
              (r - l + 1) * stride,
              (b - t + 1) * stride,
            );
          const x = ((l + r + 1) * stride) / 2,
            y = ((t + b + 1) * stride) / 2;
          if (previous && p.Connections !== "None") {
            c.save();
            c.strokeStyle = p.LineColor;
            c.lineWidth = p.LineWidth;
            if (p.Connections === "Dashed") c.setLineDash([4, 4]);
            c.beginPath();
            c.moveTo(...previous);
            const [a, b] = previous;
            if (p.Connections === "Arched")
              c.quadraticCurveTo(
                (a + x) / 2,
                Math.min(b, y) - Math.hypot(x - a, y - b) / 2,
                x,
                y,
              );
            else if (p.Connections === "Smooth")
              c.bezierCurveTo((a + x) / 2, b, (a + x) / 2, y, x, y);
            else c.lineTo(x, y);
            c.stroke();
            c.restore();
          }
          previous = [x, y];
          count++;
          if (p.Caption) {
            c.save();
            c.font = p.CaptionSize + "px monospace";
            c.textBaseline = "top";
            c.fillStyle = p.Color;
            c.fillText(
              "#" + count,
              l * stride,
              p.CaptionPosition === "Bottom"
                ? (b + 1) * stride
                : p.CaptionPosition === "Center"
                  ? y
                  : Math.max(0, t * stride - p.CaptionSize),
            );
            c.restore();
          }
          if (p.Markers) {
            const m = p.CenterSize / 2;
            if (p.CenterStyle === "Dot") {
              c.beginPath();
              c.arc(x, y, m, 0, 2 * Math.PI);
              c.fill();
            } else if (p.CenterStyle === "Cross") {
              c.fillRect(x - m, y - 1, 2 * m, 2);
              c.fillRect(x - 1, y - m, 2, 2 * m);
            } else c.fillRect(x - m, y - m, m * 2, m * 2);
          }
        }
      }
  } else {
    let sprite = null;
    if (id === 43 && p.Shape === "Sprite") {
      const src = assets?.[p.Scan];
      if (!src) throw Error("Attach a sprite PNG");
      sprite = new OffscreenCanvas(src.width, src.height);
      const ctx = sprite.getContext("2d"),
        img = ctx.createImageData(src.width, src.height);
      img.data.set(src.data);
      ctx.putImageData(img, 0, 0);
    }
    const key = p.ColorKey && rgb(p.Key);
    if (id === 43 && p.ShadowOpacity) {
      c.shadowColor =
        p.ShadowColor +
        Math.round(255 * p.ShadowOpacity)
          .toString(16)
          .padStart(2, "0");
      c.shadowBlur = p.ShadowBlur;
      c.shadowOffsetX = p.ShadowX;
      c.shadowOffsetY = p.ShadowY;
    }
    const ranged = id === 43 && p.SizeMode === "Range";
    let step = ranged
        ? Math.max(1, Math.round(Math.min(w, h) / p.Density))
        : p.Pitch || p.Size,
      stepX = id === 29 ? Math.max(2, Math.round(step * p.Aspect)) : step;
    c.font = "bold " + step + "px monospace";
    c.textBaseline = "middle";
    c.textAlign = "center";
    let slot=0;
    for (let y = 0; y < h; y += step)
      for (let x = 0; x < w; x += stepX,slot++) {
        let i = (y * w + x) * 4,
          t = plan ? 0 : lum(d, i) / 255;
        c.fillStyle = p.Original
          ? "rgb(" + d[i] + "," + d[i + 1] + "," + d[i + 2] + ")"
          : p.Ink;
        if (id === 29) {
          let chars = p.Glyphs || " .#";
          c.fillText(
            chars[
              plan ? plan[slot] : Math.round(
                clamp(
                  mix(0.5, p.Invert ? 1 - t : t, p.Contrast) +
                    0.5 -
                    p.Threshold,
                ) *
                  (chars.length - 1),
              )
            ],
            x + stepX / 2,
            y + step / 2,
          );
          continue;
        }
        let u,v,r;
        if(plan){
          u=plan[4*slot]; v=plan[4*slot+1]; r=plan[4*slot+2];
        }else{
        if (
          !d[i + 3] ||
          (key
            ? keyDistance(d[i], d[i + 1], d[i + 2], key, p.KeySpace) >
              p.Tolerance
            : t > p.Threshold)
        )
          continue;
        u = x + step * (0.5 + (rand(x, y, p.Seed) - 0.5) * p.Spread),
          v = y + step * (0.5 + (rand(y, x, p.Seed + 1) - 0.5) * p.Spread),
          r =
            step *
            p.Size *
            0.6 *
            (1 - p.Variation * rand(x, y, p.Seed + 2)) *
            (ranged
              ? mix(p.MinSize, p.MaxSize, t)
              : p.SizeMode === "Fixed"
                ? 1
                : Math.sqrt(1 - t));
        }
        if (!r) continue;
        c.beginPath();
        if (sprite) {
          c.save();
          c.translate(u, v);
          c.rotate(p.Rotation * rad);
          c.drawImage(sprite, -r, -r, 2 * r, 2 * r);
          c.restore();
          continue;
        }
        const shape =
          p.Shape === "Mix"
            ? ["Circle", "Star", "Square", "Crescent"][
                plan ? plan[4*slot+3] : Math.floor(rand(x, y, p.Seed + 9) * 4)
              ]
            : p.Shape;
        if (shape === "Crescent") {
          c.arc(u, v, r, Math.PI / 3, (5 * Math.PI) / 3);
          c.arc(u + r, v, r, (4 * Math.PI) / 3, (2 * Math.PI) / 3, true);
        } else if (shape === "Star")
          for (let j = 0; j < 10; j++) {
            let a = (j * Math.PI) / 5,
              len = j % 2 ? r * 0.4 : r;
            c.lineTo(u + Math.sin(a) * len, v - Math.cos(a) * len);
          }
        else if (shape === "Square") c.rect(u - r, v - r, r * 2, r * 2);
        else
          c.ellipse(
            u,
            v,
            r,
            p.Shape === "Brush" ? r * 0.32 : r,
            p.Rotation * rad,
            0,
            Math.PI * 2,
          );
        c.fill();
      }
  }
  return new Uint8ClampedArray(c.getImageData(0, 0, w, h).data);
}

export function threshold(pattern, x, y, q) {
  const a = (x % 8) - 3.5,
    b = (y % 8) - 3.5,
    frac = (t) => t - Math.floor(t);
  switch (pattern) {
    case "Oblique":
      // Dominant frequencies on the two axes of the gray-step chart.
      return frac(0.469 * x + 0.168 * y);
    case "Staggered dots":
      return staggered[(y % 8) * 8 + (x % 8)];
    case "Cross grid":
      return crossGrid[(y % 8) * 8 + (x % 8)];
    case "Bayer":
      return q;
    case "Checker":
      return (x + y) % 2;
    case "Lines":
      return (y % 4) / 4;
    case "Dots":
      return Math.hypot((x % 4) - 1.5, (y % 4) - 1.5) / 2.3;
    case "Bayer 2":
      return [1, 5, 7, 3][(x % 2) + 2 * (y % 2)] / 8;
    case "Bayer 16": {
      let idx = 0;
      for (let s = 0; s < 4; s++)
        idx = idx * 4 + [0, 2, 3, 1][((x >> s) & 1) + 2 * ((y >> s) & 1)];
      return (idx + 0.5) / 256;
    }
    case "XOR":
      return ((x ^ y) & 15) / 16;
    case "Fishnet":
      return (
        Math.min(
          Math.abs(((x + y) % 8) - 4),
          Math.abs(((x - y + 8 * 10000) % 8) - 4),
        ) / 4
      );
    case "Bayer 8":
      return (
        (Math.floor(q * 16) * 4 +
          [0, 2, 3, 1][((x >> 2) % 2) + 2 * ((y >> 2) % 2)] +
          0.5) /
        64
      );
    case "Columns":
      return (x % 4) / 4;
    case "Diagonal":
      return frac((x - y) / 8);
    case "Zigzag":
      return frac((Math.abs(a) + y) / 5);
    case "Grid":
      return Math.min(Math.abs(a), Math.abs(b)) / 4;
    case "Brick":
      return frac((x + 4 * ((y >> 1) % 2)) / 8 + (y % 2) * 0.25);
    case "Basket":
      return ((x >> 2) + (y >> 2)) % 2 ? (x % 4) / 4 : (y % 4) / 4;
    case "Rings":
      return frac(Math.hypot(a, b) / 2);
    case "Sine":
      return 0.5 + 0.5 * Math.sin(x * 0.9 + y * 0.5);
    case "Spiral":
      return frac(Math.hypot(a, b) / 4 + Math.atan2(b, a) / (2 * Math.PI));
    case "Diamond":
      return (Math.abs(a) + Math.abs(b)) / 8;
    case "Wave":
      return frac(y / 5 + Math.sin(x / 2) * 0.4);
    case "Woven":
      return 0.5 + 0.49 * Math.cos(x * 1.57) * Math.sin(y * 0.78);
    case "Hatch":
      return Math.min(frac((x + y) / 6), frac((x - y) / 6));
    case "Steps":
      return frac((x + (y >> 1)) / 6);
    case "Cluster":
      return (a * a + b * b) / 25;
    default:
      return printSampler(pattern)?.(x, y) ?? ((x + y) % 4) * 0.25 + 0.125;
  }
}

// CAP184. Host resolves the palette from the actual prefix and supplies
// the same transfer/periodic coefficients as bitmap(), never a rendered field.
export function cellParameters(p, data, w, h) {
  if (!p.dither5 || ![1,2,4,8].includes(p.Scale) || p.Raster43) return null;
  if(p.Distance==="Luma"&&p.Palette==="Custom"&&p.Pattern==="Bayer"){
    const palette=staticPalette(p);
    const inks=palette.map(rgb).sort(byLuma);
    const values=[w,h,p.Scale,1/p.Gamma,+p.Invert,...bayer.map(v=>(((v+.5)/16-.5)*p.Strength)/inks.length),...inks.flat()];
    if(inks.length>=2&&values.every(Number.isFinite))return {values,palette,code:230,variant:"luma-bayer",wasmOnly:true};
  }
  const metric=["RGB","Perceptual","OKLab"].indexOf(p.Distance);
  if(metric<0) return null;
  let palette;
  if(p.Palette.startsWith("Adaptive")){
    if(!data) return null; // force segment boundary before adaptive analysis
    const r=resolvePalette(p,data,w,h);
    palette=paletteHex(p,r.palette,r.a,r.b);
  } else palette=staticPalette(p);
  const kind=["Random","XOR 256","Oblique 256"].indexOf(p.Pattern);
  const calibrated=calibratedSampler(p.Pattern);
  const screen=calibrated||printSampler(p.Pattern);
  if(kind<0 && !screen && !["Checker","Bayer","Bayer 8","Bayer 16","Staggered dots"].includes(p.Pattern)) return null;
  const phase=Array.from({length:256},(_,i)=>{
    const u=i%16,v=i>>4,q=(bayer[(u%4)+4*(v%4)]+.5)/16;
    return screen?screen(u,v):screenValue(p.Pattern,u,v,q,p.Seed);
  });
  const values=[w,h,p.Scale,p.Seed,p.Strength,metric,+!!p.boundedDither,+!!calibrated,kind,
    ...quarterGamma(p),...phase,...palette.flatMap(rgb)];
  if(!palette.length||!values.every(Number.isFinite))return null;
  return {values,palette,code:230,variant:"cells",wasmOnly:true};
}
