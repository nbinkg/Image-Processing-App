// Read validated local CAP134 PNGs only. Keep native A as the input to both
// Layer Mix renders. Full stacks always start from the original, clean source.
import fs from "node:fs";
import assert from "node:assert/strict";
import { createCanvas, ImageData } from "@napi-rs/canvas";
import { graph } from "../../app/src/graph.js";
import { render } from "../../app/src/render.js";
import { resolveFactory } from "../../app/src/recipes.js";
import { assertReceipt } from "./series.js";
import { sha, png } from "./paper.js";
import "./preload.js";

const root = ".private/cap135/",
  rows = [],
  result = [];
const prior = await import("../../.private/cap135/head/app/src/recipes.js");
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

for (const [id, name, slots] of [
  [13, "receipt", { 7: "s3a9ff7c68b9e" }],
  [12, "receipt scans", { 11: "s189308326316" }],
  [122, "bronze vessel", { 15: "s2501b1f700aa", 13: "s6d2b20465e78" }],
  [127, "tracing paper", { 3: "s7c7e6b51c85d", 1: "s3bdfc5d0d269" }],
]) {
  const { dir, check } = await import("./pink131.js?batch=pair135-" + id);
  const { cases } = JSON.parse(fs.readFileSync(dir + "/manifest.json"));
  const ref = "preset:" + name;
  for (const row of cases) {
    const { height: h } = row.input,
      cut = h === 640 ? 500 : 216,
      i = row.target.ids[0];
    assert.deepEqual(row.target.ids, [+i]);
    const slot = slots[i],
      find = (n) => n.layers.find((l) => l.slot === slot);
    const old = find(prior.resolveFactory(ref).node),
      fresh = find(resolveFactory(ref).node),
      p = fresh.params;
    const panel = row.readback.panels[i],
      asset = row.readback.assets[i];
    assert.equal(p.Scan, "stock:sha256:" + asset.sha);
    assert.deepEqual(panel.numbers, [
      100,
      p.Mix,
      p.Zoom,
      p.Rotation,
      0.05,
      0.1,
      1,
      0,
      0,
    ]);
    assert.equal(panel.controls[0].text, "Blend\n" + fresh.blend);
    assert.equal(panel.controls[4].text, "Blend mode\n" + p.InternalBlend);
    assert.deepEqual(panel.radio, [p.Fit === "Fill" ? "0" : "1"]);
    assert.deepEqual(panel.toggles, [false, false]);
    assert.deepEqual(panel.points.flat(), [
      "0%",
      "100%",
      "100%",
      "0%",
      "0%",
      "100%",
      ...(p.Shoulder
        ? ["9.82%", "0%", "54.46%", "0%"]
        : ["100%", "100%", "0%", "100%"]),
      "100%",
      "100%",
    ]);
    const srcBytes = fs.readFileSync(dir + "/" + row.input.file);
    assert.equal(sha(srcBytes), row.input.sha256);
    const source = png(srcBytes, 480, h);
    const bytes = fs.readFileSync(dir + "/" + row.output.file);
    assert.equal(row.status, "COMPLETE");
    assertReceipt(row, bytes, check);
    assert.deepEqual(row.output.excludedXYXY, [0, cut, 480, h]);
    assert.equal(sha(bytes), row.output.sha256);
    const expected = png(bytes, 480, h);
    assert.equal(sha(expected.data), row.output.rgba);
    const run = (n) => render(source, graph([n]));
    const before = run(old),
      after = run(fresh);
    const item = {
      tag: row.id,
      src: dir + "/" + row.input.file,
      asset,
      old,
      fresh,
      input: sha(source.data),
      native: sha(expected.data),
      cut,
      before: metric(before, expected, cut),
      after: metric(after, expected, cut),
    };
    console.log(
      row.id,
      item.before.mae,
      item.after.mae,
      item.after.max,
      item.after.over5,
    );
    if (
      !result.some(
        (e) =>
          e.native === item.native &&
          e.after.rgba === item.after.rgba &&
          e.before.rgba === item.before.rgba,
      )
    )
      rows.push({ label: row.id, cut, images: [expected, before, after] });
    else
      rows.find((r) => sha(r.images[0].data) === item.native).label +=
        "   /   " + row.id;
    result.push(item);
  }
}
assert.equal(new Set(result.map((r) => r.tag)).size, 12);
const sheet = createCanvas(1480, 42 + rows.reduce((s, r) => s + r.cut + 34, 0)),
  ctx = sheet.getContext("2d");
ctx.fillStyle = "#19191c";
ctx.fillRect(0, 0, sheet.width, sheet.height);
ctx.fillStyle = "white";
ctx.font = "16px sans-serif";
["Effect.app", "CAP134", "CAP135"].forEach((t, i) =>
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
