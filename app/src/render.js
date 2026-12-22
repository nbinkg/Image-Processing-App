import { core, rgb, lum, clamp, rad } from "./core.js";
import { tone, mix, hue } from "./tone.js";
import { spatial, print, sort } from "./spatial.js";
import { bitmap, draw } from "./draw.js";
import { blur } from "./blur.js";
import { validate } from "./graph.js";
function visibleData(d) {
  // Normalize invisible samples before non-local reads, never on bypass.
  {
    let copy = false;
    for (let i = 0; i < d.length; i += 4)
      if (!d[i + 3] && (d[i] || d[i + 1] || d[i + 2])) {
        if (!copy) {
          d = d.slice();
          copy = true;
        }
        d[i] = d[i + 1] = d[i + 2] = 0;
      }
  }
  return d;
}
function run(l, d, w, h, base, assets) {
  let id = l.id,
    args = [id, d, w, h, l.params, base, assets, blend];
  if ([2, 13, 35, 60].includes(id)) return core(...args);
  if ([19, 23, 24, 64, 65, 66, 67, 68, 69, 70, 71, 72].includes(id))
    return blur(...args);
  if ([29, 43, 73, 74].includes(id)) return draw(...args);
  if ([26, 27, 30].includes(id)) return bitmap(...args);
  if (id === 34) return sort(d, w, h, l.params);
  if (id === 37) return d;
  if ([55, 56, 57, 58, 61, 62, 75].includes(id)) return print(...args);
  if (id <= 25 || [38, 41, 76].includes(id)) return tone(...args);
  return spatial(...args);
}
export function blend(a, b, mode) {
  switch (mode) {
    case "Hard Mix":
      return a + b >= 255 ? 255 : 0;
    case "Hard Light":
      return b < 128
        ? (2 * a * b) / 255
        : 255 - (2 * (255 - a) * (255 - b)) / 255;
    case "Color Dodge":
      return a === 0
        ? 0
        : b === 255
          ? 255
          : Math.min(255, (a * 255) / (255 - b));
    case "Color Burn":
      return a === 255
        ? 255
        : b === 0
          ? 0
          : 255 - Math.min(255, ((255 - a) * 255) / b);
    case "Exclusion":
      return a + b - (2 * a * b) / 255;
    case "Subtract":
      return Math.max(0, a - b);
    case "Multiply":
      return (a * b) / 255;
    case "Screen":
      return 255 - ((255 - a) * (255 - b)) / 255;
    case "Lighten":
      return Math.max(a, b);
    case "Darken":
      return Math.min(a, b);
    case "Difference":
      return Math.abs(a - b);
    case "Overlay":
      return a < 128
        ? (2 * a * b) / 255
        : 255 - (2 * (255 - a) * (255 - b)) / 255;
    case "Soft light": {
      const x = a / 255;
      const d = x <= 0.25 ? ((16 * x - 12) * x + 4) * x : Math.sqrt(x);
      return a + (2 * b - 255) * (b < 128 ? x * (1 - x) : d - x);
    }
    case "Add":
      return Math.min(255, a + b);
    default:
      return b;
  }
}
export function coverage(masks, d, i, w, h) {
  if (!masks.length) return 1;
  let x = (((i / 4) % w) + 0.5) / w,
    y = (((i / 4 / w) | 0) + 0.5) / h,
    t = null;
  for (let m of masks) {
    if (m.enabled === false) continue;
    if (t === null) t = m.operation === "Add" ? 0 : 1;
    let X = x - m.x,
      Y = y - m.y,
      r = m.feather || 0.000001,
      a = 0;
    const c = Math.cos(m.angle * rad),
      s = Math.sin(m.angle * rad),
      u = (X * c + Y * s) / m.aspect,
      v = Y * c - X * s;
    if (m.type === "Shape") {
      let dist = Math.hypot(u, v);
      if (m.shape === "Rectangle") dist = Math.max(Math.abs(u), Math.abs(v));
      if (m.shape === "Diamond") dist = Math.abs(u) + Math.abs(v);
      if (m.shape === "Triangle") dist = Math.max(v, 2 * Math.abs(u) - v);
      if (m.shape === "Hexagon" || m.shape === "Octagon") {
        let q = Math.PI / (m.shape === "Hexagon" ? 6 : 8);
        dist *=
          Math.cos(((Math.atan2(v, u) + Math.PI * 4) % (2 * q)) - q) /
          Math.cos(q);
      }
      a = clamp((m.size - dist) / r + 0.5);
    }
    if (m.type === "Gradient")
      a = clamp(m.ramp === "Reflected" ? 1 - Math.abs(u) / r : u / r + 0.5);
    if (m.type === "Gradient" && m.curve === "Smooth") a = a * a * (3 - 2 * a);
    if (m.type === "Range") {
      let R = d[i],
        G = d[i + 1],
        B = d[i + 2],
        max = Math.max(R, G, B);
      let z =
        m.channel === "Hue"
          ? hue(R, G, B)
          : m.channel === "Saturation"
            ? (max - Math.min(R, G, B)) / (max || 1)
            : lum(d, i) / 255;
      let diff =
        m.channel === "Hue" && m.low > m.high
          ? Math.max(z - m.low, m.high - z)
          : Math.min(z - m.low, m.high - z);
      a = m.feather === 0 ? Number(diff >= 0) : clamp(diff / r + 0.5);
    }
    if (m.type === "Color") {
      let c = rgb(m.color);
      a = clamp(
        (m.size -
          Math.hypot(d[i] - c[0], d[i + 1] - c[1], d[i + 2] - c[2]) / 442) /
          r +
          0.5,
      );
    }
    a = (m.invert ? 1 - a : a) * m.opacity;
    t =
      m.operation === "Add"
        ? Math.max(t, a)
        : m.operation === "Subtract"
          ? t * (1 - a)
          : t * a;
  }
  return t ?? 1;
}
export function crop(src, rect) {
  let [l, t, r, b] = rect,
    x = Math.min(src.width - 1, Math.round(src.width * l)),
    y = Math.min(src.height - 1, Math.round(src.height * t)),
    width = Math.min(src.width - x, Math.max(1, Math.round(r * src.width))),
    height = Math.min(src.height - y, Math.max(1, Math.round(b * src.height)));
  let data = new Uint8ClampedArray(width * height * 4);
  for (let j = 0; j < height; j++) {
    let i = ((y + j) * src.width + x) * 4;
    data.set(src.data.subarray(i, i + width * 4), j * width * 4);
  }
  return { width, height, data };
}
export function render(src, g, show = null, assets = {}, debug = null) {
  validate(g);
  assets = Object.fromEntries(
    Object.entries(assets).map(([key, a]) => [
      key,
      { ...a, data: visibleData(a.data) },
    ]),
  );
  let { width: w, height: h, data: base } = crop(src, g.crop),
    maskPreview;
  function compose(list, d, path = "") {
    for (let [j, l] of list.entries()) {
      let ref = path + j;
      if (ref === show || ref === show?.path) {
        maskPreview = d.slice();
        const masks =
          show?.index != null
            ? [{ ...l.masks[show.index], operation: "Add", enabled: true }]
            : l.masks;
        for (let i = 0; i < d.length; i += 4) {
          let v = 255 * coverage(masks, d, i, w, h);
          maskPreview[i] = maskPreview[i + 1] = maskPreview[i + 2] = v;
          maskPreview[i + 3] = 255;
        }
      }
      if (!l.enabled || l.opacity === 0 || l.id === 37) continue;
      let active = l;
      if (
        !l.layers &&
        ((debug?.uid === l.uid && debug) ||
          l.params.DebugMask ||
          l.params.ShowZones ||
          l.params.ShowClipping)
      ) {
        const params = { ...l.params };
        for (const key of ["DebugMask", "ShowZones", "ShowClipping"])
          if (key in params) params[key] = false;
        if (debug && debug.uid === l.uid) params[debug.key] = true;
        active = { ...l, params };
      }
      let top = l.layers
        ? compose(l.layers, d, ref + ".")
        : run(active, visibleData(d), w, h, visibleData(base), assets);
      if (l.opacity === 1 && l.blend === "Normal" && !l.masks.length) {
        d = top;
        continue;
      }
      let out = d.slice();
      for (let i = 0; i < d.length; i += 4) {
        let f = l.opacity * coverage(l.masks, d, i, w, h);
        if (!f) continue;
        let a = d[i + 3],
          b = top[i + 3],
          alpha = mix(a, b, f);
        out[i + 3] = alpha;
        const luminosity = l.blend === "Luminosity";
        let L = 0,
          target = 0,
          scale = 1;
        if (luminosity) {
          const Y = (v) => 0.3 * v[i] + 0.59 * v[i + 1] + 0.11 * v[i + 2];
          L = Y(d);
          target = Y(top);
          const lo = Math.min(d[i], d[i + 1], d[i + 2]) - L,
            hi = Math.max(d[i], d[i + 1], d[i + 2]) - L;
          if (target + lo < 0) scale = -target / lo;
          if (target + hi > 255) scale = (255 - target) / hi;
        }
        for (let k = 0; k < 3; k++) {
          let x = d[i + k],
            y = top[i + k],
            v = mix(
              y,
              l.blend === "Luminosity"
                ? target + (x - L) * scale
                : blend(x, y, l.blend),
              a / 255,
            );
          out[i + k] =
            alpha === 0 ? mix(x, v, f) : ((1 - f) * a * x + f * b * v) / alpha;
        }
      }
      d = out;
    }
    return d;
  }
  let result = compose(g.layers, base);
  if (maskPreview && show?.path) {
    let overlay = result.slice();
    for (let i = 0; i < overlay.length; i += 4) {
      let a = (maskPreview[i] / 255) * 0.58;
      for (let k = 0; k < 3; k++)
        overlay[i + k] = mix(result[i + k], k === 0 ? 255 : 28, a);
      overlay[i + 3] = mix(result[i + 3], 255, a);
    }
    return { width: w, height: h, data: overlay };
  }
  return { width: w, height: h, data: maskPreview || result };
}
