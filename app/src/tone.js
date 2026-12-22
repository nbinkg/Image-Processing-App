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
  d[i] = encode(4.07674166 * l - 3.30771159 * m + 0.23096993 * s);
  d[i + 1] = encode(-1.268438 * l + 2.6097574 * m - 0.3413194 * s);
  d[i + 2] = encode(-0.00419609 * l - 0.70341861 * m + 1.7076147 * s);
}
// Zone boundaries are stops relative to 18% linear grey. Normalize crossing pivots
// in evaluation only, leaving their editable values intact.
export function zoneWeights(ev, p) {
  const edges = [
    p.BlackShadow,
    p.ShadowLight,
    p.LightHighlight,
    p.HighlightSpecular,
  ].sort((a, b) => a - b);
  const s = edges.map((v) => {
    let f = clamp(0.5 + (ev - v) / p.Falloff);
    return f * f * (3 - 2 * f);
  });
  return [1 - s[0], s[0] - s[1], s[1] - s[2], s[2] - s[3], s[3]];
}
function lab(r, g, b) {
  let l = Math.cbrt(0.41222147 * r + 0.53633254 * g + 0.05144599 * b),
    m = Math.cbrt(0.2119035 * r + 0.68069955 * g + 0.10739695 * b),
    s = Math.cbrt(0.08830246 * r + 0.28171884 * g + 0.6299787 * b);
  return [
    0.21045426 * l + 0.79361779 * m - 0.00407205 * s,
    1.9779985 * l - 2.4285922 * m + 0.4505937 * s,
    0.025904 * l + 0.7827718 * m - 0.80867577 * s,
  ];
}
function grade(d, o, p, co, names) {
  const tint = names
    .concat(["Tint"])
    .map((k) => lab(...co[k].map((v) => linear[v])));
  const zones = Array.from({ length: 2049 }, (_, j) => {
    const weights = zoneWeights(Math.log2(Math.max(1e-6, j / 2048) / 0.18), p);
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
    return { ev: 2 ** (ev / 3), sat: sat * p.Saturation, a, b, lift, debug };
  });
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
    A = zone.ev * (A * zone.sat + zone.a * p.Strength);
    B = zone.ev * (B * zone.sat + zone.b * p.Strength);
    const l = (L + 0.39633778 * A + 0.21580376 * B) ** 3,
      m = (L - 0.10556135 * A - 0.06385417 * B) ** 3,
      s = (L - 0.08948418 * A - 1.29148555 * B) ** 3;
    o[i] = encode(4.07674166 * l - 3.30771159 * m + 0.23096993 * s);
    o[i + 1] = encode(-1.268438 * l + 2.6097574 * m - 0.3413194 * s);
    o[i + 2] = encode(-0.00419609 * l - 0.70341861 * m + 1.7076147 * s);
  }
  return o;
}
export function tone(id, d, w, h, p) {
  let o = d.slice(),
    co = Object.fromEntries(
      Object.entries(p)
        .filter(([k, v]) => typeof v === "string" && v.startsWith("#"))
        .map(([k, v]) => [k, rgb(v)]),
    );
  const zoneNames = ["Blacks", "Shadows", "Mids", "Highlights", "Specular"];
  if (id === 0 && p.Model === "Oklab") return grade(d, o, p, co, zoneNames);
  let grainSize =
    p.Size * (id === 20 && p.RelativeScale ? Math.min(w, h) / 512 : 1);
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
  let stops =
    id === 11 ? p.Stops.map((s) => ({ ...s, rgb: rgb(s.color) })) : [];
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
    if (id === 11)
      t = p.Shift || p.Repeat !== 1 ? (t * p.Repeat + p.Shift + 1) % 1 : t;
    if (id === 12) {
      if (p.Reverse) t = 1 - t;
      if (p.Phase) t = (t + p.Phase) % 1;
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
              : Math.hypot(u, v)) *
            2 -
            p.Radius) /
            Math.max(0.001, p.Softness),
        );
    }
    if (id === 20 || id === 76) {
      let size =
        grainSize *
        ({ "8 mm": 2.4, "16 mm": 1.6, "35 mm": 0.75 }[p.Format] || 1);
      a = rand(Math.floor(x / size), Math.floor(z / size), p.Seed) - 0.5;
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
          if (stops.length) {
            let i = stops.findIndex((s) => s.at >= t);
            if (i <= 0) v = stops[i === 0 ? 0 : stops.length - 1].rgb[k];
            else {
              let a = stops[i - 1],
                b = stops[i],
                u = (t - a.at) / (b.at - a.at),
                q =
                  u < a.mid
                    ? (0.5 * u) / a.mid
                    : 1 - (0.5 * (1 - u)) / (1 - a.mid);
              v = mix(
                a.rgb[k],
                b.rgb[k],
                a.mode === "Smooth"
                  ? q * q * (3 - 2 * q)
                  : a.mode === "Constant"
                    ? Math.round(q)
                    : q,
              );
            }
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
          break;
        }
        case 20:
        case 76:
          v +=
            p.Amount *
            135 *
            (t < 0.5
              ? mix(p.Shadows, p.Mids, t * 2)
              : mix(p.Mids, p.Highlights, t * 2 - 1)) *
            mix(
              a,
              rand(
                Math.floor(x / grainSize),
                Math.floor(z / grainSize),
                p.Seed + 1 + k,
              ) - 0.5,
              p.Chroma,
            ) *
            (id === 20 ? mix(1, 4 * t * (1 - t), p.Midtones) : 1);
          break;
        case 25:
          if (p.Transparent) o[i + 3] = d[i + 3] * (1 - a);
          else
            v = mix(
              v,
              p.Composite === "Multiply"
                ? (v * co.Color[k]) / 255
                : p.Composite === "Screen"
                  ? 255 - ((255 - v) * (255 - co.Color[k])) / 255
                  : co.Color[k],
              a,
            );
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
      o[i + k] = v;
    }
    if (id === 4) {
      let delta = p.PreserveLightness ? y - lum(o, i) : 0;
      for (let k = 0; k < 3; k++)
        o[i + k] = p.InvertColors ? 255 - o[i + k] - delta : o[i + k] + delta;
    }
  }
  return o;
}
