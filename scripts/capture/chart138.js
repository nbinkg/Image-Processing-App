import { encode } from "fast-png";
export const tones = [0, 1, 4, 16, 32, 128, 192, 250, 254, 255];
export function chart138(width, height) {
  const data = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const col = Math.floor(x / 96);
      let rgb;
      if (y < 192)
        rgb = Array(3).fill(tones[Math.min(col, 4) + 5 * (y >= 96 ? 1 : 0)]);
      else if (y < 256) {
        const line =
          [9, 34, 61].some((v, i) => x % 96 >= v && x % 96 < v + i + 1) ||
          [203, 228, 229, 247].includes(y);
        rgb = Array(3).fill(line !== x >= 240 ? 255 : 0);
      } else if (y < 320)
        rgb = [1, 2, 4].map((k) =>
          [1, 2, 4, 3, 6, 5, 7, 0][(x >> 6) % 8] & k ? 192 : 16,
        );
      else rgb = Array(3).fill(x % 256);
      data.set([...rgb, 255], 4 * (y * width + x));
    }
  return Buffer.from(encode({ width, height, data }));
}
