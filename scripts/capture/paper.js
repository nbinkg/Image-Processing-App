import { historicalEcho } from "./historicalEcho.js";
import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { decode, encode } from "fast-png";
import { graph } from "../../app/src/graph.js";
import { resolveFactory } from "../../app/src/recipes.js";
import { render } from "../../app/src/render.js";
import { compare } from "../measure.js";
export const sha = (b) => createHash("sha256").update(b).digest("hex");
export const digest = (o) => sha(JSON.stringify(o));
export function chart() {
  const width = 512,
    height = 512,
    data = new Uint8ClampedArray(width * height * 4);
  const colors = [
    "d53232",
    "e99428",
    "f5d849",
    "409e44",
    "0eaeae",
    "3459d7",
    "8944ab",
    "d43789",
    "32170f",
    "815432",
    "eaac89",
    "e5cabb",
    "204337",
    "1e2944",
    "4a4453",
    "f3e8d9",
  ].map((s) => s.match(/../g).map((x) => parseInt(x, 16)));
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      let v =
        y < 80
          ? x >> 1
          : y < 176
            ? 17 * (x >> 5)
            : y < 416
              ? x < 128
                ? x < 64
                  ? 0
                  : 255
                : x < 256
                  ? x - 128 < y - 304
                    ? 215
                    : 40
                  : x < 384
                    ? (((x >> 3) ^ (y >> 3)) & 1) * 255
                    : x % 16 < 2
                      ? 255
                      : 20
              : 124;
      data.set(
        [
          ...(y >= 176 && y < 304
            ? colors[(x >> 6) + 8 * ((y - 176) >> 6)]
            : [v, v, v]),
          255,
        ],
        4 * (x + width * y),
      );
    }
  return Buffer.from(encode({ width, height, data }));
}
export const plan = [
  { id: "A-base", params: null },
  { id: "B-c1-b009", params: { Contrast: 1, Brightness: 0.09, Distortion: 1 } },
  { id: "C-c1-b030", params: { Contrast: 1, Brightness: 0.3, Distortion: 1 } },
  { id: "D-c3-b009", params: { Contrast: 3, Brightness: 0.09, Distortion: 1 } },
];

export function resolveCase({ id, params }) {
  const echo = historicalEcho(resolveFactory("preset:echo").node).layers.find(
    (l) => l.id === 61,
  );
  const layers = params
    ? [{ ...structuredClone(echo), params: { ...echo.params, ...params } }]
    : [];
  if (params) delete layers[0].slot;
  return {
    id,
    graph: graph(layers),
    effect: params ? "Paper scan" : "Base",
    mode: params ? "White" : null,
  };
}
export const excluded = [0, 416, 512, 512];
export function png(bytes, width = 512, height = 512, allowAlpha = false) {
  if (
    bytes.length < 33 ||
    bytes.subarray(0, 8).toString("hex") !== "89504e470d0a1a0a"
  )
    throw Error("BLOCKED_PNG");
  if (
    bytes.length > 8 * 1024 * 1024 ||
    bytes.readUInt32BE(16) !== width ||
    bytes.readUInt32BE(20) !== height
  )
    throw Error("BLOCKED_DIMENSIONS");
  const im = decode(bytes, { checkCrc: true });
  if (im.depth !== 8 || ![3, 4].includes(im.channels))
    throw Error("BLOCKED_FORMAT");
  const data = new Uint8ClampedArray(width * height * 4).fill(255);
  if (im.channels === 3) {
    for (let i = 0, j = 0; i < data.length; i += 4, j += 3)
      data.set(im.data.subarray(j, j + 3), i);
  } else data.set(im.data);
  if (!allowAlpha && !data.every((v, i) => i % 4 !== 3 || v === 255))
    throw Error("BLOCKED_ALPHA");
  return { width, height, data, channels: 4 };
}
export const regions = {
  main: [0, 0, 512, 416],
  gray: [0, 0, 512, 80],
  steps: [0, 80, 512, 176],
  patches: [0, 176, 512, 304],
  edges: [0, 304, 512, 416],
};
export function scores(native, local, id) {
  return Object.fromEntries(
    Object.entries(regions).map(([name, region]) => {
      const m = compare(native, local, id, excluded, false, { region });
      return [
        name,
        {
          count: m.count,
          rgb: m.mae.slice(0, 3),
          mae: m.mae.slice(0, 3).reduce((s, v) => s + v) / 3,
          differentPixels: m.pixels,
          features: m.features,
        },
      ];
    }),
  );
}
export function locals(root, src, item, check = false, renderer = render) {
  const results = [];
  for (const revision of item.mode ? [1, 2, 3, 4] : [null]) {
    const g = structuredClone(item.graph);
    if (revision === 1) delete g.layers[0].operatorVersion;
    else if (revision) g.layers[0].operatorVersion = revision;
    const file = item.id + "-" + (revision ? "v" + revision : "input") + ".png";
    const operators = [];
    const out = renderer(src, g, null, {}, null, {
        onOperator: (o) => operators.push(o),
      }),
      bytes = Buffer.from(encode(out));
    if (sha(png(bytes).data) !== sha(out.data)) throw Error("LOCAL_PNG");
    if (check) {
      if (sha(fs.readFileSync(path.join(root, file))) !== sha(bytes))
        throw Error("BLOCKED_LOCAL_HASH");
    } else fs.writeFileSync(path.join(root, file), bytes, { flag: "wx" });
    results.push({
      revision,
      file,
      sha256: sha(bytes),
      graph: g,
      graphSHA: digest(g),
      operators,
      rgba: sha(out.data),
    });
  }
  return results;
}
