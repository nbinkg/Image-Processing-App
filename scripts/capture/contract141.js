import { encode } from "fast-png";
import { keys } from "./solo119.js";
import { graph, layer } from "../../app/src/graph.js";
export const settings = {
  A: [50, -1, 0, 0, 0, -1, 0, 0, 0, -1, 1, 1, 1],
  B: [100, 2, 2, 1.5, 2, 2, 1.5, 2, 2, 1.5, -2, -2, -2],
};
export const colors = [
  ...[0, 32, 64, 127, 128, 192, 255].map((v) => [v, v, v]),
  [255, 0, 0],
  [0, 255, 0],
  [0, 0, 255],
  [0, 255, 255],
  [255, 0, 255],
  [255, 255, 0],
  [35, 127, 214],
];
export function chart() {
  const width = 480,
    height = 320,
    data = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const v = x % 256;
      const rgb =
        y < 160
          ? colors[Math.floor((x * 7) / width) + 7 * Math.floor(y / 80)]
          : y < 216
            ? [v, v, v]
            : [v, y % 256, 255 - v];
      data.set([...rgb, 255], 4 * (y * width + x));
    }
  return Buffer.from(encode({ width, height, data }));
}
export function build(name) {
  return graph(
    [...name].map((c) => {
      const [opacity, ...matrix] = settings[c];
      return layer(
        6,
        Object.fromEntries(keys[6].map((k, i) => [k, matrix[i]])),
        { opacity: opacity / 100 },
      );
    }),
  );
}
// Edge, two isolated lines with opposite polarities, then a frequency ladder.
// All measurements end before the excluded watermark rows.
export function edgeChart() {
  const width = 480,
    height = 320,
    data = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      let v = x < 240 ? 64 : 192;
      if (y >= 80 && y < 160 && (x === 120 || x === 360)) v = 256 - v;
      if (y >= 160 && y < 216) {
        const pitch = [1, 2, 4, 8, 16][Math.floor(x / 96)];
        v = Math.floor((x % 96) / pitch) % 2 ? 192 : 64;
      }
      data.set([v, v, v, 255], 4 * (y * width + x));
    }
  return Buffer.from(encode({ width, height, data }));
}
