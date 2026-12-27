import { decode, encode } from "fast-png";
import { chart, colors } from "./contract141.js";

export const mixed = [
  [16, 14, 18],
  [58, 68, 64],
  [134, 126, 128],
  [221, 216, 229],
  [230, 122, 64],
  [16, 195, 170],
  [223, 13, 248],
];
export const patches = [...colors, ...mixed];
export function chart146() {
  const { width, height, data } = decode(chart());
  for (let y = 120; y < 160; y++)
    for (let x = 0; x < width; x++)
      data.set(mixed[Math.floor((7 * x) / width)], (y * width + x) * 4);
  return Buffer.from(encode({ width, height, data }));
}
