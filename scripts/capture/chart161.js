// Hue Curves axis and wrap. RGB samples are quantized before any predictions.
import { encode } from "fast-png";
import { lab } from "../../app/src/tone.js";
import { rgbLinear, encodeRGB } from "./color161.js";
import { patches } from "./chart147.js";
export const axis = Math.atan2(lab(1, 0, 0)[2], lab(1, 0, 0)[1]);
export const positions = [
  -45, -36, -25, -20, -15, -10, -6, -3, -1, 0, 1, 3, 6, 10, 15, 20, 25, 36, 45,
  90,
];
export const axes = [0, axis];
const gray = (v) => [v, v, v];
export const strips = axes.flatMap((a) =>
  [0.045, 0.09, 0.13].map((c) =>
    positions.map((deg) => {
      const h = a + (Math.PI * deg) / 180;
      return encodeRGB(rgbLinear(0.66, c * Math.cos(h), c * Math.sin(h)));
    }),
  ),
);
strips.push([
  [255, 0, 0],
  [255, 0, 255],
  [0, 255, 255],
  [0, 255, 0],
  [0, 0, 255],
  [255, 255, 0],
  [200, 180, 50],
  [160, 150, 105],
  [90, 130, 160],
  ...patches.slice(10, 21),
]);
strips.push(
  [32, 64, 128, 192, 222].map(gray).concat(
    [1, 4, 16].flatMap((x) => [
      [128 + x, 128, 128],
      [128, 128 + x, 128],
      [128, 128, 128 + x],
      [128 - x, 128, 128],
      [128, 128 - x, 128],
    ]),
  ),
);
export function chart161() {
  const width = 480,
    height = 320,
    data = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const j = y < 16 ? -1 : Math.floor((y - 16) / 25);
      const pixel = strips[j]?.[Math.floor(x / 24)] ?? gray(x % 256);
      data.set([...pixel, 255], 4 * (y * width + x));
    }
  return Buffer.from(encode({ width, height, data }));
}
