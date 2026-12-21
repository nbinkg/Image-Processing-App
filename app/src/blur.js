import { clamp, rad, rgb, lum } from "./core.js";
import { mix } from "./tone.js";
import { surface } from "./spatial.js";
// Three sliding boxes in each axis. Retain premultiplied precision between passes.
export function gaussian(d, w, h, r) {
  if (!r) return d;
  let a = Float32Array.from(d),
    b = new Float32Array(d.length);
  for (let i = 0; i < d.length; i += 4)
    for (let k = 0; k < 3; k++) a[i + k] *= a[i + 3] / 255;
  for (let pass = 0; pass < 3; pass++) {
    let n = Math.floor(r),
      f = r - n;
    for (let vertical of [false, true]) {
      let count = vertical ? w : h,
        len = vertical ? h : w,
        stride = vertical ? w * 4 : 4;
      for (let line = 0; line < count; line++)
        for (let k = 0; k < 4; k++) {
          let start = (vertical ? line : line * w) * 4 + k,
            sum = 0;
          for (let j = -n; j <= n; j++)
            sum += a[start + clamp(j, len - 1) * stride];
          for (let j = 0, i = start; j < len; j++, i += stride) {
            let tail = a[start + clamp(j + n + 1, len - 1) * stride];
            b[i] =
              (sum +
                f * (tail + a[start + clamp(j - n - 1, len - 1) * stride])) /
              (2 * r + 1);
            sum += tail - a[start + clamp(j - n, len - 1) * stride];
          }
        }
      [a, b] = [b, a];
    }
  }
  let o = d.slice();
  for (let i = 0; i < d.length; i += 4) {
    o[i + 3] = a[i + 3];
    for (let k = 0; k < 3; k++)
      o[i + k] = o[i + 3] ? (a[i + k] * 255) / a[i + 3] : 0;
  }
  return o;
}
export function blur(id, d, w, h, p) {
  let o = d.slice(),
    cx = w * (p.CenterX ?? 0.5),
    cy = h * (p.CenterY ?? 0.5),
    tint = rgb(p.Color || p.Tint || "#ffffff");
  if ([19, 24, 65, 66, 71, 72].includes(id)) {
    let src = d;
    if (id === 19 || id === 24) {
      src = d.slice();
      for (let i = 0; i < d.length; i += 4) {
        let t =
          (clamp((lum(d, i) - p.Threshold) / Math.max(1, 255 - p.Threshold)) *
            d[i + 3]) /
          255;
        for (let k = 0; k < 3; k++)
          src[i + k] = (id === 19 ? 255 : d[i + k]) * t;
        src[i + 3] = 255;
      }
    }
    let b = gaussian(src, w, h, id === 66 ? p.Strength : p.Radius);
    if (id === 72) return b;
    for (let i = 0; i < d.length; i += 4) {
      let x = (i / 4) % w,
        y = (i / 4 / w) | 0,
        f =
          id === 65
            ? surface(p.Map, x, y, p.Scale, p.Seed, lum(d, i) / 255) *
              p.Strength
            : id === 66
              ? clamp(
                  (Math.hypot((x - cx) / p.Aspect, y - cy) / Math.min(w, h) -
                    p.Radius) /
                    Math.max(0.001, p.Feather),
                )
              : -p.Strength;
      for (let k = 0; k < 3; k++)
        o[i + k] =
          id === 19 || id === 24
            ? d[i + k] +
              ((1 - d[i + k] / 255) * b[i + k] * p.Intensity * tint[k]) / 255
            : mix(d[i + k], b[i + k], f);
    }
    return o;
  }
  const a = p.Angle * rad,
    at = (x, y) =>
      4 * (clamp(Math.round(y), h - 1) * w + clamp(Math.round(x), w - 1));
  const steps = id === 23 ? p.Rays * 8 : id === 64 ? p.Copies : 17;
  const offsets = Array.from({ length: steps }, (_, j) => {
    let phi =
      id === 23
        ? a + (Math.floor(j / 8) * Math.PI * 2) / p.Rays
        : id === 67
          ? (j * 6.283) / steps
          : a;
    let n =
      id === 23
        ? ((j % 8) + 1) / 8
        : id === 64
          ? j + 1
          : id === 67
            ? 1
            : j / (steps - 1) - 0.5;
    return [
      Math.cos(phi) * n * (p.Length ?? 1),
      Math.sin(phi) * n * (p.Length ?? 1),
      Math.cos(n * a),
      Math.sin(n * a),
    ];
  });
  for (let y = 0, i = 0; y < h; y++)
    for (let x = 0; x < w; x++, i += 4) {
      let X = x - cx,
        Y = y - cy,
        len = Math.hypot(X, Y) / Math.min(w, h),
        s = id === 67 ? p.Strength * clamp((len - p.Radius) * 3) : 1;
      let rr = 0,
        gg = 0,
        bb = 0,
        aa = 0;
      for (let j = 0; j < steps; j++) {
        let [u, v, c, l] = offsets[j],
          z =
            id === 69
              ? at(cx + X * c - Y * l, cy + X * l + Y * c)
              : id === 70
                ? at(
                    x - (X * j * p.Strength) / steps,
                    y - (Y * j * p.Strength) / steps,
                  )
                : at(x - u * s, y - v * s);
        let alpha = d[z + 3] / 255;
        if (id === 64 || id === 23) {
          let f =
            clamp((lum(d, z) - p.Threshold) / Math.max(1, 255 - p.Threshold)) *
            alpha *
            (id === 64
              ? p.Decay ** (j + 1)
              : (p.Intensity * (1 - (j % 8) / 8)) / 8);
          for (let k = 0; k < 3; k++) {
            let t = (d[z + k] * tint[k]) / 255,
              b = o[i + k];
            o[i + k] =
              p.Mode === "Mix"
                ? mix(b, t, f)
                : p.Mode === "Lighten"
                  ? Math.max(b, t * f)
                  : b + (1 - b / 255) * t * f;
          }
          if (id === 64) o[i + 3] = Math.max(o[i + 3], 255 * f);
        } else {
          aa += alpha;
          rr += d[z] * alpha;
          gg += d[z + 1] * alpha;
          bb += d[z + 2] * alpha;
        }
      }
      if (id !== 64 && id !== 23) {
        o[i] = rr / aa;
        o[i + 1] = gg / aa;
        o[i + 2] = bb / aa;
        o[i + 3] = (255 * aa) / steps;
      }
    }
  return o;
}
