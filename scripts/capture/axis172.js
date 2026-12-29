import { decodeMix } from "./mixStock.js";
import { get } from "./closure170.js";
import { transfer } from "../../app/src/core.js";
import { mixSampler } from "../../app/src/spatial.js";
import fs from "node:fs";
import assert from "node:assert/strict";
// Verify the chroma response on retained unmixed pixels. Only invert
// the measured curve for this diagnostic. A clipped output does not
// constrain the direction or magnitude, so exclude it from this subset.
const hash = "2658abebb5e6be236745897c4ebce88fc6821eaad166d1f11ffe736cc5a7dc59";
const scan = await decodeMix(hash);
const lut = Uint8ClampedArray.from(
  transfer(
    [
      [0, 0],
      [58.88, 45.79],
      [100, 100],
    ],
    "Natural",
  ),
);
const inverse = Array.from({ length: 256 }, (_, x) => {
  const d = Math.min(...Array.from(lut, (l) => Math.abs(l - x)));
  const codes = Array.from(lut, (l, i) =>
    Math.abs(l - x) === d ? ((i + 0.5) * 255) / 256 : null,
  ).filter((x) => x !== null);
  return codes.reduce((s, t) => s + t) / codes.length;
});
function uv([r, g, b]) {
  let y = 0.299 * r + 0.587 * g + 0.114 * b;
  return [0.564 * (b - y), 0.713 * (r - y)];
}
const diff = (a, b) => a.map((x, j) => x - b[j]);
const polar = (u, v) => (Math.atan2(v, u) * 180) / Math.PI;
const pins = JSON.parse(fs.readFileSync(".private/cap172/results.json")).refs;
const load = async (batch, id) => {
  const refs = [];
  const data = await get(batch, id, refs);
  assert.deepEqual(
    refs[0],
    pins.find((x) => x.batch === batch && x.id === id),
  );
  return data;
};
const off = await load("stock168-75", "75-ui1-keyoff");
const results = {};
for (const [label, key, batch0, id0, batch1, id1] of [
  ["cyan", [0, 255, 255], "key172-d0", "cyan0", "key172-d1", "cyan1"],
  [
    "factory",
    [115, 255, 0],
    "key169",
    "despill0",
    "stock168-75",
    "75-ui1-chart",
  ],
  ["photo", [115, 255, 0], "key171-75", "despill0", "blind170-75", "photo"],
]) {
  const A = await load(batch0, id0),
    B = await load(batch1, id1),
    [u, v] = uv(key),
    m = Math.hypot(u, v);
  const sample = mixSampler(scan, 480, A.src.height, {
    Fit: "Fill",
    Zoom: 0.78,
    mipUnorm: true,
  });
  const rec = [],
    attr = {
      opaque: 0,
      moved: 0,
      strong: 0,
      zeroAlphaChange: true,
      unclipped: 0,
    };
  for (let i = 0; i < 1920 * A.cut; i += 4) {
    if (A.native[i + 3] !== B.native[i + 3]) attr.zeroAlphaChange = false;
    if (A.native[i + 3] !== 255) continue;
    const a = Array.from(A.native.slice(i, i + 3)),
      b = Array.from(B.native.slice(i, i + 3));
    attr.opaque++;
    const amp = Math.max(...diff(a, b).map(Math.abs));
    if (!amp) continue;
    attr.moved++;
    if (amp < 8) continue;
    attr.strong++;
    if ([...a, ...b].some((x) => x < 2 || x > 253)) continue;
    const [x, y] = uv(
      sample(((i / 4) % 480) + 0.5, Math.floor(i / 1920) + 0.5),
    );
    if (Math.hypot(x - u, y - v) < 255 * 0.36) continue;
    const [p, q] = diff(
      uv(b.map((x) => inverse[x])),
      uv(a.map((x) => inverse[x])),
    );
    const theory = Math.max(0, (x * u + y * v) / m);
    rec.push({ p, q, predicted: theory, actual: Math.hypot(p, q) });
  }
  attr.unclipped = rec.length;
  const avg = (fn) => rec.reduce((s, w) => s + fn(w), 0) / rec.length;
  results[label] = {
    ...attr,
    keyAngle: polar(u, v),
    opposite: polar(-u, -v),
    observed: polar(
      avg((z) => z.p),
      avg((z) => z.q),
    ),
    predicted: avg((z) => z.predicted),
    actual: avg((z) => z.actual),
    magnitudeMae: avg((z) => Math.abs(z.actual - z.predicted)),
  };
  if (label === "cyan") assert.equal(A.r.output.sha256, off.r.output.sha256);
}
fs.writeFileSync(".private/cap172/axis.json", JSON.stringify(results, null, 2));
console.log(results);
