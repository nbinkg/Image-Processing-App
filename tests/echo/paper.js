import { refs, dir, read } from "./fixtures.js";
import fs from "node:fs";
const r = refs();
function transfer(A, B) {
  const a = A.data,
    b = B.data,
    observations = [];
  for (const [l, t, u, v] of [
    [10, 10, 530, 296],
    [10, 296, 530, 572],
  ]) {
    const rows = [];
    for (const [min, max] of [
      [0, 8],
      [8, 32],
      [32, 256],
    ]) {
      const result = [];
      for (let k = 0; k < 3; k++) {
        let count = 0,
          xy = 0,
          xx = 0,
          sum = 0,
          negative = 0,
          mean = 0;
        const samples = [];
        for (let y = t; y < v; y++)
          for (let x = l; x < u; x++) {
            const i = 4 * (y * 540 + x) + k,
              H = 255 - a[i];
            if (H < 70) continue;
            let edge = 0;
            for (let j of [-4, 4, 2160, -2160])
              edge = Math.max(edge, Math.abs(a[i] - a[i + j]));
            if (edge < min || edge >= max) continue;
            const d = b[i] - a[i];
            count++;
            xy += H * d;
            xx += H * H;
            sum += d * d;
            negative += d < 0;
            mean += d;
            samples.push(d / H);
          }
        const avg = xy / xx,
          rms = Math.sqrt((sum - (xy * xy) / xx) / xx);
        result.push({
          count,
          avg,
          rms,
          negative: negative / count,
          delta: mean / count,
        });
      }
      rows.push({ min, max, result });
    }
    observations.push(rows);
  }
  return observations;
}
function texture(A, B) {
  const a = A.data,
    b = B.data;
  function point(i) {
    if (a[i] > 150 || Math.abs(a[i] - a[i + 4]) > 6) return null;
    return (b[i] - a[i]) / (255 - a[i]);
  }
  const lags = [];
  for (let d of [
    4, 2160, 8, 4320, 16, 8640, 32, 17280, 64, 34560, 128, 69120, 256, 138240,
  ]) {
    let x = 0,
      y = 0,
      xx = 0,
      yy = 0,
      xy = 0,
      n = 0;
    for (let j = 1; j < 572; j++)
      for (let k = 1; k < 540 - (d < 2160 ? d / 4 : 1) - 1; k++) {
        const i = (540 * j + k) * 4 + 1,
          u = point(i),
          v = point(i + d);
        if (u == null || v == null) continue;
        n++;
        x += u;
        y += v;
        xx += u * u;
        yy += v * v;
        xy += u * v;
      }
    lags.push(
      (xy - (x * y) / n) / Math.sqrt((xx - (x * x) / n) * (yy - (y * y) / n)),
    );
  }
  return lags;
}
const report = {};
for (const [name, A, B] of [
  ["solo", r[12], r[13]],
  ["stack", r[6], r[5]],
  ...["before", "first", "paper", "after"].flatMap((tag) =>
    fs.existsSync(dir + tag + "-small-13.png")
      ? [[tag, r[12], read(dir + tag + "-small-13.png")]]
      : [],
  ),
]) {
  const t = transfer(A, B),
    rho = texture(A, B);
  report[name] = { t, rho };
  console.log(name, rho.map((v) => +v.toFixed(2)).join(" "));
  for (const section of t)
    for (const row of section.filter((q) => q.min !== 8))
      console.log(
        row.min,
        row.result
          .map((x) =>
            [x.avg, x.rms, x.negative].map((k) => k.toFixed(3)).join("/"),
          )
          .join(" "),
      );
}
fs.writeFileSync(dir + "paper-stats.json", JSON.stringify(report, null, 1));
