import { clamp, rad, rgb, lum } from "./core.js";
import { mix } from "./tone.js";
import { sampler } from "./spatial.js";
// Three sliding boxes in each axis. Retain premultiplied precision between passes.
export function gaussian(d, w, h, rx, ry = rx) {
  if (!rx && !ry) return d;
  let a = Float32Array.from(d),
    b = new Float32Array(d.length);
  for (let i = 0; i < d.length; i += 4)
    for (let k = 0; k < 3; k++) a[i + k] *= a[i + 3] / 255;
  for (let pass = 0; pass < 3; pass++) {
    for (let vertical of [false, true]) {
      const r = vertical ? ry : rx,
        n = Math.floor(r),
        f = r - n;
      if (!r) continue;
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
export function blur(id, d, w, h, p, base, assets, blend) {
  const map = id === 65 ? sampler(w, h, p, assets) : null;
  let o = d.slice(),
    cx = w * (p.CenterX ?? 0.5),
    cy = h * (p.CenterY ?? 0.5),
    tint = rgb(p.Color || p.Tint || "#ffffff");
  const bright = (y) =>
    clamp(
      (y - p.Threshold + p.Knee * 100) /
        Math.max(1, 255 - p.Threshold + p.Knee * 100),
    );
  if ([19, 24, 65, 66, 71, 72].includes(id)) {
    let src = d;
    if (id === 19 || id === 24) {
      src = d.slice();
      for (let i = 0; i < d.length; i += 4) {
        let t = (bright(lum(d, i)) * p.Boost * d[i + 3]) / 255;
        for (let k = 0; k < 3; k++)
          src[i + k] = (id === 19 ? 255 : d[i + k]) * t;
        src[i + 3] = 255;
      }
    }
    const rx = id === 66 ? p.Strength : p.Radius,
      axis = id === 72 ? 2 ** (p.Aspect / 2) : 1;
    let b = gaussian(src, w, h, rx * axis, rx / axis);
    if (id === 71) {
      const broad = p.Ringing ? gaussian(src, w, h, rx * 2) : b;
      for (let i = 0; i < d.length; i += 4) {
        const detail = Math.abs(lum(d, i) - lum(b, i)) / 255;
        const gain =
          clamp(1 - (1 - p.Threshold) / (detail + 0.00001)) * p.Strength;
        for (let k = i; k < i + 3; k++)
          o[k] = d[k] + gain * (d[k] - b[k] + p.Ringing * (b[k] - broad[k]));
      }
      return o;
    }
    if (p.GlobalDiffusion) {
      let glow = gaussian(src, w, h, p.GlobalDiffusion);
      for (let i = 0; i < b.length; i++) b[i] = mix(b[i], glow[i], 0.5);
    }
    if (id === 72) {
      if (!p.BlurOpacity) return d;
      if (p.BlurOpacity === 1 && p.InternalBlend === "Normal") return b;
      if (b === d) b = d.slice();
      for (let i = 0; i < b.length; i += 4) {
        const f = p.BlurOpacity,
          alpha = mix(d[i + 3], b[i + 3], f);
        for (let k = 0; k < 3; k++)
          b[i + k] = alpha
            ? mix(
                d[i + k] * d[i + 3],
                mix(
                  b[i + k],
                  blend(d[i + k], b[i + k], p.InternalBlend),
                  d[i + 3] / 255,
                ) * b[i + 3],
                f,
              ) / alpha
            : 0;
        b[i + 3] = alpha;
      }
      return b;
    }
    for (let i = 0; i < d.length; i += 4) {
      let x = (i / 4) % w,
        y = (i / 4 / w) | 0,
        u =
          ((x - cx) * Math.cos(p.Rotation * rad) +
            (y - cy) * Math.sin(p.Rotation * rad)) /
          p.Aspect,
        v =
          (y - cy) * Math.cos(p.Rotation * rad) -
          (x - cx) * Math.sin(p.Rotation * rad),
        f =
          id === 65
            ? map(x, y, lum(d, i) / 255) * p.Strength
            : id === 66
              ? clamp(
                  ((p.Focus === "Band"
                    ? Math.abs(v)
                    : p.Focus === "Rectangle"
                      ? Math.max(Math.abs(u), Math.abs(v))
                      : Math.hypot(u, v)) /
                    Math.min(w, h) -
                    p.Radius) /
                    Math.max(0.001, p.Feather),
                )
              : -p.Strength;
      for (let k = 0; k < 3; k++) {
        let q = i + k;
        if (id === 19 || id === 24) {
          let a = d[q] * p.BackgroundGain,
            glow =
              ((b[q] * p.Intensity * tint[k]) / 255) *
              (1 + p.Spread * (1 - b[q] / 255)) *
              (1 - ((p.Compensation || 0) * d[q]) / 255);
          o[q] =
            p.Composite === "Add"
              ? a + glow
              : p.Composite === "Lighten"
                ? Math.max(a, glow)
                : a + (1 - a / 255) * glow;
        } else
          o[q] = mix(
            d[q],
            b[q] * (1 + (p.HighlightBoost || 0) * (b[q] / 255) ** 2),
            f,
          );
      }
    }
    return o;
  }
  const a = p.Angle * rad,
    at = (x, y) =>
      4 * (clamp(Math.round(y), h - 1) * w + clamp(Math.round(x), w - 1));
  const end = p.EndTint && rgb(p.EndTint);
  const steps =
    id === 23
      ? p.Rays * p.SampleDensity
      : id === 64
        ? p.Copies
        : id === 70
          ? p.Samples
          : 17;
  const offsets = Array.from({ length: steps }, (_, j) => {
    let phi =
      id === 23
        ? a + (Math.floor(j / p.SampleDensity) * Math.PI * 2) / p.Rays
        : id === 67
          ? (j * 6.283) / steps
          : a;
    let n =
      id === 23
        ? (((j % p.SampleDensity) + 1) / p.SampleDensity) *
          (Math.floor(j / p.SampleDensity) % 2 ? p.AlternateLength : 1)
        : id === 64
          ? j + 1
          : id === 67
            ? 1
            : j / Math.max(1, steps - 1) -
              (id === 68 && !p.BothDirections ? 0 : 0.5);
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
        s = id === 67 ? p.Strength * clamp((len - p.Radius) * p.Falloff) : 1;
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
            bright(lum(d, z)) *
            alpha *
            (id === 64
              ? p.Intensity * p.Decay ** (j + 1)
              : (p.Intensity *
                  (1 - (j % p.SampleDensity) / p.SampleDensity) ** p.Falloff) /
                p.SampleDensity);
          for (let k = 0; k < 3; k++) {
            let t =
                (d[z + k] *
                  (end
                    ? mix(
                        tint[k],
                        end[k],
                        clamp(
                          (j % p.SampleDensity) / p.SampleDensity +
                            p.GradientShift,
                        ),
                      )
                    : tint[k])) /
                255,
              b = o[i + k] * (id === 64 && !j ? p.SourceDim : 1);
            o[i + k] =
              p.Mode === "Mix"
                ? mix(b, t, f)
                : p.Mode === "Lighten"
                  ? Math.max(b, t * f)
                  : b + (1 - b / 255) * t * f;
          }
          if (id === 64) o[i + 3] = Math.max(o[i + 3], 255 * f);
        } else {
          if (id === 68 && !p.Box)
            alpha *= p.BothDirections
              ? ((9 - Math.abs(j - 8)) * 17) / 81
              : (2 * (steps - j)) / (steps + 1);
          if (id === 70 && !p.Box) alpha *= (2 * (steps - j)) / (steps + 1);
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
        if (id === 68) {
          let f = p.BlurOpacity;
          if (p.EnableMask) {
            const dx = x - w * p.MaskX,
              dy = y - h * p.MaskY,
              t = p.MaskRotation * rad;
            let r =
              Math.hypot(
                (dx * Math.cos(t) + dy * Math.sin(t)) / (1 + p.MaskStretch),
                dy * Math.cos(t) - dx * Math.sin(t),
              ) /
              (Math.min(w, h) * p.MaskRadius);
            const m = clamp(1 - r) ** p.MaskFalloff,
              weight = p.InvertMask ? 1 - m : m;
            if (p.DebugMask) {
              o.fill(255 * weight, i, i + 3);
              o[i + 3] = 255;
              continue;
            }
            f *= weight;
          }
          let a = d[i + 3],
            b = o[i + 3],
            alpha = mix(a, b, f);
          for (let k = 0; k < 3; k++) {
            let top = mix(
              o[i + k],
              blend(d[i + k], o[i + k], p.InternalBlend),
              a / 255,
            );
            o[i + k] = alpha ? mix(a * d[i + k], b * top, f) / alpha : 0;
          }
          o[i + 3] = alpha;
        }
      }
    }
  return o;
}
