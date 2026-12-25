// Five discriminating chart settings and one independent scene. No automatic recapture.
import { pathToFileURL } from "node:url";
import { encode } from "fast-png";
import fs from "node:fs";
import { home, exclusive, prepare, runPath } from "./session.js";
import { capture } from "./capture.js";
import { openSeries, saveSeries } from "./series.js";
import { chart, sha, digest, resolveCase, png } from "./paper.js";
import { crop } from "../../app/src/render.js";
const dark = {
  Mode: "Black",
  Brightness: 0,
  Contrast: 1,
  Distortion: 0,
  Amount: 1,
};
const light = { Mode: "White", Brightness: 0.09, Contrast: 1, Distortion: 0 };
export const chartPlan = {
  black: dark,
  black2: { ...dark, TextureScale: 2 },
  blackTone: { ...dark, Contrast: 1.56, Brightness: -0.09, Amount: 0.77 },
  white2: { ...light, TextureScale: 2 },
  warp: {
    ...light,
    Distortion: 2,
    DistortionScale: 300,
    Amount: 0.4,
    Contrast: 3,
  },
};
const photoPlan = {
  base: null,
  light: { ...light, TextureScale: 1.62, Contrast: 1.56, Distortion: 1 },
  dark: {
    ...dark,
    TextureScale: 3,
    Contrast: 1.25,
    Amount: 0.75,
    Distortion: 0.5,
  },
};
function portrait() {
  const root = ".private/reference/echo/";
  const file = fs.readdirSync(root).find((f) => /^Pasted .*png$/.test(f)),
    img = png(fs.readFileSync(root + file), 1113, 1483);
  if (img.width !== 1113 || img.height !== 1483 || img.channels !== 4)
    throw Error("BLOCKED_SOURCE");
  return Buffer.from(
    encode(crop(img, [0.26, 0.13, 480 / img.width, 640 / img.height])),
  );
}
export function paper121(photo = false) {
  const bytes = photo ? portrait() : chart();
  const width = photo ? 480 : 512,
    height = photo ? 640 : 512;
  const input = {
    file: photo ? "raster-holdout.png" : "raster-chart-512.png",
    sha256: sha(bytes),
    width,
    height,
    crop: "full",
  };
  const size = {
    width,
    height,
    excludedXYXY: [0, photo ? 500 : 416, width, height],
  };
  const cases = Object.entries(photo ? photoPlan : chartPlan).map(
    ([id, params]) => {
      const target = resolveCase({ id, params });
      if (params) target.mode = params.Mode;
      return {
        id,
        input,
        size,
        key: digest([id, input, size, target]),
        target,
        attempts: [],
        status: "PENDING",
      };
    },
  );
  const root = runPath("paper121-" + (photo ? "photo" : "chart"));
  return {
    root,
    ...openSeries(root, {
      kind: "paper121",
      input,
      bytes,
      cases,
      source: "solo Normal 100% full crop",
    }),
  };
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  prepare();
  await exclusive(home, async () => {
    const mode = process.argv[2];
    if (!["chart", "photo"].includes(mode))
      throw Error("Specify chart or photo");
    const { root, data, finish } = paper121(mode === "photo");
    const todo = data.cases.filter((r) => r.status !== "COMPLETE");
    if (todo.length && process.argv[3] === "run")
      await capture(root, data, todo, finish, saveSeries, {
        profile: true,
        viewport: { width: 1920, height: 1100 },
        requireCanvas: [data.input.width, data.input.height],
      });
    console.log(data.cases.map((r) => [r.id, r.status]));
  });
}
