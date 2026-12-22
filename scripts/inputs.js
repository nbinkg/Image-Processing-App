import fs from "node:fs";
import { encode } from "fast-png";
const root = "effect-still-codex-handoff-v2-qa/";
export const privateChart = root + "inputs/effect-calibration-v1.png";
export function chartPath() {
  if (fs.existsSync(privateChart)) return privateChart;
  // Independently generated smoke fixture. Never pair with a native reference.
  fs.mkdirSync(".private", { recursive: true });
  const data = new Uint8Array(512 * 512 * 4);
  for (let i = 0; i < data.length; i += 4) {
    const x = (i / 4) % 512,
      y = Math.floor(i / 2048);
    data.set(y < 192 ? [x / 2, x / 2, x / 2, 255] : [x, y, x ^ y, 255], i);
  }
  const path = ".private/raster-ramp.png";
  fs.writeFileSync(path, encode({ width: 512, height: 512, data }));
  return path;
}
