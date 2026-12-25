// Measure only the flat gray top half of the independent bands chart.
// Search 127 positive integer bins per axis, no fitting on photos.
export function flatStats({ data, width, height }, spectral = false) {
  if (width !== 512 || height !== 512) throw Error("BLOCKED_CHART");
  const pixel = (x, y) => data[(y * width + x) * 4] / 255;
  let count = 0,
    xPairs = 0,
    yPairs = 0;
  for (let y = 0; y < 256; y++)
    for (let x = 0; x < width; x++) {
      const p = pixel(x, y);
      count += p;
      if (x) xPairs += p * pixel(x - 1, y);
      if (y) yPairs += p * pixel(x, y - 1);
    }
  const white = count / (width * 256);
  const corr = (sum, n) => (sum / n - white ** 2) / (white * (1 - white));
  const result = {
    white,
    x1: corr(xPairs, (width - 1) * 256),
    y1: corr(yPairs, width * 255),
  };
  if (spectral) {
    result.bins = [0, 1].map((axis) => {
      let best = 0,
        bin;
      for (let k = 1; k < 128; k++) {
        let power = 0;
        for (let j = 0; j < 8; j++) {
          let re = 0,
            im = 0;
          for (let i = 0; i < 256; i++) {
            const value = (axis ? pixel(j, i) : pixel(i, j)) - white;
            const t = (Math.PI * 2 * k * i) / 256;
            re += value * Math.cos(t);
            im += value * Math.sin(t);
          }
          power += re ** 2 + im ** 2;
        }
        if (power > best) {
          best = power;
          bin = k;
        }
      }
      return bin;
    });
  }
  return result;
}
