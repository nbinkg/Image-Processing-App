// Read validated local CAP134 PNGs only. Keep native A as the input to both
// Layer Mix renders. Full stacks always start from the original, clean source.
import fs from "node:fs";
import assert from "node:assert/strict";
import { createCanvas, ImageData } from "@napi-rs/canvas";
import { graph } from "../../app/src/graph.js";
import { render } from "../../app/src/render.js";
import { resolveFactory } from "../../app/src/recipes.js";
import { crumpledScan } from "../../app/src/mixStock.js";
import { dir, check } from "./pink131.js?batch=crumpled134";
import { assertReceipt } from "./series.js";
import { sha, png } from "./paper.js";
import "./preload.js";

const root = ".private/cap134/",
  read = (name) => JSON.parse(fs.readFileSync(dir + "/" + name + ".json"));
const ref = "preset:crumpled paper",
  m = read("pink"),
  { cases } = read("manifest");
const old = (
  await import("../../.private/cap134/head/app/src/recipes.js")
).resolveFactory(ref).node;
const fresh = resolveFactory(ref).node;
const result = { asset: m.assets[1], old, fresh, metrics: [] },
  rows = [];
assert.deepEqual(m.assets[1], m.assets[2]);
assert.equal("stock:sha256:" + m.assets[1].sha, crumpledScan);
assert.deepEqual(m.panels[2].numbers, [100, 1, 3.8, 0.22, 0, 0]);
assert.deepEqual(m.panels[2].points, [
  ["0%", "25%"],
  ["100%", "100%"],
]);
assert.deepEqual(m.panels[2].radio, ["0", "0"]);
assert.deepEqual(m.panels[1].numbers, [100, 1, 1, 0, 0.05, 0.1, 1, 0, 0]);
assert.deepEqual(m.panels[1].radio, ["0"]);
assert.equal(m.panels[1].controls[4].text, "Blend mode\nOverlay");
assert.deepEqual(m.panels[1].toggles, [false, false]);
for (const i of [1, 2])
  assert.equal(m.panels[i].controls[0].text, "Blend\nNormal");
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
for (const tag of ["chart", "photo"]) {
  const [a, b] = ["A", "B"].map((k) => cases.find((c) => c.id === tag + k));
  assert.deepEqual(a.input, b.input);
  assert.deepEqual(a.target.ids, [2]);
  assert.deepEqual(b.target.ids, [2, 1]);
  const { height: h } = a.input;
  const cut = tag === "photo" ? 500 : 216;
  const srcBytes = fs.readFileSync(dir + "/" + a.input.file);
  assert.equal(sha(srcBytes), a.input.sha256);
  const source = png(srcBytes, 480, h);
  const [A, B] = [a, b].map((row) => {
    const bytes = fs.readFileSync(dir + "/" + row.output.file);
    assert.equal(row.status, "COMPLETE");
    assertReceipt(row, bytes, check);
    assert.deepEqual(row.readback.assets, m.assets);
    assert.deepEqual(row.output.excludedXYXY, [0, cut, 480, h]);
    assert.equal(sha(bytes), row.output.sha256);
    const im = png(bytes, 480, h);
    assert.equal(sha(im.data), row.output.rgba);
    return im;
  });
  for (const [key, input, expected, index] of [
    ["44", source, A, 0],
    ["75", A, B, 1],
    ["full", source, B, null],
  ]) {
    const run = (n) =>
      render(input, graph([index === null ? n : n.layers[index]]));
    const before = run(old),
      after = run(fresh);
    const item = {
      tag,
      key,
      input: sha(input.data),
      native: sha(expected.data),
      cut,
      before: metric(before, expected, cut),
      after: metric(after, expected, cut),
    };
    console.log(
      tag,
      key,
      item.before.mae,
      item.after.mae,
      item.after.max,
      item.after.over5,
    );
    result.metrics.push(item);
    rows.push({
      label: tag + "   " + key,
      cut,
      images: [expected, before, after],
    });
  }
}
const sheet = createCanvas(1480, 42 + rows.reduce((s, r) => s + r.cut + 34, 0)),
  ctx = sheet.getContext("2d");
ctx.fillStyle = "#19191c";
ctx.fillRect(0, 0, sheet.width, sheet.height);
ctx.fillStyle = "white";
ctx.font = "16px sans-serif";
["Effect.app", "CAP133", "CAP134"].forEach((t, i) =>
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
