// Run after measure140 and both --grade140 browser tests. Compare aligned
// pixel samples; don't infer out-of-gamut values from boundary bytes.
import assert from "node:assert/strict";
import fs from "node:fs";
import { decode } from "fast-png";
import { sha } from "./paper.js";
const dir = ".private/cap140/",
  read = (f) => JSON.parse(fs.readFileSync(dir + f + ".json"));
const a = read("web"),
  b = read("offline"),
  keys = Object.keys(a.memory);
assert.equal(keys.length, 17);
for (const k of keys) {
  assert.match(a[k], /^[a-f0-9]{64}$/);
  assert.equal(a[k], b[k], k);
}
const sheet = decode(fs.readFileSync(dir + "compare.png"));
const cases = read("results");
const output = [];
let y0 = 0;
for (const { tag, cut, metrics } of cases) {
  for (const [i, kind] of ["old", "trial"].entries())
    assert.equal(a[tag + "-" + kind], metrics[i + 1].rgba);
  if (tag === "satPhoto") {
    y0 += cut + 4;
    continue;
  }
  let native;
  for (const [i, m] of metrics.entries()) {
    const pixels = new Uint8Array(480 * cut * 4);
    for (let y = 0; y < cut; y++) {
      const k = 4 * ((y0 + y) * sheet.width + i * 480);
      pixels.set(sheet.data.subarray(k, k + 1920), y * 1920);
    }
    // Guard crop coordinates and compare the native, released, v2 and probe columns.

    const pixel = (x, y) =>
      Array.from(
        pixels.slice((y * 480 + 112 + x) * 4, (y * 480 + 112 + x) * 4 + 3),
      );
    if (!i) {
      native = pixel;
      output.push({ tag, columns: [] });
    }
    const entry = output.at(-1);
    const groups = { gray: [], bothInterior: [], bothBoundary: [], mixed: [] };
    for (const y of [16, 48, 80, 112, 144, 176, 208])
      for (let x = 0; x < 256; x++) {
        const p = pixel(x, y),
          q = native(x, y);
        const edge = (c) => c.some((n) => n === 0 || n === 255);
        const group =
          y === 16
            ? "gray"
            : edge(p) !== edge(q)
              ? "mixed"
              : edge(p)
                ? "bothBoundary"
                : "bothInterior";
        groups[group].push(...p.map((v, j) => Math.abs(v - q[j])));
      }
    if (!i) assert.equal(groups.mixed.length, 0);
    assert.equal(
      groups.bothInterior.length +
        groups.bothBoundary.length +
        groups.mixed.length,
      256 * 6 * 3,
    );
    entry.columns.push({
      rgba: m.rgba,
      roi: sha(pixels),
      green192: pixel(192, 80),
      gray204: pixel(204, 16),
      ...Object.fromEntries(
        Object.entries(groups).map(([k, g]) => [
          k,
          {
            n: g.length / 3,
            mae: g.length ? g.reduce((s, v) => s + v, 0) / g.length : null,
          },
        ]),
      ),
    });
  }
  y0 += cut + 4;
}
assert.equal(y0 - 4, sheet.height);
assert.equal(sheet.width, 1920);
assert.equal(sheet.channels, 4);
console.log(keys.length, "decoded PNG pairs", output.length, "chart cases");
fs.writeFileSync(dir + "boundary.json", JSON.stringify(output, null, 2));
