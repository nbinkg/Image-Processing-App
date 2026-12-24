import { refs, read, dir, score, sky, resize } from "./fixtures.js";
import fs from "node:fs";
const r = refs(),
  result = {};
const boxes = {
  sky,
  leftSky: [5, 10, 155, 65],
  cloud: [420, 20, 486, 56],
  shirt: [235, 455, 314, 525],
  skin: [307, 402, 355, 424],
  hood: [15, 470, 96, 555],
  cap: [235, 96, 266, 121],
};
function stats(img, base) {
  const rows = {};
  for (const [name, box] of Object.entries(boxes))
    rows[name] = score(img, base, box);
  // Split by underlying luma and measure only away from clipping.
  for (let j = 16; j < 240; j += 16) {
    let n = 0,
      sum = 0,
      rg = 0,
      mean = 0,
      dx = 0,
      dy = 0,
      lag = 0;
    const delta = (i) =>
      0.2126 * (img.data[i] - base.data[i]) +
      0.7152 * (img.data[i + 1] - base.data[i + 1]) +
      0.0722 * (img.data[i + 2] - base.data[i + 2]);
    for (let y = 2; y < 572; y++)
      for (let x = 2; x < 540; x++) {
        let i = 4 * (y * 540 + x);
        const a = base.data,
          lum = 0.2126 * a[i] + 0.7152 * a[i + 1] + 0.0722 * a[i + 2];
        if (lum < j || lum >= j + 16) continue;
        const v = delta(i);
        n++;
        mean += v;
        sum += v * v;
        rg += (img.data[i] - a[i] - (img.data[i + 1] - a[i + 1])) ** 2;
        dx += v * delta(i - 4);
        dy += v * delta(i - 2160);
        lag += v * delta(i - 8);
      }
    rows[j] = {
      n,
      luma: Math.sqrt(sum / n),
      rg: Math.sqrt(rg / n),
      bias: mean / n,
      rho: [dx / sum, dy / sum, lag / sum],
    };
  }
  return rows;
}
result.native = stats(r[11], r[12]);
const base = resize(r[0], false);
for (let tag of ["before", "noise", "after"])
  for (let size of ["small", "large"]) {
    const file = dir + tag + "-" + size + "-11.png";
    if (fs.existsSync(file)) result[tag + size] = stats(read(file), base);
  }
console.log(Object.keys(result));
for (let k of Object.keys(result.native))
  console.log(
    k,
    ...Object.values(result).map((o) =>
      [o[k].luma, o[k].rg, ...o[k].rho.slice(0, 2)]
        .map((v) => v.toFixed(2))
        .join("/"),
    ),
  );
fs.writeFileSync(
  dir + "noise-stats.json",
  JSON.stringify({ boxes, result }, null, 2),
);
