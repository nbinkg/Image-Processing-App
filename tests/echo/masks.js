import fs from "node:fs";
import { refs, dir } from "./fixtures.js";
import { catalog } from "../../app/src/recipes.js";
import { coverage } from "../../app/src/render.js";
import { gaussian } from "../../app/src/blur.js";
import { catalog as prior } from "../../.private/echo105/old/app/src/recipes.js";
import assert from "node:assert/strict";
const r = refs(),
  a = r[12].data;
const masks = (book) =>
  book.find((x) => x.ref === "preset:echo").node.layers[0].masks;
const [oldShape, oldRange] = masks(prior);
const [shape, range] = masks(catalog);
const samples = [];
for (let y = 3; y < 572; y++)
  for (let x = 3; x < 537; x++) {
    const i = 4 * (540 * y + x);
    let d = 0,
      u = 0,
      v = 0,
      w = 0;
    for (let k = i; k < i + 3; k++) {
      const z = r[9].data[k] - a[k];
      d += z * z;
      u += z * (r[8].data[k] - a[k]);
      v += z * (r[10].data[k] - a[k]);
      w += z * (r[7].data[k] - a[k]);
    }
    // Reject weak denominators before inverting the normal composite.
    if (d >= 900) samples.push({ i, u: u / d, v: v / d, w: w / d });
  }
function check(predicted, key = "v") {
  const sum = [0, 0],
    n = [0, 0];
  for (const row of samples) {
    const k = Number(row.i >= 296 * 540 * 4);
    sum[k] += (predicted(row) - row[key]) ** 2;
    n[k]++;
  }
  return sum.map((v, k) => Math.sqrt(v / n[k]));
}
const report = {
  count: samples.length,
  intersect: check((s) => s.u * s.v, "w"),
  oldShape: check((s) => coverage([oldShape], a, s.i, 540, 720), "u"),
  oldRange: check((s) => coverage([oldRange], a, s.i, 540, 720)),
  models: [],
};
const smooth = (x) => (x < 0 ? 0 : x > 1 ? 1 : x * x * (3 - 2 * x));
for (const weights of [
  [0.2126, 0.7152, 0.0722],
  [0.299, 0.587, 0.114],
]) {
  for (const radius of [0, 1, 1.5, 2, 4]) {
    const data = a.slice();
    for (let i = 0; i < a.length; i += 4)
      data[i + 1] =
        255 *
        smooth(
          (weights.reduce((s, v, k) => s + v * a[i + k], 0) / 255 - 0.03) / 0.5,
        );
    const b = gaussian(data, 540, 720, radius);
    const gaussianPixels = gaussian(a, 540, 720, radius);
    report.models.push({
      weights,
      radius,
      blurThenRange: check(({ i }) =>
        smooth(
          (weights.reduce((s, v, k) => s + v * gaussianPixels[i + k], 0) / 255 -
            0.03) /
            0.5,
        ),
      ),
      rangeThenBlur: check(({ i }) => b[i + 1] / 255),
    });
  }
}
import { graph, layer } from "../../app/src/graph.js";
import { render } from "../../app/src/render.js";
for (const [name, m, k] of [
  ["shape", shape, "u"],
  ["range", range, "v"],
]) {
  const graphWithMask = graph([layer(3, { Exposure: 1 }, { masks: [m] })]);
  const mask = render(r[12], graphWithMask, "0").data;
  report[name] = check((s) => mask[s.i] / 255, k);
}
fs.writeFileSync(dir + "masks.json", JSON.stringify(report, null, 1));
console.log(
  report.count,
  report.oldShape,
  report.oldRange,
  report.shape,
  report.range,
);
assert.ok(report.shape[1] < 0.01 && report.range[1] < 0.04);
