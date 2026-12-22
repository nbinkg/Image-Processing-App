import fs from "node:fs";
import { createHash } from "node:crypto";
import { encode, decode } from "fast-png";
import { layer, graph } from "../app/src/graph.js";
import { render } from "../app/src/render.js";
import { naturalCurve, transfer } from "../app/src/core.js";
import book from "../app/src/recipe-settings.json" with { type: "json" };
import panels from "../qa/v3/panels.json" with { type: "json" };
import { privateChart } from "./inputs.js";
const sha = (d) => createHash("sha256").update(d).digest("hex");
const rows = [];
for (const [ref, preset] of Object.entries(book.presets))
  for (const slot of preset.order) {
    const { id, instance, params } = preset.slots[slot];
    if (id !== 2) continue;
    const panel = panels[ref].ui.find((x) => x.instance === instance);
    const fields = panel.controls.filter((c) => c.uiPointRatios);
    const curves = fields.map(({ label, uiPointRatios }, i) => {
      const key = ["Master", "Red", "Green", "Blue"][i];
      const observed = uiPointRatios.map(([x, y]) => [
        Math.round(x * 10000) / 100,
        Math.round((1 - y) * 10000) / 100,
      ]);
      const saved = params[key];
      return {
        label,
        key,
        observed,
        saved,
        maxKnotDeltaPct:
          saved.length === observed.length
            ? Math.max(
                ...saved.flatMap(([x, y], j) => [
                  Math.abs(x - observed[j][0]),
                  Math.abs(y - observed[j][1]),
                ]),
              )
            : null,
      };
    });
    rows.push({
      ref,
      slot,
      instance,
      interpolation: params.Interpolation,
      source: panels[ref].source,
      curves,
      geometry: curves.some((c) => c.maxKnotDeltaPct === null)
        ? "COUNT_DIFF"
        : curves.some((c) => c.maxKnotDeltaPct > 0.51)
          ? "POSITION_DIFF"
          : "WITHIN_0.51pp",
      savedNative: "UNKNOWN",
    });
  }
const plateau = [
  [0, 0],
  [25.35, 50.24],
  [74.64, 50.24],
  [100, 100],
];
const inputs = [64, 96, 128, 160, 192];
const summary = {
  inputs,
  plateau,
  graphOnly: [127, 140, 128, 117, 130],
  Legacy: inputs.map((i) => transfer(plateau)[i]),
  Natural: inputs.map((i) => transfer(plateau, "Natural")[i]),
  count: rows.length,
  presets: new Set(rows.map((r) => r.ref)).size,
  geometry: Object.groupBy(
    rows.map((r) => r.geometry),
    (x) => x,
  ),
};
summary.geometry = Object.fromEntries(
  Object.entries(summary.geometry).map(([k, v]) => [k, v.length]),
);
console.log(summary);
fs.writeFileSync(
  "qa/v9/knots.json",
  JSON.stringify({ summary, rows }, null, 2),
);
const paths = [
  privateChart,
  ...["", " (1)"].map(
    (s) => "DOTAudit/effect-calibration-v1-effectapp" + s + ".png",
  ),
];
if (!paths.every((p) => fs.existsSync(p))) {
  console.log("BLOCKED_REFERENCE");
  process.exit(0);
}
const files = paths.map((p) => fs.readFileSync(p)),
  [src, reset, curve] = files.map((b) => decode(b));
for (let v of [src, reset, curve])
  if (
    v.width !== src.width ||
    v.height !== src.height ||
    v.channels !== 4 ||
    v.depth !== 8
  )
    throw Error("unexpected input");
const { width, height } = src;
const stop = height - 80;
const params = {
  Master: [
    [0, 0],
    [50, 75],
    [100, 100],
  ],
  Red: [
    [0, 0],
    [50, 25],
    [100, 100],
  ],
};
function compare(data, native) {
  const d = native.data;
  const metrics = [];
  for (const [from, to] of [
    [0, stop],
    [0, 80],
    [128, stop],
  ]) {
    const abs = [0, 0, 0, 0],
      max = [0, 0, 0, 0];
    let changed = 0;
    for (let i = from * width * 4; i < to * width * 4; i += 4) {
      let delta = false;
      for (let k = 0; k < 4; k++) {
        const dif = Math.abs(data[i + k] - d[i + k]);
        abs[k] += dif;
        max[k] = Math.max(max[k], dif);
        delta ||= dif !== 0;
      }
      changed += +delta;
    }
    const count = width * (to - from);
    metrics.push({
      from,
      to,
      count,
      changed,
      max,
      mae: abs.map((n) => n / count),
    });
  }
  return metrics;
}
const tests = {};
for (let [name, p, target] of [
  ["reset", {}, reset],
  ["combined", params, curve],
  ["legacy", { ...params, Interpolation: "Legacy" }, curve],
]) {
  const g = graph([layer(2, p)]),
    img = render(src, g),
    png = encode({ ...img, depth: 8, channels: 4 });
  tests[name] = {
    graph: g,
    sha: sha(png),
    metrics: compare(decode(png).data, target),
  };
}
const m = naturalCurve(params.Master),
  r = naturalCurve(params.Red);
for (const [name, fn] of Object.entries({
  reversed: (x, k) => m(k ? x : r(x)),
  intermediate8: (x, k) => (k ? m(x) : r(Math.round(m(x)))),
  linear: (x, k) => {
    const z = x / 255,
      v = m(255 * (z <= 0.04045 ? z / 12.92 : ((z + 0.055) / 1.055) ** 2.4)),
      u = (k ? v : r(v)) / 255;
    return 255 * (u <= 0.0031308 ? 12.92 * u : 1.055 * u ** (1 / 2.4) - 0.055);
  },
}))
  tests[name] = {
    metrics: compare(
      Uint8ClampedArray.from(src.data, (v, i) =>
        i % 4 === 3 ? v : fn(v, i % 4),
      ),
      curve,
    ),
  };
// Resolution sweep keeps order and geometry fixed. It never fits the supplied PNG.
for (const size of [16, 64, 256, 1024, 4096]) {
  const step = 255 / (size - 1);
  const lut = Float64Array.from({ length: size }, (_, j) => r(j * step));
  const tables = [0, 1, 2].map((k) =>
    Uint8ClampedArray.from({ length: 256 }, (_, x) => {
      const value = m(x);
      if (k) return value;
      const pos = value / step,
        j = Math.min(size - 2, Math.floor(pos));
      return lut[j] + (lut[j + 1] - lut[j]) * (pos - j);
    }),
  );
  tests["linearSample" + size] = {
    metrics: compare(
      Uint8ClampedArray.from(src.data, (v, i) =>
        i % 4 === 3 ? v : tables[i % 4][v],
      ),
      curve,
    ),
  };
}
console.log(Object.entries(tests).map(([k, v]) => [k, v.metrics[0]]));
fs.writeFileSync(
  "qa/v9/native-curves.json",
  JSON.stringify(
    {
      status: "USER_RECALLED_STATE_UNCONFIRMED",
      sha256: files.map(sha),
      width,
      height,
      excludedRows: [stop, height],
      tests,
    },
    null,
    2,
  ),
);
