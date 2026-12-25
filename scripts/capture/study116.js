import fs from "node:fs";
import { encode, decode } from "fast-png";
import { pathToFileURL } from "node:url";
import { chart, sha, digest } from "./paper.js";
import { openSeries, saveSeries } from "./series.js";
import { capture } from "./capture.js";
import { referenceIndex } from "./profiler.js";
import { exclusive, home, prepare, runPath } from "./session.js";
import { ditherSeries } from "./dither.js";
export const previous = () =>
  [
    "quant",
    "screen",
    "photo",
    "grid",
    "small",
    "field",
    "patterns",
    "sampling",
  ].map(ditherSeries);
export function odd() {
  const width = 317,
    height = 257,
    data = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const a =
        y < 64
          ? 255
          : y < 112
            ? [0, 64, 128, 192, 255][Math.floor(x / 12) % 5]
            : y < 160
              ? x % 11 === 0
                ? 0
                : 255
              : 255;
      data.set(
        [x % 2 ? 220 : 15, (x * 3 + y * 5) % 256, x % 7 < 3 ? 240 : 12, a],
        (y * width + x) * 4,
      );
    }
  return Buffer.from(encode({ width, height, data }));
}
export function bands() {
  const data = new Uint8Array(512 * 512 * 4);
  for (let y = 0; y < 512; y++)
    for (let x = 0; x < 512; x++) {
      const g = y < 256 ? 128 : 96 + (x >> 3);
      data.set([g, g, g, 255], 4 * (512 * y + x));
    }
  return Buffer.from(encode({ width: 512, height: 512, data }));
}
export function study(tag, refs = previous()) {
  const map = referenceIndex(refs);
  const known = [...map.values()].flat().map((x) => x.row);
  const mono = known.find((r) => r.id === "p0").target;
  const chartHash = sha(chart());
  const patterns = new Set(
    known
      .filter(
        (r) =>
          digest({ ...r.target, pattern: 0 }) === digest(mono) &&
          r.input.sha256 === chartHash,
      )
      .map((r) => r.target.pattern),
  );
  const game = known.find((r) => r.id === "game").target;
  const add = known.find((r) => r.id === "add").target;
  const entries = {
    hold: [
      ["adaptive", add],
      ["small", { ...add, colors: 4 }],
      ["oblique", { ...mono, pattern: 3 }],
      ["dots", { ...mono, pattern: 21 }],
    ],
    bands: [
      ["oblique", { ...mono, pattern: 3 }],
      ["dots", { ...mono, pattern: 21 }],
      ["random", mono],
    ],

    sweep: Array.from({ length: 23 }, (_, pattern) => [
      "p" + pattern,
      { ...mono, pattern },
    ]).filter(([, t]) => !patterns.has(t.pattern)),
    odd: [
      ["base", {}],
      ["pitch", { ...game, strength: 0 }],
      ["screen", game],
    ],
    photo: [
      ["adaptive", add],
      ["adaptive4", { ...add, colors: 4 }],
      ["dots", { ...mono, pattern: 21 }],
      ["oblique", { ...mono, pattern: 3 }],
    ],
    isolate: [
      ["adaptive4", { ...add, colors: 4 }],
      ["adaptive2", { ...add, colors: 2 }],
      ["obliqueHalf", { ...mono, strength: 1, pattern: 3 }],
      ["dotsHalf", { ...mono, strength: 1, pattern: 21 }],
    ],
  };
  if (!Object.hasOwn(entries, tag)) throw Error("BLOCKED_PLAN");
  const bytes =
    tag === "hold"
      ? fs.readFileSync(runPath("noise111-photo") + "/raster-holdout.png")
      : tag === "bands"
        ? bands()
        : tag === "odd"
          ? odd()
          : tag === "photo"
            ? fs.readFileSync("samples/portrait7.png")
            : chart();
  const { width, height } = decode(bytes);
  if (
    tag === "hold" &&
    sha(bytes) !==
      "9bc841fc46f8cdac1de533516c6bd1a0828911fd6cb5a282d5a50a9054e5391b"
  )
    throw Error("BLOCKED_PHOTO");
  const input = {
    file:
      tag === "hold"
        ? "raster-holdout.png"
        : tag === "bands"
          ? "raster-bands116.png"
          : tag === "odd"
            ? "raster-odd116.png"
            : tag === "photo"
              ? "raster-portrait116.png"
              : "raster-chart-512.png",
    sha256: sha(bytes),
    width,
    height,
    crop: "full",
  };
  const size = {
    width,
    height,
    excludedXYXY: [0, height - (tag === "hold" ? 148 : 96), width, height],
    ...(tag === "odd" || tag === "photo" ? { allowAlpha: true } : {}),
  };
  const root = runPath("dither116-" + tag);
  const cases = entries[tag].map(([id, target]) => ({
    id,
    target,
    input,
    size,
    key: digest([input, size, target, id]),
    status: "PENDING",
    attempts: [],
  }));
  return {
    root,
    ...openSeries(root, {
      input,
      bytes,
      kind: "dither116",
      source: "CAP116 solo. Normal 100%, no mask, seed/frame unknown",
      cases,
    }),
  };
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  prepare();
  await exclusive(home, async () => {
    const refs = previous(),
      index = referenceIndex(refs);
    console.log("prior", index.size);
    for (const tag of process.argv.slice(2)) {
      const { root, data, finish } = study(tag, refs);
      const todo = data.cases.filter((c) => c.status !== "COMPLETE");
      if (todo.length)
        await capture(root, data, todo, finish, saveSeries, {
          profile: true,
          references: index,
        });
      console.log(
        tag,
        "verified",
        data.cases.length,
        "new",
        todo.filter((r) => !r.reusedFrom).length,
      );
    }
  });
}
