import { core, rgb, lum, clamp, rad } from "./core.js";
import { tone, mix } from "./tone.js";
import { spatial, print, sort } from "./spatial.js";
import { bitmap, draw } from "./draw.js";
import { blur } from "./blur.js";
import { validate } from "./graph.js";
function run(l, d, w, h, base) {
  let id = l.id,
    args = [id, d, w, h, l.params, base];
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
function blend(a, b, mode) {
  switch (mode) {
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
    case "Soft light":
      return a + ((2 * b) / 255 - 1) * a * (1 - a / 255);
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
    t = masks[0].operation === "Add" ? 0 : 1;
  for (let m of masks) {
    let X = x - m.x,
      Y = y - m.y,
      r = m.feather || 0.000001,
      a = 0;
    if (m.type === "Shape")
      a = clamp((m.size - Math.hypot(X / m.aspect, Y)) / r + 0.5);
    if (m.type === "Gradient")
      a = clamp(
        (X * Math.cos(m.angle * rad) + Y * Math.sin(m.angle * rad)) / r + 0.5,
      );
    if (m.type === "Range") {
      let v = lum(d, i) / 255;
      a = clamp(Math.min(v - m.low, m.high - v) / r + 0.5);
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
  return t;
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
export function render(src, g, show = null) {
  validate(g);
  let { width: w, height: h, data: base } = crop(src, g.crop),
    maskPreview;
  function compose(list, d, path = "") {
    for (let [j, l] of list.entries()) {
      let ref = path + j;
      if (ref === show) {
        maskPreview = d.slice();
        for (let i = 0; i < d.length; i += 4) {
          let v = 255 * coverage(l.masks, d, i, w, h);
          maskPreview[i] = maskPreview[i + 1] = maskPreview[i + 2] = v;
          maskPreview[i + 3] = 255;
        }
      }
      if (!l.enabled || l.opacity === 0 || l.id === 37) continue;
      let top = l.layers
        ? compose(l.layers, d, ref + ".")
        : run(l, d, w, h, base);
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
        for (let k = 0; k < 3; k++) {
          let x = d[i + k],
            y = top[i + k],
            v = mix(y, blend(x, y, l.blend), a / 255);
          out[i + k] =
            alpha === 0 ? mix(x, v, f) : ((1 - f) * a * x + f * b * v) / alpha;
        }
      }
      d = out;
    }
    return d;
  }
  let result = compose(g.layers, base);
  return { width: w, height: h, data: maskPreview || result };
}
