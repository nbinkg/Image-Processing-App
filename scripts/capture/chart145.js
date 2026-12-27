import { decode, encode } from "fast-png";
import { edgeChart } from "./contract141.js";

export const positions = [60, 121, 182, 300, 361, 422];
export function chart145() {
  // Retain the step and period wedge from CAP141. Both polarities use
  // the same three sample phases, repeated 160 resolution cells later.
  const { width, height, data } = decode(edgeChart());
  for (let x = 0; x < width; x++) {
    const line = positions.includes(x) ? 160 : 96;
    for (let y = 32; y < 160; y++) {
      const value =
        y < 64 ? Math.round((x * 255) / 479) : y < 96 ? 256 - line : line;
      data.set([value, value, value, 255], (y * width + x) * 4);
    }
  }
  return Buffer.from(encode({ width, height, data }));
}

// Single offline luma probe. Keep the tap weights unchanged.
function linear(row, u) {
  const x = Math.min(row.length - 1, Math.max(0, u)),
    i = Math.floor(x);
  return row[i] + (x - i) * (row[Math.ceil(x)] - row[i]);
}
export function lattice(
  { data, width, height },
  { Resolution, Softness, Sharpening },
) {
  assertGray(data);
  const out = data.slice(),
    pitch = width / Resolution;
  const row = new Float64Array(width),
    cells = new Float64Array(Resolution),
    filtered = cells.slice();
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) row[x] = data[4 * (y * width + x)];
    for (let j = 0; j < Resolution; j++)
      cells[j] = linear(row, (j + 0.5) * pitch - 0.5);
    for (let j = 0; j < Resolution; j++) {
      const l = linear(cells, j - Softness),
        r = linear(cells, j + Softness),
        c = cells[j];
      filtered[j] = (l + 2 * c + r) / 4 + Sharpening * (c - (l + r) / 2);
    }
    for (let x = 0; x < width; x++) {
      const i = 4 * (y * width + x);
      out.fill(linear(filtered, (x + 0.5) / pitch - 0.5), i, i + 3);
    }
  }
  return out;
}

function assertGray(data) {
  for (let i = 0; i < data.length; i += 4)
    if (
      data[i] !== data[i + 1] ||
      data[i] !== data[i + 2] ||
      data[i + 3] !== 255
    )
      throw Error("Opaque gray fixture required");
}
