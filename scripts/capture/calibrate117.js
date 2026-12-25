// Bounded, offline screening. No native pixels in the application.
// The training set consists only of generated charts with readback.
import fs from "node:fs";
import assert from "node:assert/strict";
import { decode } from "fast-png";
import { fixture } from "./fixtures117.js";
import { sha } from "./paper.js";
import { write } from "./store.js";
import { rankCandidates } from "./evaluate.js";
import { adaptivePalette } from "../../app/src/draw.js";
import { sampledPalette } from "../../app/src/dither.js";
import { runPath } from "./session.js";
const start = performance.now(),
  root = runPath("swatches117");
const scenes = fs
  .readdirSync(root)
  .filter((k) => k.endsWith(".json"))
  .sort()
  .map((file) => {
    const p = JSON.parse(fs.readFileSync(root + "/" + file));
    const b = fixture(p.kind, p.size);
    assert(p.complete && sha(b) === p.sha);
    return {
      name: file,
      role: "train",
      im: decode(b),
      goals: p.observations.map((o) =>
        o.swatches.map((s) =>
          s
            .slice(1)
            .match(/../g)
            .map((x) => parseInt(x, 16)),
        ),
      ),
    };
  });
// Ordered distance, penalize missing or duplicated slots independently of output MAE.
function swatchLoss(mode, { im, goals }) {
  const { data, width, height } = im;
  return (
    goals.reduce((sum, g) => {
      const colors =
        mode === "population"
          ? adaptivePalette(data, g.length, false, false, false, true)
          : sampledPalette(data, width, height, g.length, mode);
      return (
        sum +
        g.reduce(
          (n, p, i) =>
            n +
            (colors[i]
              ? p.reduce((v, c, j) => v + Math.abs(c - colors[i][j]), 0) / 3
              : 255),
          0,
        ) /
          g.length
      );
    }, 0) / goals.length
  );
}
const ranks = rankCandidates(["population", 32, 64, 128], scenes, swatchLoss);
const file = ".private/cap117/calibration.json";
write(file, {
  scenes: scenes.map((s) => s.name),
  ranks,
  ms: performance.now() - start,
});
console.log(ranks.map((r) => [r.candidate, r.mean]));

// Independent one-dimensional probes on the top-left gray chart only.
// Bounds come from the 128 inversion and the two-axis 256 repeat.
const plan = JSON.parse(
  fs.readFileSync(runPath("dither117-steps") + "/manifest.json"),
);
const [first, repeat] = plan.cases;
assert.equal(first.target.pattern, 2);
assert.equal(repeat.repeatOf, first.key);
assert(
  repeat.output.repeat.sameRGBA &&
    first.attempts[0].file !== repeat.attempts[0].file,
);
const input = fs.readFileSync(
  runPath("dither117-steps") + "/" + first.output.file,
);
assert.equal(sha(input), first.output.sha256);
const { width, height, data } = decode(input);
assert.equal(width, 512);
assert.equal(height, 512);
const value = (x, y) => data[4 * (x + y * width)] === 255;
const mismatch = (dx, dy) => {
  let misses = 0,
    n = 0;
  for (let y = 0; y + dy < 256; y++)
    for (let x = 0; x + dx < width; x++) {
      misses += value(x, y) !== value(x + dx, y + dy);
      n++;
    }
  return { dx, dy, misses, correlation: 1 - (2 * misses) / n };
};
const best = (loss) =>
  Array.from({ length: 256 }, (_, phase) => ({ phase, loss: loss(phase) }))
    .sort((a, b) => a.loss - b.loss)
    .slice(0, 3);
const errors = (f, n) => {
  let e = 0;
  for (let y = 0; y < n; y++)
    for (let x = 0; x < 256; x++) e += value(x, y) !== f(x, y) > 125;
  return e;
};
const x = best((k) => errors((x) => (x * k) & 255, 1));
const forms = {
  xor: best((k) => errors((u, v) => ((u ^ (v * k)) * x[0].phase) & 255, 16)),
  sum: best((k) => errors((u, v) => ((u + v * k) * x[0].phase) & 255, 16)),
};
write(".private/cap117/period.json", {
  x,
  forms,
  shifts: [
    [1, 0],
    [0, 1],
    [128, 0],
    [0, 128],
    [128, 128],
    [256, 0],
  ].map(([u, v]) => mismatch(u, v)),
  ms: performance.now() - start,
});
console.log(x[0], forms.xor[0], forms.sum[0]);
