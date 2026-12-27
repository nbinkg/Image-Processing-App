import { encode } from "fast-png";
export function chart155() {
  const width = 480,
    height = 320,
    data = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const field = x < 77 ? 126 : x < 236 ? 127 : x < 348 ? 128 : 129;
      let rgb = [field, field, field];
      if (y >= 130 && y < 174) {
        const i = [47, 128, 161, 229, 279, 330, 421, 480].findIndex(
          (end) => x < end,
        );
        rgb = [0, 7, 4, 2, 1, 3, 5, 6].map((bits) =>
          [4, 2, 1].map((k) => (bits & k ? 255 : 0)),
        )[i];
      } else if (y >= 174) {
        const v = (x * 7 + Math.floor(y / 8) * 13) % 256;
        rgb = y < 197 ? [v, v, v] : [v, 255 - v, (v * 3) % 256];
      }
      if (
        (x >= 21 && x < 25 && y >= 9 && y < 87) ||
        (y >= 81 && y < 87 && x >= 21 && x < 61)
      )
        rgb = [255, 255, 255];
      if ((x - 371) ** 2 + (y - 39) ** 2 < 15 ** 2) rgb = [0, 0, 0];
      if (x >= 210 && x < 299 && y >= 104 && y < 107) rgb = [255, 0, 255];
      data.set([...rgb, 255], 4 * (y * width + x));
    }
  return Buffer.from(encode({ width, height, data }));
}
