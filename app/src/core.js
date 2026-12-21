export const clamp = (x, hi = 1) => Math.max(0, Math.min(hi, x)),
  rad = Math.PI / 180,
  rgb = (s) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16));
export function rand(x, y, seed = 0) {
  let a =
    Math.imul(x, 1597334677) ^
    Math.imul(y, 3812015801) ^
    Math.imul(seed + 1, 2798796415);
  a = Math.imul(a ^ (a >>> 16), 0x7feb352d);
  a = Math.imul(a ^ (a >>> 15), 0x846ca68b);
  return ((a ^ (a >>> 16)) >>> 0) / 4294967296;
}
export const lum = (d, i) =>
  0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2];
export function transfer(points) {
  const pts = points.map((p) => p.map((v) => v * 2.55)),
    table = new Float32Array(256);
  for (let i = 0; i < 256; i++) {
    let k = pts.findIndex((p) => p[0] >= i);
    if (k <= 0) {
      table[i] = pts[k === 0 ? 0 : pts.length - 1][1];
      continue;
    }
    let [x, a] = pts[k - 1],
      [u, b] = pts[k],
      t = (i - x) / (u - x);
    const slope = (j) => {
      let [l, v] = pts[Math.max(0, j - 1)],
        [r, w] = pts[Math.min(pts.length - 1, j + 1)];
      return (w - v) / (r - l);
    };
    table[i] = clamp(
      a +
        (b - a) * t * t * (3 - 2 * t) +
        (u - x) * t * (1 - t) * ((1 - t) * slope(k - 1) - t * slope(k)),
      255,
    );
  }
  return table;
}
export function core(id, src, w, h, p) {
  let out = src.slice(),
    at = (x, y) =>
      4 * (clamp(Math.round(y), h - 1) * w + clamp(Math.round(x), w - 1));
  if (id === 2) {
    let [master, ...channels] = [p.Master, p.Red, p.Green, p.Blue].map(
      transfer,
    );
    for (let i = 0; i < src.length; i += 4)
      for (let k = 0; k < 3; k++)
        out[i + k] = channels[k][Math.round(master[src[i + k]])];
  } else if (id === 13) {
    let dark = rgb(p.Ink),
      paper = rgb(p.Paper),
      v = new Uint8Array(w * h);
    for (let j = 0; j < v.length; j++)
      v[j] = Math.round(lum(src, j * 4)) < p.Threshold;
    for (let j = 0; j < v.length; j++) {
      let on = v[j],
        x = j % w,
        y = (j / w) | 0;
      if (p.Mode === "Edge") {
        on = false;
        for (let r = 1; r <= p.Outline; r++)
          if (
            v[at(x - r, y) / 4] !== v[j] ||
            v[at(x + r, y) / 4] !== v[j] ||
            v[at(x, y - r) / 4] !== v[j] ||
            v[at(x, y + r) / 4] !== v[j]
          ) {
            on = true;
            break;
          }
      }
      if (p.Mode === "Contour") {
        let r = p.Outline + 1,
          max = 0;
        for (let q of [at(x - r, y), at(x + r, y), at(x, y - r), at(x, y + r)])
          max = Math.max(max, Math.abs(lum(src, q) - lum(src, j * 4)));
        on = max > p.Threshold * 0.31;
      }
      let c = on ? dark : paper;
      for (let k = 0; k < 3; k++) out[4 * j + k] = c[k];
    }
  } else if (id === 35) {
    let offsets =
      p.Layout === "Mapped"
        ? p.Offsets.trim()
            .split(/ +/)
            .map((pair) => pair.split(",").map(Number))
        : [];
    let size = Math.min(w, h) / p.Density,
      dx = size * (1 + Math.max(0, -p.Aspect) * (w / size - 1)),
      dy = size * (1 + Math.max(0, p.Aspect) * (h / size - 1)),
      ink = rgb(p.Color);
    for (let y = 0, i = 0; y < h; y++)
      for (let x = 0; x < w; x++, i += 4) {
        let a = Math.floor(x / dx),
          b = Math.floor(y / dy),
          u = x + 0.5 - (a + 0.5) * dx,
          v = y + 0.5 - (b + 0.5) * dy;
        let edge = Math.min(
          dx / 2 - Math.abs(u),
          dy / 2 - Math.abs(v),
          w - x - 0.5,
          h - y - 0.5,
        );
        let s = rand(a, b, p.Seed) * 2 - 1,
          t = rand(a, b, p.Seed + 1) * 2 - 1,
          ang = p.Rotate * rad * s,
          c = Math.cos(ang),
          l = Math.sin(ang);
        let pair = offsets[(b * Math.ceil(w / dx) + a) % offsets.length];
        if (pair) {
          s = pair[0];
          t = pair[1];
          ang = p.Rotate * rad * s;
          c = Math.cos(ang);
          l = Math.sin(ang);
        }
        let px = x - u + (u * c - v * l) / p.Scale + dx * p.UVx * s,
          py = y - v + (v * c + u * l) / p.Scale + dy * p.UVy * t;
        const wrap = (v, n) => ((v % n) + n) % n;
        const reflect = (v, n) =>
          n - 1 - Math.abs(wrap(Math.round(v), 2 * n - 2 || 1) - (n - 1));
        let j = p.Wrap
          ? at(wrap(Math.round(px), w), wrap(Math.round(py), h))
          : at(reflect(px, w), reflect(py, h));
        let line =
          p.Guide === "Off"
            ? 0
            : clamp(
                (p.Stroke + (p.Guide === "Frames" ? p.Gap : 0)) / 2 +
                  0.5 -
                  edge,
              );
        for (let k = 0; k < 3; k++)
          out[i + k] = src[j + k] * (1 - line) + line * ink[k];
        out[i + 3] = src[j + 3] + line * (255 - src[j + 3]);
        if (p.Guide === "Frames" && edge < p.Gap / 2) out[i + 3] = 0;
      }
  } else if (id === 60) {
    let size = Math.min(w, h) / p.Frequency,
      paper = rgb(p.Paper);
    let plates = ["C", "M", "Y", "K"]
      .map((key, k) => ({
        k,
        on: p[key],
        c: Math.cos(rad * p[key + "Angle"]),
        s: Math.sin(rad * p[key + "Angle"]),
        color: rgb(p[key + "Ink"]),
      }))
      .filter((q) => q.on);
    for (let y = 0, i = 0; y < h; y++)
      for (let x = 0; x < w; x++, i += 4) {
        let r = paper[0],
          g = paper[1],
          b = paper[2];
        for (let q of plates) {
          let u = (x * q.c + y * q.s) / size,
            v = (y * q.c - x * q.s) / size;
          u -= Math.round(u);
          v -= Math.round(v);
          let j = at(
            x - (u * q.c - v * q.s) * size,
            y - (u * q.s + v * q.c) * size,
          );
          let black = 1 - Math.max(src[j], src[j + 1], src[j + 2]) / 255;
          let tone =
            q.k === 3
              ? black
              : (1 - src[j + q.k] / 255 - black * p.Black) /
                Math.max(0.001, 1 - black * p.Black);
          let coverage = clamp(tone + p.Gain * 4 * tone * (1 - tone)),
            d = Math.sqrt(u * u + v * v);
          let dist =
            p.Shape === "Line"
              ? Math.abs(u) * 2
              : p.Shape === "Square"
                ? Math.max(Math.abs(u), Math.abs(v)) * 2
                : p.Shape === "Hatch"
                  ? 1 - (1 - Math.min(Math.abs(u), Math.abs(v)) * 2) ** 2
                  : Math.PI * d * d;
          let a =
            coverage === 0
              ? 0
              : coverage === 1
                ? 1
                : clamp(0.5 + (coverage - dist) * size * 0.65);
          r *= 1 - a * (1 - q.color[0] / 255);
          g *= 1 - a * (1 - q.color[1] / 255);
          b *= 1 - a * (1 - q.color[2] / 255);
        }
        out[i] = src[i] + (r - src[i]) * p.InkMix;
        out[i + 1] = src[i + 1] + (g - src[i + 1]) * p.InkMix;
        out[i + 2] = src[i + 2] + (b - src[i + 2]) * p.InkMix;
        if (p.Opaque) out[i + 3] = 255;
      }
  } else throw Error("Unknown effect " + id);
  return out;
}
