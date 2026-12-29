// Offline replay only. Inputs are private, checked against the existing receipt hashes.
// No stock registration or editor import of experimental kernels.
import fs from "node:fs";
import assert from "node:assert/strict";
import { createCanvas, ImageData, loadImage } from "@napi-rs/canvas";
import { decode } from "fast-png";
import { axis } from "./chart161.js";
import { assertReceipt } from "./series.js";
import { sha, png } from "./paper.js";
import {
  read,
  json,
  receipt,
  probe,
  errors,
  linear,
  oklab,
  rgbLinear,
  encodeRGB,
  triple,
} from "./color161.js";
import { predict } from "./temperature154.js";
import { graph, layer } from "../../app/src/graph.js";
import { resolveFactory } from "../../app/src/recipes.js";
import { render } from "../../app/src/render.js";
import { zoneWeights } from "../../app/src/tone.js";
import { scanMap } from "../../app/src/blur.js";

const Q = ".private/cap169/",
  root = ".private/capture/",
  out = {},
  refs = [];
const run = async (name, fn) => {
  if (process.env.CAP169_ONLY && process.env.CAP169_ONLY !== name) return;
  const t = performance.now();
  out[name] = await fn();
  console.log(name, Math.round(performance.now() - t), "ms");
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
async function get(batch, id) {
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
  refs.push({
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
function aba(probes) {
  assert.deepEqual(probes[0], probes[2]);
  if (probes.length === 4) assert.deepEqual(probes[1], probes[3]);
  const hashes = probes.map((p) => p.previews ?? p.hashes);
  for (const s of hashes) assert.equal(new Set(s).size, 1);
  assert.notEqual(hashes[0][0], hashes[1][0]);
  return hashes.map((s) => s[0]);
}
await run("temperature", async () => {
  const data = read(Q + "forecast.json");
  assert.equal(
    sha(data),
    "1bed947df435d3cfb11e6d1f8de1ece5b9d0d350449562f9cde9a953130ffdc5",
  );
  const F = JSON.parse(data),
    results = {},
    hashes = aba(json(Q + "temp-aba.json"));
  assert.deepEqual(F.M, json("qa/v101/ledger161.json").temperature.fit.M);
  for (const [batch, a, b, g, model] of [
    ["temperature161-a", 6153, 6878, 1, "prior"],
    ["temperature169-reverse", 6878, 6153, 1, "inverse"],
    ["temperature169-changed", 8156, 6878, 1, "mired"],
    ["temperature154-a", 8156, 8156, 1, "linear"],
    ["temperature154-b", 8156, 8156, 2.2, "linear"],
    ["temperature161-photo", 6153, 6878, 2.35, "prior"],
  ]) {
    const { r, src, native, cut, meta, panel } = await solo(batch);
    assert.deepEqual(panel.numbers.slice(1, 4), [a, b, g]);
    if (batch.includes("169"))
      assert.equal(r.readback.preview, hashes[model === "inverse" ? 0 : 1]);
    if (src.height === 320) assert.equal(meta.input, F.source);
    const stats = {};
    for (const [name, M] of Object.entries({
      ...F.cases[a + "-" + b],
      ...(a === 6153 ? { prior: F.M } : {}),
    })) {
      const trial = predict(src.data, M, g);
      stats[name] = compact(errors(native, trial, cut));
      if (model === name) {
        board(batch, cut, [
          ["Source", src.data],
          ["Native " + a + "/" + b + " gamma " + g, native],
          ["Frozen " + name, trial],
        ]);
        for (const rgb of [
          [128, 128, 128],
          [80, 200, 120],
        ]) {
          for (let i = 0; i < cut * 1920; i += 4)
            if (rgb.every((x, j) => src.data[i + j] === x)) {
              stats[name][rgb] = [triple(native, i), triple(trial, i)];
              break;
            }
        }
      }
    }
    results[batch] = stats;
  }
  return results;
});
// Local lattice search. Diagnostic only, no fit to native pixels.
function nearest(L, A, B) {
  const lin = rgbLinear(L, A, B),
    rgb = encodeRGB(lin);
  if (lin.every((x) => x >= 0 && x <= 1)) return rgb;
  const error = (v) => {
    let [l, a, b] = oklab(v);
    return (L - l) ** 2 + (A - a) ** 2 + (B - b) ** 2;
  };
  let best = rgb,
    loss = error(rgb);
  for (let step = 32; step >= 1; step /= 2)
    for (let n = 0; n < 32; n++) {
      let base = best;
      for (let j = 0; j < 3; j++)
        for (let d of [-step, step]) {
          const p = [...base];
          p[j] += d;
          if (p[j] < 0 || p[j] > 255) continue;
          const e = error(p);
          if (e < loss) {
            loss = e;
            best = p;
          }
        }
      if (base === best) break;
    }
  return best;
}
await run("hue", async () => {
  // Rebuild the two old non-shipping probes and assert frozen CAP161 RGBA.
  const text = read("app/src/tone.js").toString();
  const patch = read("qa/v101/hue151.patch")
    .toString()
    .split("+++ b/app/src/tone.js")[1];
  let prior = text;
  for (const hunk of patch
    .trimEnd()
    .split(/^@@ .*@@.*\n/m)
    .slice(1)) {
    const lines = hunk.trimEnd().split("\n");
    const part = (sign) =>
      lines
        .filter((s) => s.startsWith(" ") || s.startsWith(sign))
        .map((s) => s.slice(1))
        .join("\n");
    assert.equal(prior.split(part("-")).length, 2);
    prior = prior.replace(part("-"), part("+"));
  }
  const future = prior
    .replace("j = Math.round(h * 255)", "j = Math.round(((h-redAxis+1)%1)*255)")
    .replace("transfer(p.HueVsHue)", "lightGain(p.HueVsHue)")
    .replace("transfer(p.HueVsSaturation)", "lightGain(p.HueVsSaturation)");
  assert.notEqual(prior, future);
  const { tone } = await probe(future),
    cases = json("qa/v101/ledger161.json").curves.cases,
    results = {};
  for (const k of ["C", "D", "live"]) {
    const old = cases[k],
      { src, native, cut } = await solo(...old.ref.split("/"));
    const trial = tone(1, src.data.slice(), 480, src.height, {
      ...old.params,
      hueLightGain: true,
    });
    assert.equal(sha(trial), old.hashes[2]);
    results[k] = compact(errors(native, trial, cut));
    if (k === "live")
      board("torn", cut, [
        ["Input", src.data],
        ["Native Torn solo", native],
        ["CAP161 trial", trial],
      ]);
  }
  for (const k of ["C", "D"]) {
    const { src, native, cut, r, panel } = await solo("hue169-" + k);
    const f = root + "hue169/" + k,
      meta = json(f + ".json");
    assert.deepEqual(meta, json(f + "2.json"));
    assert.deepEqual(panel.radio, ["1"]);
    assert.deepEqual(
      meta.all,
      [k === "C" ? 60 : 50, k === "D" ? 65 : 50, 50].map((y) => [
        [0, y],
        [100, y],
      ]),
    );
    assert.equal(r.readback.preview, meta.previews[0]);
    assert.equal(meta.input, r.input.sha256);
    const cache = new Map(),
      clip = src.data.slice(),
      approx = clip.slice();
    for (let i = 0; i < cut * 1920; i += 4) {
      const a = triple(src.data, i),
        key = a.join();
      if (!cache.has(key)) {
        const [L, A, B] = oklab(a),
          h = Math.atan2(B, A) + (k === "C" ? Math.PI * 0.2 : 0),
          c = Math.hypot(A, B) * (k === "D" ? 1.3 : 1),
          target = [L, c * Math.cos(h), c * Math.sin(h)];
        cache.set(key, [encodeRGB(rgbLinear(...target)), nearest(...target)]);
      }
      const [x, y] = cache.get(key);
      clip.set(x, i);
      approx.set(y, i);
    }
    const ramp = [oklab([255, 0, 0])[0], 0.44, 0.72].flatMap((L) =>
      [0, -6, 6].map((deg) =>
        Array.from({ length: 48 }, (_, x) => {
          const h = axis + (deg * Math.PI) / 180;
          const rgb = rgbLinear(
            L,
            x * 0.006 * Math.cos(h),
            x * 0.006 * Math.sin(h),
          );
          return { valid: rgb.every((v) => v >= 0 && v <= 1) };
        }),
      ),
    );
    const valid = (i) =>
      ramp[Math.floor(i / 1920 / 21)]?.[Math.floor(((i / 4) % 480) / 10)]
        ?.valid;
    const stats = {};
    for (const [tag, d] of [
      ["clip", clip],
      ["nearest", approx],
    ]) {
      stats[tag] = compact(errors(native, d, cut, valid));
      stats[tag].red = triple(d, 200 * 1920);
    }
    stats.samples = [10, 19, 24, 30, 39, 42, -1].map((x) => {
      const i = x < 0 ? 200 * 1920 : 8 * 1920 + 4 * (10 * x + 5);
      const a = triple(src.data, i),
        b = triple(native, i),
        [L, A, B] = oklab(a),
        [l, u, v] = oklab(b),
        C = Math.hypot(A, B);
      return {
        src: a,
        native: b,
        C,
        turn: (Math.atan2(v * A - u * B, u * A + v * B) * 180) / Math.PI,
        ratio: Math.hypot(u, v) / C,
        dL: l - L,
      };
    });
    results["flat" + k] = stats;
    board("hue-" + k, cut, [
      ["Native " + k, native],
      ["Unbounded then clamp", clip],
      ["Nearest OKLab lattice trial", approx],
    ]);
  }
  return results;
});
await run("riso", async () => {
  const [a, b] = await Promise.all(
    [6, 7].map((n) => get("stock167-full-15", "15-prefix" + n + "-photo")),
  );
  assert.deepEqual(a.r.input, b.r.input);
  assert.deepEqual(b.r.target.ids, [...a.r.target.ids, 4]);
  for (const i of a.r.target.ids)
    assert.deepEqual(a.r.readback.panels[i], b.r.readback.panels[i]);
  assert.deepEqual(b.r.readback.panels[4].radio, ["0"]);
  const l = resolveFactory("preset:riso print").node.layers[6];
  assert.deepEqual([l.id, l.params.Model], [1, "HSV"]);
  const trial = render({ ...a.src, data: a.native }, graph([l])).data;
  board("riso", 400, [
    ["Native after prefix 6", a.native],
    ["Native after 15-ui4", b.native],
    ["HSV on native prefix 6", trial],
  ]);
  return compact(errors(b.native, trial, 400));
});
await run("grade", async () => {
  const batch = "grade169-shadow",
    probes = json(root + batch + "/aba.json"),
    { src, native, cut, panel, r } = await solo(batch);
  assert.equal(aba(probes)[1], r.readback.preview);
  assert.equal(panel.controls[8].label, "Shadow tint");
  assert.deepEqual(panel.numbers.slice(0, 30), [
    100,
    ...[0, 0, 1, 0, 0, 0].flatMap((n) => [0.3 * n, 175 * n, 0, 1]),
    -4,
    0,
    1.2,
    2,
    1,
  ]);
  const theta = (175 * Math.PI) / 180,
    u = Math.cos(theta),
    v = Math.sin(theta),
    weight = (Y, Falloff = 1) =>
      zoneWeights(Math.log2(Math.max(1e-6, Y) / 0.18), {
        BlackShadow: -4,
        ShadowLight: 0,
        LightHighlight: 1.2,
        HighlightSpecular: 2,
        Falloff,
      })[1];
  const wide = src.data.slice(),
    pred = src.data.slice(),
    samples = [],
    rows = [];
  for (let i = 0; i < cut * 1920; i += 4) {
    const input = triple(src.data, i),
      output = triple(native, i),
      [R, G, B] = input.map((c) => linear[c]),
      [L, A, Bb] = oklab(input),
      [l, a, b] = oklab(output);
    const w = weight(
        Math.round(2048 * (0.2126 * R + 0.7152 * G + 0.0722 * B)) / 2048,
      ),
      along = ((a - A) * u + (b - Bb) * v) / 0.045;
    const w2 = weight(0.2126 * R + 0.7152 * G + 0.0722 * B, 2);
    wide.set(
      encodeRGB(rgbLinear(L, A + 0.045 * u * w2, Bb + 0.045 * v * w2)),
      i,
    );
    pred.set(encodeRGB(rgbLinear(L, A + 0.045 * u * w, Bb + 0.045 * v * w)), i);
    if (
      i < 1600 &&
      !(i % 8) &&
      [24, 32, 40, 48, 64, 80, 96, 112, 128, 144, 160, 200].includes(input[0])
    )
      samples.push({ input: input[0], output, along, w, w2 });
    if (
      i < 208 * 1920 &&
      i % 8 === 0 &&
      i % 1920 < 1600 &&
      output.every((c) => c > 1 && c < 254) &&
      input.every((c) => c > 1 && c < 254)
    ) {
      rows.push({
        Y: Math.abs(w - along),
        L3: Math.abs(weight(L ** 3) - along),
        normal: Math.abs((a - A) * v - (b - Bb) * u),
        dL: Math.abs(l - L),
      });
    }
  }
  board("shadow", cut, [
    ["Source", src.data],
    ["Native Shadow 0.30 / 175", native],
    ["Linear Y weights, fixed CAP140 vector", pred],
    ["2 EV full width, continuous Y", wide],
  ]);
  return {
    halfWidth: compact(errors(native, wide, cut)),
    colorCheck: compact(errors(native, wide, 208, (i) => i >= 26 * 1920)),
    all: compact(errors(native, pred, cut)),
    samples,
    unclipped: rows.length,
    meanAbs: Object.fromEntries(
      Object.keys(rows[0]).map((k) => [
        k,
        rows.reduce((s, r) => s + r[k], 0) / rows.length,
      ]),
    ),
  };
});
await run("key", async () => {
  const a = await get("stock168-75", "75-ui1-keyoff"),
    b = await get("stock168-75", "75-ui1-chart"),
    d = await get("key169", "despill0");
  assert.equal(aba(json(root + "key169/aba.json"))[1], d.r.readback.preview);
  for (const x of [a, d]) assert.deepEqual(x.r.input, b.r.input);
  const base = b.r.readback.panels[1];
  assert.deepEqual(d.r.readback.panels[1], {
    ...base,
    numbers: [100, 1, 0.78, 0, 0.27, 0.09, 0, 0, 0],
  });
  assert.deepEqual(a.r.readback.panels[1], {
    ...base,
    toggles: [false, false],
  });
  const s = a.src.data,
    stats = {
      opaque: 0,
      green: 0,
      replaced: 0,
      despillChanged: 0,
      despillAbove2: 0,
      peak: 0,
      unexplained: 0,
      example: null,
      alphaChanges: 0,
    };
  for (let i = 0; i < 1920 * a.cut; i += 4) {
    const alpha = a.native[i + 3];
    if (b.native[i + 3] !== alpha || d.native[i + 3] !== alpha)
      stats.alphaChanges++;
    if (alpha !== 255) continue;
    stats.opaque++;
    const source = triple(s, i),
      off = triple(a.native, i),
      on = triple(b.native, i),
      zero = triple(d.native, i);
    if (off.join() === "0,255,0") {
      stats.green++;
      stats.replaced += zero.join() === source.join();
    }
    const delta = Math.max(...on.map((v, j) => Math.abs(v - zero[j])));
    stats.despillChanged += delta > 0;
    stats.despillAbove2 += delta > 2;
    if (delta > stats.peak) {
      stats.peak = delta;
      stats.example = { off, source, zero, on };
    }
    // Does a single RGB interpolation source -> straight OFF explain zero-despill?
    const vec = off.map((v, j) => v - source[j]),
      dot = (x, y) => x.reduce((s, v, j) => s + v * y[j], 0);
    const t = Math.max(
      0,
      Math.min(
        1,
        dot(
          vec,
          zero.map((v, j) => v - source[j]),
        ) / (dot(vec, vec) || 1),
      ),
    );
    stats.unexplained += vec.some(
      (v, j) => Math.abs(source[j] + v * t - zero[j]) > 2,
    );
  }
  board("key", a.cut, [
    ["Key OFF", a.native],
    ["Key ON Despill 0", d.native],
    ["Key ON Despill 1", b.native],
  ]);
  return stats;
});
const save = () =>
  fs.writeFileSync(
    Q + "results" + (process.env.CAP169_ONLY ?? "") + ".json",
    JSON.stringify({ refs, ...out }, null, 2),
  );
// If the normalized coordinate wraps *before* derivatives, a 2x2 quad
// straddling a tile boundary can select the coarsest mip level.
// No change to radius, stock, tone, aperture taps or boost.
const { textureDisc } = await probe(
  read("app/src/blur.js")
    .toString()
    .replace("function textureDisc(", "export function textureDisc(")
    .replace(
      "const field = scanMap(w, h, p, assets);",
      "const field = p.field;",
    ),
);
function seam(src, params, assets, coarse) {
  const { width: w, height: h } = src,
    scan = assets[params.Scan],
    dx = Math.max(scan.width / w, scan.height / h) * params.Zoom;
  const cross = (x, len) =>
    Math.floor(((x + 0.5) * dx) / len) !==
    Math.floor((((x ^ 1) + 0.5) * dx) / len);
  const p = {
    ...params,
    discScan: true,
    textureInfluence: params.TextureInfluence,
    channelHighlights: true,
    heightTravel: true,
  };
  const field = scanMap(w, h, p, assets),
    joined = new Set();
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      if (cross(x, scan.width) || cross(y, scan.height)) {
        joined.add(y * w + x);
        field[y * w + x] = coarse;
      }
  const data = textureDisc(src.data.slice(), w, h, { ...p, field }, assets);
  return { joined, data };
}
await run("disc", async () => {
  const results = {};
  for (const [id, i, px, py] of [
    [30, 4, 433, 19],
    [133, 5, 346, 250],
  ]) {
    const batch = "disc169-" + id,
      slot = id + "-ui" + i,
      hashes = aba(json(root + batch + "/aba.json"));
    const prior = json("qa/v101/ledger167.json"),
      pin = prior.slots[slot],
      fileSHA = pin.assetSHA;
    const bytes = read(".private/cap128/assets/" + fileSHA);
    assert.equal(sha(bytes), fileSHA);
    const im = await loadImage(bytes),
      { width, height } = im,
      ctx = createCanvas(width, height).getContext("2d");
    ctx.drawImage(im, 0, 0);
    const key = "stock:sha256:" + fileSHA,
      scan = {
        width,
        height,
        data: ctx.getImageData(0, 0, width, height).data,
        fileSHA,
      },
      assets = { [key]: scan };
    assert.equal(sha(scan.data), prior.assets[fileSHA].rgba);
    const base = json(root + "stock167-" + id + "/pink.json").panels[i];
    const cases = [
      [batch, "original"],
      [batch, "uniform"],
      ["stock167-" + id, slot + "-chart"],
      ...(id === 30 ? [["stock167-30", "30-ui4-probe"]] : []),
      ["stock168-" + id, slot + "-photo"],
    ];
    const panels = [],
      stats = {};
    let coarse;
    if (id === 133) cases.push(["blind169-133", "original"]);
    for (const [name, tag] of cases) {
      const { src, native, cut, r } = await get(name, tag);
      assert.deepEqual(r.target.ids, [i]);
      assert.equal(r.readback.assets[i].sha, fileSHA);
      const p = r.readback.panels[i];
      assert.deepEqual(p.points, base.points);
      assert.deepEqual(
        p.controls.slice(5, 8).map((c) => c.label),
        ["blur strength", "highlight boost", "texture influence"],
      );
      const n = [...base.numbers];
      if (tag === "uniform") n[4] = 0;
      if (tag.endsWith("probe")) n[3] = 0;
      assert.deepEqual(p.numbers, n);
      const params = {
        Scan: key,
        Map: "Scan",
        Fit: "Tile",
        Zoom: n[1],
        Strength: n[2],
        HighlightBoost: n[3],
        TextureInfluence: n[4],
        MapCurve: p.points.map(([x, y]) => [
          parseFloat(x),
          100 - parseFloat(y),
        ]),
        Radius: 0,
      };
      const l = layer(65, params, { operatorVersion: 4 });
      const trial = render(src, graph([l]), null, assets).data;
      const blind = name === "blind169-133",
        old = name !== batch && !blind;
      if (old)
        assert.equal(
          sha(trial),
          json(".private/cap168/" + name.slice(5, 8) + "-" + tag + ".json")
            .results[1].rgba,
        );
      else if (blind) {
        assert.equal(
          aba(json(root + name + "/aba.json"))[0],
          r.readback.preview,
        );
        assert.notEqual(r.input.sha256, refs.at(-2).input);
      } else {
        assert.equal(r.readback.preview, hashes[+(tag === "uniform")]);
        panels.push([tag + " native", native], [tag + " #65 v4", trial]);
      }
      const e = compact(errors(native, trial, cut));
      let over20 = 0,
        peak = null;
      for (let j = 0; j < cut * 1920; j += 4) {
        const d = Math.max(
          ...triple(native, j).map((v, b) => Math.abs(trial[j + b] - v)),
        );
        over20 += d > 20;
        if (!peak && d === e.max)
          peak = [
            (j / 4) % 480,
            (j / 1920) | 0,
            triple(native, j),
            triple(trial, j),
          ];
      }
      coarse ??= scanMap(
        1,
        1,
        { ...params, discScan: true, Zoom: 1 },
        assets,
      )[0];
      const { data, joined } = seam(src, params, assets, coarse);
      if (id === 133) {
        const fresh = structuredClone(
          resolveFactory("preset:type distress i").node.layers.find(
            (l) => l.id === 65,
          ),
        );
        assert.equal(fresh.operatorVersion, 5);
        fresh.params.TextureInfluence = n[4];
        assert.deepEqual(
          sha(render(src, graph([fresh]), null, assets).data),
          sha(data),
        );
      }
      let over = 0,
        onSeam = 0;
      for (let j = 0; j < cut * 1920; j += 4) {
        if (!joined.has(j / 4)) {
          if (
            data[j] !== trial[j] ||
            data[j + 1] !== trial[j + 1] ||
            data[j + 2] !== trial[j + 2]
          )
            throw Error("Non-seam delta");
          continue;
        }
        over += triple(native, j).some(
          (u, b) => Math.abs(u - data[j + b]) > 20,
        );
        onSeam += triple(native, j).some(
          (u, b) => Math.abs(u - trial[j + b]) > 20,
        );
      }
      const at = (py * 480 + px) * 4;
      const row = (stats[blind ? "blind" : tag] = {
        ...e,
        over20,
        peak,
        coarse,
        onSeam,
        rgba: sha(data),
        roi: sha(data.subarray(0, cut * 1920)),
        seamAfter: over,
        post: compact(errors(native, data, cut)),
        spot: [native[at], trial[at], data[at]],
      });
      console.log(tag, coarse, onSeam, over, row.post.max, row.spot);
      if (tag !== "uniform")
        board((blind ? "blind" : tag) + "-" + id, cut, [
          ["Native", native],
          ["CAP168 #65 v4", trial],
          ["Quad wrap hypothesis", data],
        ]);

      if (!old) {
        const field = scanMap(
          480,
          src.height,
          { ...params, discScan: true },
          assets,
        );
        const profile = (data, x, y, d = 1) =>
          Array.from(
            { length: 13 },
            (_, j) => data[4 * (480 * y + x + d * (j - 6))],
          );
        row.samples = [
          [px, py, 1],
          [80, py, 1],
          [210, 48, 480],
        ].map(([x, y, d]) => ({
          x,
          y,
          map: field[y * 480 + x],
          native: profile(native, x, y, d),
          trial: profile(trial, x, y, d),
        }));
      }
    }
    board("edges-" + id, id === 30 ? 216 : 500, panels);
    results[slot] = { fileSHA, stats };
  }
  return results;
});
await run("scatter", async () => {
  const path = ".private/cap168/first-failure/",
    trace = json(path + "trace.json"),
    load = (n) => decode(read(path + n + ".png"));
  const a = load("preview"),
    b = load("export"),
    l = trace.graph.layers[0];
  assert.deepEqual(
    [
      trace.token,
      l.id,
      l.params.Seed,
      l.params.SizeMode,
      a.width,
      a.height,
      b.width,
      b.height,
    ],
    [694, 43, 27, "Range", 96, 64, 96, 64],
  );
  assert.deepEqual(
    [sha(a.data), sha(b.data), sha(read(path + "input.png"))],
    [trace.preview, trace.png, trace.input],
  );
  let pixels = new Set(),
    max = 0,
    alpha = 0,
    channels = 0;
  a.data.forEach((v, i) => {
    if (v !== b.data[i]) {
      pixels.add(i >> 2);
      max = Math.max(max, Math.abs(v - b.data[i]));
      channels++;
      alpha += i % 4 === 3;
    }
  });
  assert.equal(channels, trace.channels);
  const rows = Object.values(json(".private/cap168/scatter.json")).flatMap(
    (x) => x.rows,
  );
  assert(
    rows.every(
      (x) => x.draw === trace.preview && (x.png ?? x.preview) === trace.preview,
    ),
  );
  return {
    token: trace.token,
    trace: sha(read(path + "trace.json")),
    max,
    pixels: pixels.size,
    channels,
    alpha,
    priorReplays: rows.length,
  };
});
save();
