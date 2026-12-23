import fs from "node:fs";
import assert from "node:assert/strict";
import { encode, decode } from "fast-png";
import { layer, graph } from "../../app/src/graph.js";
import { specs } from "../../app/src/spec.js";
import { render } from "../../app/src/render.js";
import { sha } from "../../scripts/lock.js";
const dir = ".private/r104/";
fs.mkdirSync(dir, { recursive: true });
const rows = [];
const settings = {
  CenterX: 0,
  CenterY: 0,
  TiltX: 0,
  TiltY: 0,
  Roundness: 0,
  Irregularity: 0,
  Scale: 0.6,
  Clarity: 1,
  Refraction: 1.5,
  Reflection: 0,
  Chroma: 0,
  Proximity: 0,
  Seed: 22,
  Quality: 12,
};
const variants = {
  base: {},
  dispersion: { Chroma: 0.4 },
  tiltX: { TiltX: 38 },
  tiltY: { TiltY: -29 },
  reflection: { Reflection: 0.65 },
  proximity: { Proximity: 0.6 },
  blur: { Clarity: 0, Proximity: 0.6 },
  quality4: { Clarity: 0, Proximity: 0.6, Quality: 4 },
  quality32: { Clarity: 0, Proximity: 0.6, Quality: 32 },
  neutral: { Refraction: 1 },
  twoFacets: { Facets: 2 },
};
for (let n of [65, 129]) {
  const size = (n - 1) / 2,
    q = 256 / (n - 1);
  function image(fn) {
    const data = new Uint8ClampedArray(n * n * 4);
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) data.set(fn(x, y), 4 * (y * n + x));
    return { width: n, height: n, data };
  }
  const grid = image((x, y) => [x * q, y * q, x * q, 255]);
  const edge = image((x, y) => [
    x * q,
    y * q,
    130,
    x < size ? 0 : x === size ? 128 : 255,
  ]);
  const impulse = image((x, y) => {
    const v =
      (x === size && y === size) || (x === size * 1.25 && y === size + 3)
        ? 255
        : 0;
    return [v, v, v, 255];
  });
  const fixtures = { grid, edge, impulse };
  for (let [key, img] of Object.entries(fixtures))
    fs.writeFileSync(dir + key + n + ".png", encode(img));
  const distinct = new Set();
  for (let Stone of specs[42].controls.Stone.options) {
    const row = { n, Stone, params: { ...settings, Stone }, results: {} };
    for (let [name, params] of Object.entries(variants)) {
      const g = graph([layer(42, { ...row.params, ...params })]);
      const measures = (row.results[name] = {});
      for (let [key, img] of Object.entries(fixtures)) {
        const out = render(img, g),
          a = out.data;
        const png = encode(out);
        assert.equal(sha(decode(png).data), sha(a));
        let area = 0,
          dx = 0,
          dy = 0,
          split = 0,
          mass = 0,
          xm = 0,
          ym = 0,
          peak = 0;
        for (let i = 0; i < a.length; i += 4) {
          const x = (i / 4) % n,
            y = Math.floor(i / 4 / n);
          assert.equal(a[i + 3], img.data[i + 3]);
          if (!a[i + 3]) continue;
          if (key === "grid") {
            const u = (a[i] - img.data[i]) / q,
              v = (a[i + 1] - img.data[i + 1]) / q;
            if (Math.max(Math.abs(x - size), Math.abs(y - size)) > n * 0.46)
              assert.ok(!u && !v);
            if (u || v) area++;
            dx += u * u;
            dy += v * v;
            split += Math.abs(a[i] - a[i + 2]) / q;
          } else if (key === "impulse") {
            const z = a[i + 1];
            mass += z;
            xm += x * z;
            ym += y * z;
            peak = Math.max(peak, z);
          }
        }
        measures[key] = { sha: sha(a) };
        if (key === "grid") {
          Object.assign(measures[key], {
            affected: area,
            rmsX: Math.sqrt(dx) / n,
            rmsY: Math.sqrt(dy) / n,
            meanRB: split / (n * n),
          });
          if (name === "base") {
            distinct.add(sha(a));
            fs.writeFileSync(dir + "glass-" + n + "-" + Stone + ".png", png);
          }
          if (name === "neutral" && Stone !== "Kaleidoscope")
            assert.equal(area, 0);
          if (name === "base" && Stone === "Lens") {
            // On the horizontal axis the local Lens path is 1.6 - .55 r².
            const delta = size / 4,
              r = delta / (0.3 * n);
            const expected = size + delta * (1 - (1.6 - 0.55 * r * r) / 3);
            assert.ok(
              Math.abs(a[4 * (size * n + size + delta)] / q - expected) <=
                0.5 / q,
            );
          }
          if (!params.Chroma) assert.equal(split, 0);
        } else if (key === "impulse")
          Object.assign(measures[key], {
            mass,
            peak,
            centroid: mass ? [xm / mass, ym / mass] : null,
          });
      }
    }
    rows.push(row);
  }
  assert.equal(distinct.size, 12);
}
fs.writeFileSync(
  dir + "glass.json",
  JSON.stringify({ variants, rows }, null, 1),
);
console.log(
  rows.length,
  "stone-size pairs,",
  rows.length * 3 * Object.keys(variants).length,
  "PNG checks",
);
console.log(
  rows
    .filter((r) => r.n === 129)
    .map((r) => [
      r.Stone,
      r.results.base.grid.affected,
      r.results.twoFacets.grid.affected,
    ]),
);
