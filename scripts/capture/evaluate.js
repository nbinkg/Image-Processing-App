// Native receipts never depend on this cache. A hit is a local render only.
import { runtimeKey } from "./runtime156.js";
import fs from "node:fs";
import path from "node:path";
import { encode } from "fast-png";
import { sha, digest, png } from "./paper.js";
import { write } from "./store.js";
export function cachedFrame(
  root,
  {
    engine,
    graph,
    source,
    assets = {},
    backend = "CPU",
    runtime = {},
    quality = "full",
  },
  produce,
) {
  const [x, y, w, h] = graph.crop ?? [0, 0, 1, 1];
  const extent = (n, start, length) =>
    Math.min(
      Math.max(1, n - Math.round(n * start)),
      Math.max(1, Math.round(n * length)),
    );
  const width = extent(source.width, x, w),
    height = extent(source.height, y, h);
  const namespace = runtimeKey(graph, backend, runtime);
  const identity = {
    namespace,
    quality,
    engine,
    backend,
    graph,
    width: source.width,
    height: source.height,
    rgba: sha(source.data),
    assets: Object.entries(assets).map(([k, v]) => [
      k,
      v.width,
      v.height,
      sha(v.data),
      ...(v.fileSHA ? [v.fileSHA] : []),
    ]),
  };
  const key = digest(identity),
    file = path.join(root, key);
  fs.mkdirSync(root, { recursive: true, mode: 0o700 });
  if (fs.existsSync(file + ".json") && fs.existsSync(file + ".png")) {
    const meta = JSON.parse(fs.readFileSync(file + ".json")),
      bytes = fs.readFileSync(file + ".png");
    if (meta.key !== key || meta.png !== sha(bytes))
      throw Error("BLOCKED_CACHE_HASH");
    const frame = png(bytes, width, height, true);
    if (meta.rgba !== sha(frame.data)) throw Error("BLOCKED_CACHE_RGBA");
    return { frame, meta, hit: true };
  }
  const start = performance.now(),
    { frame, palettes } = produce(),
    stamp = performance.now();
  const bytes = Buffer.from(encode(frame)),
    decoded = png(bytes, width, height, true);
  const rgba = sha(decoded.data);
  if (rgba !== sha(frame.data)) throw Error("BLOCKED_ROUNDTRIP");
  const meta = {
    key,
    namespace,
    quality,
    backend,
    png: sha(bytes),
    rgba,
    palettes,
    renderMs: stamp - start,
    pngMs: performance.now() - stamp,
  };
  fs.writeFileSync(file + ".png", bytes, { mode: 0o600 });
  write(file + ".json", meta);
  return { frame: decoded, meta, hit: false };
}
// Calibrations must name their training scenes explicitly. Never fit a holdout.
export function rankCandidates(candidates, scenes, loss) {
  if (
    !scenes.length ||
    scenes.some((s) => s.role !== "train") ||
    !candidates.length ||
    candidates.length > 32
  )
    throw Error("BLOCKED_DESIGN");
  return candidates
    .map((candidate) => {
      const scores = scenes.map((s) => loss(candidate, s));
      if (!scores.every(Number.isFinite)) throw Error("BLOCKED_SCORE");
      return {
        candidate,
        scores,
        mean: scores.reduce((a, b) => a + b, 0) / scores.length,
      };
    })
    .sort((a, b) => a.mean - b.mean);
}
// Block MAE is the absolute signed mean error in each complete 8x8 block.
// Grain RMS and lag are measured on luminance after removing the block mean.
export function outcome(reference, frame, cut) {
  const { width: w, height: h, data: a } = reference,
    b = frame.data;
  if (w !== frame.width || h !== frame.height || cut < 8 || cut > h)
    throw Error("BLOCKED_ROI");
  let err = 0,
    miss = 0,
    alpha = 0,
    maxAlpha = 0,
    black = 0,
    white = 0,
    block = 0,
    blocks = 0;
  const stats = [a, b].map(() => ({ power: 0, x: 0, y: 0 }));
  for (let y = 0; y < cut; y += 8)
    for (let x = 0; x < w; x += 8) {
      const sums = [0, 0, 0],
        full = x + 8 <= w && y + 8 <= cut;
      for (let j = y; j < Math.min(y + 8, cut); j++)
        for (let i = x; i < Math.min(x + 8, w); i++) {
          const q = (j * w + i) * 4,
            p = a[q + 3],
            t = b[q + 3];
          let changed = p !== t;
          alpha += +changed;
          maxAlpha = Math.max(maxAlpha, Math.abs(p - t));
          for (let c = 0; c < 3; c++) {
            const m = a[q + c],
              n = b[q + c],
              v = (p * m - t * n) / 255;
            sums[c] += m - n;
            err += Math.abs(m - n);
            black += Math.abs(v);
            white += Math.abs(v + t - p);
            if (m !== n) changed = true;
          }
          miss += +changed;
        }
      if (!full) continue;
      blocks++;
      block += Math.abs(sums[0]) + Math.abs(sums[1]) + Math.abs(sums[2]);
      for (let l = 0; l < 2; l++) {
        const d = l ? b : a,
          s = stats[l];
        const Y = (q) =>
          ((0.299 * d[q] + 0.587 * d[q + 1] + 0.114 * d[q + 2]) * d[q + 3]) /
          255;
        let mean = 0;
        for (let j = y; j < y + 8; j++)
          for (let i = x; i < x + 8; i++) mean += Y(4 * (w * j + i)) / 64;
        for (let j = y; j < y + 8; j++)
          for (let i = x; i < x + 8; i++) {
            const q = 4 * (w * j + i),
              v = Y(q) - mean;
            s.power += v * v;
            if (i > x) s.x += v * (Y(q - 4) - mean);
            if (j > y) s.y += v * (Y(q - 4 * w) - mean);
          }
      }
    }
  const avg = (n) => +(n / (w * cut * 3)).toFixed(5);
  return {
    miss,
    alpha,
    maxAlpha,
    mae: avg(err),
    black: avg(black),
    white: avg(white),
    block: +(block / (blocks * 192)).toFixed(4),
    texture: stats.map(({ power, x, y }) => ({
      rms: Math.sqrt(power / (blocks * 64)),
      lagX: power ? (x * 8) / (7 * power) : 0,
      lagY: power ? (y * 8) / (7 * power) : 0,
    })),
  };
}

// Cached frames and paired visual evidence have different lifetimes.
export function writePair(file, state, encodePair) {
  const receipt = file + ".pair.json",
    key = digest(state);
  if (fs.existsSync(file) && fs.existsSync(receipt)) {
    const prev = JSON.parse(fs.readFileSync(receipt));
    if (prev.key === key && prev.hash === sha(fs.readFileSync(file)))
      return false;
  }
  const bytes = encodePair();
  fs.writeFileSync(file, bytes);
  write(receipt, { key, hash: sha(bytes), state });
  return true;
}
