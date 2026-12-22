// Small isolating fixtures for zero-response rows of the active Inspector pass.
import assert from "node:assert/strict";
import { createCanvas } from "@napi-rs/canvas";
import { render } from "../app/src/render.js";
import { layer, graph } from "../app/src/graph.js";
import { gradient } from "../app/src/tone.js";
import { hash, report } from "../scripts/case.js";
import { decode, encode } from "fast-png";
globalThis.OffscreenCanvas = createCanvas;
const make = (f) => ({
  width: 96,
  height: 64,
  data: Uint8ClampedArray.from(
    Array.from({ length: 96 * 64 }, (_, i) => f(i % 96, i)).flat(),
  ),
});
const chart = make((x, i) => [(x * 31) % 256, i % 255, (x ^ i) % 256, 255]),
  white = make(() => [255, 255, 255, 255]);
const islands = make((x, i) =>
  Array(3)
    .fill(
      x % 30 < 9 && Math.floor(i / 96) >= 15 && Math.floor(i / 96) < 25
        ? 255
        : 0,
    )
    .concat(255),
);
const cases = [];
function compare(src, id, key, a, b, ctx, shouldChange) {
  const run = (v) => render(src, graph([layer(id, { ...ctx, [key]: v })]));
  const A = run(a),
    B = run(b),
    again = run(a);
  assert.deepEqual(A.data, again.data);
  assert.equal(hash(decode(encode(B)).data), hash(B.data));
  const diff = [];
  for (let j = 0; j < A.data.length; j += 4)
    if (A.data.subarray(j, j + 4).some((v, k) => B.data[j + k] !== v))
      diff.push(j / 4);
  cases.push({
    source: hash(src.data),
    id,
    key,
    a,
    b,
    ctx,
    count: diff.length,
    changed: shouldChange,
    before: hash(A.data),
    after: hash(B.data),
  });
  assert.equal(!!diff.length, shouldChange, key + " " + JSON.stringify(ctx));
  return diff;
}
for (const Warp of [0, 11])
  compare(chart, 32, "Signal", "RGB", "Chroma", { Warp }, !!Warp);
for (const Spin of [0, -75])
  compare(chart, 42, "Stone", "Prism", "Kaleidoscope", { Spin }, !!Spin);
compare(
  white,
  43,
  "Key",
  "#ffffff",
  "#28fc14",
  { ColorKey: true, SizeMode: "Fixed" },
  true,
);
const p = { Connections: "Solid", Tolerance: 0, Markers: false };
compare(islands, 74, "Minimum", 5, 117, p, true);
for (const [key, a, b] of [
  ["LineWidth", 2, 13],
  ["LineColor", "#c9ff36", "#28fc14"],
  ["Connections", "None", "Solid"],
  ["Connections", "None", "Dashed"],
]) {
  const changed = compare(islands, 74, key, a, b, p, true);
  assert.ok(
    changed.every((i) => Math.floor(i / 96) >= 12 && Math.floor(i / 96) < 28),
  );
}
const ramps = [
  ["#ff0000", "#00ff00"],
  ["#000000", "#ffffff"],
  ["#ff0055", "#ff5500"],
].map((colors) => {
  const sample = gradient(
    colors.map((color, at) => ({ at, color, mode: "Linear", mid: 0.5 })),
    "OKLCH",
  );
  return {
    colors,
    quarters: [0.25, 0.5, 0.75].map((u) =>
      [0, 1, 2].map((k) => Math.round(sample(u, k))),
    ),
  };
});
report("followups6.json", { cases, ramps });
console.log("PASS", cases.length, "conditional / ROI cases");
