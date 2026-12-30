import { grainSampler } from "./risoStock.js";
import { stockSampler } from "./paperStock.js";
import { jpeg } from "./jpeg.js";
import { transfer } from "./core.js";
import { rand, clamp, lum, rgb, rad } from "./core.js";
import { mix, hue } from "./tone.js";
// Raster paper v2: texture coordinates are in material space. No blend,
// image content or layer opacity participates in generating these plates.
const materials = new Set([
  "Scratches",
  "Dust",
  "Specks",
  "Fibres",
  "Deckle",
  "Cotton",
]);
function paperAlpha(mode, x, y, size, seed, w, h) {
  const u = x / size,
    v = y / size;
  if (mode === "Specks") {
    // Independent translucent paper flecks. A stationary distribution,
    // with no periodic ridges along either axis.
    const grain = rand(Math.floor(28 * u), Math.floor(28 * v), seed + 7);
    return 0.012 + 0.09 * grain ** 3 + 0.14 * (grain > 0.994);
  }
  if (mode === "Deckle")
    return clamp(
      6 *
        (0.21 +
          0.07 * rand((u * 9) | 0, (v * 9) | 0, seed) -
          Math.min(x, w - x, y, (h - y) * 0.55) / size),
    );
  if (mode === "Scratches")
    return clamp(
      (0.018 -
        Math.abs(Math.sin(u * 3 + 0.14 * v + 0.04 * Math.sin(v * 4) + seed))) *
        52 +
        0.75 * (rand((u * 30) | 0, (v * 30) | 0, seed) > 0.996),
    );
  return 1;
}
export function surface(mode, x, y, size, seed, luma, footprint = 0) {
  let u = x / (size || 1),
    v = y / (size || 1),
    a = rand(u | 0, v | 0, seed);
  switch (mode) {
    case "Dust": {
      const p = rand(Math.floor(u * 29), Math.floor(v * 29), seed + 1);
      return 0.012 + 0.036 * a + 0.16 * p ** 6 + 0.64 * (p > 0.993);
    }
    case "Specks":
    case "Scratches":
      return 0.82 + 0.18 * a;
    case "Fibres":
      return (
        0.5 +
        (footprint ? Math.min(1, size / (24 * footprint)) : 1) *
          0.2 *
          (rand((u * 24) | 0, (v * 25) | 0, seed) - 0.5) +
        0.09 * (rand((u * 10) | 0, (v * 2) | 0, seed + 1) - 0.5)
      );
    case "Cotton":
      return (
        0.94 +
        0.05 * (a - 0.5) -
        0.11 * rand((u * 26) | 0, (v * 26) | 0, seed + 1) ** 4
      );
    case "Deckle":
      return 0.96 + 0.06 * (a - 0.5);
    case "Relief": {
      // Local paper: sparse broken fibres over a folded low-frequency surface.
      const ridge = Math.abs(Math.sin(2 * u + Math.sin(v * 3) + seed));
      const pore = rand(Math.floor(x), Math.floor(y), seed + 2);
      return clamp(
        0.024 +
          0.08 * a +
          0.12 * pore ** 4 +
          0.38 * (ridge < 0.018) +
          0.46 * (pore > 0.991),
      );
    }
    case "Wave":
      return Math.sin(u * 6 + Math.cos(v * 5)) * 0.5 + 0.5;
    case "Lines":
      return Math.sin(v * 30) * 0.5 + 0.5;
    case "Fold":
      return Math.abs(
        Math.sin((u + v * 0.23) * 2 + Math.cos(v * 3) + Math.sin(u * 4)),
      );
    case "Glass":
      return a;
    case "Luma":
      return luma;
    default:
      return rand(x, y, seed) * 0.68 + a * 0.32;
  }
}
function score(d, i, by, key) {
  let r = d[i],
    g = d[i + 1],
    b = d[i + 2],
    m = Math.max(r, g, b);
  return by === "Hue"
    ? hue(r, g, b)
    : by === "Saturation"
      ? (m - Math.min(r, g, b)) / (m || 1)
      : by === "Key"
        ? 1 - Math.hypot(r - key[0], g - key[1], b - key[2]) / 442
        : lum(d, i) / 255;
}
export function sort(d, w, h, p) {
  if (p.Stage === "Before mask" && p.PatchAmount) {
    const old = d;
    d = d.slice();
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const u = Math.floor(x / p.PatchSize),
          v = Math.floor(y / p.PatchSize);
        if (rand(u, v, p.Seed) >= p.PatchAmount) continue;
        const j = 4 * (y * w + x),
          i = 4 * (y * w + ((x + Math.ceil(w * rand(u, v, p.Seed + 1))) % w));
        for (let k = 0; k < 4; k++)
          d[j + k] = mix(
            old[j + k],
            old[i + k],
            p.PatchMode === "Mix" ? p.PatchAmount : 1,
          );
      }
  }
  const colored = p.ColorMode !== "Original" && p.ColorStage !== "After sort";
  let values = d;
  if (colored) {
    values = d.slice();
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const i = 4 * (y * w + x),
          t =
            p.ColorMode === "Random"
              ? rand(
                  Math.floor(x / p.CellSize),
                  Math.floor(y / p.CellWidth),
                  p.Seed,
                )
              : Math.floor(
                  (Math.abs(Math.cos(p.Angle * rad)) >=
                  Math.abs(Math.sin(p.Angle * rad))
                    ? x / w
                    : y / h) * p.ColorBands,
                ) / p.ColorBands;
        for (let k = 0; k < 3; k++)
          values[i + k] = mix(
            d[i + k],
            127.5 * (1 + Math.cos(2 * Math.PI * (t - k / 3))),
            p.ColorAmount,
          );
      }
  }
  const selection = p.ColorStage === "Before mask" ? values : d;
  let o = d.slice(),
    a = p.Angle * rad,
    c = Math.cos(a),
    s = Math.sin(a),
    row = Math.abs(c) >= Math.abs(s),
    step = row ? s / c : c / s,
    key = rgb(p.Key);
  let length = row ? w : h,
    n = row ? h : w;
  for (let b = -length; b < n + length; b++) {
    let run = [];
    const flush = () => {
      if (run.length > 1) {
        const cells = [];
        for (let z = 0; z < run.length; z += p.CellSize) {
          let block = run.slice(z, z + p.CellSize);
          cells.push({
            block,
            value:
              block.reduce((sum, j) => {
                // Score the cell across adjacent scanlines, write only selected pixels.
                const line = row ? Math.floor(j / 4 / w) : (j / 4) % w;
                let v = 0,
                  count = 0;
                for (let z = 0; z < p.CellWidth; z++) {
                  const dest = line - (line % p.CellWidth) + z;
                  if (dest >= n) continue;
                  let pos = j + (dest - line) * (row ? w : 1) * 4;
                  let t = score(selection, pos, p.MaskBy, key);
                  if (!d[pos + 3] || (t >= p.Low && t <= p.High) === p.Invert)
                    continue;
                  v += score(values, pos, p.SortBy, key);
                  count++;
                }
                return sum + v / (count || 1);
              }, 0) / block.length,
          });
        }
        const patch = (salt) => {
          if (!p.PatchAmount) return;
          for (let i = 0; i < cells.length; i++) {
            let k = Math.floor((i * p.CellSize) / p.PatchSize),
              f = rand(k, b, p.Seed + salt);
            if (f >= p.PatchAmount) continue;
            let j =
              (i +
                1 +
                Math.floor(
                  rand(k, b, p.Seed + salt + 1) * (cells.length - 1),
                )) %
              cells.length;
            if (p.PatchMode === "Swap")
              [cells[i], cells[j]] = [cells[j], cells[i]];
            else
              cells[i].value = mix(
                cells[i].value,
                cells[j].value,
                p.PatchAmount,
              );
          }
        };
        if (p.Stage !== "After sort" && p.Stage !== "Before mask") patch(11);
        cells.sort(
          (x, y) =>
            (x.value - y.value) * Math.sign(row ? c : s) * (p.Reverse ? -1 : 1),
        );
        if (p.Stage !== "Before sort" && p.Stage !== "Before mask") patch(17);
        const indices = cells.flatMap(({ block, value }, z) =>
          block.map((j, i) => [
            j,
            cells[(z + 1) % cells.length].block[
              i % cells[(z + 1) % cells.length].block.length
            ],
          ]),
        );
        for (let j = 0; j < run.length; j++)
          for (let k = 0; k < 4; k++)
            o[run[j] + k] =
              p.PatchMode === "Mix" &&
              p.Stage !== "Before sort" &&
              p.Stage !== "Before mask" &&
              p.PatchAmount &&
              k < 3
                ? mix(
                    values[indices[j][0] + k],
                    values[indices[j][1] + k],
                    p.PatchAmount *
                      rand(Math.floor(j / p.PatchSize), b, p.Seed),
                  )
                : values[indices[j][0] + k];
        if (!colored && p.ColorMode !== "Original")
          for (let j = 0; j < run.length; j++) {
            const z = run[0],
              t =
                p.ColorMode === "Random"
                  ? rand(z, Math.floor(b / p.CellWidth), p.Seed)
                  : Math.floor((((b + n + length) % n) * p.ColorBands) / n) /
                    p.ColorBands;
            for (let k = 0; k < 3; k++)
              o[run[j] + k] = mix(
                o[run[j] + k],
                127.5 * (1 + Math.cos(2 * Math.PI * (t - k / 3))),
                p.ColorAmount,
              );
          }
        if (p.StripeMix)
          for (let j = 0; j < run.length; j++) {
            const from = run[j - (j % p.CellSize)];
            for (let k = 0; k < 3; k++) {
              const levels = p.ColorBands - 1;
              o[run[j] + k] = mix(
                o[run[j] + k],
                (Math.round((o[from + k] * levels) / 255) * 255) / levels,
                p.StripeMix,
              );
            }
          }
      }
      run = [];
    };
    for (let j = 0; j < length; j++) {
      let u = b + Math.round(j * step);
      if (u < 0 || u >= n) continue;
      let i = 4 * (row ? u * w + j : j * w + u),
        t = score(selection, i, p.MaskBy, key);
      if (
        (p.Segment && run.length >= p.Segment) ||
        (p.Breaks && rand(j, b, p.Seed) < p.Breaks)
      )
        flush();
      if (d[i + 3] && (t >= p.Low && t <= p.High) !== p.Invert) run.push(i);
      else if (run.length) flush();
    }
    flush();
  }
  return o;
}
// Inverse homography from four independent output corners.
function perspective(p) {
  // Project the four user corners through a pinhole camera before inverting the homography.
  const ax = p.RotateX * rad,
    ay = p.RotateY * rad,
    az = p.RotateZ * rad,
    fd = 0.5 / Math.tan((p.FOV * rad) / 2);
  p = { ...p };
  for (const key of ["TL", "TR", "BR", "BL"]) {
    let x = p[key + "X"] - 0.5,
      y = p[key + "Y"] - 0.5;
    const z0 = y * Math.sin(ax),
      y1 = y * Math.cos(ax),
      x1 = x * Math.cos(ay) + z0 * Math.sin(ay),
      z = z0 * Math.cos(ay) - x * Math.sin(ay);
    const scale =
      (2 ** p.CameraZoom * (Math.sqrt(3) / 2)) / Math.max(0.03, fd + z);
    p[key + "X"] =
      0.5 + p.CameraX + scale * (x1 * Math.cos(az) - y1 * Math.sin(az));
    p[key + "Y"] =
      0.5 + p.CameraY + scale * (x1 * Math.sin(az) + y1 * Math.cos(az));
  }
  let { TLX: x, TLY: y, TRX: r, TRY: s, BRX: u, BRY: v, BLX: l, BLY: b } = p;
  let dx = r - u,
    dy = s - v,
    ex = l - u,
    ey = b - v,
    f = x - r + u - l,
    g = y - s + v - b,
    det = dx * ey - dy * ex;
  if (Math.abs(det) < 1e-7) return () => [-1, -1];
  let a = (f * ey - ex * g) / det,
    z = (dx * g - f * dy) / det;
  const A = r - x + a * r,
    B = l - x + z * l,
    C = s - y + a * s,
    D = b - y + z * b;
  return (U, V) => {
    let m = A - U * a,
      n = B - U * z,
      o = C - V * a,
      q = D - V * z,
      k = m * q - n * o;
    return Math.abs(k) < 1e-8
      ? [-1, -1]
      : [((U - x) * q - (V - y) * n) / k, (m * (V - y) - o * (U - x)) / k];
  };
}
// Scan-only v3. Keep the legacy lookup for saved layers and other effects.
// Tile uses a repeat count, Fill and Stretch zoom around the image centre.
export function mixSampler(scan, w, h, p) {
  const sx = scan.width / w,
    sy = scan.height / h,
    tile = p.Fit === "Tile";
  const scale = tile ? Math.max(sx, sy) * p.Zoom : Math.min(sx, sy) / p.Zoom;
  const dx = p.Fit === "Stretch" ? sx / p.Zoom : scale;
  const dy = p.Fit === "Stretch" ? sy / p.Zoom : scale;
  const lod =
    tile && !p.filterTiles ? 0 : Math.max(0, Math.log2(Math.max(dx, dy)));
  let low = scan,
    high = scan,
    f = 0;
  function nextMip(low) {
    const width = Math.max(1, low.width >> 1),
      height = Math.max(1, low.height >> 1);
    const data = new Uint8ClampedArray(width * height * 4);
    // Sample normalized centres even when a mip has an odd dimension.
    for (let y = 0, z = 0; y < height; y++)
      for (let x = 0; x < width; x++) {
        const u = ((x + 0.5) * low.width) / width - 0.5,
          v = ((y + 0.5) * low.height) / height - 0.5;
        const ix = Math.floor(u),
          iy = Math.floor(v),
          a = u - ix,
          b = v - iy;
        const i = (iy * low.width + ix) * 4,
          j = i + (low.width > 1 ? 4 : 0),
          s = low.height > 1 ? low.width * 4 : 0,
          d = low.data;
        for (let c = 0; c < 4; c++) {
          const value = mix(
            mix(d[i + c], d[j + c], a),
            mix(d[i + s + c], d[j + s + c], a),
            b,
          );
          // Measured 8-bit mip ties go towards mid-gray. Uint8ClampedArray
          // rounds ties to even instead. A one-code shift near white can
          // switch the coverage gate. Keep v3 unchanged for saved projects.
          data[z++] = !p.mipUnorm
            ? value
            : value <= 127.5
              ? Math.round(value)
              : 255 - Math.round(255 - value);
        }
      }
    return { width, height, data };
  }
  // Keep only the two required levels, not a persistent pyramid per scan.
  for (let i = 0; i < lod && (high.width > 1 || high.height > 1); i++) {
    low = high;
    high = nextMip(low);
    f = Math.min(1, lod - i);
  }
  const out = new Float64Array(4);
  function sample(im, u, v, weight) {
    const x = u * im.width - 0.5,
      y = v * im.height - 0.5,
      x0 = Math.floor(x),
      y0 = Math.floor(y),
      a = x - x0,
      b = y - y0;
    const ix = tile ? (x0 + im.width) % im.width : clamp(x0, im.width - 1),
      iy = tile ? (y0 + im.height) % im.height : clamp(y0, im.height - 1);
    const jx = tile ? (ix + 1) % im.width : clamp(x0 + 1, im.width - 1),
      jy = tile ? (iy + 1) % im.height : clamp(y0 + 1, im.height - 1);
    const i = (iy * im.width + ix) * 4,
      j = (iy * im.width + jx) * 4,
      s = (jy - iy) * im.width * 4,
      d = im.data;
    for (let c = 0; c < 4; c++)
      out[c] +=
        weight *
        mix(mix(d[i + c], d[j + c], a), mix(d[i + s + c], d[j + s + c], a), b);
  }
  // Disc v5 only. A wrapped UV jump inside a fragment pair covers
  // nearly a whole tile. Build its last mip lazily from the existing high
  // level. Boundaries between pairs keep their ordinary footprint.
  const quadWrap = tile && p.quadWrap && p.filterTiles;
  const crosses = (coord, step, length) =>
    Math.floor((coord * step) / length) !==
    Math.floor(((((coord | 0) ^ 1) + 0.5) * step) / length);
  let last;
  function terminal() {
    if (!last) {
      last = high;
      while (last.width > 1 || last.height > 1) last = nextMip(last);
    }
    return last.data;
  }
  return (x, y) => {
    let u = tile
      ? (x * dx) / scan.width
      : ((x - w / 2) * dx) / scan.width + 0.5;
    let v = tile
      ? (y * dy) / scan.height
      : ((y - h / 2) * dy) / scan.height + 0.5;
    if (tile) {
      if (quadWrap && (crosses(x, dx, scan.width) || crosses(y, dy, scan.height)))
        return terminal();
      u -= Math.floor(u);
      v -= Math.floor(v);
    } else if (u < 0 || u >= 1 || v < 0 || v >= 1) return null;
    out.fill(0);
    if (f < 1) sample(low, u, v, 1 - f);
    if (f) sample(high, u, v, f);
    return out;
  };
}

function scanIndex(w, h, p, scan) {
  return lookup;
  function lookup(x, y) {
    let sx = scan.width,
      sy = scan.height,
      zoom = p.Zoom;
    let a =
        p.Fit === "Tile"
          ? 1
          : p.Fit === "Stretch"
            ? w / sx
            : Math.max(w / sx, h / sy),
      b = p.Fit === "Stretch" ? h / sy : a;
    let u = Math.floor((x - w / 2) / (a * zoom) + sx / 2),
      v = Math.floor((y - h / 2) / (b * zoom) + sy / 2);
    if (p.Fit === "Tile") {
      u = ((u % sx) + sx) % sx;
      v = ((v % sy) + sy) % sy;
    }
    return u < 0 || v < 0 || u >= sx || v >= sy ? -1 : (v * sx + u) * 4;
  }
}
export function sampler(w, h, p, assets) {
  let scan = p.Map === "Scan" ? assets?.[p.Scan] : null,
    lookup = scan && scanIndex(w, h, p, scan);
  if (p.Map === "Scan" && !scan) throw Error("Relink scan");
  let table = transfer(p.MapCurve);
  return (x, y, t) => {
    let v;
    if (p.Map === "Scan") {
      let j = lookup(x, y);
      v = j < 0 ? 0 : (lum(scan.data, j) * scan.data[j + 3]) / 65025;
    } else {
      v = surface(p.Map, x, y, p.Scale, p.Seed, t);
      if (materials.has(p.Map))
        v *= paperAlpha(p.Map, x, y, p.Scale, p.Seed, w, h);
    }
    let pos = clamp(v) * 255,
      a = Math.floor(pos);
    return mix(table[a], table[Math.min(a + 1, 255)], pos - a) / 255;
  };
}
// Fractional offsets use associated alpha. Missing coverage falls back
// to the current pixel instead of leaking a hidden border colour.
function channelAt(d, w, h, x, y, k, fallback) {
  x = clamp(x, w - 1);
  y = clamp(y, h - 1);
  const u = Math.floor(x),
    v = Math.floor(y),
    i = 4 * (v * w + u),
    dx = u + 1 < w ? 4 : 0,
    dy = v + 1 < h ? w * 4 : 0;
  const sample = (j) => k === 3 ? d[j + 3] : fallback + (d[j + k] - fallback) * (d[j + 3] / 255);
  return mix(
    mix(sample(i), sample(i + dx), x - u),
    mix(sample(i + dy), sample(i + dy + dx), x - u),
    y - v,
  );
}
// Raster approximation: a static tape frame sampled on a horizontal
// signal grid, with luma detail and delayed chroma processed separately.
function tape(d, w, h, p) {
  const out = d.slice(),
    pitch = w / p.Resolution,
    radius = p.Softness * pitch,
    gain = 1 + (rand(0, 1, p.Seed) - 0.5) * p.Flicker,
    shift = p.VerticalJump * h * 0.01 * (rand(1, 2, p.Seed) - 0.5);
  const sample = new Float64Array(3),
    color = new Float64Array(3);
  for (let y = 0, i = 0; y < h; y++) {
    const displacement =
      pitch *
      (p.Wobble * (Math.sin(y * 0.042) + (rand(y, 0, p.Seed) - 0.5)) +
        p.Distortion * 3 * Math.sin((y * 21) / h) +
        30 * p.Crease * Math.exp(-(((y / h - 0.8) * 28) ** 2)) +
        p.Tracking * 6 * (rand(y >> 3, 1, p.Seed) - 0.5));
    for (let x = 0; x < w; x++, i += 4) {
      const u =
          (Math.floor((x + 0.5) / pitch) + 0.5) * pitch - 0.5 + displacement,
        v = y + shift;
      if (lum(d, i) / 255 < p.Threshold || !d[i + 3]) continue;
      for (let k = 0; k < 3; k++) {
        const f = d[i + k],
          c = channelAt(d, w, h, u, v, k, f),
          left = channelAt(d, w, h, u - radius, v, k, f),
          right = channelAt(d, w, h, u + radius, v, k, f);
        sample[k] =
          (2 * c + left + right) / 4 +
          p.Sharpening * (c - (left + right) / 2) +
          (c - left) * p.Ringing;
        const offset =
          pitch *
            (p.ColorDelay +
              (k - 1) * (p.Fringing + (p.legacy10 ? p.ColorShift * 3 : 0))) +
          (k - 1) * p.Bleed;
        color[k] = mix(
          sample[k],
          channelAt(
            d,
            w,
            h,
            u - offset,
            v - (p.legacy10 ? 0 : p.ColorShift * pitch),
            k,
            f,
          ),
          p.ColorBlend,
        );
      }
      const L = lum(sample, 0),
        C = lum(color, 0),
        noise =
          (rand(x, y, p.Seed) - 0.5) * p.Noise * 50 +
          (rand(x, y, p.Seed + 3) < p.Sparkle * 0.012 ? 160 : 0);
      for (let k = 0; k < 3; k++) {
        const value =
          (p.Signal === "Chroma" ? lum(d, i) : L) * gain +
          noise +
          (p.Signal === "Luma" ? 0 : (color[k] - C) * p.Saturation);
        out[i + k] =
          (rand(y, x >> 6, p.Seed) < p.Dropout
            ? mix(value, 230, 0.65)
            : value) * (k === 0 ? p.Red : k === 1 ? p.Green : p.Blue);
      }
    }
  }
  return out;
}
// Independent paper field. Bilinear interpolation of two noise octaves
// preserves correlated fibres without displacing the source by a whole cell.
function paperField(x, y, seed, smooth = false) {
  const i = Math.floor(x),
    j = Math.floor(y);
  let u = x - i,
    v = y - j;
  if (smooth) {
    u = u * u * (3 - 2 * u);
    v = v * v * (3 - 2 * v);
  }
  return (
    mix(
      mix(rand(i, j, seed), rand(i + 1, j, seed), u),
      mix(rand(i, j + 1, seed), rand(i + 1, j + 1, seed), u),
      v,
    ) - 0.5
  );
}
// Keep the v2 field and operation order for serialized graphs.
function paperRelief(x, y, tex, seed, t) {
  return (
    0.038 * t +
    0.049 * paperField(x / (2 * tex), y / (2 * tex), seed + 1) +
    // Superpose coarse fields so a single cell cannot set the
    // brightness across an entire region of the print.
    0.026 *
      (paperField(x / (90 * tex), y / (90 * tex), seed + 2) +
        paperField(x / (90 * tex), y / (90 * tex), seed + 3) +
        paperField(x / (90 * tex), y / (90 * tex), seed + 4))
  );
}

// Candidate white stock. The tint belongs to the paper. A neutral pivot
// removes both the texture and its tint as contrast tends to zero.
// Stock estimates are in encoded RGB before brightness and contrast.
const whiteStock = [0.138, 0.122, 0.111];
function paperScreen(d, w, h, p) {
  const signed = p.displacedPaper || p.paperOverDisplacement;
  if (!p.Amount) return d;
  const out = d.slice(),
    unit = Math.min(w, h),
    tex = ((p.TextureScale * unit) / 512) * (p.Scale / 35),
    frequency = p.DistortionScale / unit;
  for (let y = 0, i = 0; y < h; y++)
    for (let x = 0; x < w; x++, i += 4) {
      if (!d[i + 3]) continue;
      const t = rand(Math.floor(x / tex), Math.floor(y / tex), p.Seed) - 0.5;
      const field = paperRelief(x, y, tex, p.Seed, t);
      // v3 preserves its symmetric blur. The opt-in v4 samples once
      // along a signed field. At unit strength the observed one-sided
      // edge RMS is ~0.20 px. Bilinear uniform noise has RMS 1/sqrt(27)
      // before selecting one side, hence gain ~1.5. Phase is independent
      // of paper colour and shared by all channels.
      let dx = 0,
        dy = 0;
      if (p.Distortion) {
        if (signed) {
          const u = (x + 0.5) * frequency,
            v = (y + 0.5) * frequency;
          dx = 1.5 * p.Distortion * paperField(u, v, p.Seed + 5);
          dy = 1.5 * p.Distortion * paperField(u, v, p.Seed + 6);
        } else {
          dx =
            0.32 *
            p.Distortion *
            Math.sin(x * frequency * 0.07 + Math.cos(y * frequency * 0.13));
          dy =
            0.32 *
            p.Distortion *
            Math.cos(y * frequency * 0.11 + Math.sin(x * frequency * 0.09));
        }
      }
      for (let k = 0; k < 3; k++) {
        const base = d[i + k];
        let sample = base;
        if (p.Distortion) {
          sample = channelAt(d, w, h, x + dx, y + dy, k, base);
          if (!signed)
            sample = (sample + channelAt(d, w, h, x - dx, y - dy, k, base)) / 2;
        }
        const paper = clamp(
          0.5 + p.Contrast * (whiteStock[k] + field + p.Brightness - 0.5),
        );
        // v5 preserves v4's effective displacement on bare stock. Screen
        // the paper over that result. A neutral sheet then attenuates the
        // measured edge response by 1 - Amount/2 (CAP110, Amount .77).
        if (p.paperOverDisplacement) {
          const displaced = mix(base, sample, p.Amount);
          out[i + k] = mix(
            displaced,
            displaced + (255 - displaced) * paper,
            p.Amount,
          );
          continue;
        }
        const screen = sample + (255 - sample) * paper;
        out[i + k] = mix(base, screen, p.Amount);
      }
    }
  return out;
}
// CAP121 opt-in. Material is sampled in canvas UV and processed in encoded
// RGB. Distortion moves the source, not the sheet. Its phase is independent.
function paperStock(d, w, h, p) {
  const out = d.slice(),
    screen = p.Mode === "White",
    paper = stockSampler(p.Mode, w, h, (p.TextureScale * p.Scale) / 35);
  for (let y = 0, i = 0; y < h; y++)
    for (let x = 0; x < w; x++, i += 4) {
      if (!d[i + 3]) continue;
      const u = ((x + 0.5) * p.DistortionScale) / w,
        v = ((y + 0.5) * p.DistortionScale) / h;
      const dx =
        p.Distortion && p.Distortion * paperField(u, v, p.Seed + 5, true);
      const dy =
        p.Distortion && p.Distortion * paperField(u, v, p.Seed + 6, true);
      for (let k = 0; k < 3; k++) {
        const base = d[i + k],
          sample = p.Distortion
            ? channelAt(d, w, h, x + dx, y + dy, k, base)
            : base;
        const tone = clamp(
          0.5 + p.Contrast * (paper(x, y, k) / 255 + p.Brightness - 0.5),
        );
        out[i + k] = screen
          ? sample + (255 - sample) * p.Amount * tone
          : sample * (1 - p.Amount * (1 - tone));
      }
    }
  return out;
}
function scanPaper(d, w, h, p) {
  // White stock only. Measured channel lift scales with remaining
  // headroom, not with the RGB of a global sepia overlay.
  const response = [0.89, 0.61, 0.39];

  const o = d.slice(),
    unit = Math.min(w, h),
    tex = ((p.TextureScale * unit) / 512) * (p.Scale / 35),
    amp = p.Distortion * (p.whiteRelief ? 0.32 : 1),
    frequency = p.DistortionScale / unit;
  for (let y = 0, i = 0; y < h; y++)
    for (let x = 0; x < w; x++, i += 4) {
      const t = rand(Math.floor(x / tex), Math.floor(y / tex), p.Seed) - 0.5,
        f = Math.sin(x * frequency * 0.07 + Math.cos(y * frequency * 0.13)),
        g = Math.cos(y * frequency * 0.11 + Math.sin(x * frequency * 0.09)),
        relief = p.whiteRelief
          ? p.Contrast * paperRelief(x, y, tex, p.Seed, t)
          : (t * 24 +
              5 *
                (p.legacy10
                  ? f * g
                  : Math.sin(x / (tex * 43)) * Math.cos(y / (tex * 23)))) *
            (p.Mode === "White" ? 1 : -1);
      for (let k = 0; k < 3; k++) {
        const src = channelAt(d, w, h, x + amp * f, y + amp * g, k, d[i + k]);
        if (p.whiteRelief) {
          const lift = p.Brightness >= 0 ? p.Brightness * response[k] : 0;
          const level = src * (1 + Math.min(0, p.Brightness));
          o[i + k] = mix(
            d[i + k],
            level + (255 - level) * Math.max(0, lift + relief),
            p.Amount,
          );
          continue;
        }
        const z = (src / 255 - 0.5) * 2;
        // Bounded contrast curve with slope Contrast at the pivot.
        const tone =
          p.Contrast === 0
            ? 0.5
            : 0.5 +
              (0.5 * z * p.Contrast) / (1 + (p.Contrast - 1) * Math.abs(z));
        const lit =
          p.Brightness >= 0
            ? mix(tone, 1, p.Brightness)
            : tone * (1 + p.Brightness);
        o[i + k] = mix(d[i + k], 255 * lit + relief, p.Amount);
      }
    }
  return o;
}

// XY displacement reads one quantized, curved luminance field. Both
// components are proportions of the canvas, not lengths in source pixels.
// Rotate the measured map direction. Omitted axis keeps historical XY.
function scanXY(d, w, h, p, scan) {
  if (!scan) throw Error("Relink scan");
  const sample = p.field
      ? null
      : mixSampler(scan, w, h, { ...p, mipUnorm: true }),
    table = Uint8Array.from(transfer(p.MapCurve), Math.round),
    cos = Math.cos(p.Angle * rad),
    sin = Math.sin(p.Angle * rad),
    axisX = p.MapAxis === "Y" ? 0 : 1,
    axisY = p.MapAxis === "X" ? 0 : 1,
    dx = (cos * axisX - sin * axisY) * w * 0.1 * p.Amount,
    dy = (sin * axisX + cos * axisY) * h * 0.1 * p.Amount,
    out = d.slice();
  for (let y = 0, i = 0; y < h; y++)
    for (let x = 0; x < w; x++, i += 4) {
      let z;
      if (p.field) z = p.field[i >> 2] / 255 - 0.5;
      else {
        const t = sample(x + 0.5, y + 0.5);
        if (!t || !t[3]) continue;
        const l = 0.299 * t[0] + 0.587 * t[1] + 0.114 * t[2];
        z =
          ((table[Math.min(255, Math.floor((l * 256) / 255))] / 255 - 0.5) *
            t[3]) /
          255;
      }
      const u = clamp(x + dx * z, w - 1),
        v = clamp(y + dy * z, h - 1);
      // The zero-amount grid still softens in the outer 8px on the short side. Clamp
      // the centre first, then combine the axial neighbours in linear light.
      const edge = clamp(
          1 -
            (Math.min(w, h) / 8) *
              Math.min(u / w, (w - 1 - u) / w, v / h, (h - 1 - v) / h),
        ),
        a = (edge * edge * (3 - 2 * edge)) / 5;
      for (let k = 0; k < 3; k++) {
        const center = channelAt(d, w, h, u, v, k, d[i + k]);
        if (!a) {
          out[i + k] = center;
          continue;
        }
        const sum =
          decodeLight(channelAt(d, w, h, u - 1, v, k, d[i + k])) +
          decodeLight(channelAt(d, w, h, u + 1, v, k, d[i + k])) +
          decodeLight(channelAt(d, w, h, u, v - 1, k, d[i + k])) +
          decodeLight(channelAt(d, w, h, u, v + 1, k, d[i + k]));
        const light = (1 - 4 * a) * decodeLight(center) + a * sum;
        out[i + k] =
          255 *
          (light <= 0.0031308
            ? 12.92 * light
            : 1.055 * light ** (1 / 2.4) - 0.055);
      }
    }
  return out;
}
function decodeLight(c) {
  return c <= 10.31475 ? c / 3294.6 : ((c + 14.025) / 269.025) ** 2.4;
}

// Centered, axis-aligned archived contraction. Interpolate encoded samples.
// The coverage transition extends outwards by one pixel. At corners the
// derivatives of the closest edge can involve both axes of the pixel quad.
function filteredTransform(d, w, h, p) {
  const out = d.slice(),
    paper = rgb(p.Background),
    z = p.Scale;
  const distance = (x, y) =>
    Math.min(
      w / 2 - Math.abs(x + 0.5 - w / 2) / z,
      h / 2 - Math.abs(y + 0.5 - h / 2) / z,
    );
  for (let y = 0, i = 0; y < h; y++) {
    const v = (y + 0.5 - h / 2) / z + h / 2 - 0.5;
    for (let x = 0; x < w; x++, i += 4) {
      const edge = distance(x, y);
      let coverage = 1;
      if (edge < 0) {
        const width =
          Math.abs(distance(x ^ 1, y) - edge) +
          Math.abs(distance(x, y ^ 1) - edge);
        const t = clamp(1 + edge / (width || 1 / z));
        coverage = t * t * (3 - 2 * t);
      }
      const u = (x + 0.5 - w / 2) / z + w / 2 - 0.5;
      for (let k = 0; k < 3; k++)
        out[i + k] = coverage
          ? mix(paper[k], channelAt(d, w, h, u, v, k, 0), coverage)
          : paper[k];
    }
  }
  return out;
}
// CAP180. Pixel centres in a frame whose shorter side spans [-1, 1].
// Both measured projections smooth coverage outside the source rectangle.
// Only coverage uses adjacent rays. Texture interpolation is in encoded RGB.
function projectedPlane(d, w, h, p) {
  const camera = !!p.cameraPlane,
    unit = Math.min(w, h) / 2;
  const ax = camera ? p.RotateX * rad : 0,
    ay = camera ? p.RotateY * rad : 0;
  const cx = Math.cos(ax),
    cy = Math.cos(ay),
    tx = Math.tan(ax),
    ty = Math.tan(ay);
  const f = camera ? Math.tan((p.FOV * rad) / 2) / unit : 0;
  const angle = (camera ? p.RotateZ : -p.Rotation) * rad;
  const sin = Math.sin(angle),
    cos = Math.cos(angle);
  const zoom = camera ? unit * Math.exp(-p.CameraZoom) : 1 / p.Scale;
  const origin = camera ? 1 - p.CameraX * ty - (p.CameraY * tx) / cy : 0;
  const arc = p.Axes ? (2 * Math.PI) / p.Axes : 0;
  const axis = arc ? (90 + p.AxisAngle) * rad : 0;
  const bg = rgb(p.Background),
    out = new Uint8ClampedArray(d.length);
  const corners =
    camera &&
    (p.TLX ||
      p.TLY ||
      p.TRX !== 1 ||
      p.TRY ||
      p.BRX !== 1 ||
      p.BRY !== 1 ||
      p.BLX ||
      p.BLY !== 1)
      ? perspective({
          ...p,
          RotateX: 0,
          RotateY: 0,
          RotateZ: 0,
          FOV: 60,
          CameraZoom: 0,
          CameraX: 0,
          CameraY: 0,
        })
      : null;
  let u, v, depth;
  function project(x, y) {
    let a = x + 0.5 - w / 2,
      b = y + 0.5 - h / 2;
    if (camera) {
      if (corners) {
        const [s, t] = corners((x + 0.5) / w, (y + 0.5) / h);
        a = (s - 0.5) * w;
        b = (t - 0.5) * h;
      }
      // A ray intersects the rotated plane. Depth is relative to the
      // unrotated plane and is independent of the colour at the hit.
      const den = 1 + f * (a * ty - (b * tx) / cy);
      const z = origin / den;
      if (!(z > 0 && Number.isFinite(z)) || cx < 1e-8 || cy < 1e-8)
        return -Infinity;
      depth = z - 1;
      b = b * f * z - p.CameraY;
      a = (a * f * z + p.CameraX) / cy - b * tx * ty;
      b /= cx;
    } else {
      a -= (p.CenterX - 0.5) * 2 * unit;
      b -= (p.CenterY - 0.5) * 2 * unit;
    }
    if (arc) {
      const theta = Math.atan2(b, a) + angle - axis;
      const folded = axis - Math.abs(theta - arc * Math.round(theta / arc));
      const radius = Math.hypot(a, b) * zoom;
      u = radius * Math.cos(folded);
      v = radius * Math.sin(folded);
    } else {
      u = zoom * (a * cos - b * sin);
      v = zoom * (a * sin + b * cos);
    }
    if (camera && (p.TiltX || p.TiltY || p.Shear)) {
      const q = 1 + (p.TiltX * u) / w + (p.TiltY * v) / h;
      if (q <= 0) return -Infinity;
      u = (u + p.Shear * v) / q;
      v /= q;
    }
    if (p.Mirror) u = -u;
    return Math.min(w / 2 - Math.abs(u), h / 2 - Math.abs(v));
  }
  const ix = (w - 1) / 2 + (camera ? 0 : (p.InputX - 0.5) * 2 * unit);
  const iy = (h - 1) / 2 + (camera ? 0 : (p.InputY - 0.5) * 2 * unit);
  const smooth = (t) => t * t * (3 - 2 * t);
  for (let y = 0, i = 0; y < h; y++)
    for (let x = 0; x < w; x++, i += 4) {
      const edge = project(x, y),
        sx = u + ix,
        sy = v + iy,
        z = depth;
      let coverage = 1;
      if (!Number.isFinite(edge)) coverage = 0;
      else if (edge < 0 && (camera || p.Transparent || p.BackgroundAlpha)) {
        const width =
          Math.abs(project(x ^ 1, y) - edge) +
          Math.abs(project(x, y ^ 1) - edge);
        coverage =
          Number.isFinite(width) && width > 0
            ? smooth(clamp(1 + edge / width))
            : 0;
      }
      const alpha = coverage ? channelAt(d, w, h, sx, sy, 3, 255) / 255 : 0;
      let a = mix(p.BackgroundAlpha, alpha, coverage);
      // The camera mixes against the background before depth attenuation.
      // Archived transform instead normalizes the covered foreground by alpha.
      const weight = camera
        ? coverage * (2 - a)
        : a
          ? (coverage * alpha) / a
          : 0;
      if (camera && p.DepthKey && Number.isFinite(edge)) {
        const distance = Math.abs(z - p.DepthValue);
        const t = p.DepthRange
          ? clamp(distance / p.DepthRange)
          : Number(distance > 0);
        a *= p.DepthInvert ? 1 - smooth(t) : smooth(t);
      }
      out[i + 3] = 255 * a;
      if (!out[i + 3]) continue;
      for (let k = 0; k < 3; k++) {
        const color =
          coverage && alpha ? channelAt(d, w, h, sx, sy, k, 0) / alpha : 0;
        out[i + k] =
          coverage === 1
            ? color
            : coverage === 0
              ? bg[k]
              : mix(bg[k], color, weight);
      }
    }
  return out;
}

export function spatial(id, d, w, h, p, base, assets, blend, progress) {
  if (
    id === 49 &&
    p.filteredArchive &&
    p.Scale > 0 &&
    p.Scale < 1 &&
    !p.Axes &&
    !p.Rotation &&
    !p.Mirror &&
    p.BackgroundAlpha === 1 &&
    p.CenterX === 0.5 &&
    p.CenterY === 0.5 &&
    p.InputX === 0.5 &&
    p.InputY === 0.5
  ) {
    let opaque = true;
    for (let i = 3; i < d.length; i += 4) {
      if (d[i] !== 255) {
        opaque = false;
        break;
      }
    }
    if (opaque) return filteredTransform(d, w, h, p);
  }
  if ((id === 52 && p.cameraPlane) || (id === 49 && p.orientedArchive))
    return projectedPlane(d, w, h, p);
  if (id === 44 && p.scanXY) return scanXY(d, w, h, p, assets?.[p.Scan]);
  if (id === 28 && !p.legacy9) return tape(d, w, h, p);
  if (id === 42 && !p.legacy10) return glass(d, w, h, p, progress);
  if (id === 40 && !p.legacy10) {
    if (!(p.RedX || p.RedY || p.BlueX || p.BlueY || p.Distance)) return d;
    const out = d.slice(),
      cx = w * p.CenterX - 0.5,
      cy = h * p.CenterY - 0.5;
    // The signed ratio changes magnification around the optical centre.
    // The optional Raster directional shift remains in absolute pixels.
    const gain = 0.1 * Math.exp(p.Stretch),
      dx = p.Distance * Math.cos(p.Angle * rad),
      dy = p.Distance * Math.sin(p.Angle * rad);
    for (let k = 0; k < 3; k += 2) {
      const offset = k ? p.BlueX : p.RedX,
        scale = offset * gain,
        vertical = p.axisStretch ? offset * (0.1 * Math.exp(-p.Stretch)) : scale,
        ox = (1 - k) * dx,
        oy = (1 - k) * dy + h * (k ? p.BlueY : p.RedY);
      if (!scale && !ox && !oy) continue;
      for (let y = 0, i = 0; y < h; y++)
        for (let x = 0; x < w; x++, i += 4)
          out[i + k] = channelAt(
            d,
            w,
            h,
            x + (x - cx) * scale + ox,
            y + (y - cy) * vertical + oy,
            k,
            d[i + k],
          );
    }
    return out;
  }
  if (id === 36) return jpeg(d, w, h, p);
  const map = id === 44 || p.Map === "Scan" ? sampler(w, h, p, assets) : null;

  const project = id === 52 ? perspective(p) : null;
  let o = d.slice(),
    unit = Math.min(w, h),
    cx = (p.CenterX ?? 0.5) * w,
    cy = (p.CenterY ?? 0.5) * h;
  const at = (x, y) =>
    4 * (clamp(Math.round(y), h - 1) * w + clamp(Math.round(x), w - 1));
  let a =
      (p.Angle ?? p.Rotation ?? 0) *
      rad *
      (id === 63 ? 2 * rand(1, 1, p.Seed) - 1 : 1),
    cs = Math.cos(a),
    sn = Math.sin(a);
  for (let y = 0, i = 0; y < h; y++)
    for (let x = 0; x < w; x++, i += 4) {
      let X = x - cx,
        Y = y - cy,
        U = x,
        V = y,
        off = 0,
        vert = 0,
        t = lum(d, i) / 255,
        blank = false;
      switch (id) {
        case 28:
          U +=
            Math.sin(y * 0.042) * p.Wobble +
            (rand(y >> 4, 1, p.Seed) - 0.5) * 60 * p.Tracking +
            p.Crease * 30 * Math.exp(-(((y / h - 0.8) * 28) ** 2)) +
            (rand(0, y >> 2, p.Seed) - 0.5) * p.Wobble;
          off = p.Bleed;
          break;
        case 31: {
          let k = p.Curvature * ((X / w) ** 2 + (Y / h) ** 2);
          U += X * k;
          V += Y * k;
          blank = U < 0 || V < 0 || U >= w || V >= h;
          break;
        }
        case 32:
          U += Math.sin(y * 0.08) * p.Warp;
          off = p.Bleed;
          break;
        case 33:
          U = Math.floor(x / p.Scale) * p.Scale + p.Scale / 2;
          V = Math.floor(y / p.Scale) * p.Scale + p.Scale / 2;
          break;

        case 39: {
          let q = rand(Math.floor((y * cs - x * sn) / p.Height), 1, p.Seed);
          if (q > p.Threshold) {
            let z = (rand(y >> 4, 0, p.Seed) - 0.5) * 2 * p.Strength;
            U += z * cs;
            V += z * sn;
            off = z * 0.3;
          }
          break;
        }
        case 40:
          off = p.Distance * cs;
          vert = p.Distance * sn;
          break;
        case 42: {
          let arc = (Math.PI * 2) / p.Facets,
            theta =
              Math.abs(((Math.atan2(Y, X) + Math.PI * 2) % arc) - arc / 2) +
              p.Spin * rad +
              (rand(Math.floor(Math.atan2(Y, X) / arc), 1, p.Seed) - 0.5) *
                p.Irregularity,
            len = Math.hypot(X, Y) / p.Scale;
          U = cx + mix(len * Math.cos(theta), X, p.Roundness) + Y * p.TiltX;
          V = cy + mix(len * Math.sin(theta), Y, p.Roundness) + X * p.TiltY;
          if (p.Stone === "Strips") {
            U = x + Math.sin(y * arc + theta) * len * 0.15 + Y * p.TiltX;
            V = y + X * p.TiltY + len * p.Roundness * Math.cos(theta) * 0.25;
          }
          if (p.Stone === "Kaleidoscope") {
            U = cx + Math.abs(U - cx);
            V = cy + Math.abs(V - cy);
          }
          if (p.Stone === "Wedge") {
            U = x + Y * (p.TiltX + Math.sin(theta) / p.Scale);
            V =
              y + X * (p.TiltY + Math.cos(theta) / p.Scale) + p.Roundness * len;
          } else if (!["Prism", "Strips", "Kaleidoscope"].includes(p.Stone)) {
            const u = U - cx,
              v = V - cy,
              t = len / Math.min(w, h),
              q = Math.sin(theta);
            switch (p.Stone) {
              case "Crystal":
                U += v * 0.22;
                V -= u * q * 0.36;
                break;
              case "Diamond":
                U += Math.abs(v) * 0.66;
                V += Math.abs(u) * 0.66;
                break;
              case "Drop":
                U += X * t;
                V += len * t * 0.75;
                break;
              case "Quartz":
                U -= Y * 0.4;
                V += (Math.round((u * 6) / w) * h) / 6;
                break;
              case "Ball":
                U = cx + u / (1 + t);
                V = cy + v / (1 + t);
                break;
              case "Rod":
                U = cx + u * q;
                V += Y * 0.5;
                break;
              case "Lens":
                U += X * t * t;
                V += Y * t * t;
                break;
              case "Melted glass":
                U += Math.sin(v * 0.03) * len * 0.31;
                V += Math.cos(u * 0.04) * len * 0.35;
            }
          }
          off = p.Chroma;
          break;
        }
        case 44: {
          let z = (map(x, y, t) - 0.5) * 2 * p.Amount;
          U += z * cs;
          V += z * sn;
          break;
        }
        case 45: {
          let phase = (x * cs + y * sn) / p.Pitch + p.Phase / 360,
            q = Math.sin(phase * 2 * Math.PI);
          if (p.Pattern === "Triangle") q = (Math.asin(q) * 2) / Math.PI;
          if (p.Pattern === "Saw") q = (phase - Math.floor(phase)) * 2 - 1;
          U += cs * p.Refraction * q;
          V += sn * p.Refraction * q;
          off = q * p.Chroma;
          break;
        }
        case 46: {
          const pin = clamp(
            Math.min(x, y, w - 1 - x, h - 1 - y) / Math.max(1, unit * 0.08),
          );
          let q =
            pin * clamp(1 - Math.hypot(X, Y) / unit / p.Radius) * p.Strength;
          const fx = (x / w) * p.NoiseSize,
            fy = (y / h) * p.NoiseSize;
          const noise = (seed) => {
            const a = Math.floor(fx),
              b = Math.floor(fy),
              t = fx - a;
            return (
              2 *
                mix(
                  mix(rand(a, b, seed), rand(a + 1, b, seed), t),
                  mix(rand(a, b + 1, seed), rand(a + 1, b + 1, seed), t),
                  fy - b,
                ) -
              1
            );
          };
          U +=
            mix(
              Math.sin((y / h) * p.GridY * 6.28),
              noise(p.Seed),
              p.NoiseBlend,
            ) * q;
          V +=
            mix(
              Math.sin((x / w) * p.GridX * 6.28),
              noise(p.Seed + 1),
              p.NoiseBlend,
            ) * q;
          break;
        }
        case 47:
          U +=
            (rand((x / p.Scale) | 0, (y / p.Scale) | 0, p.Seed) - 0.5) *
            2 *
            p.Strength;
          V +=
            (rand((x / p.Scale) | 0, (y / p.Scale) | 0, p.Seed + 1) - 0.5) *
            2 *
            p.Strength;
          break;
        case 48:
        case 51: {
          let len = Math.hypot(X, Y) || 1,
            q =
              id === 48
                ? (Math.sin(
                    (len / unit) * p.Frequency * 6.283 + p.Phase * rad,
                  ) *
                    p.Intensity) /
                  len
                : p.Pinch * clamp(1 - len / unit / p.Radius) ** 2;
          U += q * X;
          V += q * Y;
          break;
        }
        case 49:
        case 63: {
          let z = p.Scale ?? 1;
          U =
            ((X * cs + Y * sn) * (p.Mirror ? -1 : 1)) / z +
            (p.InputX ?? 0.5) * w;
          V = (Y * cs - X * sn) / z + (p.InputY ?? 0.5) * h;
          if (id === 49 && p.Axes) {
            const arc = (Math.PI * 2) / p.Axes,
              a = p.AxisAngle * rad,
              t =
                Math.abs(
                  ((Math.atan2(Y, X) - a + Math.PI * 6 + arc / 2) % arc) -
                    arc / 2,
                ) +
                a -
                p.Rotation * rad;
            U =
              p.InputX * w +
              ((Math.cos(t) * Math.hypot(X, Y)) / z) * (p.Mirror ? -1 : 1);
            V = p.InputY * h + (Math.sin(t) * Math.hypot(X, Y)) / z;
          }
          if (id === 63) {
            U += p.Pan * Math.sin(p.Phase * rad);
            V += p.Pan * (Math.cos(p.Phase * rad) - 1);
            U += Y * p.TiltX;
            V += X * p.TiltY;
            U += p.Pan * (rand(2, 0, p.Seed) * 2 - 1);
            V += p.Pan * (rand(3, 0, p.Seed) * 2 - 1);
          }
          // Pixel centers in the new bounded transform are offset by half a
          // pixel. Keep the old clamp/transparent behavior in old graphs.
          if (id === 49 && (!p.legacy9 || p.BackgroundAlpha > 0)) {
            if (!p.Axes) {
              U += (0.5 * (cs + sn) * (p.Mirror ? -1 : 1)) / z;
              V += (0.5 * (cs - sn)) / z;
            }
            blank =
              (p.Transparent || p.BackgroundAlpha > 0) &&
              (U < 0 || V < 0 || U >= w || V >= h);
            U -= 0.5;
            V -= 0.5;
          } else blank = p.Transparent && (U < 0 || U >= w || V < 0 || V >= h);
          break;
        }
        case 50: {
          let theta = (6.283 * x) / w + a;
          U = cx + (y / h) * unit * p.Radius * Math.cos(theta);
          V = cy + (y / h) * unit * p.Radius * Math.sin(theta);
          break;
        }
        case 52: {
          let [u, v] = project((x + 0.5) / w, (y + 0.5) / h);
          if (p.DepthKey) {
            const f = clamp(1 - Math.abs(t - p.DepthValue) / p.DepthRange);
            const g = p.DepthInvert ? 1 - f : f;
            u = mix((x + 0.5) / w, u, g);
            v = mix((y + 0.5) / h, v, g);
          }
          blank = u < 0 || v < 0 || u >= 1 || v >= 1;
          X = u * w - cx - 0.5;
          Y = v * h - cy - 0.5;
          let q = 1 + (p.TiltX * X) / w + (p.TiltY * Y) / h;
          U = cx + (X + p.Shear * Y) / q;
          V = cy + Y / q;
          blank = !(U >= -0.5 && V >= -0.5 && U < w - 0.5 && V < h - 0.5);
          break;
        }
        case 53: {
          const r = Math.hypot(X, Y) / unit / p.Radius;
          let q =
            (a +
              p.Amplitude *
                rad *
                Math.sin(2 * Math.PI * p.Frequency * r + p.Phase * rad)) *
            clamp(1 - r) ** 2;
          U = cx + X * Math.cos(q) - Y * Math.sin(q);
          V = cy + Y * Math.cos(q) + X * Math.sin(q);
          break;
        }
        case 54:
          U = w * (((Math.atan2(Y, X) - a + Math.PI * 4) / (Math.PI * 2)) % 1);
          V = (h * Math.hypot(X, Y)) / (unit * p.Radius);
          break;
        case 59: {
          let best = t * 255;
          for (let j = 0; j < 10; j++) {
            let z =
                p.Spread *
                (map ? map(x, y, t) : 1) *
                (1 -
                  p.Roughness *
                    rand(
                      ((x / p.NoiseSize) | 0) + j,
                      (y / p.NoiseSize) | 0,
                      p.Seed,
                    )),
              xx = x + Math.cos(j * 2.4 + p.Direction * rad) * z,
              yy = y + Math.sin(j * 2.4 + p.Direction * rad) * z,
              f = lum(d, at(xx, yy)) + p.Decay * z * 12;
            if (f < best) {
              best = f;
              U = xx;
              V = yy;
            }
          }
          break;
        }
        default:
          throw Error("Invalid warp " + id);
      }
      if (blank) {
        o.fill(0, i, i + 4);
        if (id === 31) o[i + 3] = 255;
        if ((id === 52 || id === 49) && p.BackgroundAlpha) {
          o.set(rgb(p.Background), i);
          o[i + 3] = 255 * p.BackgroundAlpha;
        }
        continue;
      }
      let j = at(U, V);
      o[i + 3] = d[j + 3];
      for (let k = 0; k < 3; k++) {
        let l = 1 - k,
          v = d[(l && (off || vert) ? at(U + l * off, V + l * vert) : j) + k];
        if (id === 40) {
          const rx = k === 0 ? p.RedX : k === 2 ? p.BlueX : 0,
            ry = k === 0 ? p.RedY : k === 2 ? p.BlueY : 0;
          let z = at(
            U + l * off + rx * w + (p.Stretch - 1) * X * l,
            V + l * vert + ry * h + (p.Stretch - 1) * Y * l,
          );
          v = d[z + k];
          if (!p.legacy9)
            v = channelAt(
              d,
              w,
              h,
              U + l * off + rx * w + (p.Stretch - 1) * X * l,
              V + l * vert + ry * h + (p.Stretch - 1) * Y * l,
              k,
              d[i + k],
            );
          else
            v = d[i + 3]
              ? (v * d[z + 3]) / 255 + d[i + k] * (1 - d[z + 3] / 255)
              : 0;
        }
        switch (id) {
          case 45:
            v +=
              (1 +
                Math.cos(
                  ((x * cs + y * sn) * 6.283) / p.Pitch + p.Phase * rad,
                )) *
              p.Reflection *
              60;
            break;
          case 28:
            if (rand(y, x >> 6, p.Seed) < p.Dropout) v = mix(v, 230, 0.65);
            break;
          case 31:
            v *=
              (1 -
                p.Scanlines * (0.5 + 0.5 * Math.cos((y * 6.283) / p.Pitch))) *
              p.Brightness *
              ((x +
                (p.ShadowMask === "Triad"
                  ? y % 2
                  : p.ShadowMask === "Slot"
                    ? y >> 2
                    : 0)) %
                3 ===
              k
                ? 1.15
                : 1 - p.Phosphor);
            break;
          case 32:
            v +=
              -(y % 2) * v * p.Scanlines +
              (t * 255 - lum(d, at(x - 2, y))) * p.Ringing +
              (rand(x, y, p.Seed + k) - 0.5) * p.Noise * 100;
            break;
          case 33: {
            let f =
              ((p.Round
                ? Math.hypot(x + 0.5 - U, y + 0.5 - V)
                : Math.max(Math.abs(x + 0.5 - U), Math.abs(y + 0.5 - V))) *
                2) /
              p.Scale;
            if (p.PixelBlur) {
              let q = 0;
              for (let [dx, dy] of [
                [-1, 0],
                [1, 0],
                [0, -1],
                [0, 1],
              ])
                q += d[at(U + dx * p.PixelBlur, V + dy * p.PixelBlur) + k];
              v = (v + q) / 5;
            }
            if (p.RGB && Math.floor((3 * x) / p.Scale) % 3 !== k) v *= 0.22;
            if (p.Transparent && f > 1 - p.Gap) o[i + 3] = 0;
            v =
              f > 1 - p.Gap
                ? rgb(p.GridColor)[k]
                : v * p.Brightness * (1.3 - 0.35 * f);
            break;
          }

          case 59:
            v =
              mix(d[i + k], v, p.Intensity) +
              (rand((x / p.GrainSize) | 0, (y / p.GrainSize) | 0, p.Seed) -
                0.5) *
                100 *
                p.Grain;
            o[i + 3] = d[i + 3];
            break;
        }
        if (id === 28 || id === 32 || id === 39) {
          if (id !== 32)
            v +=
              (rand(x, y, p.Seed + k) - 0.5) * p.Noise * 100 +
              (v - d[at(U - 1, V) + k]) * p.Ringing;
          if (p.Signal === "Luma") v = lum(d, j) + v - d[j + k];
          if (p.Signal === "Chroma") v += lum(d, i) - lum(d, j);
          v =
            id !== 39 && t < p.Threshold
              ? d[i + k]
              : v * p[["Red", "Green", "Blue"][k]];
        }
        o[i + k] = v;
      }
    }
  return o;
}
// Straight scan RGB, before the texture curve. Coverage measures distance
// in encoded 601 chroma. Despill removes only the positive projection
// along the key, leaving Y unchanged until gamut clipping.
export function scanKey(key, { Tolerance, Softness, Despill }) {
  const Y = 0.299 * key[0] + 0.587 * key[1] + 0.114 * key[2];
  const u = 0.564 * (key[2] - Y), v = 0.713 * (key[0] - Y);
  const norm = u * u + v * v;
  return (t) => {
    const y = 0.299 * t[0] + 0.587 * t[1] + 0.114 * t[2];
    const b = 0.564 * (t[2] - y), r = 0.713 * (t[0] - y);
    const distance = Math.hypot(b - u, r - v) / 255;
    const f = Softness
      ? clamp((distance - Tolerance) / Softness)
      : Number(distance > Tolerance);
    if (Despill && norm > 1e-12) {
      const spill = Despill * Math.max(0, b * u + r * v) / norm;
      for (let j = 0; j < 3; j++)
        t[j] = clamp(t[j] - spill * (key[j] - Y), 255);
    }
    return f * f * (3 - 2 * f);
  };
}
export function risoPlates(w,h,p){const normalized=!p.legacy9 && p.NormalizedRegistration;
    return ["A", "B", "C", "D"].flatMap((q, j) => {
      if (!p["Enable" + q] || !(p.Solo === "All" || p.Solo === q)) return [];
      const offset = q === "B" ? "" : q;
      return [
        {
          q,
          weights: Object.fromEntries(
            ["Red", "Green", "Blue", "Yellow", "Cyan", "Magenta"].map((k) => [
              k,
              p[q + k],
            ]),
          ),
          dx: p["Shift" + offset + "X"] * (normalized ? w : 1),
          dy: p["Shift" + offset + "Y"] * (normalized ? h : 1),
          ink: rgb(p["Ink"+q]),
          seed: p.Seed + Math.max(0, j - 1),
        },
      ];
    });
}
export function print(id, d, w, h, p, base, assets, blend) {
  if (
    id === 61 &&
    (p.screenPaper || p.displacedPaper || p.paperOverDisplacement)
  )
    return paperScreen(d, w, h, p);
  if (id === 61 && p.stockPaper) return paperStock(d, w, h, p);
  if (id === 61 && !p.legacy9) return scanPaper(d, w, h, p);
  const scan = p.Source === "Scan" ? assets?.[p.Scan] : null;
  if (id === 75 && p.Source === "Scan" && !scan)
    throw Error("Relink scan: " + (p.Scan || "choose a file"));
  const blendChannel = ["Red", "Green", "Blue", "Alpha"].indexOf(p.BlendIf);
  function range(
    d,
    i,
    lo,
    hi,
    shoulder = p.Shoulder,
    lowSoftness,
    highSoftness,
  ) {
    let k = blendChannel,
      v = (k < 0 ? lum(d, i) : d[i + k]) / 255;
    if (p.keyBeforeCurve && lo === 0 && hi === 1) return 1;
    if (p.independentGates && k !== 3) {
      // The two handles overlap on soft ranges. Each applies its own
      // smoothstep, even when the other handle is a hard cutoff.
      const code =
        k < 0 ? 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2] : d[i + k];
      const smooth = (delta, width) => {
        const u = clamp(0.5 + delta / width);
        return u * u * (3 - 2 * u);
      };
      const lower = lowSoftness
        ? smooth(code / 255 - lo, lowSoftness)
        : lo === 0
          ? 1
          : clamp(code - Math.floor(lo * 255));
      const upper = highSoftness
        ? smooth(hi - code / 255, highSoftness)
        : clamp(Math.ceil(hi * 255) - code);
      return lower * upper;
    }
    if (p.stockScan && k < 0) {
      // The source wedge spans one encoded gray interval at a hard cutoff.
      const gray = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
      // By default both handles end at zero coverage at pure white, even at High=1.
      // The measured upper ramp spans 254..255 on the encoded RGB wedge.
      let top = clamp(Math.ceil(hi * 255) - gray);
      if (hi === 1 && highSoftness > 0) {
        const u = clamp(0.5 + (1 - gray / 255) / highSoftness);
        top = u * u * (3 - 2 * u);
      }
      // A handle at x=0 can still have a soft transition. Only
      // explicitly measured handles opt in. The texture gate stays separate.
      let lower = 1;
      if (lo === 0 && lowSoftness > 0) {
        const u = clamp(0.5 + gray / 255 / lowSoftness);
        lower = u * u * (3 - 2 * u);
      }
      if (!shoulder)
        return Math.min(
          lo === 0 ? lower : clamp(gray - Math.floor(lo * 255)),
          top,
        );
      // A soft low cutoff must not introduce an upper cutoff (or vice versa).
      const t = clamp(
        Math.min(
          lo === 0 ? 1 : gray / 255 - lo,
          hi === 1 ? 1 : hi - gray / 255,
        ) /
          shoulder +
          0.5,
      );
      // A softened high handle still contributes above its midpoint.
      // Preserve the historical hard cutoff for the earlier scan revisions.
      const coverage = Math.min(lower, t * t * (3 - 2 * t));
      if ((p.textureCurve || p.stretchUV) && hi < 1) return coverage;
      return Math.min(top, coverage);
    }
    return shoulder
      ? clamp(Math.min(v - lo, hi - v) / shoulder + 0.5)
      : Number(v >= lo && v <= hi);
  }
  const bitmap =
    id === 75 && !p.legacy10 && (p.Source === "Scan" || p.Source === "Base");
  const lookup = bitmap
    ? scanIndex(w, h, p, scan ?? { width: w, height: h })
    : scan && scanIndex(w, h, p, scan);
  const mixer = id === 75 ? transfer(p.MixCurve) : null;
  const at = (x, y) =>
    4 * (clamp(Math.round(y), h - 1) * w + clamp(Math.round(x), w - 1));
  let o = d.slice(),
    cs = Math.cos(p.Angle * rad),
    sn = Math.sin(p.Angle * rad),
    back = p.Backing && rgb(p.Backing),
    paper = p.Paper && rgb(p.Paper),
    ia = p.InkA && rgb(p.InkA),
    ib = p.InkB && rgb(p.InkB),
    ic = p.InkC && rgb(p.InkC),
    inkD = p.InkD && rgb(p.InkD);
  // Six opponent components, neutral density and independent plate registration.
  const separated = (q, j, noise) => {
    const r = d[j] / 255,
      g = d[j + 1] / 255,
      b = d[j + 2] / 255;
    const chroma = (r, g, b) => Math.max(0, r - Math.max(g, b));
    const pair = (r, g, b) => Math.max(0, Math.min(r, g) - b);
    // In the lightness model a positive slider lightens its hue on
    // this plate. The two older separations retain density semantics.
    const lightness = p.Separation === "Hue lightness";
    const base = 1 - (lightness ? Math.min(r, g, b) : Math.max(r, g, b));
    const gain = lightness ? -1 : 1;
    const response =
      base +
      chroma(r, g, b) * gain * q.Red +
      chroma(g, b, r) * gain * q.Green +
      chroma(b, r, g) * gain * q.Blue +
      pair(r, g, b) * gain * q.Yellow +
      pair(g, b, r) * gain * q.Cyan +
      pair(b, r, g) * gain * q.Magenta;
    return (
      (clamp(0.5 + (response - 0.5) * p.Contrast + (noise - 0.5) * p.Grain) *
        d[j + 3]) /
      255
    );
  };
  const density = (q, j, noise) =>
    p.Separation === "Six hues" || p.Separation === "Hue lightness"
      ? separated(q, j, noise)
      : (d[j + 3] / 255) *
        clamp(
          0.5 +
            (0.5 -
              (d[j] * q.Red + d[j + 1] * q.Green + d[j + 2] * q.Blue) / 255) *
              p.Contrast +
            (noise - 0.5) * p.Grain +
            (Math.max(0, Math.min(d[j], d[j + 1]) - d[j + 2]) * q.Yellow +
              Math.max(0, Math.min(d[j + 1], d[j + 2]) - d[j]) * q.Cyan +
              Math.max(0, Math.min(d[j], d[j + 2]) - d[j + 1]) * q.Magenta) /
              255,
        );
  const grain = (x, y, s) => {
    const center = rand(x, y, s);
    if (!p.GrainSoftness) return center;
    return mix(
      center,
      (center * 4 +
        rand(x - 1, y, s) +
        rand(x + 1, y, s) +
        rand(x, y - 1, s) +
        rand(x, y + 1, s)) /
        8,
      p.GrainSoftness,
    );
  };

  if (id === 58) {
    const pitch = p.legacy9
      ? p.GrainSize
      : (p.GrainSize * p.GrainScale * Math.min(w, h)) / 256;
    const plates=risoPlates(w,h,p);
    // CAP120. Registration moves the input sample before hue separation.
    // The grain-free ramp spans both ends of the ink scatter interval.
    // Lag on the same flat patch is invariant to the canvas dimensions.
    const scale = p.GrainSize * p.GrainScale;
    if (p.stockGrain && p.Grain)
      for (const plate of plates)
        plate.stock = grainSampler(
          w,
          h,
          scale * (p.proxyRatio ?? 1),
          plate.dx,
          plate.dy,
          p.Seed - 27,
          "ABCD".indexOf(plate.q),
          p.registeredGrain,
        );
    const grainPitch = Math.max(1.45, scale * 2.55) * (p.proxyRatio ?? 1);
    const grainAmplitude = Math.min(0.48, 0.04 + 1.07 * scale);
    function noiseField(x, y, seed) {
      const ix = Math.floor(x),
        iy = Math.floor(y);
      return (
        mix(
          mix(rand(ix, iy, seed), rand(ix + 1, iy, seed), x - ix),
          mix(rand(ix, iy + 1, seed), rand(ix + 1, iy + 1, seed), x - ix),
          y - iy,
        ) - 0.5
      );
    }
    function spot(x, y, plate) {
      const { weights: q, dx, dy } = plate,
        seed = plate.q === "B" ? plate.seed + 41 : plate.seed;
      const X = x + dx,
        Y = y - dy,
        u = Math.floor(X),
        v = Math.floor(Y),
        a = at(u, v),
        b = at(u + 1, v),
        c = at(u, v + 1),
        e = at(u + 1, v + 1);
      const fx = X - u,
        fy = Y - v;
      const wa = (1 - fx) * (1 - fy) * d[a + 3],
        wb = fx * (1 - fy) * d[b + 3],
        wc = (1 - fx) * fy * d[c + 3],
        we = fx * fy * d[e + 3];
      const mass = wa + wb + wc + we,
        alpha = mass / 255;
      const sample = (k) =>
        (wa * d[a + k] + wb * d[b + k] + wc * d[c + k] + we * d[e + k]) /
        (mass * 255);
      if (!alpha) return 0;
      const r = sample(0),
        g = sample(1),
        blue = sample(2);
      const m = Math.min(r, g, blue);
      const tone =
        1 -
        m -
        Math.max(0, r - Math.max(g, blue)) * q.Red -
        Math.max(0, g - Math.max(r, blue)) * q.Green -
        Math.max(0, blue - Math.max(r, g)) * q.Blue -
        (Math.min(r, g) - m) * q.Yellow -
        (Math.min(g, blue) - m) * q.Cyan -
        (Math.min(blue, r) - m) * q.Magenta;
      const amount = mix(
        p.InkScatter,
        1 - p.InkScatter,
        clamp(0.5 + (tone - 0.5) * p.Contrast),
      );
      if (!p.Grain) return amount * alpha;
      const field = plate.stock ? plate.stock(x, y) : procedural(x, y, seed);
      const edge = amount + field * p.GrainContrast - 0.5;
      const v0 = p.GrainSoftness
        ? clamp(0.5 + edge / (2 * p.GrainSoftness))
        : Number(edge > 0);
      return alpha * mix(amount, v0 * v0 * (3 - 2 * v0), p.Grain);
    }
    function procedural(x, y, seed) {
      // Independent procedural stock. Match patch contrast and lag, not phase.
      const U = (0.8 * x + 0.6 * y) / grainPitch,
        V = (0.8 * y - 0.6 * x) / grainPitch;
      const grain =
        noiseField(U, V, seed) * 0.92 +
        noiseField(V * 0.4, -U * 0.4, seed + 91) * 0.4;
      return grain * grainAmplitude - 0.022;
    }
    for (let y = 0, i = 0; y < h; y++)
      for (let x = 0; x < w; x++, i += 4) {
        const X = (x / pitch) | 0,
          Y = (y / pitch) | 0;
        let r = paper[0],
          g = paper[1],
          b = paper[2];
        for (const plate of plates) {
          const { q, weights, dx, dy, ink, seed } = plate;
          if (p.spotTransfer) {
            const coverage = spot(x, y, plate);
            r *= mix(1, ink[0] / 255, coverage);
            g *= mix(1, ink[1] / 255, coverage);
            b *= mix(1, ink[2] / 255, coverage);
            continue;
          }
          const texture = p.Grain
            ? q === "B"
              ? grain(Y, X, seed)
              : grain(X, Y, seed)
            : 0.5;
          const grainValue = p.legacy9
            ? texture
            : 0.5 +
              clamp(0.5 + (texture - 0.5) * p.GrainContrast) * 0.25 -
              0.125;
          let amount;
          if (p.legacy10 || !(dx % 1 || dy % 1))
            amount = density(weights, at(x + dx, y + dy), grainValue);
          else {
            // Register the separated ink plane, not the encoded source.
            const a = Math.floor(dx),
              b = Math.floor(dy),
              u = dx - a,
              v = dy - b;
            const plane = (xx, yy) =>
              density(weights, at(x + xx, y + yy), grainValue);
            amount = mix(
              mix(plane(a, b), plane(a + 1, b), u),
              mix(plane(a, b + 1), plane(a + 1, b + 1), u),
              v,
            );
          }
          // Approximate limited contrast of printed spot colour. Zero-alpha
          // paper never receives a wash from a missing sample.
          if (!p.legacy10 && p.InkScatter && (ink[0] || ink[1] || ink[2])) {
            amount *= 1 - p.InkScatter;
          }
          r *= mix(1, ink[0] / 255, amount);
          g *= mix(1, ink[1] / 255, amount);
          b *= mix(1, ink[2] / 255, amount);
        }
        o[i] = r;
        o[i + 1] = g;
        o[i + 2] = b;
        o[i + 3] = p.Opaque ? 255 : d[i + 3];
      }
    return o;
  }
  if (id === 75) {
    // Stretch maps the complete scan. Retain the panel Zoom for other fits.
    const uv = p.stretchUV && p.Fit === "Stretch" ? { ...p, Zoom: 1 } : p;
    const sample = p.stockScan && scan ? mixSampler(scan, w, h, uv) : null;
    // Quarter-turn pixel centers can land exactly on a texel boundary.
    // A residual sin(pi) or cos(pi/2) changes the side chosen by floor.
    const textureLut = p.textureCurve
      ? Uint8ClampedArray.from(transfer(p.MixCurve, "Natural"))
      : null;
    const angle = p.Rotation * rad,
      cardinal = bitmap && p.exactRotation && p.Rotation % 90 === 0,
      cos = cardinal ? Math.round(Math.cos(angle)) : Math.cos(angle),
      sin = cardinal ? Math.round(Math.sin(angle)) : Math.sin(angle),
      c = p.KeyEnabled && rgb(p.Key),
      keyGate = p.keyBeforeCurve && c && scanKey(c, p),
      channel = ["Red", "Green", "Blue", "Alpha"].indexOf(p.Channel),
      strength = textureLut
        ? p.Mix
        : mix(
            mixer[Math.floor(p.Mix * 255)],
            mixer[Math.ceil(p.Mix * 255)],
            (p.Mix * 255) % 1,
          ) / 255;
    for (let y = 0, i = 0; y < h; y++)
      for (let x = 0; x < w; x++, i += 4) {
        let xx = (x - w / 2) * cos + (y - h / 2) * sin + w / 2,
          yy = (y - h / 2) * cos - (x - w / 2) * sin + h / 2,
          t = lum(d, i) / 255;
        if (bitmap) {
          xx += 0.5 * (cos + sin);
          yy += 0.5 * (cos - sin);
        } else if (!p.legacy9 && p.Source !== "Scan") {
          const size = Math.max(w, h);
          const fill =
            p.Fit === "Fill" && p.Source !== "Base" && p.Source !== "Frame";
          const sx = fill ? size : w,
            sy = fill ? size : h;
          xx = (xx - w / 2) / p.Zoom + sx / 2;
          yy = (yy - h / 2) / p.Zoom + sy / 2;
          if (p.Fit === "Tile") {
            xx = ((xx % w) + w) % w;
            yy = ((yy % h) + h) % h;
          } else if (xx < 0 || xx >= sx || yy < 0 || yy >= sy) continue;
        }
        const texel = sample?.(xx, yy);
        if (sample && !texel) {
          if (p.keyBeforeCurve) o[i + 3] = d[i + 3] * (1 - strength);
          continue;
        }
        const coverage = keyGate ? keyGate(texel) : 1;
        // Matte Alpha clips the finished layer, including keyed-through
        // source pixels. Do not apply the straight scan alpha twice.
        if (p.keyBeforeCurve)
          o[i + 3] = d[i + 3] * mix(1, texel[3] / 255, strength);
        // The RGB editor changes texture colours before Blend If. It
        // does not remap the opacity slider on this revision.
        if (texel && textureLut)
          for (let k = 0; k < 3; k++)
            texel[k] =
              textureLut[Math.min(255, Math.floor((texel[k] * 256) / 255))];
        let z = texel
          ? 0
          : bitmap || p.Source === "Scan"
            ? lookup(xx, yy)
            : at(xx, yy);
        if (z < 0) continue;
        if (
          p.Source === "Frame" &&
          (xx < 0 ||
            yy < 0 ||
            xx >= w ||
            yy >= h ||
            Math.min(xx, w - xx, yy, (h - yy) * 0.45) >= p.Scale)
        )
          continue;
        let q =
          p.Source === "Scan"
            ? 0
            : p.Source === "Base"
              ? 0
              : p.Source === "Frame"
                ? 245
                : 255 *
                  surface(
                    p.Source,
                    xx,
                    yy,
                    p.Scale,
                    p.Seed,
                    t,
                    p.legacy9 ? 0 : 512 / (Math.min(w, h) * p.Zoom),
                  );
        let under = texel ?? (p.Source === "Scan" ? scan.data : base);
        if (p.Source !== "Scan" && p.Source !== "Base") {
          if (
            p.Source === "Relief" &&
            ["Multiply", "Darken", "Linear Burn"].includes(p.InternalBlend)
          )
            q = 255 - q;
          // Relief is an amplitude map. Build the plate around the neutral
          // for each blend. Normal has no neutral RGB, use an alpha matte.
          let alpha = 255;
          if (p.Source === "Relief") {
            if (
              ["Overlay", "Hard Light", "Soft light", "Hard Mix"].includes(
                p.InternalBlend,
              )
            ) {
              q = clamp(
                127.5 +
                  (q - 20) *
                    (rand(Math.floor(xx), Math.floor(yy), p.Seed + 8) < 0.5
                      ? -1
                      : 1),
                255,
              );
            } else if (p.InternalBlend === "Normal") {
              const rim = Math.min(xx, w - xx, yy, (h - yy) * 0.55);
              alpha = rim < p.Scale / 4 ? 255 : q;
              q = 245;
            }
          }
          if (materials.has(p.Source)) {
            alpha = paperAlpha(p.Source, xx, yy, p.Scale, p.Seed, w, h) * 255;
          }
          under = [q, q, q, alpha];
          z = 0;
        }
        let factor =
          range(
            d,
            i,
            p.Low,
            p.High,
            p.Shoulder,
            p.SourceLowSoftness,
            p.SourceHighSoftness,
          ) *
          // Native Gray handles have independent transition widths. Older
          // graphs carry only Shoulder and keep the linked response.
          range(
            under,
            z,
            p.UnderLow,
            p.UnderHigh,
            p.stockScan ? p.UnderShoulder : undefined,
            p.TextureLowSoftness,
            p.TextureHighSoftness,
          );

        let gate = 1;
        if (keyGate) factor *= coverage;
        else if (c) {
          const distance =
            Math.hypot(
              under[z] - c[0],
              under[z + 1] - c[1],
              under[z + 2] - c[2],
            ) / 442;
          gate = !p.Softness
            ? Number(distance > p.Tolerance)
            : clamp(
                (distance - p.Tolerance) / Math.max(0.0001, p.Softness) + 0.5,
              );
          factor *= gate;
        }
        const brightness = lum(under, z);
        if (p.Matte)
          factor *= p.InvertMatte ? 1 - brightness / 255 : brightness / 255;
        const amount =
          strength *
          factor *
          (p.keyBeforeCurve ? 1 :
          (!p.legacy9 && p.Source === "Base") ||
          p.Source === "Scan" ||
          p.Source === "Relief" ||
          materials.has(p.Source)
            ? under[z + 3] / 255
            : 1);
        for (let k = 0; k < 3; k++) {
          let value =
            channel >= 0
              ? under[z + channel]
              : p.Channel === "Luma"
                ? brightness
                : under[z + k];
          if (c && !keyGate)
            value -= p.Despill * (1 - gate) * Math.max(0, c[k] - lum(c, 0));
          o[i + k] = mix(
            d[i + k],
            blend(d[i + k], value, p.InternalBlend),
            amount,
          );
        }
      }
    return o;
  }
  for (let y = 0, i = 0; y < h; y++)
    for (let x = 0; x < w; x++, i += 4) {
      let t = lum(d, i) / 255;
      if (id === 55 && p.Opaque) t = mix(lum(back, 0) / 255, t, d[i + 3] / 255);
      if (id === 57) {
        let u = (x / w) * p.Columns,
          v = (y / h) * p.Rows,
          fx = 0.5 + ((u % 1) - 0.5) / p.SizeX,
          fy = 0.5 + ((v % 1) - 0.5) / p.SizeY,
          edge = Math.min(
            (Math.min(fx, 1 - fx) * w) / p.Columns,
            (Math.min(fy, 1 - fy) * h) / p.Rows,
          );
        if (
          rand(u | 0, v | 0, p.Seed) < p.Missing ||
          edge < p.Tear * rand((x / p.Chunk) | 0, (y / p.Chunk) | 0, p.Seed)
        ) {
          o.set(paper, i);
          if (p.Shadow)
            for (let k = 0; k < 3; k++)
              o[i + k] *= 1 - p.Shadow * Math.exp(-Math.abs(edge) / 6);
          o[i + 3] = 255 * p.BackgroundAlpha;
          continue;
        }
        let j = at(
          x + p.UVX * w + (rand(u | 0, v | 0, p.Seed + 1) - 0.5) * p.Shift * 2,
          y + p.UVY * h + (rand(u | 0, v | 0, p.Seed + 2) - 0.5) * p.Shift * 2,
        );
        if (edge < p.WhiteEdge) {
          o.fill(255, i, i + 4);
          continue;
        }
        for (let k = 0; k < 4; k++)
          o[i + k] =
            d[j + k] +
            (k === 3
              ? 0
              : p.ColorVariation *
                140 *
                (rand(u | 0, v | 0, p.Seed + 5 + k) - 0.5));
        continue;
      }
      for (let k = 0; k < 3; k++) {
        let v = d[i + k];
        switch (id) {
          case 55: {
            let scale = ((p.Sheet / 209) * 512) / Math.min(w, h),
              c = Math.cos(p.Direction * rad),
              s = Math.sin(p.Direction * rad),
              u = (x * c + y * s) * scale,
              z = (y * c - x * s) * scale;
            z += p.Curl * Math.sin((u / p.FiberLength) * 1.5) * 4;
            let grain = (rand(u | 0, z | 0, p.Seed) - 0.5) * 55 * p.Grain;
            let f =
              grain +
              (rand(((u + z * 0.6) / p.FiberLength) | 0, z | 0, p.Seed) - 0.5) *
                38 *
                p.Fiber *
                (rand(x, y, p.Seed + 2) < p.Density ? 1 : 0);
            if (p.Mottling)
              f +=
                p.Mottling *
                32 *
                (Math.sin(x / p.CloudSize) * Math.cos(y / p.CloudSize) +
                  0.3 * Math.sin((x + y) / p.CloudSize));
            if (p.Pattern !== "Off") {
              let a = (6.283 * u) / p.PatternSize,
                b = (6.283 * z) / p.PatternSize,
                l = p.LightAngle * rad;
              f +=
                p.Relief *
                28 *
                (p.Pattern === "Laid"
                  ? Math.sin(b + l)
                  : p.Pattern === "Wire"
                    ? Math.cos(a + l) + Math.cos(b + l)
                    : p.Pattern === "Linen"
                      ? Math.sin(a + l) * Math.sin(b)
                      : p.Pattern === "Canvas"
                        ? Math.cos(a + Math.sin(b) + l)
                        : Math.sin(a * b * 0.02 + l));
            }
            const fibers =
              rand(x, Math.floor(y / 3), p.Seed + 9) * p.FiberAmount;
            v = mix(v, rgb(p.FiberColor)[k], fibers);
            if (p.Feather) v = mix(v, d[at(x + 1, y) + k], p.Feather * 0.5);
            f =
              (f +
                p.Felt *
                  35 *
                  Math.sin(x / Math.max(1, p.FeltSize)) *
                  Math.cos(y / Math.max(1, p.FeltSize))) *
              (1 - p.Smoothing) *
              Math.SQRT2 *
              Math.cos(p.LightHeight * rad);
            f += p.Coating * 24 * t * t;
            v =
              (mix(
                p.Opaque ? mix(back[k], v, d[i + 3] / 255) : v,
                255,
                p.Sheen * t * 0.18,
              ) *
                paper[k]) /
                255 +
              f * (1 + p.InkTexture * (1 - t));
            if (p.Opaque) o[i + 3] = 255;
            break;
          }
          case 56:
          case 62: {
            let u = (cs + p.LightX) * p.Size,
              z = (sn + p.LightY) * p.Size,
              left = at(x - u, y - z),
              right = at(x + u, y + z),
              diff =
                p.From === "Alpha"
                  ? d[left + 3] - d[right + 3]
                  : lum(d, left) - lum(d, right);
            if (id === 56) {
              if (p.Invert) diff = -diff;
              const q = p.From === "Alpha" ? d[i + 3] / 255 : t;
              if (p.Direction !== "Both")
                diff *= p.Direction === "Inner" ? q : 1 - q;
              if (p.Profile === "Round") diff *= Math.sin(q * Math.PI);
              if (p.Profile === "Cove") diff *= q * q;
              if (p.Profile === "Ridge") diff *= Math.cos(q * 6.283);
              if (p.Profile === "Cone") diff *= q < 0.5 ? 1 : -1;
            } else diff *= diff > 0 ? p.Highlight : p.Shadow;
            v =
              mix(128, id === 56 ? v : mix(128, v, p.Color), p.Fill) +
              p.Depth * diff * (diff < 0 ? 1 - rgb(p.ShadowColor)[k] / 255 : 1);
            break;
          }
          case 61: {
            let f =
              rand(x, y, p.Seed) * 0.6 +
              0.4 * Math.sin(x / p.Scale + y / p.Scale + Math.sin(y / 15));
            v = mix(
              v,
              (d[
                at(x + p.Distortion * f, y + p.Distortion * Math.cos(x / 12)) +
                  k
              ] -
                128) *
                p.Contrast +
                128 * p.Brightness +
                128 +
                (f - 0.3) * 85 +
                (p.Mode === "White" ? 25 : -40),
              p.Amount,
            );
            break;
          }
        }
        o[i + k] = v;
      }
    }
  return o;
}

// A finite projected glass surface. The polygon support and its inward
// normals share a local coordinate frame. Tilt changes path length as well
// as the silhouette. This is an independent thin-lens approximation.
export function glassSettings(w,h,p){
  const scale = Math.min(w, h) * p.Scale * 0.5,
    cx = (w - 1 + p.CenterX * w) / 2,
    cy = (h - 1 - p.CenterY * h) / 2,
    roll = rad * p.Spin,
    cs = Math.cos(roll),
    sn = Math.sin(roll),
    tx = p.TiltX * rad,
    ty = p.TiltY * rad,
    sx = 0.72 + 0.28 * Math.abs(Math.cos(ty)),
    sy = 0.72 + 0.28 * Math.abs(Math.cos(tx)),
    pitch = (Math.PI * 2) / p.Facets,
    n = p.Refraction,
    refract = 1 - 1 / n,
    spread = p.Chroma * 0.13,
    samples = p.Quality,
    blurRadius = (1 - p.Clarity) ** 2 * (0.013 + 0.065 * p.Proximity) * scale,
    taps = blurRadius > 0.03 ? samples : 1,
    aperture = Array.from({ length: samples }, (_, i) => {
      const radius = Math.sqrt((i + 0.5) / samples),
        angle = i * 2.399963229728653;
      return [
        radius * Math.cos(angle) * blurRadius,
        radius * Math.sin(angle) * blurRadius,
      ];
    }),
    cut = Array.from({ length: p.Facets }, (_, j) => {
      const angle =
        pitch * (j + (rand(j, 7, p.Seed) - 0.5) * p.Irregularity * 0.8);
      return [
        Math.cos(angle),
        Math.sin(angle),
        1 - p.Irregularity * rand(j, 1, p.Seed) * 0.42,
      ];
    });
  return {scale,cx,cy,roll,cs,sn,tx,ty,sx,sy,pitch,refract,spread,blurRadius,taps,aperture,cut};
}
function glass(d,w,h,p,progress){
  const out=d.slice(),{scale,cx,cy,roll,cs,sn,tx,ty,sx,sy,pitch,refract,spread,blurRadius,taps,aperture,cut}=glassSettings(w,h,p);
  // Opaque neighbours reduce channelAt's alpha interpolation to the
  // original sample. Keep the same bilinear order and every aperture tap.
  let opaque = true;
  for (let i = 3; i < d.length; i += 4)
    if (d[i] !== 255) {
      opaque = false;
      break;
    }
  for (let y = 0, i = 0; y < h; y++) {
    if (!(y % 32)) progress?.(y, h, 42);
    for (let x = 0; x < w; x++, i += 4) {
      if (!d[i + 3]) continue;
      const u = ((x - cx) * cs + (y - cy) * sn) / (scale * sx),
        v = ((y - cy) * cs - (x - cx) * sn) / (scale * sy);
      if (Math.abs(u) > 1.5 || Math.abs(v) > 1.5) continue;
      const r = Math.hypot(u, v),
        a = Math.atan2(v, u),
        f = Math.floor(a / pitch + 0.5),
        theta = a - f * pitch,
        [ax, ay, z] = cut[(f + p.Facets) % p.Facets],
        edge = (r * Math.cos(theta)) / Math.cos(pitch / 2),
        facet = mix(edge, r, p.Roundness);
      let boundary = facet,
        gx = ax * z,
        gy = ay * z,
        path = 1,
        fold = 0;
      switch (p.Stone) {
        case "Crystal": {
          const ridge = Math.abs(v) + 0.42 * Math.abs(u);
          boundary = Math.max(facet * 0.88, ridge, Math.abs(u) * 1.26);
          const slope = facet < 0.43 ? 0.33 : 1;
          gx *= slope;
          gy *= slope;
          path = 1.22 - 0.56 * facet;
          break;
        }
        case "Prism":
          boundary = Math.max(0.5 - v, Math.abs(u) * 1.1547 + v * 0.667);
          gx = v < -0.18 ? 0 : Math.sign(u);
          gy = v < -0.18 ? -1 : 0.5;
          break;
        case "Diamond":
          boundary = Math.abs(u) * 0.96 + Math.abs(v) * 0.84;
          path = boundary < 0.34 ? 0.08 : boundary < 0.72 ? 0.77 : 1.62;
          break;
        case "Drop":
          boundary = Math.hypot(u / (0.74 + 0.28 * v), v);
          gx = u * (1.7 - v);
          gy = v - 0.29;
          break;
        case "Quartz":
          boundary = Math.max(
            Math.abs(u) * 1.5,
            Math.abs(v) + Math.abs(u) * 0.44,
          );
          gx = Math.sign(u) * (0.25 + z);
          gy *= 0.45;
          break;
        case "Kaleidoscope":
          fold = 1;
          boundary = facet;
          break;
        case "Strips": {
          boundary = Math.max(Math.abs(u), Math.abs(v));
          let t = u * p.Facets;
          gx = (t - Math.floor(t) - 0.5) * 2;
          gy = 0;
          path = 0.65;
          break;
        }
        case "Wedge":
          boundary = Math.max(Math.abs(u), Math.abs(v));
          gx = 0.7;
          gy = 0.16;
          path = 0.8 + 0.6 * u;
          break;
        case "Ball":
          boundary = r;
          gx = u;
          gy = v;
          path = 1.9 / Math.sqrt(Math.max(0.12, 1 - r * r));
          break;
        case "Rod":
          boundary = Math.hypot(
            u * 2.5,
            Math.max(0, Math.abs(v) - 0.65) * 2.86,
          );
          gx = 3 * u;
          gy = 0.09 * v;
          break;
        case "Lens":
          boundary = r;
          gx = u;
          gy = v;
          path = 1.6 - 0.55 * r * r;
          break;
        case "Melted glass":
          boundary = r + 0.07 * Math.sin(5 * a + u * 3);
          gx = Math.sin(4 * u + Math.cos(v * 6));
          gy = Math.cos(5 * v + Math.sin(u * 7));
          break;
      }
      const cover = clamp((1 - boundary) * scale + 0.5);
      if (!cover) continue;
      gx += (ax * z - 0.5) * p.Irregularity * 0.12;
      gy += (ay * z - 0.5) * p.Irregularity * 0.12;
      const round = p.Roundness * 0.36;
      gx = mix(gx, u, round) + Math.sin(ty) * 0.46;
      gy = mix(gy, v, round) - Math.sin(tx) * 0.46;
      const dx = (gx * cs - gy * sn) * scale,
        dy = (gx * sn + gy * cs) * scale,
        dist = path * (1 + p.Proximity),
        px = fold ? cx + scale * r * Math.cos(Math.abs(theta) + roll) : x,
        py = fold ? cy + scale * r * Math.sin(Math.abs(theta) + roll) : y,
        reflection = p.Reflection * (0.25 + 0.75 * clamp(boundary) ** 4);
      for (let k = 0; k < 3; k++) {
        const travel = dist * (refract + (k - 1) * spread),
          ox = px - dx * travel,
          oy = py - dy * travel,
          fallback = d[i + k];
        let sum = 0;
        // A fully interior aperture cannot hit a clamped texel. Leave a
        // one-pixel guard for rounding and the two bilinear neighbours.
        if (
          opaque &&
          ox > blurRadius + 1 &&
          ox < w - 2 - blurRadius &&
          oy > blurRadius + 1 &&
          oy < h - 2 - blurRadius
        ) {
          for (let j = 0; j < taps; j++) {
            const u = ox + aperture[j][0],
              v = oy + aperture[j][1],
              a = Math.floor(u),
              b = Math.floor(v),
              at = 4 * (b * w + a) + k,
              down = at + 4 * w;
            sum += mix(
              mix(d[at], d[at + 4], u - a),
              mix(d[down], d[down + 4], u - a),
              v - b,
            );
          }
        } else
          for (let j = 0; j < taps; j++) {
            const pair = aperture[j];
            const x = ox + pair[0],
              y = oy + pair[1];
            if (!opaque) {
              sum += channelAt(d, w, h, x, y, k, fallback);
              continue;
            }
            const u = clamp(x, w - 1),
              v = clamp(y, h - 1),
              a = Math.floor(u),
              b = Math.floor(v),
              at = 4 * (b * w + a) + k,
              right = a + 1 < w ? at + 4 : at,
              down = b + 1 < h ? w * 4 : 0;
            sum += mix(
              mix(d[at], d[right], u - a),
              mix(d[at + down], d[right + down], u - a),
              v - b,
            );
          }
        let value = sum / taps;
        if (reflection)
          value = mix(
            value,
            channelAt(d, w, h, px + dx * dist, py + dy * dist, k, fallback),
            reflection,
          );
        out[i + k] = mix(fallback, value, cover);
      }
    }
  }
  return out;
}
