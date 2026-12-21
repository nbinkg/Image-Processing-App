import { createCanvas } from "@napi-rs/canvas";
import { specs } from "../app/src/spec.js";
import { graph, layer } from "../app/src/graph.js";
import { render } from "../app/src/render.js";
import { decode } from "fast-png";
import fs from "node:fs";
globalThis.OffscreenCanvas = createCanvas;
let chart = decode(
  fs.readFileSync(
    "effect-still-codex-handoff-v2-qa/inputs/effect-calibration-v1.png",
  ),
);
const small = {
  width: 128,
  height: 128,
  data: new Uint8ClampedArray(128 * 128 * 4).map(
    (v, i) =>
      chart.data[((i / 512) | 0) * 8192 + ((i % 512) >> 2) * 16 + (i % 4)],
  ),
};
let rows = [];
let blocks = { ...small, data: small.data.slice() };
for (let y = 0; y < 128; y++)
  for (let x = 0; x < 128; x++) {
    let j = (y * 128 + x) * 4;
    let q = x % 24 < 10 && y % 24 < 10 ? 255 : (x * 71 + y * 59) % 190;
    blocks.data.set([q, q, q, 255], j);
  }
const diff = (a, b) => a.reduce((n, x, j) => n + (x !== b[j]), 0);
for (let s of specs) {
  let l = layer(s.id),
    run = (node) => render(s.id === 74 ? blocks : small, graph([node])).data;
  let base = run(l),
    again = run(l);
  let row = {
    fixture: s.id === 74 ? "synthetic blocks" : "chart stride 4",
    name: s.name,
    id: s.id,
    defaultChange: diff(base, s.id === 74 ? blocks.data : small.data),
    noise: diff(base, again),
    controls: {},
  };
  for (let [key, c] of Object.entries(s.controls)) {
    let a = structuredClone(l);
    if (c.when) a.params[c.when[0]] = c.when[1];
    if (s.id === 13 && key === "Outline") a.params.Mode = "Edge";
    if (s.id === 34 && key === "Key") a.params.MaskBy = "Key";
    if (s.id === 73 && key === "Outline") a.params.Stroke = 3;
    if ([44, 65].includes(s.id) && key === "Seed") a.params.Map = "Grain";
    if (s.id === 75 && key === "Scale") a.params.Source = "Lines";
    if (s.id === 55 && key === "Backing") a.params.Opaque = true;
    let b = structuredClone(a),
      v = c.value;
    b.params[key] =
      c.type === "select"
        ? c.options[1]
        : c.type === "color"
          ? "#28fc14"
          : c.type === "curve"
            ? [
                [0, 90],
                [100, 10],
              ]
            : c.type === "boolean"
              ? !v
              : c.type === "text"
                ? key === "Offsets"
                  ? ".52,.2"
                  : "1A7"
                : c.step === 1
                  ? Math.round(c.min + (c.max - c.min) * 0.78)
                  : c.min + (c.max - c.min) * 0.78;
    if (s.id === 34 && key === "High") b.params.High = 0.3;
    let x = run(a),
      y = run(b),
      changed = diff(x, y),
      noise = diff(y, run(b)) + diff(x, run(a));
    row.controls[key] = {
      A: a.params[key],
      B: b.params[key],
      context: Object.fromEntries(
        Object.entries(a.params).filter(
          ([k, v]) => JSON.stringify(v) !== JSON.stringify(l.params[k]),
        ),
      ),
      changedBytes: changed,
      repeatDelta: noise,
    };
    if (!changed || noise) console.log(s.id, s.name, key, changed, noise);
  }
  rows.push(row);
}
fs.writeFileSync("qa/controls.json", JSON.stringify(rows, null, 2));
console.log(
  rows.length,
  rows.filter((x) => !x.defaultChange || x.noise).map((x) => x.name),
);
