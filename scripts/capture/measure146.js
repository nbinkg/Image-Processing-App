// Offline CAP146 replay. No account or download access.
import fs from "node:fs";
import assert from "node:assert/strict";
import { createCanvas, ImageData } from "@napi-rs/canvas";
import { resolveFactory } from "../../app/src/recipes.js";
import { graph } from "../../app/src/graph.js";
import { render } from "../../app/src/render.js";
import { assertReceipt } from "./series.js";
import { png, sha } from "./paper.js";
import { chart146, patches } from "./chart146.js";

const start = performance.now(),
  folder = ".private/cap146/";
fs.mkdirSync(folder, { recursive: true });
const sheet = createCanvas(1440, 1040),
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
    const x = Math.floor((((j % 7) + 0.5) * 480) / 7),
      y = [40, 100, 140][Math.floor(j / 7)];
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
for (const [tag, name, index, slot] of [
  ["grunge", "grunge", 3, "s55ae122ca80a"],
  ["cotton", "cotton halftone", 4, "s6ee0e89e2c96"],
  ["photo", "photo booth", 3, "s102ca22a40d4"],
]) {
  const { dir, check } = await import("./pink131.js?batch=tone146-" + tag);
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
      : sha(chart146()),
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
    [14, true, "Normal", 1, [], false],
  );
  const p = node.params,
    panel = s.panels[index],
    c = panel.controls;
  assert.equal(s.layerState[0].name, name);
  assert.equal(s.layerState[index].name, "monochrome");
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
      "red weight",
      "green weight",
      "blue weight",
      "normalize weights",
      "tint color",
    ],
  );
  assert.equal(c[0].text, "Blend\nNormal");
  assert.deepEqual(
    c.slice(1, 5).map((v) => +v.inputs[0].value),
    [100, p.Red, p.Green, p.Blue],
  );
  assert.deepEqual(panel.checks, [true]);
  assert.equal(p.Normalize, true);
  assert.equal(c[6].inputs[0].value.toLowerCase(), p.Tint);
  const old = structuredClone(node);
  delete old.operatorVersion;
  assert.equal(node.operatorVersion, 2);
  const before = render(source, graph([old])).data,
    after = render(source, graph([node])).data;
  const roi = [native, before, after].map((d) => d.subarray(0, 480 * cut * 4));
  const metrics = {
    tag,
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
        "  /  " +
        ["Effect.app PNG", "Raster 33b2ec6", "Raster Monochrome v2"][j],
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
