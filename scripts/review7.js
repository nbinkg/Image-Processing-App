import { parse } from "csv-parse/sync";
import fs from "node:fs";
import { root, report, hash } from "./case.js";

import { layer, graph } from "../app/src/graph.js";
import { render } from "../app/src/render.js";
import { createCanvas } from "@napi-rs/canvas";
import assert from "node:assert/strict";
import limits from "../tests/renderer-deltas7.json" with { type: "json" };
globalThis.OffscreenCanvas = createCanvas;
const read = (p) => JSON.parse(fs.readFileSync(root + p + ".json"));
const rows = (dir) =>
  parse(fs.readFileSync(dir + "/fields.csv"), { bom: true, columns: true });
const queue = [];
for (const dir of ["qa/v6/runs/qa6-7966d31-01", root]) {
  const list = [];
  for (const row of rows(dir)) {
    if (!row.raster.startsWith("[") || !row.add.startsWith("[")) continue;
    const local = JSON.parse(row.raster),
      raw = JSON.parse(row.add);
    if (raw.length !== 1 || local.length !== 1) continue;
    const a = raw[0],
      b = local[0];
    if (
      !["color:color", "checkbox:boolean", "number:number"].includes(
        a.type + ":" + b.type,
      )
    )
      continue;
    const sameRange =
      a.type === "number" && +a.min === b.min && +a.max === b.max;
    list.push({
      id: row.field,
      row: row.historicalRow,
      label: row.label,
      type: a.type,
      observed: a,
      reset: row.reset,
      add: b.value,
      localRange: [b.min, b.max, b.step],
      sameRange,
      outside: a.type === "number" && (+a.value < b.min || +a.value > b.max),
      stepDiff: sameRange && +a.step !== b.step,
      diff: String(a.value).toLowerCase() !== String(b.value).toLowerCase(),
      status: "CANDIDATE_ONLY",
      needs: row.needs,
    });
  }
  const counts = Object.fromEntries(
    ["color", "checkbox", "number"].map((k) => {
      const a = list.filter((r) => r.type === k);
      return [
        k,
        {
          total: a.length,
          diff: a.filter((r) => r.diff).length,
          outside: a.filter((r) => r.outside).length,
          sameRange: a.filter((r) => r.sameRange).length,
          stepDiff: a.filter((r) => r.stepDiff).length,
        },
      ];
    }),
  );
  queue.push({ dir, counts, list });
}
report("candidate-review.json", queue);
const trace = read("trace"),
  factory = read("factory");
const dither = Object.entries(trace).flatMap(([ref, a]) =>
  a.trace
    .filter((t) => t.operator === "effect:dither")
    .map((t) => ({
      ref,
      slot: t.slot,
      instance: t.instance,
      palette: t.palette,
      colors: t.fields.Colors.value,
      ordered: t.fields.Swatches.value,
      mode: t.fields.Palette.value,
      gamma: t.fields.Gamma.value,
      strength: t.fields.Strength.value,
      pattern: t.fields.Pattern.value,
      distance: t.fields.Distance.value,
      scale: t.fields.Scale.value,
      warning:
        "Raster pattern, distance and sampling. Vendor indices unverified.",
    })),
);
report("dither.json", dither);
const deltas = [],
  zero = [],
  unexpected = [];
for (const kind of ["active6", "options6"]) {
  const data = read(kind);
  for (const r of data.rows) {
    if (r.response) zero.push([kind, r.id, r.key, r.value]);
    if (r.status !== "NODE_DIFFERENCE") continue;
    const key = [
      kind,
      r.id,
      r.key,
      ...(kind === "options6" ? [r.readback] : []),
    ].join("/");
    const prior = limits[key],
      d = r.delta;
    deltas.push({ key, ...d });
    if (
      !prior ||
      d.channels > prior[0] ||
      d.maximum > prior[1] ||
      d.alpha > prior[2]
    )
      unexpected.push(key);
  }
}
// Trigger ambiguous controls on separated components, a warped signal and a rotated prism.
const w = 128,
  h = 96,
  data = new Uint8ClampedArray(w * h * 4);
for (let y = 0; y < h; y++)
  for (let x = 0; x < w; x++) {
    const on =
      (x > 10 && x < 24 && y > 8 && y < 20) ||
      (x > 82 && x < 120 && y > 32 && y < 69);
    data.set(on ? [255, 255, 255, 255] : [x, 0, y, 255], 4 * (x + y * w));
  }
const repeat = [];
for (const [id, k, a, b, params] of [
  [32, "Signal", "RGB", "Chroma", { Warp: 9 }],
  [42, "Stone", "Prism", "Kaleidoscope", { Spin: -75 }],
  [74, "Minimum", 5, 117, {}],
  [74, "LineWidth", 1, 13, { Connections: "Solid" }],
  [74, "LineColor", "#00cc00", "#dd1133", { Connections: "Solid" }],
  ...["Solid", "Dashed", "Arched", "Smooth"].map((k) => [
    74,
    "Connections",
    "None",
    k,
    {},
  ]),
]) {
  const run = (x) =>
    hash(
      render(
        { width: w, height: h, data },
        graph([layer(id, { ...params, [k]: x })]),
      ).data,
    );
  const A = run(a),
    B = run(b);
  assert.equal(run(a), A);
  repeat.push({
    id,
    k,
    a,
    b,
    params,
    A,
    B,
    response: A === B ? "INCONCLUSIVE" : "PASS_ENGINE",
  });
}
report("renderer-review.json", { deltas, unexpected, zero, repeat });
console.log(
  queue.map((q) => q.counts),
  dither.length,
  "dither",
  deltas.length,
  "deltas",
  zero.length,
  "inconclusive",
  repeat.filter((q) => q.A !== q.B).length,
  "followup responses",
);
assert.deepEqual(unexpected, []);
assert.equal(factory.checks.length, 220);
assert.ok(repeat.every((r) => r.response === "PASS_ENGINE"));
