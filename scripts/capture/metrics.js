function mean(a) {
  return a.reduce((s, v) => s + v, 0) / a.length;
}
function rms(a) {
  return Math.sqrt(mean(a.map((x) => x * x)));
}
function std(a) {
  const m = mean(a);
  return rms(a.map((x) => x - m));
}
function corr(a, b) {
  const x = mean(a),
    y = mean(b),
    den = std(a) * std(b);
  return den ? mean(a.map((v, i) => (v - x) * (b[i] - y))) / den : null;
}
function distribution(a) {
  const sorted = a.map(Math.abs).sort((a, b) => a - b);
  const at = (p) => sorted[Math.floor(p * (a.length - 1))];
  return {
    n: a.length,
    coverage: a.filter((v) => v !== 0).length / a.length,
    meanAbs: mean(sorted),
    rms: rms(a),
    p50: at(0.5),
    p90: at(0.9),
    p99: at(0.99),
    max: at(1),
  };
}
export function rgbError(a, b, h) {
  let sum = 0,
    changed = 0;
  for (let i = 0; i < h * a.width * 4; i += 4) {
    let e = 0;
    for (let k = 0; k < 3; k++) e += Math.abs(a.data[i + k] - b.data[i + k]);
    changed += e !== 0;
    sum += e;
  }
  return { mae: sum / (3 * h * a.width), changed };
}
// Effective edge response in the observed G channel. Distortion is not
// identifiable as a per-pixel UV vector from RGB observations.
export function edgeResponse(off, on, amount) {
  const w = off.width,
    z = 512 / w,
    cell = 8 / z;
  const planes = { vertical: [], horizontal: [], interior: [], corner: [] };
  for (let y = 306 / z; y < 414 / z; y++)
    for (let x = 258 / z; x < 382 / z; x++) {
      const v = x % cell === 0 || x % cell === cell - 1,
        h = y % cell === 0 || y % cell === cell - 1;
      const i = 4 * (y * w + x) + 1;
      planes[
        v ? (h ? "corner" : "vertical") : h ? "horizontal" : "interior"
      ].push((on.data[i] - off.data[i]) / (255 * amount));
    }
  return Object.fromEntries(
    Object.entries(planes).map(([k, a]) => [k, distribution(a)]),
  );
}
export function photoResponse(off, on, ref0, ref1, cut) {
  const w = off.width;
  const sets = { flat: [], mid: [], edge: [], all: [] };
  // One common stratification from native D0. Use the inner crop only.
  for (let y = 1; y < cut - 1; y++)
    for (let x = 1; x < w - 1; x++) {
      const i = 4 * (y * w + x) + 1,
        b = ref0.data;
      const grad = Math.max(
        ...[-4, 4, -4 * w, 4 * w].map((j) => Math.abs(b[i] - b[i + j])),
      );
      const row = [on.data[i] - off.data[i], ref1.data[i] - b[i]];
      sets[grad < 4 ? "flat" : grad < 32 ? "mid" : "edge"].push(row);
      sets.all.push(row);
    }
  return Object.fromEntries(
    Object.entries(sets).map(([k, rows]) => {
      const a = rows.map((x) => x[0]),
        b = rows.map((x) => x[1]);
      return [
        k,
        {
          ...distribution(a),
          signedCorrelation: corr(a, b),
          deltaMAE: mean(a.map((v, i) => Math.abs(v - b[i]))),
        },
      ];
    }),
  );
}
// Report aggregate statistics only. For neutral/coloured plate interiors
// exclude edges, clipped highlights and tiny denominators. Compare the
// observed fraction of headroom filled, not a reconstructed texture.
export function material(base, paper) {
  const sets = {
    black: [2, 307, 62, 413],
    steps: [2, 82, 382, 174],
    colour: [2, 178, 510, 302],
  };
  const out = {};
  for (const [name, [x0, y0, x1, y1]] of Object.entries(sets)) {
    const lifts = [[], [], []],
      dx = [],
      dy = [],
      d8 = [],
      d16 = [],
      chroma = [];
    const val = (i) => (paper.data[i] - base.data[i]) / (255 - base.data[i]);
    for (let y = y0; y < y1; y++)
      for (let x = x0; x < x1; x++) {
        if (name === "steps" && (x % 32 < 2 || x % 32 > 29)) continue;
        if (
          name === "colour" &&
          (x % 64 < 2 ||
            x % 64 > 61 ||
            y === 238 ||
            y === 239 ||
            y === 240 ||
            y === 241)
        )
          continue;
        const i = 4 * (512 * y + x);
        if (Math.max(base.data[i], base.data[i + 1], base.data[i + 2]) > 191)
          continue;
        for (let k = 0; k < 3; k++) lifts[k].push(val(i + k));
        chroma.push(val(i) - val(i + 1));
        for (const [s, set] of [
          [1, dx],
          [512, dy],
          [8, d8],
          [16, d16],
        ]) {
          const j = i + 4 * s;
          if (
            (s === 512 ? y + 1 < y1 : x + s < x1) &&
            base.data[i + 1] === base.data[j + 1]
          )
            set.push(val(i + 1) - val(j + 1));
        }
      }
    out[name] = {
      n: lifts[0].length,
      mean: lifts.map(mean),
      sd: lifts.map(std),
      rgSD: std(chroma),
      rgCorrelation: corr(lifts[0], lifts[1]),
      gLagRMS: [dx, dy, d8, d16].map(rms),
    };
  }
  return out;
}

// Compare two hypotheses using observed D deltas (not Raster noise).
// B0 lift estimates opacity times paper on chart. On the photo, the
// separate Contrast=0 export supplies the constant 50% sheet.
export function transfer(d0, d1, off, on, amount, cut) {
  const groups = {};
  for (let i = 0; i < d0.width * cut * 4; i++) {
    if (i % 4 === 3) continue;
    const u = d1.data[i] - d0.data[i],
      base = d0.data[i],
      y = Math.floor(i / 4 / d0.width);
    if (Math.abs(u) < 3 || (off && base > 180)) continue;
    const area = off
      ? y < 176
        ? "gray"
        : y < 304
          ? "colour"
          : (i / 4) % 512 < 384
            ? "edges"
            : "lines"
      : "portrait";
    const k = (groups[area] ??= { n: 0, xx: 0, xy: 0, old: 0, over: 0 });
    const lift = off ? (off.data[i] - base) / (255 - base) : amount / 2;
    const v = on.data[i] - (off ? off.data[i] : base + (255 - base) * lift);
    k.n++;
    k.xx += u * u;
    k.xy += u * v;
    k.old += Math.abs(v - u * (1 - lift / amount));
    k.over += Math.abs(v - u * (1 - lift));
  }
  return Object.fromEntries(
    Object.entries(groups).map(([key, g]) => [
      key,
      {
        n: g.n,
        slope: g.xy / g.xx,
        oldMAE: g.old / g.n,
        overMAE: g.over / g.n,
      },
    ]),
  );
}
