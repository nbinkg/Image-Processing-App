// Run after replay182.mjs --group183. Independent of the old stored predictions.
import fs from "node:fs";
import { decode } from "fast-png";
import assert from "node:assert/strict";
import { sha } from "../../scripts/capture/paper.js";
import { layer, operatorFlags } from "../../app/src/graph.js";
import { resolvePalette } from "../../app/src/draw.js";

const dir = ".private/cap183/";
const json = (name) => JSON.parse(fs.readFileSync(name));
const fresh = json(dir + "review.json").rows.filter((row) =>
  row.tag.startsWith("count-"),
);
const panels = [];
for (const id of ["full", "blind"]) {
  const root = ".private/capture/dither182-" + id + "/";
  const input = json(root + "manifest.json").input;
  const b = fs.readFileSync(root + input.file);
  const { read, sha: source } = json(".private/cap182/" + id + "-read.json");
  assert.equal(sha(b), source);
  assert.equal(input.sha256, source);
  const src = decode(b);
  const p = fresh.find((row) => row.tag === "count-" + id).params;
  for (const { colors, goal, state } of read) {
    assert.deepEqual(
      state.controls[4].inputs.slice(0, colors).map((v) => v.value),
      goal,
    );
    const run = (operatorVersion) => {
      const node = layer(30, { ...p, Colors: colors }, { operatorVersion });
      const { palette } = resolvePalette(
        { ...node.params, ...operatorFlags(node) },
        src.data,
        src.width,
        src.height,
      );
      return palette.map((rgb) => "#" + Buffer.from(rgb).toString("hex"));
    };
    const current = run(8);
    assert.deepEqual(current, goal, id + " " + colors);
    panels.push({ id, source, colors, goal, prior: run(7), current });
  }
}
assert.equal(panels.length, 28);
// Average luma, mean absolute difference and RMS between adjacent cells.
// Report changed-neighbour density separately. Native random phase is unknown.
const fields = fresh.map((row) => {
  const { data, width, height } = decode(
    fs.readFileSync(dir + row.tag + ".png"),
  );
  const n = row.params.Scale,
    w = width / 3;
  assert.equal(n, 2);
  assert.equal(row.params.Pattern, "Random");
  const luma = (k) =>
    0.2126 * data[k] + 0.7152 * data[k + 1] + 0.0722 * data[k + 2];
  const columns = [0, 1, 2].map((i) => {
    let sum = 0,
      delta = 0,
      sq = 0,
      changes = 0,
      count = 0;
    for (let y = 0; y < height - n; y += n)
      for (let x = 0; x < w - n; x += n) {
        const k = 4 * (y * width + i * w + x),
          v = luma(k);
        sum += v;
        count++;
        for (const step of [4 * n, 4 * n * width]) {
          const d = v - luma(k + step);
          delta += Math.abs(d);
          sq += d * d;
          changes += d !== 0;
        }
      }
    return {
      mean: sum / count,
      absolute: delta / (2 * count),
      rms: Math.sqrt(sq / (2 * count)),
      changedPercent: (100 * changes) / (2 * count),
    };
  });
  return {
    tag: row.tag,
    native: columns[0],
    before: columns[1],
    after: columns[2],
  };
});
fs.writeFileSync(
  dir + "adaptive.json",
  JSON.stringify({ panels, fields }, null, 2),
);
console.log(
  panels.length,
  "panel readings,",
  fields.length,
  "opaque random fields",
);
