// CAP145. Offline only. Keep the three weights from tape() and test just
// the coordinate domain. This probe cannot be selected by a project.
import assert from "node:assert/strict";
import fs from "node:fs";
import { createCanvas, ImageData } from "@napi-rs/canvas";
import { graph } from "../../app/src/graph.js";
import { render } from "../../app/src/render.js";
import { resolveFactory } from "../../app/src/recipes.js";
import { dir, check } from "./pink131.js?batch=vhs145";
import { sha, digest, png } from "./paper.js";
import { assertReceipt } from "./series.js";
import { chart145, positions, lattice } from "./chart145.js";

const start = performance.now(),
  out = ".private/cap145/";
fs.mkdirSync(out, { recursive: true });
const read = (f) => JSON.parse(fs.readFileSync(dir + "/" + f + ".json"));
const aba = read("aba"),
  manifest = read("manifest");
const src = png(chart145(), 480, 320),
  input = sha(chart145());
const base = resolveFactory("preset:messy desktop").node.layers.find(
  (l) => l.slot === "s8c3c22f9e947",
);
assert.equal(base.id, 28);
assert.deepEqual([base.opacity, base.blend, base.masks], [1, "Normal", []]);
assert.equal(aba.input, input);
assert.equal(manifest.chrome, aba.chrome);
assert.deepEqual(
  aba.rows.map((r) => r.value),
  [1.44, 0, 1.44],
);
assert.deepEqual(aba.rows[0].state, aba.rows[2].state);
assert.equal(aba.stable, true);
assert.equal(manifest.cases.length, 2);
const keys =
  "Resolution Distortion Fringing Wobble Crease Tracking VerticalJump Sparkle Flicker Noise Saturation ColorShift ColorBlend Softness ColorDelay Sharpening".split(
    " ",
  );
function verifyScreen(record, folder) {
  for (const r of record.rows) {
    assert.equal(r.observations.length, 5);
    assert.deepEqual(r.box, aba.rows[0].box);
    for (const o of r.observations) {
      assert.equal(o.state, digest(r.state));
      const bytes = fs.readFileSync(folder + "/" + o.path);
      assert.equal(sha(bytes), o.preview);
      const [{ width, height }] = o.mattes;
      const hash = sha(
        png(bytes, width, height).data.subarray(0, 216 * width * 4),
      );
      assert.deepEqual(
        o.mattes.map((m) => [m.color, m.rgba, m.alphaMin]),
        [
          ["black", hash, 255],
          ["white", hash, 255],
        ],
      );
      assert.equal(
        hash,
        record.rows[r.key === "B" ? 1 : 0].observations[0].mattes[0].rgba,
      );
    }
  }
}
verifyScreen(aba, dir);
const models = ["native", "raster", "lattice"];
const line = (d, x, y, r) =>
  Array.from({ length: r * 2 + 1 }, (_, j) => d[4 * (y * 480 + x + j - r)]);
const profile = (d) => ({
  step: line(d, 240, 16, 6),
  peaks: positions.map((x) => line(d, x, 128, 5)),
  dips: positions.map((x) => line(d, x, 80, 5)),
  wedge: line(d, 43, 180, 6),
  ramp: line(d, 180, 40, 8),
});
const regions = {
  roi: [0, 0, 480, 216],
  edge: [232, 0, 248, 32],
  wedge: [0, 160, 480, 216],
  ramp: [0, 32, 480, 64],
  lines: [0, 96, 480, 160],
};
function errors(a, b) {
  const result = {};
  for (const [k, [x0, y0, x1, y1]] of Object.entries(regions)) {
    let sum = 0,
      n = 0,
      peak = 0;
    for (let y = y0; y < y1; y++)
      for (let x = x0; x < x1; x++) {
        if (k === "lines" && !positions.some((z) => Math.abs(z - x) <= 5))
          continue;
        for (let c = 0; c < 3; c++) {
          const i = 4 * (480 * y + x) + c,
            v = Math.abs(a[i] - b[i]);
          sum += v;
          peak = Math.max(v, peak);
          n++;
        }
      }
    result[k] = { mae: +(sum / n).toFixed(3), peak };
  }
  return result;
}
const images = [],
  perState = [];
for (const [i, r] of manifest.cases.entries()) {
  const { id, output, readback: s } = r,
    obs = aba.rows[i];
  assert.equal(id, obs.key);
  assert.deepEqual(r.target.ids, [1]);
  assert.deepEqual(r.input, r.target.input);
  assert.equal(r.input.sha256, input);
  assert.equal(sha(fs.readFileSync(dir + "/" + r.input.file)), input);
  assert.equal(r.input.crop, "full");
  assert.deepEqual(r.size.excludedXYXY, [0, 216, 480, 320]);
  const bytes = fs.readFileSync(dir + "/" + output.file);
  assertReceipt(r, bytes, check);
  assert.equal(sha(bytes), output.sha256);
  assert.equal(s.frame, "0:00.2");
  assert.deepEqual(s.layerState, obs.state.layerState);
  assert.deepEqual(s.panels[1].controls, obs.state.controls);
  assert.equal(s.panels[1].controls[0].text, "Blend\nNormal");
  const op = structuredClone(base);
  op.params.Sharpening = obs.value;
  assert.deepEqual(
    s.panels[1].controls.slice(1).map((c) => +c.inputs[0].value),
    [100, ...keys.map((k) => op.params[k])],
  );
  const native = png(bytes, 480, 320).data;
  assert.equal(sha(native), output.rgba);
  const raster = render(src, graph([op])).data,
    trial = lattice(src, op.params);
  images.push([native, raster, trial]);
  const entry = {
    id,
    sharpening: obs.value,
    native: sha(native),
    raster: sha(raster),
    lattice: sha(trial),
    file: output.file,
    png: sha(bytes),
    frame: s.frame,
    receipt: r.expectedState,
    profiles: Object.fromEntries(
      models.map((m, j) => [m, profile(images[i][j])]),
    ),
    before: errors(native, raster),
    probe: errors(native, trial),
  };
  perState.push(entry);
  console.log(id, entry.before, entry.probe);
  for (const m of models)
    console.log(
      m,
      entry.profiles[m].step.join(" "),
      entry.profiles[m].peaks.slice(0, 3).map((v) => v[5]),
    );
}
// Invert the unchanged three-tap filter. If B=(C+N)/2 and
// A=B+1.44*(C-N), implied C must be inside the source range for
// a convex sampler. No fitted coefficient and no inference about GPU type.
const bounds = [238, 241].map((x) => ({
  x,
  centers: Object.fromEntries(
    models.map((m, j) => [
      m,
      [0, 1, 2].map((k) => {
        const i = (16 * 480 + x) * 4 + k,
          a = images[0][j][i],
          b = images[1][j][i];
        return +(b + (a - b) / 2.88).toFixed(3);
      }),
    ]),
  ),
}));
console.log(JSON.stringify(bounds));
const delta = (j) =>
  Float64Array.from(images[0][j], (x, i) => x - images[1][j][i]);
const response = {
  before: errors(delta(0), delta(1)),
  probe: errors(delta(0), delta(2)),
};
// Only score the independent photograph with the frozen chart model.
const photoRun = await import("./pink131.js?batch=vhs145-photo");
const photoRead = (f) => fs.readFileSync(photoRun.dir + "/" + f);
const frozen = sha(fs.readFileSync(new URL("./chart145.js", import.meta.url)));
assert.equal(
  frozen,
  "fa57ccd4f6b744517247425d087f0142694e8a6d1974b1fdbe1f5e51bd2465fd",
);
const ph = JSON.parse(photoRead("manifest.json")),
  screen = JSON.parse(photoRead("aba.json"));
assert.equal(ph.cases.length, 1);
verifyScreen(screen, photoRun.dir);
assert.equal(screen.stable, true);
assert.equal(screen.rows[0].observations.length, 5);
assert.deepEqual(screen.rows[0].state, aba.rows[0].state);
assert.equal(ph.chrome, manifest.chrome);
const row = ph.cases[0],
  source = photoRead(row.input.file),
  file = photoRead(row.output.file);
assert.equal(sha(source), screen.input);
assert.equal(screen.input, row.input.sha256);
assert.equal(row.input.crop, "full");
assert.deepEqual(row.readback.panels, manifest.cases[0].readback.panels);
assert.deepEqual(row.size, manifest.cases[0].size);
assert.equal(row.readback.frame, "0:00.2");
assertReceipt(row, file, photoRun.check);
assert.equal(sha(file), row.output.sha256);
const picture = png(source, 480, 320);
const original = fs.readFileSync(
  ".private/capture/disp130-photo/raster-holdout.png",
);
assert.equal(
  sha(original),
  "ec81737edfa59da32fd943ed2d5d5a76c6eee5e30871dc15e6b9c4123ae7bd31",
);
const center = png(original, 480, 640).data.slice(160 * 480 * 4, 480 * 480 * 4);
for (let i = 0; i < center.length; i += 4)
  center.fill(
    0.2126 * center[i] + 0.7152 * center[i + 1] + 0.0722 * center[i + 2],
    i,
    i + 3,
  );
assert.equal(sha(picture.data), sha(center));
const [target, local, trial] = [
  png(file, 480, 320).data,
  render(picture, graph([base])).data,
  lattice(picture, base.params),
];
assert.equal(sha(target), row.output.rgba);
images.push([target, local, trial]);
const photo = {
  frozen,
  input: screen.input,
  receipt: row.expectedState,
  png: sha(file),
  native: sha(target),
  raster: sha(local),
  lattice: sha(trial),
  before: errors(target, local).roi,
  probe: errors(target, trial).roi,
};
console.log(photo.before, photo.probe);
const sheet = createCanvas(1440, 750),
  ctx = sheet.getContext("2d");
ctx.fillStyle = "#191919";
ctx.fillRect(0, 0, sheet.width, sheet.height);
ctx.font = "15px sans-serif";
ctx.fillStyle = "white";
for (const [idx, j] of [1, 0, 2].entries())
  for (let col = 0; col < 3; col++) {
    const x = col * 480,
      y = idx * 250;
    ctx.fillText(
      ["Effect.app PNG", "Raster 97fcf41", "320 lattice probe / QA only"][col] +
        "    Sharpening " +
        (perState[j]?.sharpening ?? "1.44 / photo"),
      x + 10,
      y + 22,
    );
    ctx.putImageData(
      new ImageData(
        new Uint8ClampedArray(images[j][col].subarray(0, 480 * 216 * 4)),
        480,
        216,
      ),
      x,
      y + 34,
    );
  }
fs.writeFileSync(out + "compare.png", sheet.toBuffer("image/png"));
fs.writeFileSync(
  out + "results.json",
  JSON.stringify(
    {
      input,
      base,
      perState,
      bounds,
      response,
      photo,
      ms: performance.now() - start,
    },
    null,
    2,
  ),
);
