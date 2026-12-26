import fs from "node:fs";
import { pathToFileURL } from "node:url";
import { prepare, exclusive, home, runPath } from "./session.js";
import { printChart, adapter } from "./print120.js";
import { capture } from "./capture.js";
import { openSeries, saveSeries } from "./series.js";
import { sha, digest } from "./paper.js";
import { decode, encode } from "fast-png";
const grain = [
  0,
  0.65,
  1.34,
  0,
  [0, -0.125],
  0.56,
  0.85,
  "#ffffff",
  0,
  0.7,
  true,
];
const flash = [0, 0.9, 1, 0, [0, 0], 1, 1, "#000526", 6, 0.6, true];
const change = (v, i, x) => v.map((p, j) => (j === i ? x : p));
const off = change(grain, 10, false);
const plan = {
  chart: {
    add: [0, 0.65, 1, 0, [0, 0], 1, 1, "#000000", 0, 1, true],
    off,
    t30: change(off, 6, 0.3),
    t0: change(off, 6, 0),
    normal: change(flash, 8, 0),
    overlay: flash,
  },
  photo: { photo: grain },
  alpha: { alpha: grain },
};
export function series124(kind) {
  let bytes = printChart();
  if (kind === "photo")
    bytes = fs.readFileSync(home + "/paper121-photo/raster-holdout.png");
  const { width, height, data } = decode(bytes);
  if (kind === "alpha") {
    for (let i = 0; i < width * height; i++)
      data[i * 4 + 3] = [0, 64, 128, 192, 255][Math.floor(i / width / 12) % 5];
    bytes = Buffer.from(encode({ width, height, data }));
  }
  const root = runPath("vignette124-" + kind),
    input = {
      file: "raster-vig-" + kind + ".png",
      width,
      height,
      sha256: sha(bytes),
      crop: "full",
    },
    size = {
      width,
      height,
      allowAlpha: true,
      excludedXYXY: [0, kind === "photo" ? 500 : 416, width, height],
    };
  const cases = Object.entries(plan[kind]).map(([id, v]) => {
    const target = {
      id: 25,
      mode: "Still",
      effect: "Vignette",
      dimensions: [width, height],
      values: v,
    };
    return {
      id,
      key: digest([input, target, size]),
      input,
      size,
      target,
      status: "PENDING",
      attempts: [],
    };
  });
  return {
    root,
    ...openSeries(root, {
      kind: "vignette124",
      input,
      bytes,
      cases,
      check: adapter.verify,
      source: "Vignette current, full crop, Normal 100%",
    }),
  };
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  prepare();
  await exclusive(home, async () => {
    for (const kind of process.argv.slice(2)) {
      const { root, data, finish } = series124(kind),
        todo = data.cases.filter((r) => r.status !== "COMPLETE");
      if (todo.length)
        await capture(root, data, todo, finish, saveSeries, {
          adapter,
          profile: true,
          viewport: { width: 1920, height: 1100 },
          requireCanvas: todo[0].target.dimensions,
        });
    }
  });
}
