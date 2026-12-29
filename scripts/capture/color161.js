// CAP161 offline evaluation. Nothing here is imported by the editor.
import fs from "node:fs";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
import { encode } from "fast-png";
import { sha, png } from "./paper.js";
import { assertReceipt } from "./series.js";
import { lab } from "../../app/src/tone.js";
import { operatorFlags, layer, graph } from "../../app/src/graph.js";
import { catalog } from "../../app/src/recipes.js";
import { render } from "../../app/src/render.js";
export const dir = ".private/cap161/",
  read = (f) => fs.readFileSync(f),
  json = (f) => JSON.parse(read(f));
export const save = (n, a) =>
  fs.writeFileSync(
    dir + n + ".json",
    JSON.stringify(a, (k, v) => (typeof v === "number" ? +v.toFixed(9) : v), 2),
  );
export async function receipt(batch, id) {
  const { dir: folder, check } = await import("./pink131.js?batch=" + batch);
  const manifest = read(folder + "/manifest.json"),
    cases = JSON.parse(manifest).cases;
  const selected = cases.filter((r) => !id || r.id === id);
  assert.equal(selected.length, 1);
  const r = selected[0],
    { width: w, height: h, excludedXYXY: roi } = r.size;
  const load = (m) => {
    const b = read(folder + "/" + m.file);
    assert.equal(sha(b), m.sha256);
    return b;
  };
  assert.equal(r.status, "COMPLETE");
  const raw = load(r.output);
  assertReceipt(r, raw, check);
  assert.deepEqual(
    [
      w,
      h,
      r.input.crop,
      r.readback.layerState[r.target.ids[0]].masks,
      r.target.ids.length,
    ],
    [480, r.input.height, "full", 0, 1],
  );
  const cut = roi[1];
  assert.deepEqual(roi, [0, cut, w, h]);
  const i = r.target.ids[0],
    panel = r.readback.panels[i];
  assert.equal(r.readback.layerState[i].eye, "Hide layer");
  assert.equal(panel.controls[0].text, "Blend\nNormal");
  assert.equal(panel.numbers[0], 100);
  const native = png(raw, w, h).data;
  assert.equal(sha(native), r.output.rgba);
  return {
    r,
    src: png(load(r.input), w, h),
    panel,
    native,
    cut,
    meta: {
      batch,
      id: r.id,
      manifest: sha(manifest),
      input: r.input.sha256,
      output: r.output.sha256,
      rgba: r.output.rgba,
      state: r.expectedState,
      frame: r.readback.frame,
      seed: r.readback.seed,
      dimensions: [w, h],
      valid: [0, 0, w, cut],
    },
  };
}
export function sheet(name, rows) {
  const width = 480 * rows[0].images.length,
    height = rows.reduce((s, r) => s + r.cut + 4, 0) - 4;
  const data = new Uint8Array(4 * width * height).fill(255);
  let offset = 0;
  for (const { images, cut } of rows) {
    assert.equal(images.length * 480, width);
    for (const [j, img] of images.entries())
      for (let y = 0; y < cut; y++)
        data.set(
          img.subarray(1920 * y, 1920 * (y + 1)),
          (offset + y) * width * 4 + 1920 * j,
        );
    offset += cut + 4;
  }
  fs.writeFileSync(dir + name + ".png", encode({ width, height, data }));
}
export const linear = Array.from({ length: 256 }, (_, v) =>
  v <= 10 ? v / 3294.6 : ((v / 255 + 0.055) / 1.055) ** 2.4,
);
export const oklab = (code) => lab(...code.map((v) => linear[v]));
export const triple = (img, i) => [img[i], img[i + 1], img[i + 2]];
export function errors(native, trial, cut = 216, include = () => true) {
  let n = 0,
    max = 0,
    changed = 0,
    dL = 0,
    dC = 0,
    dH = 0,
    chromatic = 0;
  const bias = [0, 0, 0],
    absolute = [0, 0, 0];
  for (let i = 0; i < 1920 * cut; i += 4) {
    if (!include(i)) continue;
    n++;
    let peak = 0;
    for (let j = 0; j < 3; j++) {
      const d = trial[i + j] - native[i + j];
      bias[j] += d;
      absolute[j] += Math.abs(d);
      peak = Math.max(peak, Math.abs(d));
    }
    assert.equal(native[i + 3], trial[i + 3]);
    changed += +(peak > 0);
    max = Math.max(max, peak);
    const [L, a, b] = oklab(triple(native, i)),
      [l, A, B] = oklab(triple(trial, i)),
      c = Math.hypot(a, b),
      C = Math.hypot(A, B);
    dL += l - L;
    dC += C - c;
    if (Math.min(c, C) > 0.01) {
      chromatic++;
      dH +=
        (Math.abs(Math.atan2(a * B - b * A, a * A + b * B)) * 180) / Math.PI;
    }
  }
  return n
    ? {
        n,
        changed,
        max,
        mae: absolute.reduce((s, v) => s + v, 0) / (3 * n),
        bias: bias.map((x) => x / n),
        absRGB: absolute.map((x) => x / n),
        dL: dL / n,
        dC: dC / n,
        chromatic,
        absHue: chromatic ? dH / chromatic : null,
      }
    : { n };
}
export function rgbLinear(L, A, B) {
  const l = (L + 0.39633778 * A + 0.21580376 * B) ** 3,
    m = (L - 0.10556135 * A - 0.06385417 * B) ** 3,
    s = (L - 0.08948418 * A - 1.29148555 * B) ** 3;
  return [
    4.07674166 * l - 3.30771159 * m + 0.23096993 * s,
    -1.268438 * l + 2.6097574 * m - 0.3413194 * s,
    -0.00419609 * l - 0.70341861 * m + 1.7076147 * s,
  ];
}
export const encodeRGB = (rgb) =>
  Array.from(
    Uint8ClampedArray.from(
      rgb,
      (x) =>
        255 * (x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055),
    ),
  );
// Negative control: largest chroma at fixed L. One alternative: minimize
// (L'-L)^2+(C'-C)^2 on the sRGB boundary along the unmodified OKLab hue.
// No fitted constants. Bisection and ternary search stop well below 1 code.
export function project(L, a, b, moveL) {
  const C = Math.hypot(a, b),
    u = C ? a / C : 1,
    v = C ? b / C : 0;
  function at(l) {
    let x = 0,
      y = C;
    for (let i = 0; i < 22; i++) {
      const c = (x + y) / 2;
      if (rgbLinear(l, c * u, c * v).every((t) => t >= 0 && t <= 1)) x = c;
      else y = c;
    }
    return {
      loss: (l - L) ** 2 + (x - C) ** 2,
      rgb: rgbLinear(l, x * u, x * v),
    };
  }
  let left = 0,
    right = 1;
  if (!moveL) return at(Math.min(1, Math.max(0, L))).rgb;
  for (let i = 0; i < 32; i++) {
    const x = (2 * left + right) / 3,
      y = (left + 2 * right) / 3;
    if (at(x).loss < at(y).loss) right = y;
    else left = x;
  }
  return at((left + right) / 2).rgb;
}
export async function probe(text) {
  const source = text.replaceAll(
    'from "./',
    'from "' + new URL("../../app/src/", import.meta.url).href,
  );
  return import(
    "data:text/javascript;base64," + Buffer.from(source).toString("base64")
  );
}
async function grade() {
  const t = performance.now(),
    rows = [],
    result = [];
  const file = read("app/src/tone.js").toString();
  const { tone } = await probe(
    file
      .replace(
        "  const zones = Array.from({ length: 2049 }",
        "  [tint[5][1],tint[5][2]]=p.rawAB;\n  const zones = Array.from({ length: 2049 }",
      )
      .replace(
        "    const l = (L + 0.39633778 * A",
        "    p.save(i,L,A,B);\n    const l = (L + 0.39633778 * A",
      ),
  );
  const prior = json("qa/v101/ledger140.json").cases;
  for (const [j, e] of prior.entries()) {
    const { tag, raw, slot } = e;
    const { src, r, native, panel, cut, meta } = await receipt(
      "grade" + (j < 2 ? 140 : 139) + "-" + tag,
    );
    for (const k of ["input", "output", "state", "frame", "seed"])
      assert.deepEqual(meta[k], e[k]);
    assert.deepEqual(
      panel.controls.flatMap((c) =>
        c.inputs
          .filter((x) => x.type === "number" || x.type === "checkbox")
          .map((x) => (x.type === "number" ? +x.value : panel.checks[0])),
      ),
      raw,
    );
    const l = slot
      ? structuredClone(
          catalog.flatMap((p) => p.node.layers).find((l) => l.slot === slot),
        )
      : layer(0, { Tint: e.legacyHEX });
    assert.equal(l.params.Tint, e.legacyHEX);
    l.params.Saturation = raw[4];
    const v2 = { ...l, operatorVersion: 2 };
    const base = render(src, graph([l])).data,
      trial = render(src, graph([v2])).data;
    const fixed = new Uint8ClampedArray(src.data),
      other = fixed.slice(),
      outside = new Uint8Array(src.width * cut),
      cache = new Map();
    const save = (i, L, a, b) => {
      if (i >= outside.length * 4) return;
      const code =
        src.data[i] * 65536 + src.data[i + 1] * 256 + src.data[i + 2];
      let values = cache.get(code);
      if (!values) {
        const rgb = rgbLinear(L, a, b),
          out = rgb.some((x) => x < 0 || x > 1);
        const half = encodeRGB(rgb);
        values = [
          +out,
          out ? encodeRGB(project(L, a, b, false)) : half,
          out ? encodeRGB(project(L, a, b, true)) : half,
        ];
        cache.set(code, values);
      }
      outside[i / 4] = values[0];
      fixed.set(values[1], i);
      other.set(values[2], i);
    };
    const rad = (raw[2] * Math.PI) / 180;
    const polar = tone(0, src.data.slice(), src.width, src.height, {
      ...v2.params,
      ...operatorFlags(v2),
      rawAB: [0.15 * raw[1] * Math.cos(rad), 0.15 * raw[1] * Math.sin(rad)],
      save,
    });
    const all = [native, base, trial, polar];
    assert.deepEqual(
      all.map((d) => sha(d)),
      e.metrics.map((s) => s.rgba),
    );
    const images = [native, base, polar, fixed, other];
    const stats = images.slice(1).map((x) => ({
      total: errors(native, x, cut),
      rawClipped: errors(native, x, cut, (i) => !!outside[i / 4]),
      rawFree: errors(native, x, cut, (i) => !outside[i / 4]),
      nativeFree: errors(native, x, cut, (i) =>
        triple(native, i).every((v) => v > 0 && v < 255),
      ),
    }));
    const index = src.data.findIndex(
      (_, i) =>
        i % 4 === 0 &&
        src.data[i] === 24 &&
        src.data[i + 1] === 192 &&
        src.data[i + 2] === 24,
    );
    const patch = index < 0 ? null : images.map((x) => triple(x, index));
    result.push({ tag, meta, raw, stats, patch });
    rows.push({ images, cut });
    console.log(
      tag,
      stats.map((x) => x.total.mae.toFixed(3)),
      patch,
    );
  }
  sheet("grade", rows);
  save("grade", { ms: performance.now() - t, rows: result });
}
if (process.argv[2] === "grade" && import.meta.url === pathToFileURL(process.argv[1]).href)
  await grade();
