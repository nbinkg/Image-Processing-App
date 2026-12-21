import { rand, clamp, lum, rgb, rad } from "./core.js";
import { mix, hue } from "./tone.js";
export function surface(mode, x, y, size, seed, luma) {
  let u = x / (size || 1),
    v = y / (size || 1),
    a = rand(u | 0, v | 0, seed);
  switch (mode) {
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
        let indices = run
          .map((j) => [j, score(d, j, p.SortBy, key)])
          .sort((x, y) => (x[1] - y[1]) * Math.sign(row ? c : s));
        for (let j = 0; j < run.length; j++)
          for (let k = 0; k < 4; k++) o[run[j] + k] = d[indices[j][0] + k];
      }
      run = [];
    };
    for (let j = 0; j < length; j++) {
      let u = b + Math.round(j * step);
      if (u < 0 || u >= n) continue;
      let i = 4 * (row ? u * w + j : j * w + u),
        t = score(d, i, p.MaskBy, key);
      if ((t >= p.Low && t <= p.High) !== p.Invert) run.push(i);
      else if (run.length) flush();
    }
    flush();
  }
  return o;
}
export function spatial(id, d, w, h, p, base) {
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
          off = p.Bleed;
          break;
        case 33:
          U = Math.floor(x / p.Scale) * p.Scale + p.Scale / 2;
          V = Math.floor(y / p.Scale) * p.Scale + p.Scale / 2;
          break;
        case 36: {
          let dx = x >> 3,
            dy = y >> 3,
            f = rand(dx, dy, p.Seed),
            q = 1 + Math.round(p.Compression * 3);
          U = Math.floor(x / q) * q;
          V = Math.floor(y / q) * q;
          if (f < p.Corruption) {
            U += (rand(dx, dy, 1 + p.Seed) - 0.5) * w * 0.45;
            off = p.Mismatch;
          }
          break;
        }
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
              p.Spin * rad,
            len = Math.hypot(X, Y) / p.Scale;
          U = cx + len * Math.cos(theta);
          V = cy + len * Math.sin(theta);
          off = p.Chroma;
          break;
        }
        case 44: {
          let z =
            (surface(p.Map, x, y, p.Scale, p.Seed, t) - 0.5) * 2 * p.Amount;
          U += z * cs;
          V += z * sn;
          break;
        }
        case 45: {
          let q = Math.sin(((x * cs + y * sn) * Math.PI * 2) / p.Pitch);
          U += cs * p.Refraction * q;
          V += sn * p.Refraction * q;
          off = q * p.Chroma;
          break;
        }
        case 46: {
          let q = clamp(1 - Math.hypot(X, Y) / unit / p.Radius) * p.Strength;
          U += Math.sin((y / h) * p.GridY * 6.28) * q;
          V += Math.sin((x / w) * p.GridX * 6.28) * q;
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
          if (id === 63) {
            U += p.Pan * (rand(2, 0, p.Seed) * 2 - 1);
            V += p.Pan * (rand(3, 0, p.Seed) * 2 - 1);
          }
          blank = p.Transparent && (U < 0 || U >= w || V < 0 || V >= h);
          break;
        }
        case 50: {
          let theta = (6.283 * x) / w + a;
          U = cx + (y / h) * unit * p.Radius * Math.cos(theta);
          V = cy + (y / h) * unit * p.Radius * Math.sin(theta);
          break;
        }
        case 52: {
          let q = 1 + (p.TiltX * X) / w + (p.TiltY * Y) / h;
          U = cx + (X + p.Shear * Y) / q;
          V = cy + Y / q;
          break;
        }
        case 53: {
          let q = a * clamp(1 - Math.hypot(X, Y) / unit / p.Radius) ** 2;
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
            let z = p.Spread * (1 - p.Roughness * rand(x + j, y, p.Seed)),
              xx = x + Math.cos(j * 2.4) * z,
              yy = y + Math.sin(j * 2.4) * z,
              f = lum(d, at(xx, yy));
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
        continue;
      }
      let j = at(U, V);
      o[i + 3] = d[j + 3];
      for (let k = 0; k < 3; k++) {
        let l = 1 - k,
          v = d[(l && (off || vert) ? at(U + l * off, V + l * vert) : j) + k];
        switch (id) {
          case 28:
            if (rand(y, x >> 6, p.Seed) < p.Dropout) v = mix(v, 230, 0.65);
            break;
          case 31:
            v *=
              (1 -
                p.Scanlines * (0.5 + 0.5 * Math.cos((y * 6.283) / p.Pitch))) *
              (x % 3 === k ? 1.15 : 1 - p.Phosphor);
            break;
          case 32:
            v +=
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
            v = f > 1 - p.Gap ? 10 : v * (1.3 - 0.35 * f);
            break;
          }
          case 36: {
            let q = 1 + p.Compression * 60;
            v = Math.round(v / q) * q;
            break;
          }
          case 59:
            v = mix(d[i + k], v, p.Intensity);
            o[i + 3] = d[i + 3];
            break;
        }
        o[i + k] = v;
      }
    }
  return o;
}
export function print(id, d, w, h, p, base) {
  const at = (x, y) =>
    4 * (clamp(Math.round(y), h - 1) * w + clamp(Math.round(x), w - 1));
  let o = d.slice(),
    cs = Math.cos(p.Angle * rad),
    sn = Math.sin(p.Angle * rad),
    back = p.Backing && rgb(p.Backing),
    paper = p.Paper && rgb(p.Paper),
    ia = p.InkA && rgb(p.InkA),
    ib = p.InkB && rgb(p.InkB);
  for (let y = 0, i = 0; y < h; y++)
    for (let x = 0; x < w; x++, i += 4) {
      let t = lum(d, i) / 255;
      if (id === 57) {
        let u = (x / w) * p.Columns,
          v = (y / h) * p.Rows,
          fx = u % 1,
          fy = v % 1,
          edge = Math.min(
            (Math.min(fx, 1 - fx) * w) / p.Columns,
            (Math.min(fy, 1 - fy) * h) / p.Rows,
          );
        if (
          rand(u | 0, v | 0, p.Seed) < p.Missing ||
          edge < p.Tear * rand(x >> 1, y >> 1, p.Seed)
        ) {
          o.set(paper, i);
          o[i + 3] = 255;
          continue;
        }
        let j = at(
          x + (rand(u | 0, v | 0, p.Seed + 1) - 0.5) * p.Shift * 2,
          y + (rand(u | 0, v | 0, p.Seed + 2) - 0.5) * p.Shift * 2,
        );
        for (let k = 0; k < 4; k++) o[i + k] = d[j + k];
        continue;
      }
      for (let k = 0; k < 3; k++) {
        let v = d[i + k];
        switch (id) {
          case 55: {
            let scale = 209 / p.Sheet,
              u = x * scale,
              z = y * scale,
              f =
                (rand(u | 0, z | 0, p.Seed) - 0.5) * 55 * p.Grain +
                (rand(((u + z * 0.6) / 4) | 0, z | 0, p.Seed) - 0.5) *
                  38 *
                  p.Fiber;
            v =
              ((p.Opaque ? mix(back[k], v, d[i + 3] / 255) : v) * paper[k]) /
                255 +
              f;
            if (p.Opaque) o[i + 3] = 255;
            break;
          }
          case 56:
          case 62: {
            let u = cs * p.Size,
              z = sn * p.Size,
              left = at(x - u, y - z),
              right = at(x + u, y + z),
              diff =
                p.From === "Alpha"
                  ? d[left + 3] - d[right + 3]
                  : lum(d, left) - lum(d, right);
            v = (id === 56 ? v : mix(128, v, p.Color)) + p.Depth * diff;
            break;
          }
          case 58: {
            let a = clamp(
                1 - d[i + 1] / 255 + (rand(x, y, p.Seed) - 0.5) * p.Grain,
              ),
              b = clamp(
                1 -
                  d[at(x + p.ShiftX, y + p.ShiftY)] / 255 +
                  (rand(y, x, p.Seed) - 0.5) * p.Grain,
              );
            v = paper[k] * mix(1, ia[k] / 255, a) * mix(1, ib[k] / 255, b);
            o[i + 3] = 255;
            break;
          }
          case 61: {
            let f =
              rand(x, y, p.Seed) * 0.6 +
              0.4 * Math.sin(x / p.Scale + y / p.Scale + Math.sin(y / 15));
            v = mix(
              v,
              (v - 128) * p.Contrast +
                128 +
                (f - 0.3) * 85 +
                (p.Mode === "White" ? 25 : -40),
              p.Amount,
            );
            break;
          }
          case 75:
            if (t >= p.Low && t <= p.High) {
              let q =
                p.Source === "Base"
                  ? base[i + k]
                  : p.Source === "Frame"
                    ? Math.min(x, w - x, y, (h - y) * 0.45) < p.Scale
                      ? 245
                      : v
                    : 255 * surface(p.Source, x, y, p.Scale, p.Seed, t);
              v = mix(v, q, p.Mix);
            }
            break;
        }
        o[i + k] = v;
      }
    }
  return o;
}
