// Local CAP170 replay. No writes to prior receipts or to production.
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";
import { createCanvas, ImageData } from "@napi-rs/canvas";
import { sha, png } from "./paper.js";
import { assertReceipt } from "./series.js";
import {
  probe,
  read,
  json,
  receipt,
  errors,
  triple,
  linear,
  oklab,
  rgbLinear,
  encodeRGB,
} from "./color161.js";
import { zoneWeights } from "../../app/src/tone.js";
import { graph, layer } from "../../app/src/graph.js";
import { render } from "../../app/src/render.js";
import { decodeMix } from "./mixStock.js";
import { decode } from "fast-png";
import { mixSampler } from "../../app/src/spatial.js";
import { transfer } from "../../app/src/core.js";
import { catalog } from "../../app/src/recipes.js";
const Q = ".private/cap170/",
  root = ".private/capture/",
  out = {},
  refs = [];
const cli = process.argv[1] === fileURLToPath(import.meta.url);
if (cli) fs.mkdirSync(Q, { recursive: true });
const ms = {};
const run = async (name, fn) => {
  if (!cli) return;
  if (process.env.CAP170_ONLY && process.env.CAP170_ONLY !== name) return;
  const t = performance.now();
  out[name] = await fn();
  ms[name] = Math.round(performance.now() - t);
  console.log(name, ms[name], "ms");
};
function board(name, height, panels) {
  const w = 480,
    canvas = createCanvas(w * panels.length, height + 24),
    c = canvas.getContext("2d");
  c.fillStyle = "#282828";
  c.fillRect(0, 0, canvas.width, 24);
  c.fillStyle = "#fff";
  c.font = "13px sans-serif";
  panels.forEach(([label, data], j) => {
    c.fillText(label, 8 + w * j, 17);
    c.putImageData(
      new ImageData(
        new Uint8ClampedArray(data.slice(0, w * 4 * height)),
        w,
        height,
      ),
      w * j,
      24,
    );
  });
  fs.writeFileSync(Q + name + ".png", canvas.toBuffer("image/png"));
}
const compact = ({ n, mae, max, changed }) => ({ n, mae, max, changed });
const solo = async (batch, id) => {
  const r = await receipt(batch, id);
  refs.push(r.meta);
  return r;
};
// Prefix, scan and alpha receipts need the original multi-layer readback rules.
export async function get(batch, id, receipts = refs) {
  const { dir, check } = await import("./pink131.js?batch=" + batch);
  const m = read(dir + "/manifest.json"),
    r = JSON.parse(m).cases.find((c) => c.id === id);
  assert.equal(r.status, "COMPLETE");
  const raw = read(dir + "/" + r.output.file),
    input = read(dir + "/" + r.input.file);
  assertReceipt(r, raw, check);
  const { width: w, height: h, excludedXYXY: roi } = r.size;
  const native = png(raw, w, h, !!r.size.allowAlpha).data;
  assert.deepEqual(
    [sha(input), sha(raw), sha(native), r.input.crop, w, h, roi],
    [
      r.input.sha256,
      r.output.sha256,
      r.output.rgba,
      "full",
      480,
      r.input.height,
      [0, roi[1], 480, h],
    ],
  );
  receipts.push({
    batch,
    id,
    input: sha(input),
    output: sha(raw),
    manifest: sha(m),
    state: r.expectedState,
    frame: r.readback.frame,
    seed: r.readback.seed,
    valid: [0, 0, w, roi[1]],
    dimensions: [w, h],
    rgba: sha(native),
  });
  return { r, native, src: png(input, w, h), cut: roi[1] };
}
export function aba(probes) {
  assert.deepEqual(probes[0], probes[2]);
  if (probes.length === 4) assert.deepEqual(probes[1], probes[3]);
  const hashes = probes.map((p) => p.previews ?? p.hashes);
  for (const s of hashes) assert.equal(new Set(s).size, 1);
  assert.notEqual(hashes[0][0], hashes[1][0]);
  return hashes.map((s) => s[0]);
}
const save = () =>
  fs.writeFileSync(
    Q + "results" + (process.env.CAP170_ONLY ?? "") + ".json",
    JSON.stringify({ refs, ms, ...out }, null, 2),
  );
const forecast = {
  A: {
    H: [0, 0, 0, 3, 83, 106, 113, 107, 80, 5, 0, 0, 0],
    V: [0, 0, 0, 6, 83, 105, 113, 106, 78, 4, 0, 0, 0],
  },
  // Preview plan only. The gray samples returned the source, so the single
  // exported crossing was .17/.50, checked against the full receipt below.
  B: {
    T: 0.45,
    S: 0.5,
    D: 0,
    key: "#73ff00",
    diagnostic:
      "encoded vs linear, L1 L2 Linf and chroma. hold back distinct colors.",
  },
  C: {
    40: [
      [35, 42, 40],
      [32, 43, 40],
    ],
    128: [
      [100, 137, 127],
      [105, 136, 127],
    ],
    136: [
      [119, 142, 135],
      [121, 142, 135],
    ],
    144: [
      [140, 145, 144],
      [136, 147, 144],
    ],
    152: [
      [152, 152, 152],
      [149, 153, 152],
    ],
  },
};
function line(data, x, y, dx = 1) {
  const samples = Array.from(
    { length: 13 },
    (_, i) => data[(y * 480 + x + (i - 6) * dx) * 4],
  );
  const mass = samples.reduce((a, b) => a + b),
    center = samples.reduce((a, b, i) => a + (i - 6) * b, 0) / mass;
  return {
    samples,
    mass,
    center,
    sigma: Math.sqrt(
      samples.reduce((a, b, i) => a + b * (i - 6 - center) ** 2, 0) / mass,
    ),
    asymmetry: samples[4] - samples[8],
  };
}
await run("pastel", async () => {
  // Diagnostic only. Pair each original sample with its reflection across
  // both axes, retaining radial distribution, phase origin, gain and radius.
  const { textureDisc } = await probe(
    read("app/src/blur.js")
      .toString()
      .replace("function textureDisc(", "export function textureDisc(")
      .replace(
        "return discs.get(n);",
        `const a=discs.get(n), t=[]
    for(let i=0;i<a.length;i+=2){const x=a[i],y=a[i+1];t.push(x,y,-x,y,x,-y,-x,-y)}
    return Float32Array.from(t)`,
      ),
  );
  const slot = json("qa/v101/ledger167.json").slots["30-ui4"],
    hash = slot.assetSHA,
    key = "stock:sha256:" + hash;
  const scan = await decodeMix(hash),
    assets = { [key]: scan },
    results = {};
  assert.equal(
    sha(scan.data),
    json("qa/v101/ledger167.json").assets[hash].rgba,
  );
  const previews = aba(json(root + "disc170/aba.json"));
  for (const [batch, tag, boost] of [
    ["disc169-30", "uniform", 0.6],
    ["disc170", "zero", 0],
  ]) {
    const { r, src, native, cut } = await get(batch, tag);
    assert.equal(
      r.input.sha256,
      "52ae50c5ba9d68f7d1cfee64e0cd77f468a745dcf029a1313d0770e9ae231b99",
    );
    assert.equal(cut, 216);
    assert.equal(r.readback.preview, previews[+!boost]);
    const p = r.readback.panels[4];
    assert.deepEqual(p.numbers, [100, 1, 0.054, boost, 0, 0, 0]);
    assert.equal(r.readback.assets[4].sha, hash);
    const params = {
      Map: "Scan",
      Scan: key,
      Fit: "Tile",
      Zoom: 1,
      RadiusBasis: "Height",
      Strength: 0.054,
      TextureInfluence: 0,
      HighlightBoost: boost,
      Radius: 0,
      MapCurve: p.points.map(([x, y]) => [parseFloat(x), 100 - parseFloat(y)]),
    };
    const trial = render(
      src,
      graph([layer(65, params, { operatorVersion: 4 })]),
      null,
      assets,
    ).data;
    const sym = textureDisc(
      src.data.slice(),
      480,
      320,
      {
        ...params,
        textureInfluence: 0,
        channelHighlights: true,
        heightTravel: true,
        discScan: true,
      },
      assets,
    );
    assert.equal(r.readback.frame, "0:00.0");
    assert.deepEqual(
      p.points,
      json(root + "disc169-30/pink.json").panels[4].points,
    );
    const row = (results[tag] = {
      ...compact(errors(native, trial, cut)),
      over20: 0,
      paired: { ...compact(errors(native, sym, cut)), over20: 0 },
    });
    for (let i = 0; i < cut * 1920; i += 4)
      row.paired.over20 += Math.abs(native[i] - sym[i]) > 20;
    for (let i = 0; i < cut * 1920; i += 4)
      row.over20 += Math.abs(native[i] - trial[i]) > 20;
    for (const [label, x, y, d] of [
      ["H", 80, 19, 1],
      ["V", 210, 48, 480],
      ["step", 433, 19, 1],
    ]) {
      const pair = (row[label] = [native, trial, sym].map((buf) =>
        line(buf, x, y, d),
      ));
      console.log(tag, label, pair.map((p) => p.samples.join()).join(" vs "));
      if (!boost && label !== "step")
        assert.deepEqual(pair[1].samples, forecast.A[label]);
    }
    board(tag, cut, [
      ["Native " + tag, native],
      ["Raster #65 same input", trial],
      ["QA mirrored taps", sym],
    ]);
    console.log(tag, row.mae, row.max, row.over20, row.paired);
  }
  for (const [batch, tag] of [
    ["disc169-30", "original"],
    ["stock168-30", "30-ui4-photo"],
  ]) {
    const { r, src, native, cut } = await get(batch, tag);
    const p = r.readback.panels[4];
    assert.equal(r.readback.frame, "0:00.0");
    assert.deepEqual(
      p.points,
      json(root + "disc169-30/pink.json").panels[4].points,
    );
    assert.equal(r.readback.assets[4].sha, hash);
    assert.deepEqual(p.numbers, [100, 1, 0.054, 0.6, 0.9, 0, 0]);
    const params = {
      Map: "Scan",
      Scan: key,
      Fit: "Tile",
      Zoom: 1,
      RadiusBasis: "Height",
      Strength: 0.054,
      TextureInfluence: 0.9,
      HighlightBoost: 0.6,
      Radius: 0,
      MapCurve: p.points.map(([x, y]) => [parseFloat(x), 100 - parseFloat(y)]),
    };
    const baseline = render(
      src,
      graph([layer(65, params, { operatorVersion: 5 })]),
      null,
      assets,
    ).data;
    const sym = textureDisc(
      src.data.slice(),
      480,
      src.height,
      {
        ...params,
        textureInfluence: 0.9,
        channelHighlights: true,
        heightTravel: true,
        discScan: true,
        quadWrap: true,
      },
      assets,
    );
    const stats = (results[tag] = [baseline, sym].map((buf) => {
      let over20 = 0;
      for (let i = 0; i < cut * 1920; i += 4)
        over20 +=
          Math.max(
            ...[0, 1, 2].map((c) => Math.abs(buf[i + c] - native[i + c])),
          ) > 20;
      return { ...compact(errors(native, buf, cut)), over20, rgba: sha(buf) };
    }));
    console.log(tag, stats);
    board(tag, cut, [
      ["Native Pastel solo", native],
      ["Shared v5 probe", baseline],
      ["QA mirrored taps", sym],
    ]);
  }
  return results;
});
function keyInteraction() {
  // Paired CSS previews only. Re-enter both key colors explicitly at D0 and D.5.
  const data = {};
  for (const batch of ["relative170-zero", "relative170"]) {
    const states = json(root + batch + "/aba.json");
    aba(states);
    for (const s of states.slice(0, 2)) {
      const buf = read(root + batch + "/" + s.color.slice(1) + ".png");
      assert.equal(sha(buf), s.hashes[0]);
      assert.deepEqual(s.s.numbers, [
        100,
        1,
        0.78,
        0,
        0.27,
        0.09,
        batch.endsWith("zero") ? 0 : 0.5,
        0,
        0,
      ]);
      data[s.color] ??= [];
      data[s.color].push(png(buf, 481, 320, true).data);
    }
  }
  const [A, B] = ["#73ff00", "#00ff00"].map((c) => data[c]);
  const stat = { sameZero: 0, differentDeltas: 0, peak: 0, example: null };
  for (let i = 0; i < 1924 * 216; i += 4) {
    const [z, h, z2, h2] = [...A, ...B].map((b) => triple(b, i));
    if (z.join() !== z2.join()) continue;
    stat.sameZero++;
    const diff = Math.max(...sub(h, h2).map(Math.abs));
    stat.differentDeltas += diff > 1;
    if (diff > stat.peak) {
      stat.peak = diff;
      stat.example = { x: (i / 4) % 481, y: Math.floor(i / 1924), z, h, h2 };
    }
  }
  return stat;
}
// CAP169 green-key prior is only a diagnostic control. Never used by Raster.
const greenPrior = [0.287071, -0.300099, 0.764376];
export function matte(src, scan, [T, S, D], model, prior = greenPrior, diagnostic) {
  const { width: w, height: h } = src,
    sample = mixSampler(scan, w, h, {
      Fit: "Fill",
      Zoom: 0.78,
      mipUnorm: true,
    });
  const lut = Uint8ClampedArray.from(
      transfer(
        [
          [0, 0],
          [58.88, 45.79],
          [100, 100],
        ],
        "Natural",
      ),
    ),
    out = new Uint8ClampedArray(w * h * 4);
  for (let y = 0, i = 0; y < h; y++)
    for (let x = 0; x < w; x++, i += 4) {
      const t = sample(x + 0.5, y + 0.5);
      if (!t) continue;
      out[i + 3] = t[3];
      const rgb = Array.from(
        t.slice(0, 3),
        (n) => lut[Math.min(255, Math.floor((n * 256) / 255))],
      );
      // The only CAP171 intervention is the input to the distance metric.
      const keySample = model === "beforeCurve" ? t : rgb;
      const [r, g, b] = rgb,
        dr = (keySample[0] - 115) / 255,
        dg = keySample[1] / 255 - 1,
        db = keySample[2] / 255,
        Y = 0.299 * dr + 0.587 * dg + 0.114 * db;
      const k =
        model === "off"
          ? 1
          : model === "old"
            ? predict((Math.hypot(dr, dg, db) * 255) / 442, T - S / 2, S, false)
            : predict(
                Math.hypot(0.713 * (dr - Y), 0.564 * (db - Y)),
                T,
                S,
                true,
              );
      // Green hypothesis provided by user, diagnostic only. Never treated as a generic despill.
      const e = Math.max(0, g - (r + b) / 2);
      for (let j = 0; j < 3; j++) {
        const delta =
          model === "off"
            ? 0
            : model === "old"
              ? -(1 - k) *
                Math.max(0, [115, 255, 0][j] - (115 * 0.299 + 255 * 0.587))
              : e * prior[j];
        if (diagnostic) diagnostic[i + j] = rgb[j] + D * delta;
        out[i + j] = (1 - k) * src.data[i + j] + k * (rgb[j] + D * delta);
      }
    }
  return out;
}
export function matteStats(native, out, cut) {
  const stats = { alphaMax: 0, alphaChanges: 0, opaque: 0, partial: 0 },
    black = new Uint8ClampedArray(out.length);
  for (const [label, bg] of [
    ["black", 0],
    ["white", 255],
  ]) {
    const s = (stats[label] = {
      sum: 0,
      max: 0,
      partialMax: 0,
      over2: 0,
      over20: 0,
      xRange: null,
    });
    for (let i = 0; i < cut * 1920; i += 4) {
      const a = native[i + 3],
        b = out[i + 3],
        partial = a !== 0 && a !== 255;
      if (!bg) {
        stats.alphaMax = Math.max(stats.alphaMax, Math.abs(a - b));
        stats.alphaChanges += a !== b;
        stats.opaque += a === 255;
        stats.partial += partial;
      }
      let peak = 0;
      for (let j = 0; j < 3; j++) {
        const show = (v, k) => Math.round(bg + ((v - bg) * k) / 255);
        const diff = Math.abs(show(native[i + j], a) - show(out[i + j], b));
        peak = Math.max(peak, diff);
        s.sum += diff;
        if (!bg) black[i + j] = show(out[i + j], b);
      }
      black[i + 3] = 255;
      s.max = Math.max(s.max, peak);
      if (partial) s.partialMax = Math.max(s.partialMax, peak);
      s.over2 += peak > 2;
      s.over20 += peak > 20;
      if (peak > 20) {
        const x = (i / 4) % 480;
        s.xRange = [
          Math.min(s.xRange?.[0] ?? x, x),
          Math.max(s.xRange?.[1] ?? x, x),
        ];
      }
    }
    s.mae = s.sum / (3 * cut * 480);
  }
  return { black, stats };
}
const dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);
const sub = (a, b) => a.map((v, i) => v - b[i]);
function project(s, off, on) {
  const v = sub(off, s),
    t = dot(v, sub(on, s)) / dot(v, v);
  return {
    t,
    err: Math.max(...sub(on, s).map((x, j) => Math.abs(x - t * v[j]))),
  };
}
function distances(off) {
  const result = {};
  for (const space of ["encoded", "linear"]) {
    const rgb = (c) => (space === "encoded" ? c / 255 : linear[c]),
      d = sub(off.map(rgb), [115, 255, 0].map(rgb));
    const [r, g, b] = d,
      y = dot(d, [0.299, 0.587, 0.114]);
    const ab = d.map(Math.abs);
    for (const [m, value] of Object.entries({
      L1: ab.reduce((a, b) => a + b),
      mean: ab.reduce((a, b) => a + b) / 3,
      L2: Math.hypot(...d),
      rms: Math.hypot(...d) / Math.sqrt(3),
      max: Math.max(...ab),
      UV601: Math.hypot((r - y) * 0.713, (b - y) * 0.564),
      UV: Math.hypot((r - y) * 0.877, (b - y) * 0.492),
      chroma: Math.hypot(r - y, b - y),
      axis: Math.hypot(...d.map((v) => v - (r + g + b) / 3)),
    }))
      result[space + m] = value;
  }
  return result;
}
function predict(x, lo, width, smooth) {
  const t = Math.min(1, Math.max(0, (x - lo) / width));
  return smooth ? t * t * (3 - 2 * t) : t;
}
await run("key", async () => {
  const a = await get("stock168-75", "75-ui1-keyoff"),
    b = await get("stock168-75", "75-ui1-chart"),
    d = await get("key169", "despill0"),
    x = await get("key170", "cross"),
    h = await get("half170", "half");
  // Supplied CAP169 fit, a null hypothesis on this key only. No coefficient from the new holdout.
  const prior = greenPrior;
  const base = b.r.readback.panels[1];
  assert.deepEqual(base.numbers, [100, 1, 0.78, 0, 0.27, 0.09, 1, 0, 0]);
  assert.deepEqual(base.points.slice(0, 3), [
    ["0%", "100%"],
    ["58.88%", "54.21%"],
    ["100%", "0%"],
  ]);
  assert.deepEqual(a.r.readback.panels[1], {
    ...base,
    toggles: [false, false],
  });
  for (const [batch, o, v] of [
    ["key169", d, [0.27, 0.09, 0]],
    ["key170", x, [0.17, 0.5, 0]],
    ["half170", h, [0.27, 0.09, 0.5]],
  ]) {
    assert.equal(
      aba(json(root + batch + "/aba.json"))[1],
      o.r.readback.preview,
    );
    if (batch !== "key169")
      assert(
        json(root + batch + "/aba.json").every(
          (r) => r.color === forecast.B.key,
        ),
      );
    assert.deepEqual(o.r.readback.panels[1], {
      ...base,
      numbers: [100, 1, 0.78, 0, ...v, 0, 0],
    });
  }
  for (const z of [b, d, x, h]) {
    assert.deepEqual(z.r.input, a.r.input);
    assert.equal(z.cut, a.cut);
    assert.deepEqual(z.r.readback.assets, a.r.readback.assets);
  }
  const controls = {
      removed: 0,
      kept: 0,
      middle: 0,
      intermediate: 0,
      partial: 0,
      partialDelta: 0,
      alphaDiff: 0,
      offLine: 0,
    },
    colors = new Map(),
    s = a.src.data;
  const spill = {
    pixels: 0,
    halfError: 0,
    halfMax: 0,
    priorError: 0,
    priorMax: 0,
  };
  for (let i = 0; i < 1920 * a.cut; i += 4) {
    const alpha = a.native[i + 3];
    if ([b, d, x, h].some((z) => z.native[i + 3] !== alpha))
      controls.alphaDiff++;
    if (alpha > 0 && alpha < 255) {
      controls.partial++;
      controls.partialDelta += triple(a.native, i).some(
        (v, c) => x.native[i + c] !== v,
      );
    }
    if (alpha !== 255) continue;
    const [source, off, zero, cross, half, full] = [
      s,
      a.native,
      d.native,
      x.native,
      h.native,
      b.native,
    ].map((z) => triple(z, i));
    if (Math.hypot(...sub(off, source)) < 20) continue;
    const t0 = project(source, off, zero).t,
      { t, err } = project(source, off, cross);
    controls[t0 <= 0.02 ? "removed" : t0 >= 0.98 ? "kept" : "middle"]++;
    controls.intermediate += t > 0.02 && t < 0.98;
    controls.offLine += err > 2;
    const color = off.join(),
      row = colors.get(color) ?? { off, t: 0, n: 0, maxErr: 0 };
    row.n++;
    row.t += t;
    row.maxErr = Math.max(row.maxErr, err);
    colors.set(color, row);
    if (t0 >= 0.98) {
      const [r, g, bl] = off,
        e = Math.max(0, g - (r + bl) / 2);
      spill.pixels++;
      for (let c = 0; c < 3; c++) {
        const u = Math.abs(half[c] - (full[c] + zero[c]) / 2),
          v = Math.abs(
            half[c] -
              Math.min(
                255,
                Math.max(0, Math.round(off[c] + 0.5 * e * prior[c])),
              ),
          );
        spill.halfError += u;
        spill.halfMax = Math.max(spill.halfMax, u);
        spill.priorError += v;
        spill.priorMax = Math.max(spill.priorMax, v);
      }
    }
  }
  for (const k of ["halfError", "priorError"]) spill[k] /= 3 * spill.pixels;
  const rows = [...colors.values()]
    .map((r) => ({ ...r, t: r.t / r.n, d: distances(r.off) }))
    .sort((a, b) => b.n - a.n);
  console.log(controls, spill, rows.length);
  assert.deepEqual(
    [controls.removed, controls.kept, controls.middle, controls.alphaDiff],
    [61128, 7352, 0, 0],
  );
  const split = [
    { colors: 0, pixels: 0 },
    { colors: 0, pixels: 0 },
  ];
  const loss = {},
    perColor = {};
  for (const { off, t, n, d } of rows) {
    const hold = (off[0] * 7 + off[1] * 3 + off[2] * 11) % 5 < 2;
    split[+hold].colors++;
    split[+hold].pixels += n;
    for (const [label, z] of Object.entries(d))
      for (const [lo, w] of [
        [0.17, 0.5],
        [-0.08, 0.5],
        [-0.33, 1],
        [0, 0.67],
      ])
        for (const smooth of [0, 1]) {
          const a = (loss[[label, lo, w, smooth].join()] ??= [0, 0, 0, 0]),
            j = hold ? 2 : 0;
          const residual = Math.abs(predict(z, lo, w, smooth) - t);
          a[j] += n * residual;
          if (lo === 0.17 && w === 0.5 && smooth)
            (perColor[label] ??= [0, 0])[+hold] += residual;
          a[j + 1] += n;
        }
  }
  for (const means of Object.values(perColor))
    for (const i of [0, 1]) means[i] /= split[i].colors;
  const ranked = Object.entries(loss)
    .map(([k, [a, b, c, d]]) => [k, a / b, c / d])
    .sort((a, b) => a[1] - b[1]);
  fs.writeFileSync(Q + "colors.json", JSON.stringify(rows));
  console.log(ranked.slice(0, 4));
  board("key", a.cut, [
    ["Key OFF", a.native],
    ["T .17 / S .50 / D0", x.native],
    ["T .27 / S .09 / D .50", h.native],
  ]);
  const hash = a.r.readback.assets[1].sha,
    bytes = read(".private/cap128/assets/" + hash);
  assert.equal(sha(bytes), hash);
  const scan = decode(bytes),
    validation = { decoded: sha(scan.data) };
  assert.equal(
    validation.decoded,
    "49e1b582f61bdc9ca713c00655e2a6c141a5fef549d3d275879052428a8c8108",
  );
  for (const [id, z] of [
    ["off", a],
    ["zero", d],
    ["cross", x],
    ["half", h],
    ["on", b],
    ["photo", await get("blind170-75", "photo")],
  ]) {
    const panel = z.r.readback.panels[1];
    if (id === "photo") {
      assert(
        json(root + "blind170-75/aba.json").every(
          (r) => r.color === forecast.B.key,
        ),
      );
      assert.equal(
        z.r.input.sha256,
        "ec81737edfa59da32fd943ed2d5d5a76c6eee5e30871dc15e6b9c4123ae7bd31",
      );
      assert.deepEqual(panel, base);
      assert.equal(
        aba(json(root + "blind170-75/aba.json"))[0],
        z.r.readback.preview,
      );
      assert.equal(z.r.readback.assets[1].sha, hash);
    }
    const p = panel.numbers.slice(4, 7),
      retained =
        id === "photo" ? new Uint8ClampedArray(z.native.length) : undefined,
      candidate = matte(
        z.src,
        scan,
        p,
        id === "off" ? "off" : "chroma",
        prior,
        retained,
      );
    const { stats, black } = matteStats(z.native, candidate, z.cut);
    // Post-holdout localization only. Neither select a new gate nor change the frozen RGB.
    if (retained) {
      const evidence = (stats.opaqueOutliers = { pixels: 0, retainedMax: 0 });
      for (let i = 0; i < 1920 * z.cut; i += 4) {
        if (z.native[i + 3] !== 255 || candidate[i + 3] !== 255) continue;
        const gap = (buf) =>
          Math.max(...sub(triple(buf, i), triple(z.native, i)).map(Math.abs));
        if (gap(candidate) <= 20) continue;
        evidence.pixels++;
        evidence.retainedMax = Math.max(evidence.retainedMax, gap(retained));
      }
    }
    validation[id] = stats;
    console.log(id, stats.black, stats.alphaMax);
    if (["photo", "cross", "on"].includes(id)) {
      const old = matteStats(
        z.native,
        matte(z.src, scan, p, "old", prior),
        z.cut,
      );
      stats.prior = old.stats;
      board("key-" + id, z.cut, [
        ["Native / black", matteStats(z.native, z.native, z.cut).black],
        ["CAP168 key control", old.black],
        ["QA UV601 / green hypothesis", black],
      ]);
    }
  }
  return {
    preview: keyInteraction(),
    controls,
    spill,
    validation,
    split,
    perColor,
    colors: rows.length,
    ranked,
  };
});
await run("grade", async () => {
  const cases = {},
    angle = (175 * Math.PI) / 180;
  for (const batch of [
    "grade169-shadow",
    "grade170-shadow",
    "grade170-blind",
  ]) {
    const { r, src, cut, native, panel } = await solo(batch, "shadow"),
      old = batch === "grade169-shadow";
    assert.equal(aba(json(root + batch + "/aba.json"))[1], r.readback.preview);
    if (!batch.endsWith("blind"))
      assert.equal(
        r.input.sha256,
        json(root + "grade169-shadow/manifest.json").cases[0].input.sha256,
      );
    if (batch.endsWith("blind"))
      assert.equal(
        r.input.sha256,
        "4714a2f2db84748b13e8da30f5cd89e47daab66e61a0709ca13fc50231c43c30",
      );
    const p = {
      BlackShadow: old ? -4 : -3,
      ShadowLight: old ? 0 : 0.5,
      LightHighlight: 1.2,
      HighlightSpecular: 2,
      Falloff: old ? 1 : 0.5,
    };
    assert.deepEqual(panel.numbers, [
      100,
      ...[0, 0, 1, 0, 0, 0].flatMap((n) => [n * 0.3, n * 175, 0, 1]),
      ...Object.values(p),
      1,
      0,
      0,
    ]);
    const buffers = [src.data.slice(), src.data.slice()],
      region = [],
      probes = {};
    for (let i = 0; i < cut * 1920; i += 4) {
      const x = triple(src.data, i),
        [R, G, B] = x.map((c) => linear[c]),
        [L, a, b] = oklab(x);
      const y =
        Math.round(2048 * (0.2126 * R + 0.7152 * G + 0.0722 * B)) / 2048;
      const ev = Math.log2(Math.max(1e-6, y) / 0.18);
      let inside = true,
        affected = false;
      for (let j = 0; j < 2; j++) {
        const w = zoneWeights(ev, { ...p, Falloff: p.Falloff * (1 + j) })[1];
        const rgb = rgbLinear(
          L,
          a + 0.045 * Math.cos(angle) * w,
          b + 0.045 * Math.sin(angle) * w,
        );
        buffers[j].set(encodeRGB(rgb), i);
        inside &&= rgb.every((c) => c > 0 && c < 1);
        affected ||= w > 0;
      }
      const gray = R === G && R === B;
      region.push(
        gray ? "gray" : !affected ? "other" : inside ? "inside" : "boundary",
      );
      if (
        i < 1600 &&
        gray &&
        Object.hasOwn(forecast.C, x[0]) &&
        !batch.endsWith("blind")
      ) {
        probes[x[0]] = [native, ...buffers].map((buf) => triple(buf, i));
        if (!old) assert.deepEqual(probes[x[0]].slice(1), forecast.C[x[0]]);
      }
    }
    const terms = {};
    for (const name of ["all", "gray", "inside", "boundary", "other"]) {
      if (name !== "all" && !region.includes(name)) continue;
      terms[name] = buffers.map((buf) =>
        compact(
          errors(
            native,
            buf,
            cut,
            (i) => name === "all" || region[i >> 2] === name,
          ),
        ),
      );
    }
    console.log(batch, JSON.stringify(probes), JSON.stringify(terms));
    cases[batch] = { probes, terms };
    board(batch, cut, [
      ["Native", native],
      ["Narrow / LUT", buffers[0]],
      ["Double / LUT", buffers[1]],
    ]);
  }
  return cases;
});
await run("vhs", async () => {
  const z = json(root + "vhs170/aba.json");
  assert(z.stable);
  assert.deepEqual(
    z.rows.map((r) => r.value),
    [1.44, 0.72, 1.44],
  );
  assert.deepEqual(z.rows[0].state, z.rows[2].state);
  for (const r of z.rows) {
    assert.equal(r.observations.length, 5);
    for (const o of r.observations)
      assert.equal(sha(read(root + "vhs170/" + o.path)), o.preview);
  }
  const a = await get("vhs145", "A"),
    b = await get("vhs145", "B"),
    m = await get("vhs170", "mid");
  const panel = a.r.readback.panels[1];
  for (const [x, v] of [
    [a, 1.44],
    [b, 0],
    [m, 0.72],
  ]) {
    assert.deepEqual(x.r.input, a.r.input);
    assert.equal(x.r.input.sha256, z.input);
    assert.equal(x.r.readback.frame, "0:00.2");
    assert.deepEqual(x.r.readback.layerState, a.r.readback.layerState);
    const expected = structuredClone(panel);
    assert.equal(expected.controls[17].label, "sharpening");
    expected.controls[17].inputs[0].value = v.toFixed(2);
    expected.controls[17].inputs[1].value = String(v);
    expected.numbers[16] = v;
    assert.deepEqual(x.r.readback.panels[1], expected);
  }
  const n = structuredClone(
    catalog
      .find((r) => r.ref === "preset:messy desktop")
      .node.layers.find((l) => l.id === 28),
  );
  n.params.Sharpening = 0.72;
  const trial = render(a.src, graph([n])).data;
  const mean = Uint8ClampedArray.from(a.native, (v, i) =>
    Math.round((v + b.native[i]) / 2),
  );
  const inside = (i) =>
    [a.native, b.native].every((buf) => buf[i] > 0 && buf[i] < 255);
  const u = {
    baseline: compact(errors(m.native, trial, m.cut)),
    mid: compact(errors(m.native, mean, m.cut)),
    unclipped: compact(errors(m.native, mean, m.cut, inside)),
    profiles: {},
  };
  for (const x of [60, 121, 182, 300, 361, 422, 240]) {
    const i = ((x === 240 ? 16 : 128) * 480 + x) * 4;
    u.profiles[x] = [b.native, a.native, mean, m.native, trial].map((px) =>
      Array.from({ length: 7 }, (_, j) => px[i + 4 * (j - 3)]),
    );
  }
  console.log(u.baseline, u.mid, u.unclipped, u.profiles[240], u.profiles[121]);
  board("mid", m.cut, [
    ["Native .72", m.native],
    ["Endpoint mean", mean],
    ["Raster .72", trial],
  ]);
  return u;
});
if (cli) {
  assert(Object.keys(out).length > 0, "Unknown CAP170 cohort");
  save();
}
