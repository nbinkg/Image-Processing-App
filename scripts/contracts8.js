// Independent invariants. An unchanged output at a number bound can be
// legitimate when the controlling mode is off. Keep it visible in the ledger.
import fs from "node:fs";
import { createCanvas } from "@napi-rs/canvas";
import { encode, decode } from "fast-png";
import { specs } from "../app/src/spec.js";
import { graph, layer } from "../app/src/graph.js";
import { render } from "../app/src/render.js";
import { hash, rendererLock } from "./case.js";
globalThis.OffscreenCanvas = createCanvas;
function fixture(width, height, hidden) {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const t = x / (width - 1),
        v = 255 * t;
      const i = 4 * (y * width + x),
        b = Math.floor((y * 5) / height);
      const color =
        b === 0
          ? [v, v, v, 255]
          : b === 1
            ? [
                (x % 3 === 0) * 255,
                (x % 3 === 1) * 255,
                (x % 3 === 2) * 255,
                255,
              ]
            : b === 2
              ? [241, 59, 190, v]
              : b === 3
                ? [16, 189, 94, x % 9 < 3 ? 0 : 117]
                : t < 0.5
                  ? [0, 0, 0, 255]
                  : [255, 255, 255, 255];
      data.set(color[3] === 0 ? [hidden, 0, hidden, 0] : color, i);
    }
  return { width, height, data };
}
const failures = [],
  fixtures = [];
for (const [width, height] of [
  [37, 23],
  [256, 32],
]) {
  const a = fixture(width, height, 0),
    b = fixture(width, height, 255);
  const rows = [];
  fixtures.push({ width, height, sha: [hash(a.data), hash(b.data)], rows });
  for (const s of specs) {
    const run = (src, node) => render(src, graph([node])).data;
    const sourceHash = hash(a.data),
      l = layer(s.id);
    const row = { ref: s.ref, bounds: [] };
    rows.push(row);
    const check = (test, cond) => {
      if (!cond) failures.push([width, s.ref, test]);
    };
    const base = run(a, l);
    row.rgba = hash(base);
    check("disabled", hash(run(a, { ...l, enabled: false })) === sourceHash);
    check("opacity 0", hash(run(a, { ...l, opacity: 0 })) === sourceHash);
    const other = run(b, l);
    let delta = 0;
    for (let j = 0; j < base.length; j += 4) {
      if (
        base[j + 3] !== other[j + 3] ||
        (base[j + 3] && [0, 1, 2].some((k) => base[j + k] !== other[j + k]))
      )
        delta++;
    }
    row.visibleDiff = delta;
    check("hidden RGB visible", delta === 0);
    check(
      "PNG",
      hash(
        decode(encode({ width, height, data: base, channels: 4, depth: 8 }))
          .data,
      ) === row.rgba,
    );
    if (width === 37)
      for (const [name, c] of Object.entries(s.controls)) {
        if (c.type !== "number") continue;
        for (const value of [c.min, c.max]) {
          try {
            const node = layer(s.id, { [name]: value }),
              out = run(a, node),
              sha = hash(out);
            check(
              name + " " + value,
              out.length === base.length && hash(run(a, node)) === sha,
            );
            row.bounds.push({ name, value, sha, changed: sha !== row.rgba });
          } catch (e) {
            failures.push([width, s.ref, name, value, e.message]);
          }
        }
      }
    check("A/B/A", hash(run(a, l)) === row.rgba && hash(a.data) === sourceHash);
  }
}
const bounds = fixtures[0].rows.flatMap((r) => r.bounds);
console.log(
  "bounds",
  bounds.length,
  "changed",
  bounds.filter((r) => r.changed).length,
  "failures",
  failures,
);
fs.writeFileSync(
  "qa/v101/contracts.json",
  JSON.stringify({ rendererLock, fixtures, failures }),
);
if (failures.length) process.exitCode = 1;
