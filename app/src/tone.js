import { filmChannel, stocks } from "./film.js";
const crystal = (x, s) =>
  s ? mix(x, Math.sign(x) * Math.sqrt(Math.abs(x) * 0.5), s) : x;
import { transfer, clamp, lum, rgb, rad, rand } from "./core.js";
export function hue(r, g, b) {
  const v = Math.max(r, g, b),
    d = v - Math.min(r, g, b);
  return d === 0
    ? 0
    : (((v === r ? (g - b) / d : v === g ? (b - r) / d + 2 : (r - g) / d + 4) +
        6) %
        6) /
        6;
}
export const mix = (a, b, t) => a + (b - a) * t;
// OKLab uses linear sRGB for the matrix operations.
const linear = Array.from({ length: 256 }, (_, i) =>
  i / 255 <= 0.04045 ? i / 3294.6 : ((i / 255 + 0.055) / 1.055) ** 2.4,
);
const encode = (v) =>
  255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055);
// Factory tints encode polar controls as a hue triangle around code 128.
// Use the same conversion on the wheel pad and on imported HEX controls.
export function wheelHex(h, m) {
  return (
    "#" +
    [0, 4, 2]
      .map((k) =>
        Math.round(
          128 +
            127 *
              m *
              Math.max(
                -1,
                Math.min(1, 2 * Math.abs(((h / 60 + k) % 6) - 3) - 3),
              ),
        )
          .toString(16)
          .padStart(2, "0"),
      )
      .join("")
  );
}
export function wheelPolar(hex) {
  const c = rgb(hex);
  const radius = (Math.max(...c) - Math.min(...c)) / 254;
  return [Math.round(hue(...c) * 360) % 360, clamp(Math.round(radius * 100) / 100)];
}

// Only the two measured OKLab operators use this projection. Removing
// negative components must preserve linear luma. White clips at byte output.
function labRGB(l, m, s, project) {
  let r = 4.07674166 * l - 3.30771159 * m + 0.23096993 * s,
    g = -1.268438 * l + 2.6097574 * m - 0.3413194 * s,
    b = -0.00419609 * l - 0.70341861 * m + 1.7076147 * s;
  if (project && Math.min(r, g, b) < 0) {
    const k = -Math.min(r, g, b);
    const y = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    const scale = y > 0 && Number.isFinite(y + k) ? y / (y + k) : 0;
    r = (r + k) * scale;
    g = (g + k) * scale;
    b = (b + k) * scale;
  }
  return [r, g, b];
}
function writeLab(d, i, l, m, s, project) {
  const [r, g, b] = labRGB(l, m, s, project);
  d[i] = encode(r);
  d[i + 1] = encode(g);
  d[i + 2] = encode(b);
}
// A hue graph wraps at red. Slopes are harmonic on monotone runs and
// horizontal at extrema. Keep unequal endpoints editable for Raster graphs.
export function hueCurve(points, softness = 0) {
  const last = points.length - 1;
  const slope = (i) => (points[i + 1][1] - points[i][1]) /
    (points[i + 1][0] - points[i][0]);
  const closed = points[0][0] === 0 && points[last][0] === 100 &&
    points[0][1] === points[last][1];
  const tangents = points.map((_, i) => {
    const a = slope(i ? i - 1 : last - 1), b = slope(i === last ? 0 : i);
    if (!closed && (i === 0 || i === last)) return 0;
    return a * b > 0 ? 2 * a * b / (a + b) : 0;
  });
  function value(x) {
    if (x <= points[0][0]) return points[0][1];
    let j = 1;
    while (j < last && x > points[j][0]) j++;
    const [l, a] = points[j - 1], [r, b] = points[j];
    const t = clamp((x - l) / (r - l));
    return a + (b - a) * t * t * (3 - 2 * t) +
      (r - l) * t * (1 - t) * ((1 - t) * tangents[j - 1] - t * tangents[j]);
  }
  const table = new Float64Array(256);
  if (points.every(([, y]) => y === points[0][1]))
    return table.fill(points[0][1] * 2.55);
  // Filter in hue coordinates once per edit, never across image pixels.
  const taps = softness ? Math.max(3, Math.ceil(softness * 48)) : 0;
  let sum = 0;
  for (let i = -taps; i <= taps; i++) {
    const z = taps ? 1.5 * i / taps : 0;
    const weight = Math.exp(-0.5 * z * z);
    sum += weight;
    for (let j = 0; j < 256; j++) {
      const u = j / 255 + softness * z;
      table[j] += value(100 * (i ? u - Math.floor(u) : u)) * weight;
    }
  }
  for (let j = 0; j < 256; j++) table[j] *= 2.55 / sum;
  return table;
}
const redAxis = (() => {
  const [, a, b] = lab(1, 0, 0);
  return Math.atan2(b, a) / (2 * Math.PI);
})();
function hueLookup(table, u) {
  const pos = u * 255, i = Math.floor(pos);
  return mix(table[i], table[Math.min(255, i + 1)], pos - i) / 127.5 - 1;
}
function hueCurves(d, p) {
  const ok = p.Model === "OKLab",
    rotate = hueCurve(p.HueVsHue, p.HueSoftness),
    saturate = hueCurve(p.HueVsSaturation, p.HueSoftness),
    light = hueCurve(p.HueVsLight, p.LumaSoftness);
  const o = d.slice();
  const extra = p.Shift || p.Light || p.Saturation !== 1;
  if (!p.Amount || (!extra && [rotate, saturate, light].every(t =>
    t.every(v => Math.abs(v - 127.5) < 1e-10)))) return o;
  for (let i = 0; i < d.length; i += 4) {
    const r = linear[d[i]], g = linear[d[i+1]], b = linear[d[i+2]];
    if (r === g && g === b) continue;
    const y = .2126 * r + .7152 * g + .0722 * b;
    let u, c, L, h;
    if (ok) {
      const [l, a, z] = lab(r, g, b);
      L = l;
      h = Math.atan2(z, a) / (2 * Math.PI);
      u = (h - redAxis + 1) % 1;
      c = Math.hypot(a, z);
    } else {
      u = h = hue(r, g, b);
      c = 1 - Math.min(r, g, b) / Math.max(r, g, b);
    }
    // Near-neutral hue is ill-conditioned. The measured transitions
    // use chroma in OKLab and saturation in linear HSV respectively.
    const t = clamp(ok ? (c - .005) / .03 : (c - .02) / .10);
    const fade = t * t * (3 - 2 * t);
    if (!fade && !extra) continue;
    // Optional Raster controls operate in the same hue coordinates. A
    // small manual band edit must not switch the whole curve algorithm.
    const band = extra ? clamp(1 - Math.abs((u - p.Target / 360 + 1.5) % 1 - .5) * 360 / p.Width) : 0;
    h += band * p.Shift / 360;
    c *= mix(1, p.Saturation, band);
    h += .5 * hueLookup(rotate, u) * fade;
    c *= 1 + hueLookup(saturate, u) * fade;
    const gain = (1 + hueLookup(light, u) * fade) * (1 + p.Light * band);
    let R, G, B;
    if (ok) {
      const a = c * Math.cos(h * 2 * Math.PI), z = c * Math.sin(h * 2 * Math.PI);
      const l = (L + .39633778*a + .21580376*z)**3,
        m = (L - .10556135*a - .06385417*z)**3,
        s = (L - .08948418*a - 1.29148555*z)**3;
      [R, G, B] = labRGB(l, m, s, true);
    } else {
      const x = (h + 2) * 6;
      c = clamp(c);
      R = 1 - c * clamp(2 - Math.abs(x % 6 - 3));
      G = 1 - c * clamp(2 - Math.abs((x + 4) % 6 - 3));
      B = 1 - c * clamp(2 - Math.abs((x + 2) % 6 - 3));
      const scale = y / (.2126 * R + .7152 * G + .0722 * B);
      R *= scale;
      G *= scale;
      B *= scale;
    }
    o[i] = encode(mix(r, clamp(R * gain), p.Amount));
    o[i+1] = encode(mix(g, clamp(G * gain), p.Amount));
    o[i+2] = encode(mix(b, clamp(B * gain), p.Amount));
  }
  return o;
}
function labEdit(d, i, p, curves) {
  let r = linear[d[i]],
    g = linear[d[i + 1]],
    b = linear[d[i + 2]];
  let l = Math.cbrt(0.41222147 * r + 0.53633254 * g + 0.05144599 * b),
    m = Math.cbrt(0.2119035 * r + 0.68069955 * g + 0.10739695 * b),
    s = Math.cbrt(0.08830246 * r + 0.28171884 * g + 0.6299787 * b);
  let L = 0.21045426 * l + 0.79361779 * m - 0.00407205 * s,
    A = 1.9779985 * l - 2.4285922 * m + 0.4505937 * s,
    B = 0.025904 * l + 0.7827718 * m - 0.8086758 * s;
  let h = (Math.atan2(B, A) / (2 * Math.PI) + 1) % 1,
    j = Math.round(h * 255),
    f = clamp(
      1 - (Math.abs(((h - p.Target / 360 + 1.5) % 1) - 0.5) * 360) / p.Width,
    );
  let angle =
    (h + (p.Shift * f) / 360 + curves[0][j] / 255 - 0.5) * Math.PI * 2;
  let C = (Math.hypot(A, B) * mix(1, p.Saturation, f) * curves[1][j]) / 127.5;
  A = C * Math.cos(angle);
  B = C * Math.sin(angle);
  L *= p.Light * f + curves[2][j] / 127.5;
  l = (L + 0.39633778 * A + 0.21580376 * B) ** 3;
  m = (L - 0.10556135 * A - 0.06385417 * B) ** 3;
  s = (L - 0.08948418 * A - 1.29148555 * B) ** 3;
  writeLab(d, i, l, m, s, p.projectHue);
}
// Zone boundaries are stops relative to 18% linear grey. Normalize crossing pivots
// in evaluation only, leaving their editable values intact.
export function zoneWeights(ev, p) {
  const edges = [
    p.BlackShadow,
    p.ShadowLight,
    p.LightHighlight,
    p.HighlightSpecular,
  ];
  // An earlier boundary takes precedence. Keep the raw sliders intact.
  if (p.orderedZones) {
    for (let i = 1; i < edges.length; i++)
      edges[i] = Math.max(edges[i - 1], edges[i]);
  } else edges.sort((a, b) => a - b);
  const s = edges.map((v) => {
    let f = clamp(0.5 + (ev - v) / p.Falloff);
    return f * f * (3 - 2 * f);
  });
  return [1 - s[0], s[0] - s[1], s[1] - s[2], s[2] - s[3], s[3]];
}
export function lab(r, g, b) {
  let l = Math.cbrt(0.41222147 * r + 0.53633254 * g + 0.05144599 * b),
    m = Math.cbrt(0.2119035 * r + 0.68069955 * g + 0.10739695 * b),
    s = Math.cbrt(0.08830246 * r + 0.28171884 * g + 0.6299787 * b);
  return [
    0.21045426 * l + 0.79361779 * m - 0.00407205 * s,
    1.9779985 * l - 2.4285922 * m + 0.4505937 * s,
    0.025904 * l + 0.7827718 * m - 0.80867577 * s,
  ];
}
function gradeZones(p, co, names) {
  const tint = names
    .concat(["Tint"])
    .map((k) => {
      if (!p.polarGrade) return lab(...co[k].map((v) => linear[v]));
      const [angle, radius] = (p.orderedZones && p.Wheels?.[k]) || wheelPolar(p[k]);
      const theta = angle * rad;
      return [0.6, 0.15 * radius * Math.cos(theta), 0.15 * radius * Math.sin(theta)];
    });
  // Native Falloff describes either side of the pivot, not the full width.
  const pivots = p.polarGrade ? { ...p, Falloff: 2 * p.Falloff } : p;
  return Array.from({ length: 2049 }, (_, j) => {
    const weights = zoneWeights(Math.log2(Math.max(1e-6, j / 2048) / 0.18), pivots);
    let ev = p.Exposure,
      sat = 0,
      a = tint[5][1],
      b = tint[5][2],
      lift = tint[5][0] - 0.6,
      debug = [0, 0, 0];
    for (let k = 0; k < 5; k++) {
      const f = weights[k];
      ev += p[names[k] + "EV"] * f;
      sat += p[names[k] + "Sat"] * f;
      a += tint[k][1] * f;
      b += tint[k][2] * f;
      lift += (tint[k][0] - 0.6) * f;
      for (let z = 0; z < 3; z++)
        debug[z] +=
          f *
          [
            [40, 41, 129],
            [33, 168, 246],
            [76, 213, 144],
            [255, 171, 24],
            [255, 66, 94],
          ][k][z];
    }
    // Global saturation also scales the combined wheel chroma. The source
    // term already includes it below. Keep the old order for unmarked graphs.
    if (p.orderedZones) {
      // Exposure scales the source before tint. Regional saturation also
      // acts on the global wheel, even when its own wheel is neutral.
      const chroma = sat * p.Saturation;
      return { ev: 2 ** (ev / 3), sat: chroma, a: a * chroma, b: b * chroma, lift, debug };
    }
    if (p.saturateGrade) {
      a *= p.Saturation;
      b *= p.Saturation;
    }
    return { ev: 2 ** (ev / 3), sat: sat * p.Saturation, a, b, lift, debug };
  });
}
// Share the same control interpolation and sRGB decode table with the f64
// batch kernels. Only parameters cross here, never image-sized intermediates.
export function polarParameters(id, p) {
  if (id === 0) {
    const data = [p.Strength, ...linear];
    for (const zone of gradeZones(p, null, zoneNames))
      data.push(zone.ev, zone.sat, zone.a, zone.b);
    return data;
  }
  const tables = [hueCurve(p.HueVsHue, p.HueSoftness),
    hueCurve(p.HueVsSaturation, p.HueSoftness), hueCurve(p.HueVsLight, p.LumaSoftness)];
  const neutral = !p.Shift && !p.Light && p.Saturation === 1 &&
    tables.every(t => t.every(v => Math.abs(v - 127.5) < 1e-10));
  return [neutral ? 0 : p.Amount, +(p.Model === "OKLab"), redAxis,
    p.Shift, p.Light, p.Saturation, p.Target, p.Width, ...linear, ...tables[0], ...tables[1], ...tables[2]];
}
const zoneNames = ["Blacks", "Shadows", "Mids", "Highlights", "Specular"];
function grade(d, o, p, co, names) {
  if (!p.legacy9 && !p.Strength && !p.ShowZones) return d;
  const zones = gradeZones(p, co, names);
  for (let i = 0; i < d.length; i += 4) {
    const r = linear[d[i]],
      g = linear[d[i + 1]],
      b = linear[d[i + 2]],
      zone = zones[Math.round(2048 * (0.2126 * r + 0.7152 * g + 0.0722 * b))];
    if (p.ShowZones) {
      o.set(zone.debug, i);
      continue;
    }
    let [L, A, B] = lab(r, g, b);
    L = (L + (p.PreserveLightness ? 0 : zone.lift * p.Strength)) * zone.ev;
    if (p.orderedZones) {
      A = A * zone.ev * zone.sat + zone.a;
      B = B * zone.ev * zone.sat + zone.b;
    } else {
      A = zone.ev * (A * zone.sat + zone.a * p.Strength);
      B = zone.ev * (B * zone.sat + zone.b * p.Strength);
    }
    const l = (L + 0.39633778 * A + 0.21580376 * B) ** 3,
      m = (L - 0.10556135 * A - 0.06385417 * B) ** 3,
      s = (L - 0.08948418 * A - 1.29148555 * B) ** 3;
    writeLab(o, i, l, m, s, p.polarGrade);
  }
  return o;
}
// The inspector samples the same piecewise transfer as render.
function polarColor(hex) {
  const [L, a, b] = lab(...rgb(hex).map((x) => linear[x]));
  return [L, Math.hypot(a, b), Math.atan2(b, a)];
}
function perceptual(a, b, t, table) {
  const L = mix(a[0], b[0], t),
    C = mix(a[1], b[1], t);
  // Paired ramps through black show a hue sweep instead of inheriting
  // the adjacent stop hue. Keep the original gamut compression for v1.
  const h0 = !table && a[1] < 1e-5 ? b[2] : a[2],
    h1 = !table && b[1] < 1e-5 ? h0 : b[2];
  const h = h0 + t * Math.atan2(Math.sin(h1 - h0), Math.cos(h1 - h0));
  const ab = Math.cos(h),
    bb = Math.sin(h);
  const linearRGB = (c) => {
    const A = c * ab,
      B = c * bb,
      l = (L + 0.39633778 * A + 0.21580376 * B) ** 3,
      m = (L - 0.10556135 * A - 0.06385417 * B) ** 3,
      s = (L - 0.08948418 * A - 1.29148555 * B) ** 3;
    return [
      4.07674166 * l - 3.30771159 * m + 0.23096993 * s,
      -1.268438 * l + 2.6097574 * m - 0.3413194 * s,
      -0.00419609 * l - 0.70341861 * m + 1.7076147 * s,
    ];
  };
  const outside = (x) => x.some((v) => v < -1e-6 || v > 1.000001);
  let out = linearRGB(C);
  if (!table && outside(out)) {
    let lo = 0,
      hi = C;
    for (let i = 0; i < 14; i++) {
      const mid = (lo + hi) / 2;
      if (outside(linearRGB(mid))) hi = mid;
      else lo = mid;
    }
    out = linearRGB(lo);
  }
  return out.map((x) => encode(clamp(x)));
}
export function gradient(stops, model = "sRGB", table = false) {
  if (model === "OKLCH") {
    function point(u, i, polar, table) {
      if (i <= 0 || i === stops.length)
        return rgb(stops[i === 0 ? 0 : stops.length - 1].color);
      const a = stops[i - 1],
        b = stops[i],
        v = (u - a.at) / (b.at - a.at);
      const f =
        v < a.mid ? (0.5 * v) / a.mid : 1 - (0.5 * (1 - v)) / (1 - a.mid);
      return perceptual(
        polar[i - 1],
        polar[i],
        a.mode === "Smooth"
          ? f * f * (3 - 2 * f)
          : a.mode === "Constant"
            ? Math.round(f)
            : f,
        table,
      );
    }
    if (table) {
      const lut = new Uint8ClampedArray(256 * 3);
      const polar = stops.map((s) => polarColor(s.color));
      let i = 0;
      for (let n = 0; n < 256; n++) {
        const t = n / 255;
        while (i < stops.length && stops[i].at < t) i++;
        lut.set(point(t, i, polar, true), 3 * n);
      }
      return (t, k) => lut[3 * Math.min(255, Math.floor(clamp(t) * 256)) + k];
    }
    const polar = stops.map((s) => polarColor(s.color)),
      cache = new Map();
    return (t, k) => {
      const q = Math.round(clamp(t) * 4096);
      if (!cache.has(q)) {
        const u = q / 4096,
          i = stops.findIndex((s) => s.at >= u);
        cache.set(q, point(u, i, polar, false));
      }
      return cache.get(q)[k];
    };
  }

  const points = stops.map((s) => ({ ...s, rgb: rgb(s.color) }));
  return (t, k) => {
    const i = points.findIndex((s) => s.at >= t);
    if (i <= 0) return points[i === 0 ? 0 : points.length - 1].rgb[k];
    const a = points[i - 1],
      b = points[i],
      u = (t - a.at) / (b.at - a.at),
      q = u < a.mid ? (0.5 * u) / a.mid : 1 - (0.5 * (1 - u)) / (1 - a.mid);
    return mix(
      a.rgb[k],
      b.rgb[k],
      a.mode === "Smooth"
        ? q * q * (3 - 2 * q)
        : a.mode === "Constant"
          ? Math.round(q)
          : q,
    );
  };
}
export function tone(id, d, w, h, p, ...args) {
  if (id !== 0 || p.ShowZones || p.Strength === 1)
    return composeTone(id, d, w, h, p, ...args);
  if (!p.Strength) return d;
  const out = composeTone(id, d, w, h, { ...p, Strength: 1 }, ...args);
  // Blend against the bounded endpoint, never against negative or HDR
  // intermediates. Strength 0/1 and historical encoded blends stay literal.
  if (p.linearStrength) {
    for (let i = 0; i < out.length; i += 4)
      for (let j = i; j < i + 3; j++)
        out[j] = encode(mix(linear[d[j]], linear[out[j]], p.Strength));
  } else {
    for (let i = 0; i < out.length; i++) out[i] = mix(d[i], out[i], p.Strength);
  }
  return out;
}
// Stationary subpixel grain with a short correlation tail. These are
// statistical fits, not a reconstruction of a particular random field.
function fineSample(x, y, seed) {
  return (
    rand(x, y, seed) -
    0.5 +
    0.055 * (rand(x - 1, y, seed) + rand(x, y - 1, seed) - 1)
  );
}
function fineNoise(d, w, p) {
  if (!p.Amount) return d;
  const out = d.slice(),
    pitch = Math.max(1, p.Size),
    shared = 1 - p.Chroma * p.Chroma,
    unit = (p.Amount * 75 * Math.min(1, p.Size)) / Math.hypot(shared, p.Chroma),
    // Channel response rolls off at the ends of the available range.
    response = Float64Array.from({ length: 256 }, (_, v) => {
      const u = v / 255;
      return (4 * u * (1 - u)) ** 0.8 * (0.53 + 0.88 * u);
    });
  for (let i = 0; i < d.length; i += 4) {
    const t = lum(d, i) / 255;
    if (t < p.Floor || !d[i + 3]) continue;
    const x = Math.floor(((i / 4) % w) / pitch),
      y = Math.floor(Math.floor(i / 4 / w) / pitch);
    const zone =
      (1 - t) ** 2 * p.Shadows +
      2 * t * (1 - t) * p.Mids +
      t * t * p.Highlights;
    const common = fineSample(x, y, p.Seed) * shared;
    for (let k = 0; k < 3; k++) {
      const v = d[i + k],
        independent = fineSample(x, y, p.Seed + 1 + k) * p.Chroma;
      const gain = mix(
        response[Math.round(t * 255)],
        response[v],
        Math.min(1, 2 * p.Chroma),
      );
      out[i + k] = v + unit * zone * gain * (common + independent);
    }
  }
  return out;
}
// CAP111 statistical candidate, not the default. Filter a stationary field
// in pixel coordinates. L2 normalization separates pitch from grain energy.
// Only keep enough horizontally filtered rows for the next vertical pass.
function noiseKernel(sigma) {
  const radius = Math.ceil(2.5 * sigma);
  const kernel = Float64Array.from({ length: 2 * radius + 1 }, (_, i) =>
    Math.exp(-0.5 * ((i - radius) / sigma) ** 2),
  );
  const norm = Math.hypot(...kernel);
  for (let i = 0; i < kernel.length; i++) kernel[i] /= norm;
  return kernel;
}
function grainRows(w, sigma, seed, fast = false) {
  const kernel = noiseKernel(sigma);
  const radius = kernel.length >> 1;
  const rows = Array.from(kernel, () => new Float32Array(w));
  const pad = new Float32Array(w + 2 * radius),
    result = new Float32Array(w);
  let next = -radius;
  // Most Noise layers use Size .5. Fuse the three vertical updates
  // but preserve the intermediate Float32 stores from the general path.
  if (fast && radius === 1) {
    const [a, b, c] = kernel;
    return (y) => {
      while (next <= y + 1) {
        const row = rows[(next + 1) % 3];
        for (let x = 0; x < pad.length; x++)
          pad[x] = rand(x - 1, next, seed) - 0.5;
        for (let x = 0; x < w; x++)
          row[x] = a * pad[x] + b * pad[x + 1] + c * pad[x + 2];
        next++;
      }
      const top = rows[y % 3],
        center = rows[(y + 1) % 3],
        bottom = rows[(y + 2) % 3];
      for (let x = 0; x < w; x++)
        result[x] =
          Math.fround(Math.fround(a * top[x]) + b * center[x]) + c * bottom[x];
      return result;
    };
  }
  return (y) => {
    while (next <= y + radius) {
      const row = rows[(next + radius) % rows.length];
      for (let x = 0; x < pad.length; x++)
        pad[x] = rand(x - radius, next, seed) - 0.5;
      for (let x = 0; x < w; x++) {
        let value = 0;
        for (let k = 0; k < kernel.length; k++) value += kernel[k] * pad[x + k];
        row[x] = value;
      }
      next++;
    }
    result.fill(0);
    for (let k = 0; k < kernel.length; k++) {
      const row = rows[(y + k) % rows.length],
        weight = kernel[k];
      for (let x = 0; x < w; x++) result[x] += weight * row[x];
    }
    return result;
  };
}

// CAP114 standard. Empirical transfer on the *same* v3 grain field.
// Power-domain gain is affine in Floor. At .25 the channel envelope
// is flat. Native .26 and .30 matched in both measured bands.
const noiseLight = Float64Array.from(
  { length: 256 },
  (_, v) => (v / 255) ** 2.2,
);
const noiseBoundary = Float64Array.from(
  { length: 256 },
  (_, v) => ((v + 0.5) / 255) ** 2.2,
);
const noiseBins = Uint8Array.from({ length: 8192 }, (_, v) =>
  Math.round(255 * (v / 8192) ** (1 / 2.2)),
);
function noiseByte(x) {
  if (x <= 0) return 0;
  if (x >= 1) return 255;
  // The bin gives a lower bound, then exact half-byte cutoffs restore
  // precision in deep shadows without per-channel exponentiation.
  let v = noiseBins[(x * 8192) | 0];
  while (x >= noiseBoundary[v]) v++;
  return v;
}
// Residual fourth moments on unclipped patches are ~2 (mono) and
// ~2.6 (independent). Shape marginal tails only, without new field
// samples. Taper as the v3 filter broadens beyond the calibration size.
function noiseTables(p) {
  const taper = (0.5 / p.Size) ** 3;
  const shape = (a) => {
    const k = a * taper;
    // x = uniform, centered with unit variance. E[x^4]=9/5,
    // E[x^6]=27/7. Orthogonal cubic preserves variance after scaling.
    const scale = 1 / Math.sqrt(1 + k * k * (27 / 7 - 1.8 ** 2));
    const b = (1 - k * 1.8) * scale,
      c = 12 * k * scale;
    return [b, c];
  };
  const neutral = shape(0.07),
    independent = shape(0.24);
  const floor = Math.min(0.25, p.Floor);
  const strength = Math.sqrt(12) * 0.35 * (2 ** p.Amount - 1);
  const gain = noiseLight.map(
    (x) => strength * (floor + (1 - 4 * floor) * x * (1 - x)),
  );
  const shoulder = (x) => {
    const a = Math.min(1, x / 0.4);
    return 1 - a * a * (3 - 2 * a);
  };
  const zones = Float64Array.from({ length: 1025 }, (_, j) => {
    const t = j / 1024;
    const z =
      p.Mids +
      (p.Shadows - p.Mids) * shoulder(t) +
      (p.Highlights - p.Mids) * shoulder(1 - t);
    return Math.max(0, z) ** 0.63;
  });
  return { neutral, independent, gain, zones };
}
function noiseTransfer(d, w, p, common, colors, mono, rgb) {
  const {
    neutral: [b0, c0],
    independent: [b1, c1],
    gain,
    zones,
  } = noiseTables(p);
  const neutral = (x) => x * (b0 + c0 * x * x),
    independent = (x) => x * (b1 + c1 * x * x);
  const out = new Uint8ClampedArray(d.length);
  for (let y = 0, i = 0; i < d.length; y++) {
    const shared = common?.(y),
      red = colors[0]?.(y),
      green = colors[1]?.(y),
      blue = colors[2]?.(y);
    for (let x = 0; x < w; x++, i += 4) {
      const r = d[i],
        g = d[i + 1],
        b = d[i + 2],
        alpha = d[i + 3];
      out[i + 3] = alpha;
      if (!alpha) continue;
      const z = zones[Math.round(lum(d, i) * (1024 / 255))];
      const n = shared ? mono * neutral(shared[x]) : 0;
      out[i] = noiseByte(
        noiseLight[r] +
          gain[r] * z * (n + (rgb ? rgb * independent(red[x]) : 0)),
      );
      out[i + 1] = noiseByte(
        noiseLight[g] +
          gain[g] * z * (n + (rgb ? rgb * independent(green[x]) : 0)),
      );
      out[i + 2] = noiseByte(
        noiseLight[b] +
          gain[b] * z * (n + (rgb ? rgb * independent(blue[x]) : 0)),
      );
    }
  }
  return out;
}

const noiseSigma = (size) => 0.36 + 0.66 * (Math.sqrt(2 * size) - 1);
const noiseMono = (p) =>
  (1 - p.Chroma) * (0.6 + 0.4 * Math.exp(-6 * (p.Size - 0.5)));
// Keep pow, exp and Math.hypot in the same runtime as the JS reference.
// Only small coefficient tables cross the ABI, never image-sized noise.
export function noiseParameters(p, w, h) {
  const { neutral, independent, gain, zones } = noiseTables(p);
  return [
    w,
    h,
    p.Seed,
    noiseMono(p),
    0.67 * p.Chroma,
    ...neutral,
    ...independent,
    ...noiseLight,
    ...noiseBoundary,
    ...gain,
    ...zones,
    ...noiseKernel(noiseSigma(p.Size)),
  ];
}
function correlatedNoise(d, w, p) {
  if (!p.Amount) return d;
  // Approximate lag-1/2 at sizes 0.5, 1 and 2. Larger sizes are extrapolated.
  const sigma = noiseSigma(p.Size);
  // At full chroma the shared field has zero weight. Its independent
  // row generator has no state in common with the RGB channels.
  const common =
    p.noiseTransfer && p.Chroma === 1
      ? null
      : grainRows(w, sigma, p.Seed, p.noiseTransfer);
  const colors = p.Chroma
    ? [1, 2, 3].map((k) => grainRows(w, sigma, p.Seed + k, p.noiseTransfer))
    : [];
  const mono = noiseMono(p);
  const rgb = 0.67 * p.Chroma;
  if (p.noiseTransfer) return noiseTransfer(d, w, p, common, colors, mono, rgb);
  const out = d.slice();
  // The shared random field still has per-channel headroom on color patches.
  const strength = Math.sqrt(12) * 21 * p.Amount ** 1.36;
  const gain = Float64Array.from({ length: 256 }, (_, v) => {
    const u = v / 255;
    return strength * (4 * u * (1 - u)) ** 1.25 * (0.55 + 0.9 * u);
  });
  const shoulder = (u) => {
    const a = clamp(u / 0.42);
    return 1 - a * a * (3 - 2 * a);
  };
  for (let y = 0; y < d.length / (4 * w); y++) {
    const shared = common(y),
      channels = colors.map((sample) => sample(y));
    for (let x = 0; x < w; x++) {
      const i = 4 * (y * w + x),
        t = lum(d, i) / 255;
      if (t < p.Floor || !d[i + 3]) continue;
      const zone =
        p.Mids +
        (p.Shadows - p.Mids) * shoulder(t) +
        (p.Highlights - p.Mids) * shoulder(1 - t);
      const base = mono * shared[x];
      for (let c = 0; c < 3; c++) {
        const v = d[i + c];
        out[i + c] =
          v + gain[v] * zone * (base + (rgb ? rgb * channels[c][x] : 0));
      }
    }
  }
  return out;
}
// CAP125. Independent statistical approximation of the archived stock.
// Adjacent luma correlation ~.66 at both 256 and 512. Use the existing
// variance-normalized row filter with three correlated dye channels.
export function portraParameters(w,h,p) {
  const format =
    { "8 mm": 2.4, "16 mm": 1.6, "35 mm": 0.75, 120: 0.45 }[p.Format] ?? 1;
  const size = p.Size * format * (p.RelativeScale ? Math.min(w, h) / 512 : 1);
  const sigma = Math.max(0.3, 0.8 * size);
  // At Chroma .2 the normalized RG, GB and RB correlations on
  // non-clipping color patches were .67, .70 and .56 respectively.
  const rg = 0.67 ** (p.Chroma / 0.2),
    gb = 0.7 ** (p.Chroma / 0.2);
  const rMix = Math.sqrt(1 - rg * rg),
    bMix = Math.sqrt(1 - gb * gb);
  const curve = (t) => {
    const u = clamp(t);
    return u * u * (3 - 2 * u);
  };
  const gain = Float32Array.from({ length: 256 }, (_, v) => {
    const t = v / 255;
    const zone =
      p.Mids +
      (p.Shadows - p.Mids) * curve(1 - t / 0.25) +
      (p.Highlights - p.Mids) * curve((t - 0.45) / 0.5);
    // Raster shaping controls are neutral at the archived factory settings.
    const shape = 1 - clamp(((t - p.Peak) / p.Width) ** 2);
    const mid =
      (1 - p.Midtones + p.Midtones * shape) / (0.3 + 0.7 * 4 * t * (1 - t));
    return p.Amount * zone * mid;
  });
  return {sigma,rg,gb,rMix,bMix,gain};
}
export function portraDescriptor(w,h,p) {
  const {sigma,rg,gb,rMix,bMix,gain}=portraParameters(w,h,p);
  return [p.Seed,p.Crystals,rg,gb,rMix,bMix,p.Red,p.Green,p.Blue,Math.min(1,p.Chroma/.2)*.25+1,
    ...gain,...noiseKernel(sigma)];
}
function portraGrain(d, w, h, p) {
  const out = d.slice();
  if (!p.Amount) return out;
  const {sigma,rg,gb,rMix,bMix,gain}=portraParameters(w,h,p);
  const green = grainRows(w, sigma, p.Seed);
  const red = p.Chroma ? grainRows(w, sigma, p.Seed + 1) : null;
  const blue = p.Chroma ? grainRows(w, sigma, p.Seed + 2) : null;
  // The residual is proportional to distance from the nearest clipping
  // endpoint per channel (an Overlay-like transfer in encoded values).
  const dye = (v, n, s) =>
    v + Math.min(v, 255 - v) * s * (0.004 + 0.072 * crystal(n, p.Crystals));
  for (let y = 0, i = 0; y < h; y++) {
    const a = green(y),
      b = red?.(y),
      c = blue?.(y);
    for (let x = 0; x < w; x++, i += 4) {
      if (!d[i + 3]) continue;
      const z = gain[Math.round(lum(d, i))];
      const g = a[x] * Math.sqrt(12),
        r = (b?.[x] ?? 0) * Math.sqrt(12),
        ind = (c?.[x] ?? 0) * Math.sqrt(12);
      out[i] = dye(d[i], g * rg + r * rMix, z * p.Red);
      out[i + 1] = dye(d[i + 1], g, z * p.Green);
      out[i + 2] = dye(
        d[i + 2],
        g * gb + bMix * (0.17 * r + Math.sqrt(1 - 0.17 ** 2) * ind),
        z * p.Blue * (1 + Math.min(1, p.Chroma / 0.2) * 0.25),
      );
    }
  }
  return out;
}

// CAP124. The source alpha is independent of native Transparency. The
// explicit Raster Transparent switch remains a separate alpha fade.
export function vignetteParameters(p) {
  return [...rgb(p.Color).map(v => linear[v]), ...linear];
}
function vignette(d, w, h, p, blend) {
  const out = d.slice();
  const opacity = p.Strength * (p.Transparent ? 1 : p.Transparency);
  if (!opacity) return out;
  const colour = rgb(p.Color).map((v) => linear[v]);
  const cx = w * p.CenterX - 0.5,
    cy = h * p.CenterY - 0.5;
  const cos = Math.cos(p.Angle * rad),
    sin = Math.sin(p.Angle * rad);
  const root = Math.sqrt(p.Aspect),
    rx = root / h,
    ry = 1 / (root * h);
  const inner = p.Radius * (1 - p.Softness),
    span = p.Radius * p.Softness;
  const amplitude = (p.Dither * opacity) / 255;
  for (let y = 0, i = 0; y < h; y++) {
    const dy = y - cy;
    for (let x = 0; x < w; x++, i += 4) {
      if (!d[i + 3]) continue;
      const dx = x - cx,
        u = Math.abs(dx * cos + dy * sin) * rx,
        v = Math.abs(dy * cos - dx * sin) * ry;
      const dist =
        p.Shape === "Ellipse"
          ? Math.sqrt(u * u + v * v)
          : p.Shape === "Rectangle"
            ? Math.max(u, v)
            : p.Shape === "Diamond"
              ? u + v
              : p.Shape === "Horizontal"
                ? u
                : p.Shape === "Vertical"
                  ? v
                  : (u ** 4 + v ** 4) ** 0.25;
      const t = span ? clamp((dist - inner) / span) : +(dist >= inner);
      const a = t * t * (3 - 2 * t) * opacity;
      if (p.Transparent) {
        out[i + 3] = d[i + 3] * (1 - a);
        continue;
      }
      // Native dither is present in the flat center too. Use one small,
      // zero-mean perturbation in light space so neutrals remain neutral.
      const noise = amplitude ? (rand(x, y) - 0.5) * amplitude : 0;
      for (let k = 0; k < 3; k++) {
        const src = linear[d[i + k]],
          ink = colour[k];
        const target =
          p.Composite === "Normal"
            ? ink
            : p.Composite === "Overlay"
              ? src < 0.5
                ? 2 * src * ink
                : 1 - 2 * (1 - src) * (1 - ink)
              : blend(src * 255, ink * 255, p.Composite) / 255;
        out[i + k] = encode(mix(src, target, a) + noise);
      }
    }
  }
  return out;
}
// Normalized Monochrome v2. Tint shapes midtones while keeping both
// endpoints neutral. Keep the weighted value fractional until RGB output.
function normalizedTint(d, p) {
  const out = d.slice();
  const divisor = 255 * (p.Red + p.Green + p.Blue);
  const powers = rgb(p.Tint).map((v) => 2 - v / 255);
  for (let i = 0; i < d.length; i += 4) {
    const m = clamp(
      (p.Red * d[i] + p.Green * d[i + 1] + p.Blue * d[i + 2]) / divisor,
    );
    for (let k = 0; k < 3; k++) out[i + k] = 255 * m ** powers[k];
  }
  return out;
}
// CAP148: rotate encoded RGB around the grey axis. The luma anchor belongs
// to the input, even when a rotated channel falls outside the byte range.
function axisHue(d, p) {
  const out = d.slice();
  const angle = (p.Hue % 360) * rad;
  const cos = Math.cos(angle),
    sin = Math.sin(angle) / Math.sqrt(3);
  const scale = p.PreserveLightness ? p.Saturation : -p.Saturation;
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i],
      g = d[i + 1],
      b = d[i + 2];
    const y = 0.299 * r + 0.587 * g + 0.114 * b;
    const m = (r + g + b) / 3;
    const anchor = p.InvertColors ? 255 - y : y;
    // Uint8ClampedArray rounds and clips only after saturation and inversion.
    out[i] = anchor + scale * (m + (r - m) * cos + (g - b) * sin - y);
    out[i + 1] = anchor + scale * (m + (g - m) * cos + (b - r) * sin - y);
    out[i + 2] = anchor + scale * (m + (b - m) * cos + (r - g) * sin - y);
  }
  return out;
}
// Normalize luminance in the same power domain as the channel gains.
// Y weights are 1:2:1 here, not the Rec.601 axis used by Hue/Saturation.
function balanceLuma(d, { Red, Green, Blue, Gamma }) {
  const out = d.slice();
  const lut = Float64Array.from({ length: 256 }, (_, i) => (i / 255) ** Gamma);
  const inv = 1 / Gamma;
  for (let i = 0; i < d.length; i += 4) {
    const r = lut[d[i]], g = lut[d[i + 1]], b = lut[d[i + 2]];
    const R = r * (1 + Red), G = g * (1 + Green), B = b * (1 + Blue);
    const y = R + 2 * G + B;
    const k = y ? (r + 2 * g + b) / y : 0;
    out[i] = Math.round(255 * (R * k) ** inv);
    out[i + 1] = Math.round(255 * (G * k) ** inv);
    out[i + 2] = Math.round(255 * (B * k) ** inv);
  }
  return out;
}

// Planckian locus in xy. Use the chromaticity triplet directly: scaling it
// to unit Y changes exposure as well as the measured blue response.
export function coneWhite(kelvin) {
  const t = 1000 / Math.max(1667, kelvin);
  let x = kelvin <= 4000
    ? -0.2661239 * t ** 3 - 0.234358 * t ** 2 + 0.8776956 * t + 0.17991
    : -3.0258469 * t ** 3 + 2.1070379 * t ** 2 + 0.2226347 * t + 0.24039;
  let y = kelvin <= 2222
    ? -1.1063814 * x ** 3 - 1.3481102 * x ** 2 + 2.18555832 * x - 0.20219683
    : kelvin <= 4000
      ? -0.9549476 * x ** 3 - 1.37418593 * x ** 2 + 2.09137015 * x - 0.16748867
      : 3.081758 * x ** 3 - 5.8733867 * x ** 2 + 3.75112997 * x - 0.37001483;
  // Raster-only extension. Below the polynomial domain, interpolate
  // toward the approximate 1000 K blackbody chromaticity in reciprocal K.
  if (kelvin < 1667) {
    const f = (1000 / kelvin - t) / (1 - t);
    x = mix(x, 0.65275, f);
    y = mix(y, 0.34446, f);
  }
  const z = 1 - x - y;
  return [
    0.8951 * x + 0.2664 * y - 0.1614 * z,
    -0.7502 * x + 1.7135 * y + 0.0367 * z,
    0.0389 * x - 0.0685 * y + 1.0296 * z,
  ];
}

// Bradford × sRGB-to-XYZ and its inverse. The short-wave response
// depends on input intensity so it cannot be folded into one RGB matrix.
function temperature(d, { DarkKelvin, HighlightKelvin, Gamma, Warmth, Tint }) {
  const same = DarkKelvin === HighlightKelvin;
  const out = d.slice();
  if (same && !Warmth && !Tint) return out;
  const source = coneWhite(DarkKelvin), target = coneWhite(HighlightKelvin);
  const ratioL = target[0] / source[0], ratioM = target[1] / source[1];
  const power = (source[2] / target[2]) ** 0.0834;
  const decode = Float64Array.from({ length: 256 }, (_, i) => (i / 255) ** Gamma);
  const encode = v => 255 * clamp(v) ** (1 / Gamma);
  for(let i=0;i<d.length;i+=4){
    let r=d[i],g=d[i+1],b=d[i+2];
    if (!same) {
      const a = decode[r], u = decode[g], c = decode[b];
      const L = (0.42272529274000004*a+0.49134532439000006*u+0.02735794451000001*c)*ratioL;
      const M = (0.05569977699999999*a+0.96153405088*u+0.02318381047000001*c)*ratioM;
      const s = 0.02138264375*a+0.08764186779000001*u+0.98050813261*c;
      const S = target[2] * (s/source[2]) ** power;
      r=encode(2.5380445167859116*L-1.2932769979260201*M-0.040236884261217735*S);
      g=encode(-0.14600405760470672*L+1.116648305511828*M-0.022329026187849887*S);
      b=encode(-0.04229851036551801*L-0.07160722028483206*M+1.0227526882958309*S);
    }
    out[i]=r+70*Warmth-20*Tint;
    out[i+1]=g+48*Tint;
    out[i+2]=b-70*Warmth-20*Tint;
  }
  return out;
}

// Encoded RGB stops reconstructed from neutral ramps at measured breakpoints.
const thermalStops = {
  0: [
    [0, 0, 0, 0],
    [0.16, 0, 0, 127.5],
    [0.33, 127.5, 0, 127.5],
    [0.5, 255, 0, 0],
    [0.66, 255, 127.5, 0],
    [0.83, 255, 255, 0],
    [1, 255, 255, 255],
  ],
  1: [
    [0, 0, 0, 0],
    [0.5, 255, 0, 0],
    [0.75, 255, 127.5, 0],
    [1, 255, 255, 255],
  ],
  2: [
    [0, 255, 0, 0],
    [0.16, 255, 127.5, 0],
    [0.33, 255, 255, 0],
    [0.5, 0, 255, 0],
    [0.66, 0, 255, 255],
    [0.83, 0, 0, 255],
    [1, 127.5, 0, 127.5],
  ],
  3: [
    [0, 0, 0, 127.5],
    [0.33, 0, 127.5, 255],
    [0.66, 0, 255, 127.5],
    [1, 255, 255, 0],
  ],
  4: [
    [0, 0, 0, 0],
    [0.33, 255, 0, 0],
    [0.66, 255, 255, 0],
    [1, 255, 255, 255],
  ],
  5: [
    [0, 0, 0, 0],
    [0.25, 76.5, 0, 102],
    [0.5, 204, 0, 76.5],
    [0.75, 255, 127.5, 0],
    [1, 255, 255, 127.5],
  ],
  6: [
    [0, 68.85, 0, 84.15],
    [0.25, 33.15, 51, 127.5],
    [0.5, 0, 127.5, 127.5],
    [0.75, 76.5, 178.5, 76.5],
    [1, 229.5, 229.5, 0],
  ],
  7: [
    [0, 0, 0, 0],
    [0.2, 0, 51, 0],
    [0.4, 0, 127.5, 0],
    [0.6, 51, 204, 51],
    [0.8, 153, 255, 102],
    [1, 255, 255, 229.5],
  ],
  8: [
    [0, 6, 0, 10],
    [0.16, 228, 5, 226],
    [0.26, 17, 0, 160],
    [0.37, 5, 217, 212],
    [0.51, 7, 83, 7],
    [0.64, 229, 223, 7],
    [0.76, 132, 5, 7],
    [0.87, 212, 51, 49],
    [1, 251, 238, 238],
  ],
  9: [
    [0, 0, 0, 0],
    [1, 255, 255, 255],
  ],
};
export function thermalTable(p) {
  const stops = thermalStops[p.Gradient],
    lut = new Float64Array(768);
  for (let j = 0; j < 256; j++) {
    const phase = (j / 255) * p.Repeat + p.Phase;
    const u = p.Repeat > 1 ? phase % 1 : clamp(phase);
    let k = 1;
    while (stops[k][0] < u) k++;
    const a = stops[k - 1],
      b = stops[k];
    for (let c = 0; c < 3; c++)
      lut[3 * j + c] = mix(a[c + 1], b[c + 1], (u - a[0]) / (b[0] - a[0]));
  }
  return lut;
}
function thermal(d, w, h, p) {
  const lut = thermalTable(p);
  // Cubic with duplicated endpoint offsets, applied before the byte lookup.
  const { ShadowOffset: a, MidtoneOffset: b, HighlightOffset: c } = p;
  const out = d.slice();
  for (let i = 0; i < d.length; i += 4) {
    let x = lum(d, i) / 255;
    if (p.Range && (x < p.Low || x > p.High)) continue;
    if (p.Reverse) x = 1 - x;
    const t = x < 0.5 ? 2 * x : 2 * x - 1;
    const u = x < 0.5 ? a : b,
      v = x < 0.5 ? b : c,
      m = x < 0.5 ? b - a : c - a,
      l = x < 0.5 ? c - a : c - b;
    const z =
      x +
      u +
      (v - u) * t * t * (3 - 2 * t) +
      0.5 * t * (1 - t) * (m * (1 - t) - l * t);
    const index = 3 * Math.round(255 * clamp(z));
    let edge = 0;
    // Strongest channel derivative, perpendicular weights 1:6:1.
    if (p.Edges) {
      const left = (i / 4) % w ? -4 : 0,
        right = (i / 4 + 1) % w ? 4 : 0,
        top = i >= 4 * w ? -4 * w : 0,
        bottom = i < d.length - 4 * w ? 4 * w : 0;
      for (let j = i; j < i + 3; j++) {
        const ul = d[j + left + top],
          ur = d[j + right + top],
          dl = d[j + left + bottom],
          dr = d[j + right + bottom];
        const dx = ur + dr - ul - dl + 6 * (d[j + right] - d[j + left]),
          dy = ul + ur - dl - dr + 6 * (d[j + top] - d[j + bottom]);
        edge = Math.max(edge, dx * dx + dy * dy);
      }
      edge = 0.2 * clamp(Math.sqrt(edge) / (255 * p.EdgeRange * 4));
    }
    for (let j = 0; j < 3; j++)
      out[i + j] = mix(d[i + j], mix(lut[index + j], 255, edge), p.Strength);
  }
  return out;
}

// Contrast acts on a power-domain 1:2:1 projection. Compress over-range
// chroma toward its minimum before encoding. The pivot endpoints each
// have only one nonempty interval.
function pivotContrast(
  d,
  { Contrast, Gamma, Pivot, OutputMapping, normalizedContrast },
) {
  if (!Contrast) return d.slice();
  const o = d.slice();
  const power = 2 ** Contrast;
  // In pivot-normalized coordinates the two power branches meet at .5.
  // The lower segment simplifies exactly. Keep the old endpoint behavior.
  const exponent =
    normalizedContrast && Pivot > 0 && Pivot < 1
      ? Math.log(0.5) / Math.log(Pivot)
      : null;
  const decode = Float64Array.from(
    { length: 256 },
    (_, j) => (j / 255) ** Gamma,
  );
  for (let i = 0; i < d.length; i += 4) {
    const r = decode[d[i]],
      g = decode[d[i + 1]],
      b = decode[d[i + 2]];
    const y = (r + 2 * g + b) / 4;
    if (!y || y === 1) continue;
    const target =
      y < Pivot
        ? Pivot * (y / Pivot) ** power
        : exponent
          ? (1 - 0.5 * (2 * (1 - y ** exponent)) ** power) ** (1 / exponent)
          : 1 - (1 - Pivot) * ((1 - y) / (1 - Pivot)) ** power;
    const gain = target / y;
    const low = Math.min(r, g, b) * gain,
      high = Math.max(r, g, b) * gain;
    const chroma =
      high > 1 && high > low
        ? mix(1, (1 - low) / (high - low), OutputMapping)
        : 1;
    for (let k = i; k < i + 3; k++) {
      const v = decode[d[k]] * gain;
      o[k] =
        255 * clamp(chroma === 1 ? v : low + (v - low) * chroma) ** (1 / Gamma);
    }
  }
  return o;
}
function composeTone(id, d, w, h, p, base, assets, blend) {
  if (id === 1 && p.cyclicHue) return hueCurves(d, p);
  if (id === 5 && p.balanceLuma) return balanceLuma(d, p);
  if (id === 9 && p.coneAdaptation) return temperature(d, p);
  if (id === 12 && p.thermalMap) return thermal(d, w, h, p);
  if (id === 10 && (p.pivotContrast || p.normalizedContrast)) return pivotContrast(d, p);
  if (id === 4 && p.hueAxis) return axisHue(d, p);
  if (id === 14 && p.monoTintPower && p.Tint.toLowerCase() !== "#ffffff")
    return normalizedTint(d, p);
  if (id === 20 && p.portraGrain) return portraGrain(d, w, h, p);
  if (id === 25 && p.linearVignette) return vignette(d, w, h, p, blend);
  if (id === 76 && (p.correlatedNoise || p.noiseTransfer))
    return correlatedNoise(d, w, p);
  if (id === 76 && p.fineNoise) return fineNoise(d, w, p);

  let o = d.slice(),
    co = Object.fromEntries(
      Object.entries(p)
        .filter(([k, v]) => typeof v === "string" && v.startsWith("#"))
        .map(([k, v]) => [k, rgb(v)]),
    );
  if (id === 0 && p.Model === "Oklab") return grade(d, o, p, co, zoneNames);
  let grainSize =
    p.Size *
    (id === 20
      ? { "8 mm": 2.4, "16 mm": 1.6, "35 mm": 0.75, 120: 0.45 }[p.Format] || 1
      : 1) *
    (id === 20 && p.RelativeScale ? Math.min(w, h) / 512 : 1);
  // Independent grains smaller than a display pixel contribute in
  // proportion to their RMS area coverage, not as one full-size sample.
  const coverage =
    id === 20 && !p.legacy9 && p.RelativeScale ? Math.min(1, grainSize) : 1;
  const balanceGain = p.balanceGain
    ? [p.Red, p.Green, p.Blue].map((channel) => (1 + channel) ** (1 / p.Gamma))
    : null;
  let zoneTable;
  if (id === 0) {
    zoneTable = Array.from({ length: 256 }, (_, j) => {
      let weights = zoneNames.map((name, i) =>
        Math.exp(
          -(
            ((j / 255 -
              (i <= 2
                ? (p.Pivot * i) / 2
                : p.Pivot + ((1 - p.Pivot) * (i - 2)) / 2)) /
              p.Falloff) **
            2
          ),
        ),
      );
      let sum = weights.reduce((s, x) => s + x),
        ev = 0,
        sat = 0,
        tint = [0, 0, 0],
        debug = [0, 0, 0];
      for (let [i, name] of zoneNames.entries()) {
        let f = weights[i] / sum;
        ev += p[name + "EV"] * f;
        sat += p[name + "Sat"] * f;
        for (let k = 0; k < 3; k++) {
          tint[k] += f * co[name][k];
          debug[k] +=
            f *
            [
              [40, 41, 129],
              [33, 168, 246],
              [76, 213, 144],
              [255, 171, 24],
              [255, 66, 94],
            ][i][k];
        }
      }
      return { ev, sat, tint, debug };
    });
  }
  const curves =
    id === 1
      ? [p.HueVsHue, p.HueVsSaturation, p.HueVsLight].map(transfer)
      : null;
  const lut =
    id === 11
      ? gradient(
          p.Stops.length
            ? p.Stops
            : [p.Shadows, p.Middle, p.Highlights].map((color, i) => ({
                color,
                at: [0, p.Pivot, 1][i],
                mode: p.Mode,
                mid: 0.5,
              })),
          p.Interpolation,
          p.gradientTable,
        )
      : null;
  const heat =
    id === 12 && p.Gradient !== "Heat"
      ? gradient(
          [p.Shadows, p.Middle, p.Highlights].map((color, i) => ({
            color,
            at: i * 0.5,
            mid: 0.5,
            mode: p.Gradient,
          })),
        )
      : null;
  let cs = Math.cos(p.Angle * rad),
    sn = Math.sin(p.Angle * rad);
  for (let i = 0; i < d.length; i += 4) {
    let r = d[i],
      g = d[i + 1],
      b = d[i + 2],
      y = lum(d, i),
      t = y / 255,
      x = (i / 4) % w,
      z = (i / 4 / w) | 0;
    let shift = 0,
      sat = 0,
      val = 0,
      a = 0;
    if (p.Model === "OKLab") {
      labEdit(o, i, p, curves);
      for (let k = 0; k < 3; k++)
        o[i + k] = mix(
          d[i + k],
          o[i + k],
          p.Amount *
            (1 - p.LumaSoftness * Math.abs(2 * t - 1)) *
            (1 - p.HueSoftness * Math.abs(2 * hue(r, g, b) - 1)),
        );
      continue;
    }
    if (id === 1 || id === 4) {
      let u = hue(r, g, b),
        v = Math.max(r, g, b);
      a =
        id === 4
          ? 1
          : clamp(
              1 -
                (Math.abs(((u - p.Target / 360 + 1.5) % 1) - 0.5) * 360) /
                  p.Width,
            );
      shift = ((u + (id === 4 ? p.Hue : p.Shift * a) / 360 + 1) % 1) * 6;
      sat = clamp((1 - Math.min(r, g, b) / (v || 1)) * mix(1, p.Saturation, a));
      val = v * (id === 4 ? 1 : 1 + p.Light * a);
      if (curves) {
        let j = Math.round(u * 255);
        shift = (shift + 3 + (curves[0][j] / 255) * 6) % 6;
        sat = clamp((sat * curves[1][j]) / 127.5);
        val *= curves[2][j] / 127.5;
      }
    }
    if (id === 11 && p.gradientTable) {
      const phase = t * p.Repeat + p.Shift;
      // Four sampled wraps switch at period + .001, without shifting later bins.
      t =
        phase > 0.999 && Math.abs(phase - Math.round(phase)) < 0.001
          ? 1
          : phase - Math.floor(phase);
    } else if (id === 11)
      t = p.Shift || p.Repeat !== 1 ? (t * p.Repeat + p.Shift + 1) % 1 : t;
    if (id === 12) {
      if (p.Reverse) t = 1 - t;
      if (p.Phase || p.Repeat !== 1) t = (t * p.Repeat + p.Phase) % 1;
    }
    if (id === 25) {
      let dx = x / w - p.CenterX,
        dy = z / h - p.CenterY,
        u = Math.abs(dx * cs + dy * sn) / p.Aspect,
        v = Math.abs(dy * cs - dx * sn);
      a =
        p.Strength *
        clamp(
          ((p.Shape === "Rectangle"
            ? Math.max(u, v)
            : p.Shape === "Diamond"
              ? u + v
              : p.Shape === "Horizontal"
                ? u
                : p.Shape === "Vertical"
                  ? v
                  : p.Shape === "Superellipse"
                    ? (u ** 4 + v ** 4) ** 0.25
                    : Math.hypot(u, v)) *
            2 -
            p.Radius) /
            Math.max(0.001, p.Softness),
        );
    }
    if (id === 20 || id === 76) {
      const profile = p.GrainStock;
      let size =
        grainSize *
        (profile === "Fuji Pro 160S"
          ? 0.86
          : profile === "Agfa APX 400"
            ? 1.4
            : profile === "Agfa HDC 100"
              ? 1.12
              : 1);
      a = rand(Math.floor(x / size), Math.floor(z / size), p.Seed) - 0.5;
      if (profile && profile !== "Raster") {
        // Independently synthesized emulsions. A second grain octave avoids
        // aliasing stocks with the same pitch on small images.
        const fine = rand(x, z, p.Seed + 79) - 0.5;
        a =
          profile === "Fuji Pro 160S"
            ? a * 0.66 + fine * 0.22
            : profile === "Agfa APX 400"
              ? a * 1.14 + fine * 0.19
              : a * 0.93 + fine * 0.11;
      }
      if (p.Crystals)
        a = mix(a, Math.sign(a) * Math.sqrt(Math.abs(a) * 0.5), p.Crystals);
    }
    for (let k = 0; k < 3; k++) {
      let v = d[i + k],
        l = 1 - k,
        u = v / 255;
      switch (id) {
        case 0: {
          let tint = mix(
            mix(co.Shadows[k], co.Mids[k], t),
            mix(co.Mids[k], co.Highlights[k], t),
            t,
          );
          let zone = zoneTable[Math.round(y)];
          tint = mix(tint, zone.tint[k], p.ZoneMix);
          v = p.ShowZones
            ? zone.debug[k]
            : (y +
                (v - y) * p.Saturation * zone.sat +
                (tint + co.Tint[k] - 256) * p.Strength) *
              2 ** (p.Exposure + zone.ev);
          break;
        }
        case 1:
        case 4:
          v =
            val *
            (1 - sat * clamp(2 - Math.abs(((shift + [0, 4, 2][k]) % 6) - 3)));
          break;
        case 3:
          {
            let gain = 2 ** (p.Exposure / p.Gamma);
            v *= gain;
            if (p.halfUpExposure) v = Math.round(v);
            let peak = Math.max(r, g, b) * gain;
            if (p.ShowClipping && (peak >= 255 || Math.min(r, g, b) === 0)) {
              v = k === (peak >= 255 ? 0 : 2) ? 255 : 0;
              break;
            }
            if (peak > 255) v = mix(v, (v * 255) / peak, p.GamutMapping);
            if (p.Reinhard) v = v / (1 + (v / 255) ** p.Gamma) ** (1 / p.Gamma);
          }
          break;
        case 5:
          if (balanceGain) {
            v = Math.round(v * balanceGain[k]);
            break;
          }
          v = 255 * u ** (1 / p.Gamma);
          v +=
            128 *
            p[["Red", "Green", "Blue"][k]] *
            { All: 1, Shadows: 1 - t, Highlights: t, Mids: 4 * t * (1 - t) }[
              p.Zone
            ];
          break;
        case 6: {
          let q = "RGB"[k];
          v =
            255 * p["Offset" + q] +
            r * p[q + "R"] +
            g * p[q + "G"] +
            b * p[q + "B"];
          break;
        }
        case 7:
          {
            // Levels uses an encoded 1:2:1 projection. Keep the historical
            // Rec.709 weights for unmarked projects and other operators.
            const val = p.LumaOnly
              ? p.levelsLuma
                ? (r + 2 * g + b) / 4
                : y
              : v;
            let a =
              clamp((val - p.Black) / (p.White - p.Black || 1)) **
              (1 / p.Gamma);
            v += mix(p.OutputBlack, p.OutputWhite, p.Invert ? 1 - a : a) - val;
          }
          break;
        case 8:
          {
            const q = ["Red", "Green", "Blue"][k],
              m = p[q + "Midpoint"];
            if (p.signedGain) {
              // Apply gain before the signed power. The pivot is fixed even
              // for fractional gamma below the midpoint. Master is post-gain.
              const delta = (u - m) * p[q];
              const value = m + Math.sign(delta) * Math.abs(delta) ** (1 / p[q + "Gamma"]);
              v = 255 * clamp(value) ** (1 / p.Gamma);
              break;
            }
            if (!p.legacy10) {
              v =
                255 *
                clamp(m + (u - m) * p[q]) ** (1 / p.Gamma / p[q + "Gamma"]);
              break;
            }
            v =
              255 *
              u ** (Math.log(0.5) / Math.log(m) / p.Gamma / p[q + "Gamma"]) *
              p[q];
          }
          break;
        case 9:
          v =
            255 * u ** (1 / p.Gamma) +
            l * 110 * Math.log2(mix(p.DarkKelvin, p.HighlightKelvin, t) / 6500);
          v += l * 70 * p.Warmth + (k === 1 ? 48 : -20) * p.Tint;
          break;
        case 10:
          {
            let pivot = p.Pivot ** p.Gamma;
            let z = mix(pivot, u ** p.Gamma, 1 + p.Contrast);
            let compressed =
              z / (1 + Math.abs(z - pivot) * Math.abs(p.Contrast));
            v =
              255 * clamp(mix(z, compressed, p.OutputMapping)) ** (1 / p.Gamma);
          }
          break;
        case 11: {
          if (lut) {
            v = lut(t, k);
            break;
          }
          let low = t < p.Pivot,
            f = low ? t / p.Pivot : (t - p.Pivot) / (1 - p.Pivot);
          v = mix(
            low ? co.Shadows[k] : co.Middle[k],
            low ? co.Middle[k] : co.Highlights[k],
            p.Mode === "Smooth"
              ? f * f * (3 - 2 * f)
              : p.Mode === "Constant"
                ? Math.round(f)
                : f,
          );
          break;
        }
        case 12:
          if (p.Range && (y / 255 < p.Low || y / 255 > p.High)) break;
          if (heat) v = mix(v, heat(t, k), p.Strength);
          else
            v = mix(
              v,
              255 *
                clamp(
                  k === 0
                    ? t * 3 - 0.4
                    : k === 1
                      ? t * 3 - 1.35
                      : Math.max(1 - Math.abs(t - 0.25) * 4, t * 5 - 4),
                ),
              p.Strength,
            );
          if (p.Edges) {
            let edge =
              Math.abs(y - lum(d, x ? i - 4 : i)) +
              Math.abs(y - lum(d, z ? i - w * 4 : i));
            v += p.EdgeStrength * edge;
          }
          break;
        case 14:
          v =
            ((p.Red * r + p.Green * g + p.Blue * b) * co.Tint[k]) /
            255 /
            (p.Normalize ? p.Red + p.Green + p.Blue || 1 : 1);
          break;
        case 15:
          v = mix(
            co.Shadows[k],
            co.Highlights[k],
            p.channelInks
              ? u ** (p[["RedGamma", "GreenGamma", "BlueGamma"][k]] / p.Gamma)
              : t ** (1 / p.Gamma / p[["RedGamma", "GreenGamma", "BlueGamma"][k]]),
          );
          break;
        case 16:
        case 17:
        case 18:
        case 21:
        case 22: {
          if (stocks[p.Stock]) {
            v = filmChannel(p, y, v, k);
            break;
          }
          const input = v;
          let q =
            id === 16
              ? 30 + u * 200 + 14 * l
              : id === 17
                ? [g * 1.3, b * 0.75, r * 0.65][k]
                : id === 18
                  ? 255 * mix(u, u * u * (3 - 2 * u), 0.55) + 18 * l * t
                  : id === 21
                    ? y
                    : 36 + v * 0.73 + l * (t * 48 - 18);
          v = mix(
            v,
            mix(128, q, p.Contrast) +
              l *
                {
                  Soft: 0,
                  Warm: 20,
                  Cool: -24,
                  "Faded amber": 24 - 12 * t,
                  "Warm portrait": 12 * t,
                }[p.Stock] +
              (p.Stock === "Faded amber"
                ? 20 * (1 - u)
                : p.Stock === "Warm portrait"
                  ? 8 * Math.sin(u * Math.PI)
                  : 0),
            p.Amount,
          );
          if (p.ToneStrength !== 1 || p.ColorStrength !== 1) {
            const toneTarget =
              id === 16
                ? 30 + t * 200
                : id === 17
                  ? g * 1.3 * 0.2126 + b * 0.75 * 0.7152 + r * 0.65 * 0.0722
                  : id === 18
                    ? 255 * mix(t, t * t * (3 - 2 * t), 0.55)
                    : id === 21
                      ? y
                      : 36 + y * 0.73;
            const delta = p.Amount * (mix(128, toneTarget, p.Contrast) - y);
            v =
              input +
              delta * p.ToneStrength +
              (v - input - delta) * p.ColorStrength;
          }
          break;
        }
        case 20:
        case 76:
          if (t < p.Floor) break;
          v +=
            p.Amount *
            coverage *
            135 *
            (t < 0.5
              ? mix(p.Shadows, p.Mids, t * 2)
              : mix(p.Mids, p.Highlights, t * 2 - 1)) *
            mix(
              a,
              crystal(
                rand(
                  Math.floor(x / grainSize),
                  Math.floor(z / grainSize),
                  p.Seed + 1 + k,
                ) - 0.5,
                p.Crystals,
              ),
              p.Chroma,
            ) *
            (id === 20
              ? p[["Red", "Green", "Blue"][k]] *
                mix(1, clamp(1 - ((t - p.Peak) / p.Width) ** 2), p.Midtones)
              : 1);
          break;
        case 25:
          {
            const opacity = p.Transparent ? 1 : p.Transparency;
            o[i + 3] = d[i + 3] * (1 - a * opacity);
            v =
              mix(v, blend(v, co.Color[k], p.Composite), a * (1 - opacity)) +
              (rand(x, z, 0) - 0.5) * p.Dither * 6 * a;
          }
          break;
        case 38: {
          if (!p[["Red", "Green", "Blue"][k]]) break;
          let phase =
            ((x * cs + z * sn) * 6.283185307179586 * p.Frequency) /
              Math.min(w, h) +
            p.Phase * rad +
            u * p.Sensitivity * 3;
          let s = Math.sin(phase);
          let wave =
            p.Wave === "Square"
              ? Math.sign(s)
              : p.Wave === "Triangle"
                ? (Math.asin(s) * 2) / Math.PI
                : p.Wave === "Saw"
                  ? 2 *
                      (phase / (2 * Math.PI) -
                        Math.floor(phase / (2 * Math.PI))) -
                    1
                  : s;
          v = mix(v, 127.5 * (1 + wave), p.Amplitude);
          break;
        }
        case 41:
          if (
            (Math.abs(
              p.Mode === "Circle"
                ? Math.hypot(x - w * p.CenterX, z - h * p.CenterY)
                : x * cs + z * sn,
            ) +
              p.Offset * p.Pitch) %
              p.Pitch <
            p.Width * p.Pitch
          )
            v = co.Color[k];
          break;
        default:
          throw Error("Unknown tone");
      }
      o[i + k] =
        id === 1
          ? mix(
              d[i + k],
              v,
              p.Amount *
                (1 - p.LumaSoftness * Math.abs(2 * t - 1)) *
                (1 - p.HueSoftness * Math.abs(2 * hue(r, g, b) - 1)),
            )
          : v;
    }
    if (id === 5 && p.KeepLuma) {
      const delta = y - lum(o, i);
      for (let k = 0; k < 3; k++) o[i + k] += delta;
    }
    if (id === 4) {
      let delta = p.PreserveLightness ? y - lum(o, i) : 0;
      for (let k = 0; k < 3; k++)
        o[i + k] = p.InvertColors ? 255 - o[i + k] - delta : o[i + k] + delta;
    }
  }
  return o;
}
