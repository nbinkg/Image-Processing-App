// Scoped local replay only. No browser, downloads or writes to previous waves.
import assert from "node:assert/strict";
import fs from "node:fs";
import { createCanvas, ImageData } from "@napi-rs/canvas";
import { png, sha } from "./paper.js";
import { assertReceipt } from "./series.js";
import { wedge } from "./bloom132.js";
import { graph, layer } from "../../app/src/graph.js";
import { render } from "../../app/src/render.js";
import { resolveFactory } from "../../app/src/recipes.js";
import "./preload.js";

const read = (path) => JSON.parse(fs.readFileSync(path));
const root = ".private/cap133/";
fs.mkdirSync(root, { recursive: true });
const { approval } = read("qa/v101/ledger133.json");
const previous = read(".private/cap132/results.json").summary;
const prior = previous.find((r) => r.tag === "bloom132-mode7").after;
const bloom = (ref) => resolveFactory(ref).node.layers.find((l) => l.id === 24);
const msx = bloom("preset:msx ascii"),
  pink = bloom(approval.ref);
const clip = layer(24, {
  Threshold: 207,
  Intensity: 2.94,
  Knee: 0.4,
  Composite: "Add",
  Boost: 0.22,
});
assert.deepEqual(msx.params, { ...clip.params, ToneIndex: 7 });
const out = [];
const rows = [];
for (const [batch, id, node, top, height] of [
  ["bloom132", "pink", pink, 295, 65],
  ["phase133", "pink", pink, 295, 65],
  ["tone133", "mode0", clip, 0, 0],
  ["bloom132", "mode7", msx, 0, 295],
  ["color133", "mode7", msx, 190, 70],
  ["hold133", "mode7", msx, 0, 500],
  ["pink131", "photoFull", resolveFactory(approval.ref).node, 0, 0],
]) {
  const { check, dir } = await import("./pink131.js?batch=" + batch);
  const row = read(dir + "/manifest.json").cases.find((c) => c.id === id);
  const { input, output } = row;
  const source = fs.readFileSync(dir + "/" + input.file),
    bytes = fs.readFileSync(dir + "/" + output.file);
  assert.equal(sha(source), input.sha256);
  assertReceipt(row, bytes, check);
  const decode = (b) => png(b, input.width, input.height);
  const src = decode(source),
    native = decode(bytes);
  assert.equal(sha(native.data), output.rgba);
  if (id === "photoFull") {
    assert.deepEqual(input, approval.input);
    assert.equal(output.sha256, approval.native);
  } else {
    const line = id === "pink";
    if (batch === "color133")
      assert.equal(
        input.sha256,
        read(".private/capture/field132/pink.json").input.sha256,
      );
    else if (batch === "hold133")
      assert.equal(input.sha256, approval.input.sha256);
    else
      assert.equal(sha(wedge(batch === "phase133" ? 121 : 120)), input.sha256);
    assert.deepEqual(
      row.readback.panels[0].numbers,
      line
        ? [100, 0.19, 1.08, 0.4, 0.85, 0, 0, 0, 0]
        : [100, 0.81, 2.94, 0.4, 0.22, 1, node.params.ToneIndex ?? 0, 0, 0],
    );
    assert.equal(row.readback.panels[0].controls[0].text, "Blend\nNormal");
  }
  const cut = input.height === 480 ? 360 : 500;
  assert.deepEqual(output.excludedXYXY, [0, cut, 480, input.height]);
  const current = render(src, graph([node]));
  const before = id === "mode7" ? render(src, prior.g) : current;
  if (batch === "bloom132" && id === "mode7")
    assert.equal(sha(before.data), prior.rgba);
  if (id === "photoFull") assert.equal(sha(current.data), approval.rgba);
  const score = (im) => {
    let sum = 0,
      peak = 0,
      over5 = 0;
    for (let i = 0; i < 480 * cut * 4; i++) {
      const d = Math.abs(native.data[i] - im.data[i]);
      if (i % 4 === 3) {
        assert.equal(d, 0);
        continue;
      }
      sum += d;
      peak = Math.max(peak, d);
      if (d > 5) over5++;
    }
    return {
      mae: +(sum / (480 * cut * 3)).toFixed(4),
      peak,
      over5,
      rgba: sha(im.data),
    };
  };
  const result = {
    batch,
    id,
    input: input.sha256,
    native: output.sha256,
    cut,
    after: score(current),
  };
  if (id === "mode7") {
    result.before = score(before);
    result.clip = score(render(src, graph([clip])));
  }
  if (id === "pink") {
    const profile = (im) =>
      Array.from({ length: 61 }, (_, x) => {
        let s = 0;
        for (let y = 325; y < 335; y++) s += im.data[(y * 480 + x + 90) * 4];
        return s / 10;
      });
    result.line = [profile(native), profile(current)];
  }
  if (height)
    rows.push({
      batch,
      id,
      top,
      height,
      images: [native, id === "pink" ? null : before, current],
    });
  out.push(result);
  console.log(
    batch,
    id,
    result.before?.mae,
    result.clip?.mae,
    result.after.mae,
    result.after.peak,
    result.after.over5,
  );
}
fs.writeFileSync(root + "results.json", JSON.stringify(out, null, 2));
const c = createCanvas(1480, 46 + rows.reduce((s, r) => s + r.height + 36, 0)),
  ctx = c.getContext("2d");
ctx.fillStyle = "#17171a";
ctx.fillRect(0, 0, c.width, c.height);
ctx.fillStyle = "#fafafa";
ctx.font = "16px sans-serif";
["Effect.app", "CAP132 fallback (tone 7 only)", "CAP133"].forEach((s, k) =>
  ctx.fillText(s, 10 + k * 492, 26),
);
let y = 46;
for (const { batch, id, images, top, height } of rows) {
  ctx.fillText(
    id === "pink"
      ? "Pink Bloom    x = " + (batch === "phase133" ? 121 : 120)
      : "MSX Bloom    " + batch + "    tone 7",
    10,
    y + 19,
  );
  images.forEach((im, k) => {
    if (im)
      ctx.putImageData(
        new ImageData(im.data, 480, im.height),
        10 + k * 492,
        y + 26 - top,
        0,
        top,
        480,
        height,
      );
  });
  y += 36 + height;
}
fs.writeFileSync(root + "compare.png", c.toBuffer("image/png"));
