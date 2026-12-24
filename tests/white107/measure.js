import {
  A,
  B,
  C,
  D,
  dir,
  src,
  scaled,
  op,
  run,
  measure,
  resize,
  roundtrip,
  files,
} from "./fixtures.js";
import fs from "node:fs";
import assert from "node:assert/strict";
import { encode } from "fast-png";
import { hash } from "../echo/fixtures.js";
const before = process.argv.includes("--baseline");
const meta = "qa/v101/white107/",
  report = { files, roi: [0, 0, 576, 572], base: measure(scaled, A), rows: [] };
const record = (name, img, ref, extras = {}) => {
  const item = {
    name,
    rgba: hash(img.data),
    ...extras,
    error: measure(img, ref),
    sensitivity: measure(img, ref, [0, 0, 576, 650]),
    signal: measure(img, A),
  };
  report.rows.push(item);
  fs.writeFileSync(dir + name + ".png", encode(img));
  console.log(
    name,
    item.error.mae.toFixed(4),
    item.signal.luma.toFixed(3),
    item.signal.rg.toFixed(3),
    item.signal.rho.map((v) => v.toFixed(3)).join("/"),
  );
};
fs.mkdirSync(dir, { recursive: true });
for (const [name, target, id, params] of [
  ["B", B, 61, {}],
  ["C", C, 61, { Contrast: 0 }],
  ["D", D, 76, {}],
]) {
  record(name + "-nativeDelta", A, target);
  for (const v of before || id === 76 ? [1, 2] : [1, 2, 3]) {
    const layer = op(id, v, params);
    const full = roundtrip(run(src, layer));
    record(name + v + "-full", resize(full), target, {
      layer,
      fullRGBA: hash(full.data),
    });
    record(name + v + "-direct", roundtrip(run(scaled, layer)), target, {
      layer,
    });
  }
}
const hypothesis = {
  ...A,
  data: A.data.map((v, i) =>
    i % 4 === 3 ? v : Math.round(v + 0.77 * 0.5 * (255 - v)),
  ),
};
record("C-screen", hypothesis, C);
for (const [id, a] of [
  [B, "B"],
  [C, "C"],
  [D, "D"],
])
  report["native" + a] = measure(id, A);
if (before)
  fs.writeFileSync(
    meta + "baseline.json",
    JSON.stringify(report, null, 1) + "\n",
    { flag: "wx" },
  );
else {
  const old = JSON.parse(fs.readFileSync(meta + "baseline.json"));
  assert.deepEqual(old.files, files);
  for (const r of old.rows)
    assert.deepEqual(
      JSON.parse(JSON.stringify(report.rows.find((x) => x.name === r.name))),
      r,
      r.name,
    );
  for (const k of ["direct", "full"]) {
    const mae = (s) =>
      report.rows.find((x) => x.name === s + "-" + k).error.mae;
    assert.ok(mae("C3") < 1 && mae("C3") < mae("C1"));
    assert.ok(mae("B3") < mae("B1"));
  }
  fs.writeFileSync(meta + "after.json", JSON.stringify(report, null, 1) + "\n");
}
