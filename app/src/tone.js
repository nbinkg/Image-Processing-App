import { clamp, lum, rgb, rad, rand } from "./core.js";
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
export function tone(id, d, w, h, p) {
  let o = d.slice(),
    co = Object.fromEntries(
      Object.entries(p)
        .filter(([k, v]) => typeof v === "string" && v.startsWith("#"))
        .map(([k, v]) => [k, rgb(v)]),
    );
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
    }
    if (id === 11) t = p.Shift ? (t + p.Shift + 1) % 1 : t;
    if (id === 12) {
      if (p.Reverse) t = 1 - t;
      if (p.Phase) t = (t + p.Phase) % 1;
    }
    if (id === 25)
      a =
        p.Strength *
        clamp(
          (Math.hypot(x / w - p.CenterX, z / h - p.CenterY) * 2 - p.Radius) /
            Math.max(0.001, p.Softness),
        );
    if (id === 20 || id === 76)
      a = rand(Math.floor(x / p.Size), Math.floor(z / p.Size), p.Seed) - 0.5;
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
          v =
            (y + (v - y) * p.Saturation + (tint - 128) * p.Strength) *
            2 ** p.Exposure;
          break;
        }
        case 1:
        case 4:
          v =
            val *
            (1 - sat * clamp(2 - Math.abs(((shift + [5, 3, 1][k]) % 6) - 3)));
          break;
        case 3:
          v *= 2 ** p.Exposure;
          break;
        case 5:
          v +=
            128 *
            p[["Red", "Green", "Blue"][k]] *
            { All: 1, Shadows: 1 - t, Highlights: t, Mids: 4 * t * (1 - t) }[
              p.Zone
            ];
          break;
        case 6: {
          let q = "RGB"[k];
          v = r * p[q + "R"] + g * p[q + "G"] + b * p[q + "B"];
          break;
        }
        case 7:
          v =
            255 *
            clamp((v - p.Black) / (p.White - p.Black || 1)) ** (1 / p.Gamma);
          if (p.Invert) v = 255 - v;
          break;
        case 8:
          v = 255 * u ** (1 / p.Gamma) * p[["Red", "Green", "Blue"][k]];
          break;
        case 9:
          v += l * 70 * p.Warmth + (k === 1 ? 48 : -20) * p.Tint;
          break;
        case 10:
          v = mix(p.Pivot * 255, v, p.Contrast);
          break;
        case 11: {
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
          break;
        case 14:
          v = ((p.Red * r + p.Green * g + p.Blue * b) * co.Tint[k]) / 255;
          break;
        case 15:
          v = mix(co.Shadows[k], co.Highlights[k], t ** (1 / p.Gamma));
          break;
        case 16:
        case 17:
        case 18:
        case 21:
        case 22: {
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
              l * { Soft: 0, Warm: 20, Cool: -24 }[p.Stock],
            p.Amount,
          );
          break;
        }
        case 20:
        case 76:
          v +=
            p.Amount *
            135 *
            mix(
              a,
              rand((x / p.Size) | 0, (z / p.Size) | 0, p.Seed + 1 + k) - 0.5,
              p.Chroma,
            ) *
            (id === 20 ? mix(1, 4 * t * (1 - t), p.Midtones) : 1);
          break;
        case 25:
          if (p.Transparent) o[i + 3] = d[i + 3] * (1 - a);
          else v = mix(v, co.Color[k], a);
          break;
        case 38:
          v = mix(
            v,
            127.5 *
              (1 +
                Math.sin(
                  ((x * cs + z * sn) * Math.PI * 2 * p.Frequency) /
                    Math.min(w, h) +
                    p.Phase * rad +
                    u * p.Sensitivity * 3,
                )),
            p.Amplitude,
          );
          break;
        case 41:
          if (
            Math.abs(
              p.Mode === "Circle"
                ? Math.hypot(x - w / 2, z - h / 2)
                : x * cs + z * sn,
            ) %
              p.Pitch <
            p.Width * p.Pitch
          )
            v = co.Color[k];
          break;
        default:
          throw Error("Unknown tone");
      }
      o[i + k] = v;
    }
  }
  return o;
}
