import fs from "node:fs";
import path from "node:path";
import { digest, png, regions } from "./paper.js";

// G-channel response at straight, high-contrast transitions, normalized by
// the original step and Amount. This is not an inferred native UV field.
function response(on, off, amount) {
  const read = (x, y) => {
    const i = (y * 512 + x) * 4 + 1;
    return Math.abs(on[i] - off[i]);
  };
  const samples = { vertical: [], horizontal: [], interior: [], stripes: [] };
  for (let y = 306; y < 414; y++) {
    for (let x = 258; x < 382; x++) {
      const v = x % 8 === 0 || x % 8 === 7,
        h = y % 8 === 0 || y % 8 === 7;
      if (v && h) continue;
      samples[v ? "vertical" : h ? "horizontal" : "interior"].push(
        read(x, y) / (255 * amount),
      );
    }
    for (let x = 390; x < 510; x++)
      if ([0, 1, 2, 15].includes(x % 16))
        samples.stripes.push(read(x, y) / (235 * amount));
  }
  const profile = Object.fromEntries(
    Object.entries(samples).map(([name, a]) => [
      name,
      {
        count: a.length,
        unchanged: a.filter((v) => v === 0).length / a.length,
        rms: Math.sqrt(a.reduce((s, x) => s + x * x, 0) / a.length),
        p90: a.toSorted((a, b) => a - b)[Math.floor(0.9 * a.length)],
      },
    ]),
  );
  const mae = {};
  for (const [key, [x0, y0, x1, y1]] of Object.entries(regions)) {
    let total = 0;
    for (let y = y0; y < y1; y++)
      for (let x = x0; x < x1; x++) {
        const i = (y * 512 + x) * 4;
        for (let k = 0; k < 3; k++) total += Math.abs(on[i + k] - off[i + k]);
      }
    mae[key] = total / (3 * (x1 - x0) * (y1 - y0));
  }
  return { profile, mae };
}

export function pairs(root, dir, data) {
  const read = (row, revision) => {
    const file = revision
      ? row.locals.find((l) => l.revision === revision).file
      : row.output.file;
    return png(fs.readFileSync(path.join(revision ? dir : root, file))).data;
  };
  return data.cases
    .filter((r) => r.pairedWith && r.output)
    .map((off) => {
      const on = data.cases.find((r) => r.key === off.pairedWith);
      const expected = structuredClone(on.target.graph);
      const p = expected.layers[0].params;
      if (p.Distortion !== 1) throw Error("BLOCKED_PAIR");
      p.Distortion = 0;
      if (digest(expected) !== digest(off.target.graph))
        throw Error("BLOCKED_PAIR");
      return {
        on: on.target.id,
        off: off.target.id,
        rows: [null, 3, 4].map((v) => ({
          revision: v ?? "native",
          ...response(read(on, v), read(off, v), p.Amount),
        })),
      };
    });
}
