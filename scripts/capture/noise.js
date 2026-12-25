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
