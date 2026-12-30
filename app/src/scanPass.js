// Only an existing renderer-resolved bitmap may supply a stock field.
// Coordinates and the two LOD levels remain owned by the JS sampler.
import { scanHashes, knownMix } from "./mixStock.js";
import { mixSampler } from "./spatial.js";
import { scanMap } from "./blur.js";
import { transfer } from "./core.js";

const maxRows = 1 + 16 * 255; // row 0 plus a nibble and a non-zero alpha byte
export function scanPass(
  l,
  w,
  h,
  assets,
  max = 16384,
  modern = false,
  budgetLimit = 64 * 1024 * 1024,
) {
  const p = l.params,
    id = l.id,
    revision = l.operatorVersion;
  if (!knownMix(p.Scan) || !assets) return null;
  const hash = p.Scan.slice("stock:sha256:".length);
  const xy =
    id === 44 &&
    p.Map === "Scan" &&
    ((modern && revision === 3) ||
      (p.Fit === "Fill" && p.Zoom === 1 && p.Angle === 0 && !p.MapAxis)) &&
    Number.isFinite(p.Amount) &&
    p.Amount >= 0 &&
    p.Amount <= 10 &&
    ((revision === 2 && hash === scanHashes.paper) ||
      (revision === 3 && (modern || hash === scanHashes.crumpled)));
  const hard =
    id === 75 &&
    revision === 4 &&
    hash === scanHashes.flecks &&
    p.Source === "Scan" &&
    p.InternalBlend === "Hard Mix" &&
    p.Channel === "RGB" &&
    p.Rotation === 0 &&
    p.Mix === 1 &&
    !p.KeyEnabled &&
    !p.Matte &&
    p.BlendIf === "Luminance" &&
    p.Low === 0 &&
    p.High === 1 &&
    p.Shoulder === 0 &&
    p.UnderLow === 0 &&
    p.UnderHigh === 1 &&
    !p.SourceLowSoftness &&
    !p.UnderShoulder &&
    JSON.stringify(p.MixCurve) === "[[0,0],[100,100]]" &&
    ((p.Fit === "Tile" && p.Zoom === 1) || (p.Fit === "Fill" && p.Zoom === 5));
  if (!xy && !hard) return null;
  const scan = assets[p.Scan];
  if (
    !scan ||
    !Number.isInteger(scan.width) ||
    !Number.isInteger(scan.height) ||
    scan.width < 1 ||
    scan.height < 1 ||
    !(scan.data instanceof Uint8ClampedArray) ||
    scan.width * scan.height * 4 !== scan.data.length ||
    (scan.fileSHA && scan.fileSHA !== hash)
  )
    return null;
  if (hard) {
    // Pair + input/output staging + host and GPU field + gate rows (including
    // construction) + decoded scan, mip scratch and existing point tables.
    const mip =
      p.Fit === "Fill" && Math.min(scan.width / w, scan.height / h) > p.Zoom;
    const budget =
      24 * w * h +
      scan.data.byteLength * (mip ? 2 : 1) +
      3 * maxRows * 1024 +
      1024 * 1024;
    return {
      id,
      revision,
      variant: "hard-mix",
      values: [w, h],
      wasmOnly: budget > budgetLimit || max < maxRows,
      fieldBudget: 4 * w * h + maxRows * 1024,
      budget,
      scan,
      layer: l,
    };
  }
  return {
    id,
    revision,
    variant: "xy",
    values: [w, h, p.Amount],
    wasmOnly: true,
    scan,
    layer: l,
  };
}

function xy(op, w, h) {
  const {
    scan,
    layer: { params: p },
  } = op;
  if (op.revision === 3)
    return {
      field: scanMap(
        w,
        h,
        { ...p, mapBlur: p.MapBlur ?? 0 },
        { [p.Scan]: scan },
      ),
      alpha: -1,
    };
  const sample = mixSampler(scan, w, h, { ...p, mipUnorm: true });
  const table = Uint8Array.from(transfer(p.MapCurve), Math.round);
  const field = new Uint8Array(w * h);
  const alpha = sample(0.5, 0.5)[3];
  for (let y = 0, i = 0; y < h; y++)
    for (let x = 0; x < w; x++, i++) {
      const t = sample(x + 0.5, y + 0.5);
      if (!t || t[3] !== alpha) return null;
      const l = 0.299 * t[0] + 0.587 * t[1] + 0.114 * t[2];
      field[i] = table[Math.min(255, Math.floor((l * 256) / 255))];
    }
  return { field, alpha };
}

// Single derived field. Identity is the immutable normalized data object,
// not the stock key. No decoded image is retained by the cache.
export function fieldCache() {
  let prior;
  function prepare(op) {
    const {
      scan,
      layer: { params: p },
      revision,
      id,
      values: [w, h],
    } = op;
    // Amount scales XY after filtering. Changing it does not resample a map.
    const key = JSON.stringify([
      id,
      revision,
      w,
      h,
      scan.width,
      scan.height,
      id === 44 ? { ...p, Amount: undefined } : p,
    ]);
    const hit = prior?.data.deref() === scan.data && prior.key === key;
    if (!hit) {
      prior = null;
      for (let i = 3; i < scan.data.length; i += 4)
        if (scan.data[i] !== 255) return false;
      const map = id === 44 ? xy(op, w, h) : hardMix(op, w, h);
      if (!map) return false;
      prior = { data: new WeakRef(scan.data), key, ...map };
    }
    op.field = prior.field;
    if (id === 44) {
      op.values.push(prior.alpha);
      if (revision === 3 && (p.Angle || p.MapAxis)) {
        const angle = p.Angle * (Math.PI / 180),
          c = Math.cos(angle),
          s = Math.sin(angle);
        const x = +(p.MapAxis !== "Y"),
          y = +(p.MapAxis !== "X");
        op.values.push(c * x - s * y, s * x + c * y);
      }
    } else op.gates = prior.gates;
    op.mapHit = hit;
    return true;
  }
  prepare.release = () => {
    prior = null;
  };
  return prepare;
}

// With opaque input, RGB identity, Mix=1 and hard handles at both
// endpoints, only the last gray interval softens either operand.
const top = (r, g, b) =>
  Math.max(0, Math.min(1, 255 - (0.299 * r + 0.587 * g + 0.114 * b)));

// Precompute the two possible outputs (black,white) for each input code.
// Near white, the source gate depends on all three codes. If Y>254,
// deficits from white must be in [0..3] x [0..1] x [0..8]. Store the
// 72 triples × 3 channels in the two spare bytes per entry.
function gateRow(texture, alpha) {
  const row = new Uint8ClampedArray(1024);
  for (let x = 0; x < 256; x++) {
    const amount = texture * alpha;
    row[4 * x] = x - x * amount;
    row[4 * x + 1] = x + (255 - x) * amount;
  }
  for (let r = 0; r < 4; r++)
    for (let g = 0; g < 2; g++)
      for (let b = 0; b < 9; b++) {
        const amount = top(255 - r, 255 - g, 255 - b) * texture * alpha;
        for (const [c, delta] of [r, g, b].entries()) {
          const i = 4 * (72 * c + 18 * r + 9 * g + b),
            x = 255 - delta;
          row[i + 2] = x - x * amount;
          row[i + 3] = x + delta * amount;
        }
      }
  return row;
}
// The integer cutoff represents the predicate, never a rounded texel.
// Test the lower neighbour explicitly: floating addition can round to 255.
function cutoff(t) {
  const k = 255 - Math.floor(t);
  return k > 0 && k - 1 + t >= 255 ? k - 1 : k;
}
function hardMix(op, w, h) {
  const {
    scan,
    layer: { params: p },
  } = op;
  const sample = mixSampler(scan, w, h, { ...p, mipUnorm: true });
  const field = new Uint8Array(w * h * 4);
  const alpha = sample(0.5, 0.5)[3] / 255;
  const rows = [gateRow(1, alpha)],
    ids = new Map();
  for (let y = 0, i = 0; y < h; y++)
    for (let x = 0; x < w; x++, i += 4) {
      const t = sample(x + 0.5, y + 0.5);
      if (!t || t[3] / 255 !== alpha) return null;
      const gate = top(t[0], t[1], t[2]);
      for (let k = 0; k < 3; k++) field[i + k] = cutoff(t[k]);
      if (gate === 1) continue;
      let row = ids.get(gate);
      if (row === undefined) {
        if (rows.length >= maxRows) return null;
        row = rows.length;
        ids.set(gate, row);
        rows.push(gateRow(gate, alpha));
      }
      // Non-unit gate implies all three cutoffs fit in 4 bits. Reserve
      // alpha=0 for ordinary thresholds, store the high row bits in R.
      if (field[i] > 15) return null;
      field[i] |= Math.floor((row - 1) / 255) << 4;
      field[i + 3] = 1 + ((row - 1) % 255);
    }
  const gates = new Uint8Array(rows.length * 1024);
  for (const [i, row] of rows.entries()) gates.set(row, i * 1024);
  return { field, gates };
}
