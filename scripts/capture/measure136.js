import fs from "node:fs";
import assert from "node:assert/strict";
import { createCanvas, ImageData } from "@napi-rs/canvas";
import { graph } from "../../app/src/graph.js";
import { render } from "../../app/src/render.js";
import { catalog } from "../../app/src/recipes.js";
import { assertReceipt } from "./series.js";
import { sha, png } from "./paper.js";
import { render as baseline } from "../../.private/cap136/head/app/src/render.js";

const root = ".private/cap136/",
  rows = [],
  result = [];
const prior = await import("../../.private/cap136/head/app/src/recipes.js");
const metric = (im, target, cut) => {
  let sum = 0,
    max = 0,
    over5 = 0;
  for (let i = 0; i < 4 * 480 * cut; i++) {
    const v = Math.abs(im.data[i] - target.data[i]);
    if (i % 4 === 3) {
      assert.equal(v, 0);
      continue;
    }
    sum += v;
    max = Math.max(max, v);
    if (v > 5) over5++;
  }
  return {
    rgba: sha(im.data),
    mae: +(sum / (3 * 480 * cut)).toFixed(4),
    max,
    over5,
  };
};

// Hold interpolation fixed by feeding the decoded native Normal result
// into two independent component predictions, including gamut projection.
function predict(source, normal, mode, weights, cut) {
  const out = source.data.slice();
  const base = mode === 1 ? normal.data : source.data,
    other = mode === 1 ? source.data : normal.data;
  for (let j = 0; j < 480 * cut * 4; j += 4) {
    const dot = (a) =>
      a[j] * weights[0] + a[j + 1] * weights[1] + a[j + 2] * weights[2];
    const y = dot(base),
      target = dot(other);
    const low = y - Math.min(base[j], base[j + 1], base[j + 2]);
    const high = Math.max(base[j], base[j + 1], base[j + 2]) - y;
    const scale = Math.min(
      1,
      low > 0 ? target / low : 1,
      high > 0 ? (255 - target) / high : 1,
    );
    for (let c = 0; c < 3; c++)
      out[j + c] = Math.round(target + (base[j + c] - y) * scale);
  }
  return { data: out };
}
const load = (name) => JSON.parse(fs.readFileSync(name));
const chart = load(".private/capture/slot136-15/pink.json");
const modes = ["Normal", "Color", "Luminosity"];
for (const [key, label, mode, slot] of [
  ["n", "RGB / CMY + gray", 0, "sd85c544c8523"],
  ["c", "RGB / CMY + gray", 1, "sd85c544c8523"],
  ["15", "Riso Print 15-ui10", 2, "sd85c544c8523"],
  ["122", "Bronze Vessel 122-ui14", 2, "se2c7fc0b75b8"],
  ["127", "Tracing Paper 127-ui2", 2, "s6b613844ab28"],
]) {
  const { dir, check } = await import("./pink131.js?batch=slot136-" + key);
  const [r] = load(dir + "/manifest.json").cases;
  assert.equal(r.status, "COMPLETE");
  const bytes = fs.readFileSync(dir + "/" + r.output.file),
    input = fs.readFileSync(dir + "/" + r.input.file);
  assertReceipt(r, bytes, check);
  const h = r.input.height,
    cut = h === 320 ? 216 : 500;
  assert.equal(sha(input), r.input.sha256);
  assert.equal(sha(bytes), r.output.sha256);
  assert.deepEqual(r.output.excludedXYXY, [0, cut, 480, h]);
  const src = png(input, 480, h),
    native = png(bytes, 480, h);
  assert.equal(sha(native.data), r.output.rgba);
  const panel = r.readback.panels[r.target.ids[0]];
  assert.deepEqual(panel.radio, [String(mode)]);
  assert.equal(panel.numbers[0], 100);
  assert.equal(panel.controls[0].text, "Blend\nNormal");
  const points = (p) => p.points.flat().map((x) => +parseFloat(x).toFixed(2));
  if (h === 320) {
    assert.equal(sha(input), chart.input.sha256);
    assert.deepEqual(points(panel), points(chart.panels[10]));
  }
  const get = (lib) => {
    const n = structuredClone(
      lib.catalog.flatMap((x) => x.node.layers).find((l) => l.slot === slot),
    );
    n.params.ApplyMode = modes[mode];
    return n;
  };
  const old = get(prior),
    fresh = get({ catalog });
  assert.deepEqual(old.params, fresh.params);
  assert.deepEqual(
    [
      fresh.enabled,
      fresh.blend,
      fresh.opacity,
      fresh.masks,
      fresh.params.Interpolation,
    ],
    [true, "Normal", 1, [], "Natural"],
  );
  const knots = ["Master", "Red", "Green", "Blue"].flatMap((c) =>
    fresh.params[c].flatMap(([x, y]) => [x, 100 - y]),
  );
  assert.equal(knots.length, points(panel).length);
  assert.ok(knots.every((v, i) => Math.abs(v - points(panel)[i]) < 0.011));
  const before = baseline(src, graph([old])),
    after = render(src, graph([fresh]));
  assert.equal(sha(before.data), sha(render(src, graph([old])).data));
  const item = {
    tag: label + " " + modes[mode],
    key,
    src: dir + "/" + r.input.file,
    old,
    fresh,
    cut,
    native: r.output.rgba,
    before: metric(before, native, cut),
    after: metric(after, native, cut),
  };
  console.log(
    item.tag,
    item.before.mae,
    item.after.mae,
    item.after.max,
    item.after.over5,
  );
  if (mode !== 0 && h === 320) {
    item.fromNativeNormal = [
      [0.3, 0.59, 0.11],
      [0.2126, 0.7152, 0.0722],
      [0.299, 0.587, 0.114],
    ].map((weights) => ({
      weights,
      ...metric(
        predict(src, rows[0].images[0], mode, weights, cut),
        native,
        cut,
      ),
    }));
  }
  result.push(item);
  if (key === "127") {
    assert.deepEqual(item.after, result.at(-2).after);
    assert.deepEqual(item.before, result.at(-2).before);
    assert.equal(item.native, result.at(-2).native);
    rows.at(-1).label += " / " + label;
  } else rows.push({ label: item.tag, cut, images: [native, before, after] });
}
const sheet = createCanvas(1480, 42 + rows.reduce((s, r) => s + r.cut + 34, 0)),
  ctx = sheet.getContext("2d");
ctx.fillStyle = "#19191c";
ctx.fillRect(0, 0, sheet.width, sheet.height);
ctx.fillStyle = "white";
ctx.font = "16px sans-serif";
["Effect.app", "CAP135", "CAP136"].forEach((t, i) =>
  ctx.fillText(t, 10 + i * 492, 25),
);
let y = 42;
for (const row of rows) {
  ctx.fillText(row.label, 10, y + 17);
  row.images.forEach((im, i) =>
    ctx.putImageData(
      new ImageData(im.data, 480, im.height),
      10 + i * 492,
      y + 24,
      0,
      0,
      480,
      row.cut,
    ),
  );
  y += row.cut + 34;
}
fs.writeFileSync(root + "compare.png", sheet.toBuffer("image/png"));
fs.writeFileSync(root + "results.json", JSON.stringify(result, null, 2));
