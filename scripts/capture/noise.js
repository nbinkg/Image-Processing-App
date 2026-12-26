import { historicalEcho } from "./historicalEcho.js";
import { encode } from "fast-png";
import { graph } from "../../app/src/graph.js";
import { resolveFactory } from "../../app/src/recipes.js";
import { chart, sha, digest } from "./paper.js";
import { openSeries, halfChart } from "./series.js";

// One delta from E, never accumulate changes from neighboring rows.
export function noisePlan(width) {
  if (![512, 256].includes(width)) throw Error("BLOCKED_SIZE");
  const solo = structuredClone(
    historicalEcho(resolveFactory("preset:echo").node).layers.find(
      (l) => l.id === 76,
    ),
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
// CAP113. Floor runs against high (Amount 3), Amount against E.
// Holdouts use complete catalog
// parameters with the same single-layer wrapper. Seed is Raster-only.
export function transferPlan(photo) {
  const plan = followupPlan(photo);
  const anchor = plan.cases[0];
  if (
    !photo &&
    (anchor.id !== "high" || anchor.target.graph.layers[0].params.Amount !== 3)
  )
    throw Error("BLOCKED_ANCHOR");
  const slot = (name) => {
    const rows = resolveFactory("preset:" + name).node.layers.filter(
      (l) => l.id === 76 && l.enabled,
    );
    if (rows.length !== 1) throw Error("BLOCKED_INSTANCE");
    return rows[0].params;
  };
  const cases = photo
    ? [
        ["thermal", slot("thermal camera")],
        ["vintage", slot("vintage print")],
      ]
    : [
        ["floor02", { Floor: 0.02 }],
        ["floor07", { Floor: 0.07 }],
        ["floor30", { Floor: 0.3 }],
        ["a170", { Amount: 1.7 }],
        ["a217", { Amount: 2.17 }],
        [
          "pair",
          {
            Amount: slot("thermal camera").Amount,
            Floor: slot("thermal camera").Floor,
          },
        ],
      ];
  plan.source = photo
    ? "CAP113 held-out White107 at 576x720, isolated catalog Noise. Seed local only."
    : "CAP113 chart, CAP111 E anchor, Seed local only.";
  plan.cases = cases.map(([id, p]) => {
    const { input, size } = anchor;
    const target = structuredClone(anchor.target);
    target.id = id;
    Object.assign(target.graph.layers[0].params, p);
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
  return plan;
}
// CAP114. Pin the existing E settings and local seed across the v4 rollout.
// Reference states never inherit a future Add or a changed catalog layer.
export function visualPlan(photoBytes, fresh = false) {
  const plan = noisePlan(512);
  const anchor = plan.cases[0];
  const { input, size } = anchor;
  if (photoBytes) {
    if (
      sha(photoBytes) !==
      "88431cd9653ccd539741b555fb0a46b61558b301d4110412b5bc28b5e3ea6cb5"
    )
      throw Error("BLOCKED_PHOTO");
    plan.bytes = photoBytes;
    input.file = "astro114.png";
    input.sha256 = sha(photoBytes);
  }
  const pair = { Amount: 1.91, Floor: 0.02, Chroma: 0.8 };
  const cases = fresh
    ? [["add", { Amount: 0.9, Size: 1, Floor: 0.02, Chroma: 0.8 }]]
    : photoBytes
      ? [
          ["base", null],
          [
            "normal",
            { Amount: 0.35, Chroma: 0.2, Size: 1, Mids: 1, Highlights: 1 },
          ],
          ["fine", pair],
          ["coarse", { ...pair, Size: 3 }],
          ["strong", { Amount: 3, Floor: 0.02 }],
        ]
      : [
          ["mix80", { Chroma: 0.8 }],
          ["below", { Amount: 3, Floor: 0.24 }],
          ["above", { Amount: 3, Floor: 0.26 }],
        ];
  plan.source = photoBytes
    ? "CAP114 NASA astronaut, scikit-image v0.23.2. Local Seed 27."
    : "CAP114 CAP111 E and CAP112 high controls. Local Seed 27.";
  plan.cases = cases.map(([id, params]) => {
    const target = structuredClone(anchor.target);
    target.id = id;
    if (params) Object.assign(target.graph.layers[0].params, params);
    else
      Object.assign(target, { effect: "Base", mode: null, graph: graph([]) });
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
  return plan;
}
export async function studySeries(root, arg) {
  if (arg === "components") return openSeries(root, visualPlan());
  if (arg === "astro" || arg === "fresh") {
    const { readFileSync, existsSync } = await import("node:fs");
    const source = root + "/astro114.png";
    return openSeries(
      root,
      visualPlan(
        readFileSync(
          existsSync(source) ? source : ".private/cap114/astronaut.png",
        ),
        arg === "fresh",
      ),
    );
  }
  if (arg === "512" || arg === "256") return noiseSeries(root, Number(arg));
  if (arg === "sweep") return openSeries(root, followupPlan());
  if (arg === "transfer") return openSeries(root, transferPlan());
  if (arg !== "photo" && arg !== "validation") throw Error("BLOCKED_PLAN");
  const { scaled, files } = await import("../../tests/white107/fixtures.js");
  const { default: archived } = await import(
    "../../qa/v101/white107/after.json",
    { with: { type: "json" } }
  );
  for (const i of [0, 1, 4])
    if (files[i].sha !== archived.files[i].sha) throw Error("BLOCKED_HOLDOUT");
  return openSeries(
    root,
    arg === "photo" ? followupPlan(scaled) : transferPlan(scaled),
  );
}
