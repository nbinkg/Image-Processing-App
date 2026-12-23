// Independent deterministic holdout, no imported assets.
import fs from "node:fs";
import { encode } from "fast-png";
const width = 59,
  height = 79,
  data = new Uint8Array(width * height * 4);
for (let i = 0; i < data.length; i += 4) {
  const x = (i / 4) % width,
    y = Math.floor(i / 4 / width),
    r = Math.hypot(x - 21, y - 33);
  data.set(
    Math.abs(y - x - 18) < 1 || Math.abs(r - 24) < 0.7
      ? [254, 239, 195, 255]
      : r < 21
        ? [28 + 4 * y, 33 + x * 3, 197 - x, 255]
        : [
            18 + 2 * x,
            184 - y,
            93 + Math.round(55 * Math.sin(x / 4 + y / 11)),
            255,
          ],
    i,
  );
}
fs.writeFileSync("samples/hold101.png", encode({ width, height, data }));
