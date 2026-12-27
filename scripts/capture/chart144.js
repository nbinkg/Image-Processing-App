// Preserve CAP141's step and high-frequency wedge. Add signal probes away
// from the Free watermark. Read the middle of each horizontal strip.
import { decode, encode } from "fast-png";
import { edgeChart } from "./contract141.js";
export function chart144() {
  const { width, height, data } = decode(edgeChart());
  for (let x = 0; x < width; x++) {
    const ramp = Math.round((x * 255) / (width - 1));
    const gray = (v) => [v, v, v];
    const split = (a, b) => (x < 240 ? a : b);
    // #ff0000 has Y'≈76 under Rec.601. Pure green 76 is not equiluminant.
    // Include the literal pair and a separate equal-Y' control.
    const rows = [
      [32, 48, gray(ramp)],
      [48, 64, split([255, 0, 0], [0, 76, 0])],
      [64, 80, split([255, 0, 0], [0, 130, 0])],
      [80, 96, split([255, 0, 0], gray(76))],
      [96, 112, split([160, 96, 96], [96, 128, 96])],
      [112, 128, split([96, 128, 96], [160, 96, 96])],
      [128, 144, gray([60, 121, 182, 300, 361, 422].includes(x) ? 160 : 96)],
      [
        144,
        160,
        [60, 121, 182, 300, 361, 422].includes(x)
          ? [160, 96, 96]
          : [96, 128, 96],
      ],
    ];
    for (const [start, end, rgb] of rows)
      for (let y = start; y < end; y++) data.set(rgb, 4 * (width * y + x));
  }
  return Buffer.from(encode({ width, height, data }));
}
