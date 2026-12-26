import { historicalEcho } from "../../scripts/capture/historicalEcho.js";
import fs from "node:fs";
import assert from "node:assert/strict";
import { decode, encode } from "fast-png";
import { read, hash } from "../echo/fixtures.js";
import { graph } from "../../app/src/graph.js";
import { resolveFactory } from "../../app/src/recipes.js";
import { render } from "../../app/src/render.js";
export const dir = ".private/white107/",
  source = ".private/reference/";
export const names = [
  "Pasted 2026-12-24 at 2.26.12 PM.png",
  "holdout-A-base.png",
  "holdout-B-paper.png",
  "holdout-C-paper-c0.png",
  "holdout-D-noise.png",
];
export const files = names.map((name) => ({
  name,
  sha: hash(fs.readFileSync(source + name)),
}));
export const [src, A, B, C, D] = names.map((name, j) => {
  const im = read(source + name);
  assert.deepEqual([im.width, im.height], j ? [576, 720] : [736, 920]);
  assert.ok(im.data.every((x, i) => i % 4 !== 3 || x === 255));
  return im;
});
export const echo = historicalEcho(resolveFactory("preset:echo").node);
export function op(id, revision, params = {}) {
  const l = structuredClone(echo.layers.find((l) => l.id === id));
  if (revision === 1) delete l.operatorVersion;
  else l.operatorVersion = revision;
  Object.assign(l.params, params);
  return l;
}
export const run = (input, l) => render(input, graph([l]));
export function roundtrip(img) {
  const bytes = encode(img),
    png = decode(bytes);
  assert.equal(hash(img.data), hash(png.data));
  return { ...img, data: new Uint8ClampedArray(png.data) };
}
export function resize(im, width = 576, height = 720) {
  const data = new Uint8ClampedArray(width * height * 4),
    d = im.data;
  for (let y = 0, i = 0; y < height; y++)
    for (let x = 0; x < width; x++, i += 4) {
      const X = ((x + 0.5) * im.width) / width - 0.5,
        Y = ((y + 0.5) * im.height) / height - 0.5,
        a = Math.floor(X),
        b = Math.floor(Y),
        t = X - a,
        u = Y - b,
        j = 4 * (a + b * im.width);
      for (let k = 0; k < 4; k++) {
        const r = j + k,
          s = r + 4 * im.width;
        data[i + k] =
          (1 - u) * ((1 - t) * d[r] + t * d[r + 4]) +
          u * ((1 - t) * d[s] + t * d[s + 4]);
      }
    }
  return { data, width, height };
}
export const scaled = resize(src);
export function measure(img, ref, box = [0, 0, 576, 572]) {
  const [x0, y0, x1, y1] = box,
    w = img.width,
    d = img.data,
    b = ref.data;
  const last = new Float64Array(w);
  let mae = 0,
    n = 0,
    exact = 0,
    near = 0,
    yy = 0,
    rg = 0,
    dx = 0,
    dy = 0;
  const bias = [0, 0, 0];
  for (let y = y0; y < y1; y++) {
    let prev = 0;
    for (let x = x0; x < x1; x++) {
      const i = 4 * (x + w * y),
        r = d[i] - b[i],
        g = d[i + 1] - b[i + 1],
        z = d[i + 2] - b[i + 2],
        l = 0.2126 * r + 0.7152 * g + 0.0722 * z;
      yy += l * l;
      rg += (r - g) ** 2;
      dx += prev * l;
      dy += last[x] * l;
      prev = l;
      last[x] = l;
      for (let k = 0; k < 3; k++) {
        let e = Math.abs(d[i + k] - b[i + k]);
        mae += e;
        exact += e === 0;
        near += e <= 1;
        bias[k] += d[i + k] - b[i + k];
      }
      n++;
    }
  }
  return {
    mae: mae / (3 * n),
    exact: exact / (3 * n),
    near: near / (3 * n),
    luma: Math.sqrt(yy / n),
    rg: Math.sqrt(rg / n),
    rho: [dx / yy, dy / yy],
    bias: bias.map((x) => x / n),
  };
}
