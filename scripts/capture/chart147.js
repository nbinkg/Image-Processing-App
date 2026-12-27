import { encode } from "fast-png";
import { mixed } from "./chart146.js";

export const patches = [
  ...[0, 4, 8, 16, 32, 64, 96, 128, 192, 255].map((x) => [x, x, x]),
  [255, 0, 0],
  [0, 255, 0],
  [0, 0, 255],
  [0, 255, 255],
  [255, 0, 255],
  [255, 255, 0],
  [150, 60, 40],
  [64, 128, 160],
  [46, 93, 18],
  [84, 12, 65],
  ...mixed,
  [178, 114, 86],
  [40, 150, 60],
  [60, 40, 150],
  [6, 12, 24],
  [16, 2, 8],
  [32, 2, 16],
  [100, 150, 200],
  [200, 150, 100],
  [32, 80, 88],
  [145, 92, 160],
  [198, 200, 198],
  [56, 24, 64],
  [8, 9, 10],
];
// Four rows of 48x40 patches, a full grey ramp and a mixed colour
// hold-back strip. The bottom 104 rows are outside the scoring ROI.
export function chart147() {
  const width = 480,
    height = 320,
    data = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const v = x % 256;
      const rgb =
        y < 160
          ? patches[Math.floor(y / 40) * 10 + Math.floor(x / 48)]
          : y < 188
            ? [v, v, v]
            : [v, Math.round((255 * (y - 188)) / 131), 255 - v];
      data.set([...rgb, 255], (y * width + x) * 4);
    }
  return Buffer.from(encode({ width, height, data }));
}
