import fs from "node:fs";
import { chart, digest, sha } from "./paper.js";
import { openSeries, halfChart } from "./series.js";
import { runPath } from "./session.js";

const base = {
  effect: "Dither",
  mode: "Still",
  palette: "Adaptive",
  index: 0,
  colors: 18,
  distance: 2,
  gamma: 1.6,
  pattern: 0,
  strength: 2,
  step: 2,
};
const prim = {
  ...base,
  palette: "Primaries",
  index: 2,
  colors: 8,
  step: 1,
  gamma: 1,
  strength: 0,
  swatches: [
    "#000000",
    "#ffffff",
    "#c40000",
    "#000075",
    "#ffff8a",
    "#6f207a",
    "#f8c2f7",
    "#22531a",
  ],
};
const mono = {
  ...prim,
  palette: "Monochrome",
  index: 8,
  colors: 2,
  swatches: ["#000000", "#ffffff"],
  distance: 1,
  strength: 2,
};
const game = {
  ...base,
  colors: 4,
  edit: true,
  swatches: ["#0f0f0f", "#465d84", "#93ca61", "#f0f0f0"],
  step: 3,
  pattern: 5,
  gamma: 0.9,
  distance: 1,
};
const cases = {
  patterns: Object.fromEntries(
    [1, 3, 6, 17].map((pattern) => ["p" + pattern, { ...mono, pattern }]),
  ),
  sampling: { neutral: { ...game, strength: 0 } },
  grid: {
    step2: { ...prim, step: 2 },
    step4: { ...prim, step: 4 },
    game1: { ...game, step: 1 },
  },
  small: { step3: { ...prim, step: 3 } },
  field: {
    weighted: { ...prim, distance: 1 },
    dots: {
      ...prim,
      distance: 1,
      pattern: 21,
      strength: 2,
      gamma: 0.6,
      palette: "Crystals",
      index: 10,
      colors: 18,
      swatches: undefined,
    },
  },
  quant: {
    add: base,
    d0: { ...prim, distance: 0 },
    d1: { ...prim, distance: 1 },
    d2: prim,
    step3: { ...prim, step: 3 },
    gamma: { ...prim, gamma: 1.6 },
  },
  screen: {
    p0: mono,
    p5: { ...mono, pattern: 5 },
    p21: { ...mono, pattern: 21 },
    half: { ...mono, strength: 1 },
    receipt: { ...mono, gamma: 0.5, distance: 2 },
    game,
  },
  photo: {
    adaptive: base,
    primaries: { ...prim, strength: 2, gamma: 1.6, step: 2 },
    game,
  },
};
export function ditherSeries(tag) {
  if (!Object.hasOwn(cases, tag)) throw Error("BLOCKED_PLAN");
  const photo = tag === "photo" || tag === "field" || tag === "sampling",
    small = tag === "small",
    root = runPath("dither115-" + tag);
  const bytes = photo
    ? fs.readFileSync(runPath("noise111-astro") + "/astro114.png")
    : small
      ? halfChart(chart())
      : chart();
  if (
    photo &&
    sha(bytes) !==
      "88431cd9653ccd539741b555fb0a46b61558b301d4110412b5bc28b5e3ea6cb5"
  )
    throw Error("BLOCKED_PHOTO");
  const width = small ? 256 : 512,
    height = width;
  const input = {
    file: photo
      ? "astro114.png"
      : small
        ? "raster-chart-256.png"
        : "raster-chart-512.png",
    sha256: sha(bytes),
    width,
    height,
    crop: "full",
  };
  const size = {
    width,
    height,
    excludedXYXY: [0, small ? 160 : 416, width, height],
  };
  return {
    root,
    ...openSeries(root, {
      input,
      bytes,
      kind: "dither115",
      source: "CAP115 solo Dither, Normal 100%, no mask, seed/frame unknown",
      cases: Object.entries(cases[tag]).map(([id, target]) => ({
        id,
        target,
        input,
        size,
        key: digest([input, size, target, id]),
        status: "PENDING",
        attempts: [],
      })),
    }),
  };
}
