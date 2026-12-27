// Box filter in premultiplied RGBA, including the last partial block.
export function shrink({ width: w, height: h, data: d }, step) {
  let width = Math.ceil(w / step),
    height = Math.ceil(h / step),
    data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0, i = 0; y < h; y += step)
    for (let x = 0; x < w; x += step, i += 4) {
      let a = 0,
        r = 0,
        g = 0,
        b = 0,
        n = 0;
      for (let v = y; v < Math.min(y + step, h); v++)
        for (let u = x; u < Math.min(x + step, w); u++) {
          let j = (v * w + u) * 4,
            f = d[j + 3];
          a += f;
          r += f * d[j];
          g += f * d[j + 1];
          b += f * d[j + 2];
          n++;
        }
      if (a) {
        data[i] = r / a;
        data[i + 1] = g / a;
        data[i + 2] = b / a;
        data[i + 3] = a / n;
      }
    }
  return { width, height, data };
}

// Only image-space lengths shrink. A scan in Fill or Stretch is already
// mapped against the draft dimensions. Tile instead uses source pixels.
// Material pitch is evaluated as a float even if its UI step is whole px.
export function draftParams(id, p, ratio) {
  if (id === 58 && ratio !== 1) return { ...p, proxyRatio: ratio };
  if (ratio === 1 || ![44, 59, 65, 75].includes(id)) return p;
  if (p.Map === "Scan" || p.Source === "Scan")
    return p.Fit === "Tile" ? { ...p, Zoom: p.Zoom * ratio } : p;
  if (id === 59) return p;
  return { ...p, Scale: p.Scale * ratio };
}

// Paper Scan already derives its texture pitch from the short side.
export function scaleDraftLength(l, key) {
  if (
    l.id === 44 &&
    [2, 3].includes(l.operatorVersion) &&
    l.params.Map === "Scan" &&
    key === "Amount"
  )
    return false;
  return !(
    key === "Scale" &&
    ([44, 65, 75].includes(l.id) || (l.id === 61 && !l.legacy9))
  );
}
