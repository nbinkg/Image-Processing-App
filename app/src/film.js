// Original Raster sensitometry. Luminance knots at 0, .125, .25, .5, .75, .875, 1.
// Last three values are chroma, shadow temperature and highlight temperature.
export const stocks = {
  // Independent Raster interpretations. The stock label identifies a
  // repeatable profile, not a sampled vendor LUT.
  "Raster Portrait 160": [10, 37, 68, 135, 201, 233, 250, 0.91, -4, 6],
  "Raster Portrait 400": [13, 34, 64, 131, 198, 228, 249, 0.95, -5, 8],
  "Raster Portrait 800": [16, 35, 66, 134, 204, 232, 247, 0.92, -7, 11],
  "Raster Gold 200": [8, 29, 65, 137, 202, 235, 251, 1.06, 2, 12],
  "Raster Gold 800": [13, 32, 67, 132, 203, 233, 248, 1, 1, 15],
  "Raster 600": [19, 34, 54, 131, 210, 231, 246, 0.94, -9, 12],
  "Raster 669": [14, 26, 48, 125, 205, 236, 251, 0.83, 4, 17],
  "Raster 690 Expired": [32, 42, 68, 141, 201, 221, 236, 0.76, 17, -4],
  "Raster Mini": [10, 22, 47, 134, 221, 244, 254, 1.12, -5, 2],
  "Raster 100C": [8, 21, 51, 129, 206, 237, 249, 1.09, -13, 5],
  "Raster Fog": [41, 56, 80, 148, 198, 222, 242, 0.65, 8, 11],
  "Raster Cyan": [17, 27, 55, 132, 200, 227, 239, 0.91, -19, -7],
  "Raster Peach": [21, 42, 69, 145, 211, 235, 249, 0.87, 4, 21],
  "Raster Pearl": [22, 41, 65, 138, 209, 229, 253, 0.48, -6, 1],
  "Raster Umber": [18, 30, 52, 119, 186, 214, 233, 0.72, 16, 23],
  "Raster Night": [6, 17, 37, 110, 193, 222, 244, 1.04, -17, 11],
  "Raster Flash": [14, 29, 64, 154, 226, 246, 255, 1.18, 3, -5],
  "Raster Silver": [12, 27, 48, 123, 198, 235, 252, 0.03, -2, 4],
};
const tables = new Map();
export function filmTable(p) {
  const profile = stocks[p.Stock];
  let lut = tables.get(profile);
  if (!lut) {
    const x = [0, 32, 64, 128, 191, 223, 255];
    lut = Float32Array.from({ length: 256 }, (_, i) => {
      let j = x.findIndex((n) => n >= i);
      if (!j) return profile[0];
      return (
        profile[j - 1] +
        ((profile[j] - profile[j - 1]) * (i - x[j - 1])) / (x[j] - x[j - 1])
      );
    });
    tables.set(profile, lut);
  }
  return lut;
}
export function filmChannel(p, y, v, k) {
  const lut = filmTable(p), profile = stocks[p.Stock];
  const t = y / 255,
    temperature = (1 - t) * profile[8] + t * profile[9];
  const tone = 128 + (lut[Math.round(y)] - 128) * p.Contrast;
  const color =
    (v - y) * (profile[7] * (0.85 + 0.6 * t * (1 - t)) - 1) +
    [1, -0.11, -0.89][k] * temperature;
  return v + p.Amount * ((tone - y) * p.ToneStrength + color * p.ColorStrength);
}
