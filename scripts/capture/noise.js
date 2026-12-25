import { encode } from "fast-png";
import { graph } from "../../app/src/graph.js";
import { resolveFactory } from "../../app/src/recipes.js";
import { chart, sha, digest } from "./paper.js";
import { openSeries, halfChart } from "./series.js";

// One delta from E, never accumulate changes from neighboring rows.
export function noisePlan(width) {
  if (![512, 256].includes(width)) throw Error("BLOCKED_SIZE");
  const solo = structuredClone(
    resolveFactory("preset:echo").node.layers.find((l) => l.id === 76),
  );
  delete solo.slot;
  const bytes = width === 512 ? chart() : halfChart(chart());
  const input = {
    file: "raster-chart-" + width + ".png",
    sha256: sha(bytes),
    width,
    height: width,
    crop: "full",
  };
  const variations =
    width === 512
      ? [
          ["E", {}],
          ["amount", { Amount: 0.63 }],
          ["size1", { Size: 1 }],
          ["size2", { Size: 2 }],
          ["mono", { Chroma: 0 }],
          ["mid0", { Mids: 0 }],
        ]
      : [
          ["base", null],
          ["E", {}],
          ["size2", { Size: 2 }],
        ];
  const size = {
    width,
    height: width,
    excludedXYXY: [0, (width * 13) / 16, width, width],
  };
  const cases = variations.map(([id, delta]) => {
    const target = {
      id,
      effect: delta ? "Noise" : "Base",
      mode: delta ? "Still" : null,
      speed: 0,
      graph: graph(
        delta ? [{ ...solo, params: { ...solo.params, ...delta } }] : [],
      ),
    };
    return {
      id,
      input,
      size,
      target,
      key: digest([id, input, size, target]),
      attempts: [],
      status: "PENDING",
    };
  });
  return {
    input,
    bytes,
    cases,
    kind: "noise111",
    source: "CAP111 synthetic chart, Echo isolated. Seed 27 local only.",
  };
}
export function noiseSeries(root, width) {
  return openSeries(root, noisePlan(width));
}

// CAP112. Freeze one variable per chart against CAP111 E. The eighth
// export uses a locally reduced original, never a watermarked export.
export function followupPlan(photo) {
  const plan = noisePlan(512);
  const anchor = plan.cases[0];
  if (photo) {
    if (photo.width !== 576 || photo.height !== 720)
      throw Error("BLOCKED_SIZE");
    plan.bytes = Buffer.from(encode(photo));
    plan.input = {
      file: "raster-holdout.png",
      sha256: sha(plan.bytes),
      width: 576,
      height: 720,
      crop: "full",
    };
  }
  const { input } = plan;
  const size = photo
    ? { width: 576, height: 720, excludedXYXY: [0, 572, 576, 720] }
    : anchor.size;
  const deltas = photo
    ? [["direct", {}]]
    : [
        ["high", { Amount: 3 }],
        ["fraction", { Size: 0.68 }],
        ["large", { Size: 3 }],
        ["color", { Chroma: 1 }],
        ["floor", { Floor: 0.11 }],
        ["dark", { Shadows: 0 }],
        ["light", { Highlights: 0.31 }],
      ];
  plan.cases = deltas.map(([id, delta]) => {
    const target = structuredClone(anchor.target);
    target.id = id;
    Object.assign(target.graph.layers[0].params, delta);
    return {
      id,
      input,
      size,
      target,
      key: digest([id, input, size, target]),
      attempts: [],
      status: "PENDING",
    };
  });
  plan.source = photo
    ? "CAP112 White107 full source, bilinear pixel centers to 576x720. Seed 27 local only."
    : "CAP112 chart, CAP111 E anchor. Seed 27 local only.";
  return plan;
}
export async function studySeries(root, arg) {
  if (arg === "512" || arg === "256") return noiseSeries(root, Number(arg));
  if (arg === "sweep") return openSeries(root, followupPlan());
  if (arg !== "photo") throw Error("BLOCKED_PLAN");
  const { scaled, files } = await import("../../tests/white107/fixtures.js");
  const { default: archived } = await import(
    "../../qa/v101/white107/after.json",
    { with: { type: "json" } }
  );
  for (const i of [0, 1, 4])
    if (files[i].sha !== archived.files[i].sha) throw Error("BLOCKED_HOLDOUT");
  return openSeries(root, followupPlan(scaled));
}
