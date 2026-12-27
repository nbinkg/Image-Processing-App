// QA only, following footprint138. Inject one raw Global pair into a private
// copy of the pinned operator. No attempt to recover raw controls from HEX.
import fs from "node:fs";
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
import { sha } from "./paper.js";
import { lab } from "../../app/src/tone.js";
import { operatorFlags } from "../../app/src/graph.js";
const source = fs.readFileSync("app/src/tone.js", "utf8");
assert.equal(
  sha(source),
  "690a067de15687b8f5da5a2c42de0e5c3593dadea83fc7a683d870e5314d738b",
);
const point = "  const zones = Array.from({ length: 2049 }";
assert.equal(source.split(point).length, 2);
const probe = ".private/cap140/probe.mjs";
fs.mkdirSync(".private/cap140", { recursive: true });
fs.writeFileSync(
  probe,
  source
    .replaceAll('from "./', 'from "../../app/src/')
    .replace(
      point,
      "  if (p.globalAB) [tint[5][1], tint[5][2]] = p.globalAB;\n" + point,
    ),
);
const { tone } = await import(pathToFileURL(probe));
// scripts/settings10.js tint(), used ONLY to reproduce Raster's baseline.
export function hex(r, h) {
  return (
    "#" +
    [0, 4, 2]
      .map((k) =>
        Math.round(
          128 +
            127 *
              r *
              Math.max(
                -1,
                Math.min(1, 2 * Math.abs(((h / 60 + k) % 6) - 3) - 3),
              ),
        )
          .toString(16)
          .padStart(2, "0"),
      )
      .join("")
  );
}
export function polar(radius, hue) {
  assert.ok(radius >= 0 && radius <= 1 && hue >= 0 && hue <= 360);
  const t = (hue * Math.PI) / 180;
  return [0.15 * radius * Math.cos(t), 0.15 * radius * Math.sin(t)];
}
export function trial(img, l, ref, r, h) {
  assert.ok(
    l.id === 0 &&
      l.enabled &&
      !l.archived &&
      !l.masks.length &&
      l.opacity === 1 &&
      l.blend === "Normal" &&
      l.params.Strength === 1 &&
      l.params.PreserveLightness &&
      l.params.Model === "Oklab",
  );
  const p = { ...l.params, ...operatorFlags(l) };
  assert.ok(p.saturateGrade);
  const run = (params) =>
    tone(0, new Uint8ClampedArray(img.data), img.width, img.height, params);
  assert.equal(
    sha(run(p)),
    sha(ref.data),
    "unmodified probe must reproduce v2 render",
  );
  return { ...img, data: run({ ...p, globalAB: polar(r, h) }) };
}
const linear = (v) =>
  v <= 10 ? v / 3294.6 : ((v / 255 + 0.055) / 1.055) ** 2.4;
// Each gray level counted once, not weighted by the number of repeated rows.
export function samples(img) {
  return Array.from({ length: 256 }, (_, x) => {
    const i = 4 * (480 * 16 + 112 + x),
      rgb = Array.from(img.data.slice(i, i + 3));
    const base = lab(...Array(3).fill(linear(x)));
    const [L, a, b] = lab(...rgb.map(linear)).map((v, i) => v - base[i]);
    return {
      x,
      rgb,
      free: rgb.every((v) => v > 0 && v < 255),
      L,
      a,
      b,
      C: Math.hypot(a, b),
      h: ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360,
    };
  });
}
export function stats(s) {
  const n = s.length;
  if (!n) return { n };
  const avg = (k) => s.reduce((t, a) => t + a[k], 0) / n;
  const L = avg("L"),
    a = avg("a"),
    b = avg("b"),
    meanC = avg("C");
  return {
    n,
    first: s[0].x,
    last: s.at(-1).x,
    L,
    a,
    b,
    C: Math.hypot(a, b),
    h: ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360,
    maxAbsL: Math.max(...s.map((x) => Math.abs(x.L))),
    sdC: Math.sqrt(s.reduce((t, x) => t + (x.C - meanC) ** 2, 0) / n),
  };
}
