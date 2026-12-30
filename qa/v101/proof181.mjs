// Copy rectangular ROIs only. Native screenshots/exports stay private.
import fs from "node:fs";
import { encode, decode } from "fast-png";
const dir = ".private/cap181/";
const names = [
  "dither-proof/dither117-quant-dots",
  "dither-proof/dither117-blind-dots",
  "riso/D",
  "riso/portrait",
  "../half181/K",
  "../half181/slot137-56",
  "affine",
  "affinePhoto",
  "gridPhoto",
  "realBokeh",
  "annulusPhoto",
  "pupilPhoto",
];
const w = 224,
  h = 124,
  width = w * 3,
  height = names.length * (h + 2) - 2;
const data = new Uint8Array(width * height * 4);
for (const [j, file] of names.entries()) {
  const img = decode(fs.readFileSync(dir + file + ".png"));
  const row = img.width / 3,
    x = Math.floor((row - w) / 2),
    y = Math.floor((img.height - h) / 2);
  if (x < 0 || y < 0 || img.channels !== 4) throw Error(file);
  for (let k = 0; k < 3; k++)
    for (let v = 0; v < h; v++) {
      const start = 4 * ((y + v) * img.width + k * row + x);
      data.set(
        img.data.subarray(start, start + 4 * w),
        4 * ((j * (h + 2) + v) * width + k * w),
      );
    }
}
fs.writeFileSync(dir + "proof.png", encode({ width, height, data }));
