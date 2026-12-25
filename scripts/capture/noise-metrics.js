import assert from "node:assert/strict";
export function measure(img, base, box) {
  assert.equal(img.width, base.width);
  assert.equal(img.height, base.height);
  const [x0, y0, x1, y1] = box,
    w = img.width;
  let count = 0,
    y2 = 0,
    rg = 0,
    bias = 0,
    alpha = 0;
  const lag = [0, 0, 0, 0],
    weights = [0, 0, 0, 0],
    delta = new Float64Array(w * img.height);
  for (let y = y0; y < y1; y++)
    for (let x = x0; x < x1; x++) {
      const k = y * w + x,
        i = 4 * k,
        r = img.data[i] - base.data[i],
        g = img.data[i + 1] - base.data[i + 1],
        b = img.data[i + 2] - base.data[i + 2],
        l = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      alpha += +(base.data[i + 3] !== img.data[i + 3]);
      count++;
      delta[k] = l;
      bias += l;
      y2 += l * l;
      rg += (r - g) ** 2;
      for (let j = 0; j < 4; j++) {
        const d = 1 + (j >> 1);
        if ((j % 2 ? y - y0 : x - x0) < d) continue;
        const other = delta[k - d * (j % 2 ? w : 1)];
        lag[j] += l * other;
        weights[j] += (l * l + other * other) / 2;
      }
    }
  return {
    box,
    count,
    Y: Math.sqrt(y2 / count),
    RG: Math.sqrt(rg / count),
    bias: bias / count,
    alpha,
    lag: lag.map((v, i) => v / (weights[i] || 1)),
  };
}
export function bands(img, base) {
  const s = img.width / 512,
    area = (box) =>
      measure(
        img,
        base,
        box.map((v) => v * s),
      );
  return {
    gray: area([0, 80, 512, 176]),
    color: area([0, 176, 512, 304]),
    steps: Array.from({ length: 16 }, (_, j) =>
      area([j * 32, 80, j * 32 + 32, 176]),
    ),
  };
}
