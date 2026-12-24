import { decode, encode } from "fast-png";
import fs from "node:fs";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
export const dir = ".private/echo105/",
  root = ".private/reference/echo/";
export const hash = (a) => createHash("sha256").update(a).digest("hex");
export const read = (f) => {
  const img = decode(fs.readFileSync(f)),
    data = new Uint8ClampedArray(img.width * img.height * 4);
  assert.ok([3, 4].includes(img.channels) && img.depth === 8);
  for (let i = 0, j = 0; i < data.length; i += 4, j += img.channels) {
    data[i] = img.data[j];
    data[i + 1] = img.data[j + 1];
    data[i + 2] = img.data[j + 2];
    data[i + 3] = img.channels === 4 ? img.data[j + 3] : 255;
  }
  return { data, width: img.width, height: img.height };
};
export const file = (n) =>
  root +
  (n
    ? "image-effectapp (" + n + ").png"
    : fs.readdirSync(root).find((x) => /^Pasted .*png$/.test(x)));
export const states = [12, 9, 8, 10, 7, 13, 11, 4, 6, 5];
export const refs = () =>
  Object.fromEntries(
    [0, ...states].map((n) => {
      const img = read(file(n));
      assert.deepEqual([img.width, img.height], n ? [540, 720] : [1113, 1483]);
      return [n, img];
    }),
  );
export function graphFor(node, n) {
  const group = structuredClone(node);
  const ids = {
    4: [70, 2, 61],
    5: [70, 76, 2, 61],
    6: [70, 76, 2],
    7: [70],
    8: [70],
    9: [70],
    10: [70],
    11: [76],
    12: [],
    13: [61],
  };
  group.layers = group.layers.filter((x) => ids[n].includes(x.id));
  if ([8, 9, 10].includes(n))
    for (const m of group.layers[0].masks)
      m.enabled = n === 8 ? m.type === "Shape" : n === 10 && m.type === "Range";
  return group;
}
// Separable pixel-area reduction or bilinear reconstruction at pixel centers.
export function resize(img, area = true) {
  const { width: w, height: h, data: d } = img;
  const axis = (n, m) =>
    Array.from({ length: m }, (_, j) => {
      const a = (j * n) / m,
        b = ((j + 1) * n) / m;
      if (!area) {
        const x = (a + b - 1) / 2,
          i = Math.floor(x);
        return [
          [i, 1 - (x - i)],
          [i + 1, x - i],
        ];
      }
      const list = [];
      for (let i = Math.floor(a); i < b; i++)
        list.push([i, (Math.min(i + 1, b) - Math.max(i, a)) / (b - a)]);
      return list;
    });
  const xx = axis(w, 540),
    yy = axis(h, 720);
  const data = new Uint8ClampedArray(540 * 720 * 4);
  for (let y = 0, i = 0; y < 720; y++)
    for (let x = 0; x < 540; x++, i += 4) {
      let r = 0,
        g = 0,
        b = 0;
      for (const [v, f] of yy[y])
        for (const [u, t] of xx[x]) {
          const k = 4 * (v * w + u),
            z = f * t;
          r += d[k] * z;
          g += d[k + 1] * z;
          b += d[k + 2] * z;
        }
      data.set([r, g, b, 255], i);
    }
  return { width: 540, height: 720, data };
}
export const roi = [0, 0, 540, 572],
  sky = [358, 7, 520, 65],
  hat = [234, 91, 300, 124];
export function score(img, ref, box = roi) {
  const [l, t, r, b] = box,
    d = img.data,
    a = ref.data;
  let sq = 0,
    n = 0,
    abs = 0,
    ys = 0,
    rg = 0,
    X = 0,
    Y = 0,
    alph = 0;
  const mean = [0, 0, 0],
    diff = new Float32Array(540 * 720);
  for (let y = t; y < b; y++)
    for (let x = l; x < r; x++) {
      const i = 4 * (540 * y + x),
        u = d[i] - a[i],
        v = d[i + 1] - a[i + 1],
        w = d[i + 2] - a[i + 2];
      const z = 0.2126 * u + 0.7152 * v + 0.0722 * w;
      diff[i / 4] = z;
      if (x > l) X += z * diff[i / 4 - 1];
      if (y > t) Y += z * diff[i / 4 - 540];
      for (let k = 0; k < 3; k++) mean[k] += d[i + k];
      ys += z * z;
      rg += (u - v) ** 2;
      abs += Math.abs(u) + Math.abs(v) + Math.abs(w);
      sq += u * u + v * v + w * w;
      alph += Number(d[i + 3] !== a[i + 3]);
      n++;
    }
  return {
    mae: abs / (3 * n),
    rmse: Math.sqrt(sq / (3 * n)),
    luma: Math.sqrt(ys / n),
    rg: Math.sqrt(rg / n),
    rho: [X / (ys || 1), Y / (ys || 1)],
    mean: mean.map((x) => x / n),
    alph,
  };
}
export function store(name, img) {
  const png = encode(img);
  assert.equal(hash(decode(png).data), hash(img.data));
  fs.writeFileSync(dir + name + ".png", png);
  return hash(img.data);
}
