import fs from "node:fs";
import { pathToFileURL } from "node:url";
import { createCanvas, ImageData } from "@napi-rs/canvas";
import { decode } from "fast-png";
import { file, read } from "../../tests/echo/fixtures.js";
import { study, previous, bands } from "./study116.js";
import { fixture } from "./fixtures117.js";
import { openSeries, saveSeries } from "./series.js";
import { exclusive, home, prepare, runPath } from "./session.js";
import { capture } from "./capture.js";
import { sha, digest } from "./paper.js";
import { referenceIndex } from "./profiler.js";
export function archive() {
  const prior = previous();
  const refs = [
    ...prior,
    ...["sweep", "odd", "isolate", "photo", "bands", "hold"].map((t) =>
      study(t, prior),
    ),
  ];
  const rows = refs.flatMap((r) => r.data.cases);
  if (rows.length !== 60 || rows.some((r) => r.status !== "COMPLETE"))
    throw Error("BLOCKED_ARCHIVE");
  return refs;
}
function blind() {
  const path = file(0);
  if (
    sha(fs.readFileSync(path)) !==
    JSON.parse(fs.readFileSync(".private/echo105/after.json")).files[0]
  )
    throw Error("BLOCKED_SOURCE");
  const src = read(path),
    c = createCanvas(src.width, src.height);
  c.getContext("2d").putImageData(
    new ImageData(src.data, src.width, src.height),
    0,
    0,
  );
  const dest = createCanvas(432, 576);
  dest.getContext("2d").drawImage(c, 0, 0, 432, 576);
  return dest.toBuffer("image/png");
}
export function experiment(tag, refs) {
  const known = refs.flatMap((x) => x.data.cases),
    get = (id) => known.find((r) => r.id === id).target;
  const mono = get("p0"),
    add = get("add"),
    prim = get("d1"),
    game = get("game"),
    dots = known.find(
      (r) => r.id === "dots" && r.target.palette === "Crystals",
    ).target;
  const pairs = {
    detail: [15, 19].map((pattern) => ["p" + pattern, { ...mono, pattern }]),
    steps: [
      ["p2", { ...mono, pattern: 2 }],
      ["repeat", { ...mono, pattern: 2 }],
      ...[7, 11, 13, 18, 20, 22].map((pattern) => [
        "p" + pattern,
        { ...mono, pattern },
      ]),
    ],
    alpha: [
      ["base", {}],
      ...[2, 3, 4].map((step) => ["s" + step, { ...game, step, strength: 0 }]),
    ],
    quant: [
      ...[0, 1, 2].flatMap((distance) =>
        [0, 2].map((strength) => [
          "d" + distance + "s" + strength,
          { ...prim, distance, strength },
        ]),
      ),
      ["gamma", { ...prim, gamma: 1.6, distance: 2, step: 2 }],
      ["dots0", { ...dots, strength: 0 }],
      ["dots", dots],
    ],
    blind: [
      ["add", add],
      ["a4", { ...add, colors: 4 }],
      ["a8", { ...add, colors: 8 }],
      ["fixed", { ...prim, gamma: 1.6, distance: 2, step: 2 }],
      ["dots", dots],
      ["p2", { ...mono, pattern: 2 }],
      ["game", game],
      ["oblique", { ...mono, pattern: 3 }],
    ],
  }[tag];
  if (!pairs) throw Error("BLOCKED_SERIES");
  const bytes = ["steps", "detail"].includes(tag)
    ? bands()
    : tag === "blind"
      ? blind()
      : tag === "alpha"
        ? fixture("alpha", 319, 321)
        : fixture("quant", 256, 320);
  const { width, height } = decode(bytes);
  const input = {
    file: "raster-" + tag + "117.png",
    width,
    height,
    sha256: sha(bytes),
    crop: "full",
  };
  const size = {
    width,
    height,
    excludedXYXY: [0, height - (tag === "blind" ? 128 : 96), width, height],
    allowAlpha: tag === "alpha",
  };
  const cases = pairs.map(([id, target]) => ({
    key: digest([input, size, id, target]),
    input,
    size,
    target,
    id,
    attempts: [],
    status: "PENDING",
  }));
  if (tag === "steps") cases[1].repeatOf = cases[0].key;
  const root = runPath("dither117-" + tag);
  return {
    root,
    ...openSeries(root, {
      kind: "dither117",
      input,
      bytes,
      cases,
      source: "CAP117 solo, Normal 100%, no masks, seed/frame unknown",
    }),
  };
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  prepare();
  await exclusive(home, async () => {
    const refs = archive(),
      index = referenceIndex(refs);
    console.log("reuse", index.size);
    for (const tag of process.argv.slice(2)) {
      const { root, data, finish } = experiment(tag, refs);
      const pending = data.cases.filter((c) => c.status !== "COMPLETE");
      const todo = pending.slice();
      // Editing an Adaptive swatch may keep manual colors after a palette
      // switch. Continue in an empty editor before the next named preset.
      while (todo.length) {
        const split = todo.findIndex((r) => r.target.edit);
        const batch = todo.splice(0, split < 0 ? todo.length : split + 1);
        await capture(root, data, batch, finish, saveSeries, {
          profile: true,
          references: index,
        });
      }
      console.log(
        tag,
        "verified",
        data.cases.length,
        "new",
        pending.filter((r) => !r.reusedFrom).length,
      );
    }
  });
}
