// CAP152: replay the frozen mappings, never request a new download.
import fs from "node:fs";
import assert from "node:assert/strict";
import { createCanvas, ImageData } from "@napi-rs/canvas";
import { png, sha } from "./paper.js";
import { assertReceipt } from "./series.js";
import { catalog } from "../../app/src/recipes.js";
import { graph } from "../../app/src/graph.js";
import { render } from "../../app/src/render.js";
const start = performance.now(),
  d = ".private/cap152/";
const freeze = fs.readFileSync(d + "freeze.json");
assert.equal(
  sha(freeze),
  "0c5444592d00bf7bd32860928bd2405897d165edb63ae7633674223c7f62718c",
);
const frozen = JSON.parse(freeze);
const count = 480 * 216,
  sheet = createCanvas(1440, 500),
  ctx = sheet.getContext("2d");
ctx.fillStyle = "#15171b";
ctx.fillRect(0, 0, 1440, 500);
ctx.fillStyle = "#fff";
ctx.font = "15px sans-serif";
function error(data, ref) {
  let sum = 0,
    max = 0,
    changed = 0;
  for (let i = 0; i < 4 * count; i += 4) {
    let m = 0;
    for (let j = 0; j < 3; j++) {
      const e = Math.abs(data[i + j] - ref[i + j]);
      m = Math.max(m, e);
      sum += e;
    }
    assert.equal(data[i + 3], 255);
    changed += m > 0;
    max = Math.max(max, m);
  }
  return {
    mae: sum / (3 * count),
    max,
    changed,
    roiSHA: sha(data.slice(0, 4 * count)),
  };
}
const report = {};
for (const [idx, tag] of ["heat", "street"].entries()) {
  const { dir, check } = await import("./pink131.js?batch=tone152-" + tag);
  const read = (name) =>
    JSON.parse(fs.readFileSync(dir + "/" + name + ".json"));
  const r = read("manifest").cases[0],
    s = frozen.cases[tag],
    p = s.candidate.params;
  const file = (m) => {
    const bytes = fs.readFileSync(dir + "/" + m.file);
    assert.equal(sha(bytes), m.sha256);
    return bytes;
  };
  const output = file(r.output);
  assertReceipt(r, output, check);
  assert.equal(r.status, "COMPLETE");
  assert.equal(r.input.sha256, frozen.input);
  assert.deepEqual(r.size.excludedXYXY, [0, 216, 480, 320]);
  assert.deepEqual(
    [r.input.crop, r.readback.maskCount, r.target.ids],
    ["full", 0, [s.ui]],
  );
  const panel = r.readback.panels[s.ui];
  assert.equal(r.readback.layerState[s.ui].name, s.original.name.toLowerCase());
  assert.equal(panel.controls[0].text, "Blend\nNormal");
  assert.deepEqual(panel.numbers.slice(0, s.q.length + 1), [100, ...s.q]);
  assert.deepEqual(panel.toggles, s.id === 5 ? [false] : []);
  assert.deepEqual(panel.radio, []);
  const source = png(file(r.input), 480, 320),
    native = png(output, 480, 320).data;
  assert.equal(sha(native), r.output.rgba);
  assert.deepEqual(
    catalog
      .find((x) => x.ref === "preset:" + s.name)
      .node.layers.find((x) => x.slot === s.slot),
    s.original,
  );
  const arrays = [native];
  for (const [key, layer] of [
    ["base", s.original],
    ["trial", s.candidate],
  ]) {
    const pixels = render(source, graph([layer])).data;
    if (key === "trial") assert.equal(sha(pixels), s.prediction.sha);
    for (const mode of ["web", "offline"]) {
      const path = d + tag + "-" + key + "-" + mode + ".png";
      if (fs.existsSync(path))
        assert.equal(
          sha(png(fs.readFileSync(path), 480, 320).data),
          sha(pixels),
        );
    }
    arrays.push(pixels);
  }
  const row = (report[tag] = {
    output: r.output.sha256,
    state: r.expectedState,
    base: error(arrays[1], native),
    mapped: error(arrays[2], native),
  });
  const pixel = (a, i) => [...a.subarray(i, i + 3)];
  const gray = (x) => 4 * (480 * 174 + x);
  row.gray = [0, 16, 32, 64, 96, 128, 160, 192, 224, 255].map((x) => [
    x,
    ...arrays.map((a) => pixel(a, gray(x))),
  ]);
  row.bands = [0, 64, 128, 192].map((lo) => {
    const rgb = [0, 0, 0];
    for (let x = lo; x < lo + 64; x++)
      for (let k = 0; k < 3; k++)
        rgb[k] += (arrays[2][gray(x) + k] - native[gray(x) + k]) / 64;
    return { lo, hi: lo + 63, meanSignedRGB: rgb };
  });
  // A measured gray response does not automatically extend to colored inputs.
  const lookup = Uint8Array.from(source.data, (v, i) =>
    i % 4 === 3 ? 255 : native[gray(v) + (i % 4)],
  );
  row.graySeparable = error(lookup, native);
  if (s.id === 5) {
    // Post-capture diagnostic only. No use in the actual Raster outputs.
    const gains = [p.Red, p.Green, p.Blue].map((v) => (1 + v) ** (1 / p.Gamma));
    const diagnostic = Uint8ClampedArray.from(source.data, (v, i) =>
      i % 4 === 3 ? 255 : Math.round(v * gains[i % 4]),
    );
    row.gainProbe = { gains, ...error(diagnostic, native) };
  }
  row.patches = [
    [255, 0, 0],
    [0, 255, 0],
    [0, 0, 255],
    [255, 255, 0],
    [40, 150, 60],
    [160, 150, 105],
    [128, 124, 132],
  ].map((rgb) => {
    for (let t = 0; t < 4 * count; t += 4)
      if (rgb.every((v, j) => source.data[t + j] === v))
        return [rgb, ...arrays.map((a) => pixel(a, t))];
    throw Error("Missing patch " + rgb);
  });
  for (const [j, a] of arrays.entries()) {
    const top = 250 * idx;
    ctx.fillText(
      s.name +
        "   /   " +
        ["Effect.app", "Raster CAP151", "Raster · native settings"][j],
      480 * j + 12,
      top + 22,
    );
    ctx.putImageData(
      new ImageData(new Uint8ClampedArray(a.subarray(0, count * 4)), 480, 216),
      480 * j,
      top + 34,
    );
  }
  console.log(
    tag,
    row.base.mae,
    row.mapped.mae,
    row.mapped.max,
    row.graySeparable.max,
    row.gainProbe?.changed,
  );
}
fs.writeFileSync(d + "compare.png", sheet.toBuffer("image/png"));
fs.writeFileSync(d + "metrics.json", JSON.stringify(report, null, 2));
console.log("elapsed ms", performance.now() - start);
