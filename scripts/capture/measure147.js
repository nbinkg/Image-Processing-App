// CAP147 local receipt replay. The #4 probes are analytic predictions for two
// isolated experiments. Neither is a new renderer or an accepted revision.
import fs from "node:fs";
import assert from "node:assert/strict";
import { createCanvas, ImageData } from "@napi-rs/canvas";
import { graph } from "../../app/src/graph.js";
import { resolveFactory } from "../../app/src/recipes.js";
import { render } from "../../app/src/render.js";
import { assertReceipt } from "./series.js";
import { png, sha } from "./paper.js";
import { chart147, patches } from "./chart147.js";

const start = performance.now(),
  folder = ".private/cap147/";
fs.mkdirSync(folder, { recursive: true });
const width = 480,
  height = 320,
  cut = 216,
  count = width * cut;
const bytes = chart147(),
  input = sha(bytes),
  src = png(bytes, width, height);
const read = (dir, file) =>
  JSON.parse(fs.readFileSync(dir + "/" + file + ".json"));
const physical = (x) => {
  const u = x / 255;
  const l =
    (u <= 0.04045 ? u / 12.92 : ((u + 0.055) / 1.055) ** 2.4) * 2 ** 1.47;
  return 255 * (l <= 0.0031308 ? 12.92 * l : 1.055 * l ** (1 / 2.4) - 0.055);
};
const w601 = [0.299, 0.587, 0.114],
  w709 = [0.2126, 0.7152, 0.0722];
function weighted(v, w) {
  return v.reduce((s, x, k) => s + x * w[k], 0);
}
function rotation(v, direction) {
  const t = (20 * Math.PI) / 180,
    center = (v[0] + v[1] + v[2]) / 3;
  return v.map(
    (x, k) =>
      center +
      (x - center) * Math.cos(t) +
      (direction * (v[(k + 1) % 3] - v[(k + 2) % 3]) * Math.sin(t)) /
        Math.sqrt(3),
  );
}
function invert(v, w, sign) {
  const y = weighted(v, w);
  return v.map((x) => 255 - y + sign * 0.86 * (x - y));
}
function measure(a, b) {
  let sum = 0,
    max = 0,
    pixels = 0,
    channels = 0;
  for (let i = 0; i < count * 4; i += 4) {
    assert.equal(a[i + 3], 255);
    assert.equal(b[i + 3], 255);
    let changed = false;
    for (let k = 0; k < 3; k++) {
      const d = Math.abs(a[i + k] - b[i + k]);
      if (d) {
        channels++;
        changed = true;
        max = Math.max(max, d);
        sum += d;
      }
    }
    if (changed) pixels++;
  }
  return { mae: sum / (count * 3), max, pixels, channels };
}
function median(d, j) {
  const x = (j % 10) * 48 + 24,
    y = Math.floor(j / 10) * 40 + 20;
  return [0, 1, 2].map((k) => {
    const s = [];
    for (let v = y - 12; v <= y + 12; v++)
      for (let u = x - 12; u <= x + 12; u++) s.push(d[(v * width + u) * 4 + k]);
    return s.sort((a, b) => a - b)[312];
  });
}
const sheet = createCanvas(960, 1008),
  ctx = sheet.getContext("2d");
ctx.fillStyle = "#191919";
ctx.fillRect(0, 0, sheet.width, sheet.height);
ctx.fillStyle = "white";
ctx.font = "15px sans-serif";
const cases = [];
for (const [tag, name, index, slot] of [
  ["old", "old painting", 1, "s295edca1668a"],
  ["bronze", "bronze vessel", 8, "sf70ef243b871"],
  ["blue", "a kind of blue", 9, "sb8f021e5f922"],
]) {
  const { dir, check } = await import("./pink131.js?batch=tone147-" + tag);
  const m = read(dir, "manifest"),
    exp = tag === "old";
  assert.equal(m.cases.length, exp ? 2 : 1);
  const op = resolveFactory("preset:" + name).node.layers.find(
    (l) => l.slot === slot,
  );
  assert.deepEqual(
    [op.id, op.enabled, op.blend, op.opacity, op.masks, !!op.archived],
    [exp ? 3 : 4, true, "Normal", 1, [], false],
  );
  // Reproduce the pre-CAP148 HSV baseline.
  if (!exp) delete op.operatorVersion;
  if (exp) {
    const aba = read(dir, "aba");
    assert.equal(aba.input.sha256, input);
    assert.deepEqual(
      aba.rows.map((r) => r.value),
      [2.2, 1, 2.2],
    );
    assert.deepEqual(aba.rows[0].state, aba.rows[2].state);
    assert.equal(aba.stable, true);
    for (const [i, r] of aba.rows.entries()) {
      assert.equal(r.screens.length, 3);
      assert.equal(r.state.frame, m.cases[i % 2].readback.frame);
      assert.deepEqual(
        r.state.controls,
        m.cases[i % 2].readback.panels[index].controls,
      );
      r.screens.forEach((hash, j) => {
        assert.equal(
          hash,
          sha(fs.readFileSync(dir + "/" + r.key + j + ".png")),
        );
        assert.equal(hash, m.cases[i % 2].readback.preview);
      });
    }
    assert.notEqual(aba.rows[0].screens[0], aba.rows[1].screens[0]);
  }
  for (const r of m.cases) {
    const id = exp ? r.id : tag,
      layer = structuredClone(op);
    if (id === "B") layer.params.Gamma = 1;
    const p = layer.params,
      s = r.readback,
      panel = s.panels[index];
    assert.equal(r.status, "COMPLETE");
    assert.deepEqual(r.target.ids, [index]);
    assert.deepEqual(r.target.input, r.input);
    assert.equal(r.input.crop, "full");
    assert.equal(r.input.sha256, input);
    assert.equal(sha(fs.readFileSync(dir + "/" + r.input.file)), input);
    assert.deepEqual(r.size, {
      width,
      height,
      excludedXYXY: [0, cut, width, height],
    });
    const raw = fs.readFileSync(dir + "/" + r.output.file);
    assertReceipt(r, raw, check);
    assert.equal(sha(raw), r.output.sha256);
    assert.equal(s.layerState[0].name, name);
    assert.equal(s.layerState[index].name, exp ? "exposure" : "hue/saturation");
    assert.deepEqual(
      s.layerState.map((l) => l.eye),
      s.layerState.map((_, j) =>
        !j ? "Hide group" : j === index ? "Hide layer" : "Show layer",
      ),
    );
    assert.equal(panel.controls[0].text, "Blend\nNormal");
    assert.deepEqual(
      panel.controls.slice(1).map((c) => c.label),
      exp
        ? [
            "Opacity",
            "exposure",
            "gamma",
            "gamut mapping",
            "reinhard",
            "show clipping",
          ]
        : [
            "Opacity",
            "hue rotation",
            "saturation",
            "invert colors",
            "preserve lightness",
          ],
    );
    const nums = exp
      ? [100, p.Exposure, p.Gamma, p.GamutMapping]
      : [100, p.Hue, p.Saturation];
    nums.forEach((v, i) =>
      assert.ok(panel.controls[i + 1].inputs.every((x) => +x.value === v)),
    );
    assert.deepEqual(
      panel.checks,
      exp
        ? [p.Reinhard, p.ShowClipping]
        : [p.InvertColors, p.PreserveLightness],
    );
    const native = png(raw, width, height).data,
      actual = render(src, graph([layer])).data;
    assert.equal(sha(native), r.output.rgba);
    const hsv = (params) =>
      render(src, graph([{ ...layer, params: { ...p, ...params } }])).data;
    const uncorrected = tag === "bronze" && hsv({ PreserveLightness: false });
    const probes = exp
      ? {
          encoded: (v) => v.map((x) => x * 2 ** (p.Exposure / p.Gamma)),
          physicalEV: (v) => v.map(physical),
        }
      : tag === "bronze"
        ? {
            axis: (v) => rotation(v, 1),
            opposite: (v) => rotation(v, -1),
            hsv601: (v, i) => {
              const h = Array.from(uncorrected.subarray(i, i + 3));
              return h.map((x) => x + weighted(v, w601) - weighted(h, w601));
            },
          }
        : {
            luma601: (v) => invert(v, w601, 1),
            luma709: (v) => invert(v, w709, 1),
            invertRGB601: (v) => invert(v, w601, -1),
          };
    const models = {};
    const values = patches.map((color, j) => ({
      color,
      native: median(native, j),
      raster: median(actual, j),
    }));
    for (const [key, fn] of Object.entries(probes)) {
      const predicted = src.data.slice(0, count * 4),
        memo = new Map();
      for (let i = 0; i < count * 4; i += 4) {
        const k = src.data[i] * 65536 + src.data[i + 1] * 256 + src.data[i + 2];
        if (!memo.has(k))
          memo.set(k, fn(Array.from(src.data.subarray(i, i + 3)), i));
        predicted.set(memo.get(k), i);
      }
      models[key] = measure(native, predicted);
      values.forEach((row, j) => {
        row[key] = median(predicted, j);
      });
    }
    if (tag === "bronze") {
      const reversed = hsv({ Hue: -p.Hue });
      models.hsvSignOnly = measure(native, reversed);
      values.forEach((row, j) => {
        row.hsvSignOnly = median(reversed, j);
      });
    }
    const metrics = measure(native, actual);
    const firstWhite = exp
      ? Array.from(
          { length: 256 },
          (_, x) => native[(width * 172 + x) * 4],
        ).indexOf(255)
      : null;
    const top = cases.length * 252;
    for (const [col, d] of [native, actual].entries()) {
      ctx.fillText(
        (col ? "Raster 4769590" : "Effect.app PNG") +
          "   /   " +
          name +
          (exp ? "   gamma " + p.Gamma : ""),
        col * width + 10,
        23 + top,
      );
      ctx.putImageData(
        new ImageData(
          new Uint8ClampedArray(d.subarray(0, count * 4)),
          width,
          cut,
        ),
        width * col,
        36 + top,
      );
    }
    cases.push({
      id,
      name,
      slot,
      index,
      params: p,
      chrome: m.chrome,
      frame: s.frame,
      seed: s.seed,
      state: r.expectedState,
      preview: s.preview,
      png: r.output.sha256,
      native: sha(native.subarray(0, count * 4)),
      rasterROI: sha(actual.subarray(0, count * 4)),
      raster: sha(actual),
      metrics,
      firstWhite,
      models,
      values,
    });
    console.log(id, metrics, firstWhite, models);
  }
}
const { dir } = await import("./pink131.js?batch=tone147-cute");
const blueDir = (await import("./pink131.js?batch=tone147-blue")).dir;
const cute = read(dir, "pink"),
  blue = read(blueDir, "pink");
assert.deepEqual(cute.input, blue.input);
assert.deepEqual(cute.panels[2], blue.panels[9]);
assert.equal(cute.layerState[2].name, "hue/saturation");
assert.deepEqual(
  cute.layerState.map((l) => l.eye),
  cute.layerState.map((_, i) =>
    !i ? "Hide group" : i === 2 ? "Hide layer" : "Show layer",
  ),
);
for (const path of [dir, blueDir]) {
  const screen = read(path, "screens");
  assert.deepEqual([screen.box.width, screen.box.height], [width, height]);
  assert.deepEqual(screen.screens, Array(3).fill(cases[3].preview));
}
fs.writeFileSync(folder + "compare.png", sheet.toBuffer("image/png"));
fs.writeFileSync(
  folder + "results.json",
  JSON.stringify({ input, cases, ms: performance.now() - start }, null, 2),
);
