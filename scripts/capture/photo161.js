import assert from "node:assert/strict";
import { json, receipt, errors, dir, read, save, sheet } from "./color161.js";
import { predict } from "./temperature154.js";
import { sha } from "./paper.js";
import { graph, layer } from "../../app/src/graph.js";
import { render } from "../../app/src/render.js";
const t = performance.now(),
  lock = json(dir + "freeze-photo.json");
assert.equal(sha(read(dir + "matrix.json")), lock.matrix);
const M = json(dir + "matrix.json").fitRows.map((x) => x.row);
const { src, r, panel, native, meta, cut } = await receipt(
  "temperature161-photo",
);
assert.equal(meta.input, lock.input);
assert.equal(cut, lock.cut);
assert.ok(Date.parse(r.attempts[0].started) > Date.parse(lock.time));
assert.deepEqual(panel.numbers.slice(0, 4), [100, ...lock.state]);
assert.deepEqual(
  r.readback.layerState
    .filter((l) => l.eye === "Hide layer")
    .map((l) => l.name),
  ["color temperature"],
);
const [DarkKelvin, HighlightKelvin, Gamma] = lock.state;
const old = render(
  src,
  graph([layer(9, { DarkKelvin, HighlightKelvin, Gamma, Warmth: 0, Tint: 0 })]),
).data;
const predicted = [1, Gamma].map((g) => predict(src.data, M, g));
assert.deepEqual(
  predicted.map((a) => sha(a)),
  [lock.encoded, lock.power],
);
const trial = predicted[1],
  scores = [old, ...predicted].map((a) => errors(native, a, cut));
const clipped = (i) =>
  [0, 1, 2].some((k) => native[i + k] === 0 || native[i + k] === 255);
const z = errors(native, trial, cut, clipped),
  f = errors(native, trial, cut, (i) => !clipped(i));
sheet("temperature-photo", [{ images: [native, old, trial], cut }]);
save("temperature-photo", {
  meta,
  lock,
  scores,
  clipped: z,
  free: f,
  ms: performance.now() - t,
});
console.log(
  scores.map((x) => [x.mae, x.max]),
  z.n,
  z.mae,
  f.n,
  f.mae,
);
