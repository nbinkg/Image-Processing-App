// Offline CAP148 replay. No account or download access.
import fs from "node:fs";
import assert from "node:assert/strict";
import { createCanvas, ImageData } from "@napi-rs/canvas";
import { resolveFactory } from "../../app/src/recipes.js";
import { graph } from "../../app/src/graph.js";
import { render } from "../../app/src/render.js";
import { assertReceipt } from "./series.js";
import { png, sha } from "./paper.js";
import { chart147, patches } from "./chart147.js";

const start = performance.now(),
  folder = ".private/cap148/";
fs.mkdirSync(folder, { recursive: true });
const sheet = createCanvas(1440, 1544),
  ctx = sheet.getContext("2d");
ctx.fillStyle = "#191919";
ctx.fillRect(0, 0, sheet.width, sheet.height);
ctx.fillStyle = "white";
ctx.font = "15px sans-serif";
const measurements = [];
function compare(a, b) {
  let pixels = 0,
    sum = 0,
    max = 0;
  for (let i = 0; i < a.length; i += 4) {
    assert.equal(a[i + 3], 255);
    assert.equal(b[i + 3], 255);
    let changed = false;
    for (let k = 0; k < 3; k++) {
      const d = Math.abs(a[i + k] - b[i + k]);
      changed ||= d !== 0;
      sum += d;
      max = Math.max(max, d);
    }
    if (changed) pixels++;
  }
  return { mae: sum / (a.length * 0.75), max, pixels, rgba: sha(b) };
}
function medians(data) {
  return patches.map((_, j) => {
    const x = (j % 10) * 48 + 24,
      y = Math.floor(j / 10) * 40 + 20;
    return [0, 1, 2].map((k) => {
      const codes = [];
      for (let v = y - 12; v <= y + 12; v++)
        for (let u = x - 12; u <= x + 12; u++)
          codes.push(data[(v * 480 + u) * 4 + k]);
      return codes.sort((a, b) => a - b)[312];
    });
  });
}
let top = 0;
const freeze = JSON.parse(fs.readFileSync(folder + "freeze.json"));
assert.equal(
  sha(fs.readFileSync(new URL("../../app/src/tone.js", import.meta.url))),
  freeze.tone,
);
const origin = new Map();
for (const [tag, name, index, slot, field] of [
  ["bronze", "bronze vessel", 8, "sf70ef243b871"],
  ["bronzeOff", "bronze vessel", 8, "sf70ef243b871", "PreserveLightness"],
  ["blue", "a kind of blue", 9, "sb8f021e5f922"],
  ["blueOff", "a kind of blue", 9, "sb8f021e5f922", "InvertColors"],
  ["photo", "old painting", 8, "s6d106b53cd15"],
]) {
  const fresh = field || tag === "photo";
  const batch = (fresh ? "hue148-" : "tone147-") + tag.replace("Off", "");
  const { dir, check } = await import("./pink131.js?batch=" + batch);
  const raw = (f) => fs.readFileSync(dir + "/" + f);
  const { cases, chrome } = JSON.parse(raw("manifest.json"));
  assert.equal(cases.length, 1);
  const [r] = cases,
    { input, output, readback: s } = r;
  const h = tag === "photo" ? 640 : 320,
    cut = h === 640 ? 500 : 216;
  assert.equal(r.status, "COMPLETE");
  assert.deepEqual(r.target.ids, [index]);
  assert.deepEqual(r.target.input, input);
  assert.equal(input.crop, "full");
  assert.deepEqual(r.size, {
    width: 480,
    height: h,
    excludedXYXY: [0, cut, 480, h],
  });
  assert.equal(sha(raw(input.file)), input.sha256);
  assert.equal(
    input.sha256,
    h === 640
      ? "ec81737edfa59da32fd943ed2d5d5a76c6eee5e30871dc15e6b9c4123ae7bd31"
      : sha(chart147()),
  );
  const bytes = raw(output.file);
  assertReceipt(r, bytes, check);
  assert.equal(sha(bytes), output.sha256);
  const source = png(raw(input.file), 480, h),
    native = png(bytes, 480, h).data;
  assert.equal(sha(native), output.rgba);
  const node = resolveFactory("preset:" + name).node.layers.find(
    (l) => l.slot === slot,
  );
  assert.deepEqual(
    [
      node.id,
      node.enabled,
      node.blend,
      node.opacity,
      node.masks,
      !!node.archived,
    ],
    [4, true, "Normal", 1, [], false],
  );
  const p = node.params,
    panel = s.panels[index],
    c = panel.controls;
  assert.equal(s.layerState[0].name, name);
  assert.equal(s.layerState[index].name, "hue/saturation");
  assert.deepEqual(
    s.layerState.map((l) => l.eye),
    s.layerState.map((_, j) =>
      !j ? "Hide group" : j === index ? "Hide layer" : "Show layer",
    ),
  );
  assert.deepEqual(
    c.map((v) => v.label),
    [
      "Blend",
      "Opacity",
      "hue rotation",
      "saturation",
      "invert colors",
      "preserve lightness",
    ],
  );
  assert.equal(c[0].text, "Blend\nNormal");
  assert.deepEqual(
    c.slice(1, 4).map((v) => +v.inputs[0].value),
    [100, p.Hue, p.Saturation],
  );
  if (field) {
    assert.equal(p[field], true);
    p[field] = false;
  }
  assert.deepEqual(panel.checks, [p.InvertColors, p.PreserveLightness]);
  if (!fresh) origin.set(slot, r);
  else {
    const { rows } = JSON.parse(raw("aba.json"));
    assert.equal(rows.length, field ? 3 : 1);
    for (const row of rows) {
      assert.equal(row.screens.length, 3);
      assert.equal(new Set(row.screens).size, 1);
      const expected = field && row.key !== "B" ? origin.get(slot) : r;
      assert.deepEqual(row.m.input, expected.input);
      assert.deepEqual(row.m.panels, expected.readback.panels);
      assert.deepEqual(row.m.layerState, expected.readback.layerState);
      assert.equal(row.m.frame, expected.readback.frame);
      assert.equal(row.screens[0], expected.readback.preview);
    }
    if (field) {
      assert.deepEqual(rows[0].m, rows[2].m);
      assert.notEqual(rows[0].screens[0], rows[1].screens[0]);
    } else {
      assert.ok(Date.parse(r.attempts[0].started) > Date.parse(freeze.at));
      assert.equal(freeze.input, input.sha256);
      assert.deepEqual(p, freeze.layer.params);
    }
  }
  const old = structuredClone(node);
  delete old.operatorVersion;
  assert.equal(node.operatorVersion, 2);
  const before = render(source, graph([old])).data,
    after = render(source, graph([node])).data;
  const roi = [native, before, after].map((d) => d.subarray(0, 480 * cut * 4));
  const metrics = {
    tag,
    batch,
    name,
    slot,
    index,
    params: p,
    chrome,
    frame: s.frame,
    seed: s.seed,
    receipt: r.expectedState,
    input: input.sha256,
    png: output.sha256,
    roi: [0, 0, 480, cut],
    native: sha(roi[0]),
    legacy: sha(before),
    raster: sha(after),
    before: compare(roi[0], roi[1]),
    after: compare(roi[0], roi[2]),
  };
  if (h === 320) {
    const med = roi.map(medians);
    metrics.patches = patches.map((color, i) => ({
      color,
      native: med[0][i],
      legacy: med[1][i],
      v2: med[2][i],
    }));
  }
  if (tag === "photo") {
    assert.equal(metrics.raster, freeze.expected);
    assert.equal(metrics.after.rgba, freeze.roi);
  }
  measurements.push(metrics);
  console.log(
    tag,
    metrics.before.mae,
    metrics.after.mae,
    metrics.after.max,
    metrics.after.pixels,
  );
  for (const [j, d] of roi.entries()) {
    ctx.fillText(
      name +
        (index === 8 && field
          ? " · Preserve off"
          : field
            ? " · Invert off"
            : "") +
        "  /  " +
        ["Effect.app PNG", "Raster 02b2614", "Raster Hue/Sat v2"][j],
      480 * j + 10,
      top + 23,
    );
    ctx.putImageData(
      new ImageData(new Uint8ClampedArray(d), 480, cut),
      480 * j,
      top + 36,
    );
  }
  top += cut + 36;
}
assert.equal(top, sheet.height);
fs.writeFileSync(folder + "compare.png", sheet.toBuffer("image/png"));
fs.writeFileSync(
  folder + "results.json",
  JSON.stringify({ measurements, ms: performance.now() - start }, null, 2),
);
