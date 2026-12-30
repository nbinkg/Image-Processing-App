// CAP115 • editable RGB8 numeric settings, in panel order (two readbacks).
// A smaller count selects the first N swatches, without resampling stops.
export const namedInks = {
  Elevate:
    "201a0b fcfae2 492910 a9220f 2b347c f4b38a fce76e 2b7409 080000 6a94ab d0ca40 234309 ac3cc6 510711 351757 47c1d1 cc3d1d 82e063",
  Primaries:
    "000000 ffffff c40000 000075 ffff8a 6f207a f8c2f7 22531a ff8800 40321e 485ca4 87d255 e065de 5c373f dbd21a 417bf9 ec945d 41f4ac",
  Imperial:
    "c43b0c 79b8bc 7e23a8 d63f41 6082ae 863a7c 559de1 35778c 5ebe65 2d898e ae5994 e2f3fe 09ffdb 7cbb68 f23472 edc35f b027c3 1f3117",
  Galaxy:
    "0d3677 d2ebf0 763a70 f9d2f4 242440 cd20cd c5c565 b17633 554d28 2e337a fefde9 181823 bda833 c866c4 914343 f4ee97 7f1272 f9e8f8",
  Ocean:
    "29a1ff 06080c e7f5ff cbe3fb a1c9e3 58bcff 008fd3 3c9a76 bbb189 62aeb0 5c7c50 2270a2 343a26 3b5739 128458 09616b ae9a6c 004c74",
  Sepia:
    "301a1a d9cbc0 683737 b39076 3f0c03 1d1919 64543c 9e8c72 f3ebe3 7d3a0e 59332c f0c592 312a28 f5eadc 493826 bfb59b 57431d aa8656",
  Neon: "a101a9 a9a0f3 2c1a5e 8f269c 69ba2d faa5cc c5967b feb180 51e00f 26c6c6 9ffd5d bd1870 2e1e2d 9249a0 eaf0c8 dd5bdd 9f73d5 cac63e",
  Monochrome:
    "000000 ffffff 4b4b4b a5a5a5 0f0f0f 969696 f0f0f0 b4b4b4 696969 1e1e1e e1e1e1 c3c3c3 5a5a5a 878787 2d2d2d d2d2d2 3c3c3c 787878",
  Wildberry:
    "e7bc66 f96226 82ded0 c8b983 96192d 7aa8d5 a503d1 3f066f 57043a de8786 db516a 738199 2b2937 9152b4 f8d5b9 fc34c7 fe7e9e 7812d6",
  Crystals:
    "a0d5c2 054b9c 013faf bff698 52a297 d12b4c 4319aa ea11a7 cb9045 fb7198 370107 107679 24243d eaeacf 492a4d 555173 ab449e d3d673",
  Faded:
    "94ac7b 50dca1 bc212a 1e99a3 7c3a65 b58309 e61bf9 68c846 52caeb 86f486 b70465 9acfa1 a45998 021e70 022a6c 1eb149 c8f6e3 d47703",
  Sunny:
    "9b656c a201ef a30528 19248d d9eb89 96c6c5 9b1d2f 053646 6f6cf1 ec23ec 1332a2 36104a 3d967f 342b37 f0f2a7 8c2343 eadb77 815799",
};

// The Pattern value is persisted. Keep the approximations from CAP115
// selectable and readable, including their original spatial phase.
export const extraScreens = {
  2: "XOR 256",
  3: "Oblique 256",
  4: "Bayer 2 unshifted",
  7: "Vertical bands",
  8: "Horizontal bands",
  9: "Rising bands",
  10: "Falling bands",
  11: "Vertical weave",
  12: "Horizontal weave",
  13: "Interlock",
  14: "Folded bands",
  15: "Chevron",
  16: "Herringbone",
  18: "Diagonal cross",
  19: "Square dot",
  20: "Round dot",
  21: "Clustered print",
  22: "Corner dot",
};
export const screens = {
  0: "Random",
  1: "Bayer 16",
  5: "Bayer",
  6: "Bayer 8",
  17: "Checker",
  ...extraScreens,
};
// A two-polarity screen. Grow one dot then close the gaps of the next.
// Equal-radius samples are ranked by angle, not by scan order.
function clusters() {
  const score = (i) => {
    const x = (i % 4) - 1.5,
      y = ((i >> 3) % 4) - 1.5;
    const radius = x * x + y * y,
      white = ((i >> 2) ^ (i >> 5)) & 1;
    return (white ? 20 - radius : radius) + Math.atan2(y, x) / 10;
  };
  const tile = new Float32Array(64);
  Array.from({ length: 64 }, (_, i) => i)
    .sort((a, b) => score(a) - score(b))
    .forEach((i, j) => (tile[i] = j / 63));
  return tile;
}
const printScreen = clusters();
// Compact periodic masks inferred from contrast ladders, expressed as
// geometry. Levels between measured crossings remain approximations.
function band(i) {
  return (i & 3) === 3 ? 1 : (i & 3) === 1 ? 0 : 0.46;
}
function printThreshold(name, x, y) {
  switch (name) {
    case "Bayer 2 unshifted":
      return [0, 2, 3, 1][(x & 1) + 2 * (y & 1)] / 4;
    case "Vertical bands":
      return band(x);
    case "Horizontal bands":
      return band(y);
    case "Rising bands":
      return band(x + y - 1);
    case "Falling bands":
      return band(x - y);
    case "Vertical weave":
      return Math.min(1, Math.max(0, band(x) + (y & 1 ? -0.15 : 0.1)));
    case "Horizontal weave":
      return Math.min(1, Math.max(0, band(y) + (x & 1 ? -0.15 : 0.1)));
    case "Interlock":
      return band((y & 2) + ((((x + 1) >> 1) ^ y) & 1));
    case "Folded bands":
      return band(x + (y % 4 === 1 || y % 4 === 2 ? -2 : -1));
    case "Chevron":
      return band((x & 4 ? -x : x + 1) + y - 2);
    case "Herringbone":
      return band(x + (y & 4 ? -1 - y : y) - 1);
    case "Diagonal cross": {
      const a = Math.abs((x & 7) - 3.5),
        b = Math.abs((y & 7) - 3.5);
      if (a !== b) return 0.2;
      return a === 0.5 ? 1 : a === 2.5 ? 0.48 : 0.74;
    }
    case "Square dot": {
      const dx = (x & 3) - 1.5,
        dy = (y & 3) - 1.5;
      return Math.max(0, 1.1 - 0.38 * (dx * dx + dy * dy));
    }
    case "Round dot": {
      const r = Math.hypot((x & 7) - 3.5, (y & 7) - 3.5);
      return r < 1 ? 1 : r < 2 ? 0.74 : r < 3 ? 0.48 : r < 4 ? 0.22 : 0;
    }
    case "Corner dot":
      return (x & 3) + (y & 3) === 6
        ? 0
        : Math.max(0.2, 1 - 0.27 * ((x & 3) + (y & 3)));
    default:
      return undefined;
  }
}
// Resolve once per layer. All remaining masks repeat within an 8x8 tile.
// Use Float64 to preserve threshold ties from the analytic expression.
const samplers = new Map(
  Object.values(extraScreens).map((name) => {
    // 128 cells invert, 256 repeat. XOR phase determined from the flat chart.
    if (name === extraScreens[2])
      return [name, (x, y) => (((x ^ (149 * y)) * 105) & 255) / 255];
    if (name === extraScreens[3])
      return [name, (x, y) => ((119 * x + 43 * y) & 255) / 255];
    const tile =
      name === extraScreens[21]
        ? printScreen
        : Float64Array.from({ length: 64 }, (_, i) =>
            printThreshold(name, i & 7, i >> 3),
          );
    return [name, (x, y) => tile[(x & 7) + 8 * (y & 7)]];
  }),
);
export function printSampler(name) {
  return samplers.get(name);
}
export function ditherStep(params) {
  return [1, 2, 3, 4].includes(params.Scale)
    ? { ...params, Scale: 2 ** (params.Scale - 1) }
    : params;
}
export function ditherSettings(params, observed) {
  if (!observed) return params;
  const out = { ...params };
  if (Object.hasOwn(screens, observed.pattern))
    out.Pattern = screens[observed.pattern];
  const metric = ["RGB", "Perceptual", "OKLab"][observed.distance];
  if (metric) out.Distance = metric;
  return ditherStep(out);
}

// CAP117: the active panel responds to spatial rearrangements with identical
// histograms. Sample at cell centres, interpolate encoded, premultiplied RGB
// and retain multiplicity (including repeated output swatches).
export function sampledPalette(data, width, height, count, grid = 64, centeredTies = false) {
  const samples = [];
  for (let y = 0; y < grid; y++)
    for (let x = 0; x < grid; x++) {
      const u = Math.max(0, ((x + 0.5) * width) / grid - 0.5),
        v = Math.max(0, ((y + 0.5) * height) / grid - 0.5);
      const col = Math.floor(u),
        row = Math.floor(v),
        i = 4 * (row * width + col);
      const dx = col + 1 < width ? 4 : 0,
        dy = row + 1 < height ? 4 * width : 0;
      const tx = u - col,
        ty = v - row;
      const a = (1 - tx) * (1 - ty) * data[i + 3],
        b = tx * (1 - ty) * data[i + dx + 3],
        c = (1 - tx) * ty * data[i + dy + 3],
        e = tx * ty * data[i + dy + dx + 3],
        mass = a + b + c + e;
      if (!mass) continue;
      const rgb = [];
      for (let k = i; k < i + 3; k++) {
        const channel =
          (data[k] * a + data[k+dx] * b + data[k+dy] * c + data[k+dx+dy] * e) / mass;
        // CAP183: the 64² opaque readback rounds half-codes toward the
        // centre (127.5 itself rounds up). One code can change a box span.
        rgb.push(centeredTies && mass === 255 && channel > 127.5
          ? Math.ceil(channel - .5) : Math.round(channel));
      }
      samples.push(rgb);
    }
  if (!samples.length) return [[0, 0, 0]];
  function box(points) {
    let axis = 1,
      span = -1;
    for (const channel of [1, 0, 2]) {
      let lo = 255,
        hi = 0;
      for (const p of points) {
        lo = Math.min(lo, p[channel]);
        hi = Math.max(hi, p[channel]);
      }
      if (hi - lo > span) {
        span = hi - lo;
        axis = channel;
      }
    }
    return { points, axis, span: points.length > 1 ? span : -1 };
  }
  const boxes = [box(samples)];
  while (boxes.length < count) {
    let k = 0;
    for (let j = 1; j < boxes.length; j++)
      if (boxes[j].span > boxes[k].span) k = j;
    const { points, axis, span } = boxes[k];
    if (span < 0) break;
    points.sort((a, b) => a[axis] - b[axis]);
    const mid = points.length >> 1;
    boxes.splice(k, 1, box(points.slice(0, mid)), box(points.slice(mid)));
  }
  return boxes.map(({ points }) =>
    [0, 1, 2].map((channel) =>
      Math.round(
        points.reduce((sum, p) => sum + p[channel], 0) / points.length,
      ),
    ),
  );
}

// Independent screen models. Reverse angular order and alternate the
// tie-break between neighbouring dark and light clusters.
function printRank(i) {
  let x = (i % 4) - 1.5,
    y = ((i >> 3) % 4) - 1.5;
  const white = ((i >> 2) ^ (i >> 5)) & 1;
  if (white) [x, y] = [-y, -x];
  const angle = Math.atan2(y, x) / (2 * Math.PI) + 0.5;
  const radius = x * x + y * y;
  return (
    (white ? 20 - radius - angle : radius + angle) +
    (((i >> 5) & 1) ^ white) / 1000
  );
}
const clustered = new Float64Array(64);
Array.from(clustered.keys())
  .sort((a, b) => printRank(a) - printRank(b))
  .forEach((i, j) => (clustered[i] = j / 63));

function calibratedTile(name, x, y) {
  const a = Math.abs((x & 7) - 3.5),
    b = Math.abs((y & 7) - 3.5);
  switch (name) {
    case "Clustered print":
      return clustered[(x & 7) + 8 * (y & 7)];
    case "Chevron":
    case "Herringbone": {
      const f = printThreshold(name, x, y);
      return f === 0.46 ? 0.5 : f;
    }
    case "Vertical weave":
    case "Horizontal weave": {
      if (name === "Horizontal weave") [x, y] = [y, x];
      return Math.min(
        1,
        Math.max(0, Math.round(band(x) * 15) + (y & 1 ? -2 : 2)) / 15,
      );
    }
    case "Diagonal cross":
      return a === b ? (a === 0.5 ? 1 : a === 2.5 ? 0.5 : 0.75) : 0.25;
    case "Round dot":
      return Math.max(0, 1 - Math.floor(Math.hypot(a, b)) / 4);
    case "Square dot": {
      const u = (x & 3) - 1.5,
        v = (y & 3) - 1.5;
      if (Math.abs(u) + Math.abs(v) === 3) return 0;
      if (Math.abs(u) + Math.abs(v) === 2) return u * v > 0 ? 2 / 15 : 0.2;
      return 1 - (u > 0 ? (v > 0 ? 1 : 3) : v > 0 ? 2 : 0) / 15;
    }
    default:
      return printThreshold(name, x, y);
  }
}
const calibratedScreens = new Map();
for (const name of Object.values(extraScreens)) {
  if ([2, 3, 4].some((i) => name === extraScreens[i])) continue;
  const tile = Float64Array.from({ length: 64 }, (_, i) =>
    calibratedTile(name, i & 7, i >> 3),
  );
  calibratedScreens.set(name, (x, y) => tile[(x & 7) + 8 * (y & 7)]);
}
export function calibratedSampler(name) {
  return calibratedScreens.get(name);
}
