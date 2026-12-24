import { refs, score, dir } from "./fixtures.js";
import fs from "node:fs";
import { graph, layer } from "../../.private/echo105/old/app/src/graph.js";
import { render } from "../../.private/echo105/old/app/src/render.js";
const r = refs(),
  src = r[12],
  target = r[9];
function sample(x, y, k, linear) {
  x = Math.min(539, Math.max(0, x));
  y = Math.min(719, Math.max(0, y));
  const val = (u, v) => src.data[(540 * v + u) * 4 + k];
  if (!linear) return val(Math.round(x), Math.round(y));
  const a = Math.floor(x),
    b = Math.floor(y),
    c = Math.min(539, a + 1),
    d = Math.min(719, b + 1);
  return (
    ((a + 1 - x) * val(a, b) + (x - a) * val(c, b)) * (b + 1 - y) +
    ((a + 1 - x) * val(a, d) + (x - a) * val(c, d)) * (y - b)
  );
}
const report = {};
for (const [name, inward, outward, linear, cx = 269.5, cy = 359.5] of [
  ["old", -0.41 / 3, -0.82 / 3, false, 270, 360],
  ["centered", -0.41 / 3, 0.41 / 3, true],
  ["log-nearest", Math.expm1(-0.41 / 3), Math.expm1(0.41 / 3), false],
  ["log-linear", Math.expm1(-0.41 / 3), Math.expm1(0.41 / 3), true],
  ["corner", Math.expm1(-0.41 / 3), Math.expm1(0.41 / 3), true, 270, 360],
]) {
  let aa = 0,
    ab = 0,
    bb = 0,
    ac = 0,
    bc = 0;
  const values = (x, y, k) => {
    const v = src.data[(y * 540 + x) * 4 + k];
    const tap = (s) =>
      sample(x + s * (x - cx), y + s * (y - cy), k, linear) - v;
    return [v, tap(inward), tap(outward)];
  };
  for (let y = 0; y < 296; y++)
    for (let x = 0; x < 540; x++) {
      const [v, u, w] = values(x, y, 1),
        d = target.data[(y * 540 + x) * 4 + 1] - v;
      aa += u * u;
      bb += w * w;
      ab += u * w;
      ac += u * d;
      bc += w * d;
    }
  const det = aa * bb - ab * ab,
    U = (ac * bb - bc * ab) / det,
    V = (bc * aa - ac * ab) / det;
  const out = { ...src, data: src.data.slice() };
  for (let y = 296; y < 572; y++)
    for (let x = 0; x < 540; x++)
      for (let k = 0; k < 3; k++) {
        const [v, u, w] = values(x, y, k);
        out.data[(y * 540 + x) * 4 + k] = v + U * u + V * w;
      }
  report[name] = {
    inward,
    outward,
    U,
    V,
    validation: score(out, target, [0, 296, 540, 572]),
  };
  console.log(name, U, V, report[name].validation.rmse);
}
const width = 65,
  height = 3,
  data = Uint8ClampedArray.from({ length: width * height * 4 }, (_, i) =>
    i % 4 === 3 || (i >> 2) % width === 48 ? 255 : 0,
  );
const l = layer(70, { Samples: 3, Strength: 0.41, Box: false });
const old = render({ width, height, data }, graph([l]));
report.impulse = {
  sourceX: 48,
  center: 32,
  before: Array.from(old.data)
    .filter((_, i) => i % 4 === 0)
    .slice(width + 44, width + 55),
  predicted: [-1, 0, 1].map((s) => 32 + 16 * Math.exp((s * 0.41) / 3)),
};
console.log(report.impulse);
fs.writeFileSync(dir + "zoom-model.json", JSON.stringify(report, null, 1));
