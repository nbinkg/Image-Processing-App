// Scoped local replay. Solo PNGs and screen previews have different evidence levels.
import fs from "node:fs";
import assert from "node:assert/strict";
import { createCanvas, ImageData } from "@napi-rs/canvas";
import { graph, layer } from "../../app/src/graph.js";
import { render } from "../../app/src/render.js";
import { resolveFactory } from "../../app/src/recipes.js";
import { assertReceipt } from "./series.js";
import { sha, png } from "./paper.js";
import "./preload.js";

const root = ".private/cap142/",
  rows = [],
  result = [];
const prior = await import("../../.private/cap142/head/app/src/recipes.js");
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
    mae: +(sum / (3 * 480 * cut)).toFixed(5),
    max,
    over5,
  };
};

function sheetFor(file, rows, headings = ["Effect.app", "30a633f", "CAP142"]) {
  const sheet = createCanvas(
      1480,
      42 + rows.reduce((s, r) => s + r.cut + 34, 0),
    ),
    ctx = sheet.getContext("2d");
  ctx.fillStyle = "#19191c";
  ctx.fillRect(0, 0, sheet.width, sheet.height);
  ctx.fillStyle = "white";
  ctx.font = "16px sans-serif";
  headings.forEach((t, i) => ctx.fillText(t, 10 + i * 492, 25));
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
  fs.writeFileSync(root + file, sheet.toBuffer("image/png"));
}
const read = (path) => JSON.parse(fs.readFileSync(path));
// Diagnostic only, not a transform of exports. The 481 px CSS screenshots
// split the 1 px input line across two columns even with every effect off.
// Model a half-pixel shift and sRGB -> Display P3 on Raster, then check
// that model against the no-effect control before inspecting prefixes.
function screenProbe(im) {
  const linear = (x) =>
    x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
  const encode = (x) =>
    255 * (x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055);
  const data = im.data.slice();
  for (let i = 0; i < data.length; i += 4) {
    const channel = (j) =>
      linear((im.data[i + j] + im.data[i + j - (i % 1920 ? 4 : 0)]) / 510);
    const r = channel(0),
      g = channel(1),
      b = channel(2);
    data[i] = encode(0.82246 * r + 0.17754 * g);
    data[i + 1] = encode(0.03319 * r + 0.96681 * g);
    data[i + 2] = encode(0.01708 * r + 0.0724 * g + 0.91052 * b);
  }
  return { width: 480, height: im.height, data };
}
const diagnostic = [],
  probes = [];
const full = [],
  prefixes = [];
for (const [id, name, slots] of [
  [11, "faded copy", { 3: "s85490c7f2701", 1: "sc9ddd3d989c0" }],
  [12, "receipt scans", { 10: "s4f5c52f94d06" }],
  [83, "contour lines", { 3: "s97b0f3ed0421" }],
]) {
  const { dir, check } = await import("./pink131.js?batch=mix142-" + id);
  const ref = "preset:" + name,
    previous = prior.resolveFactory(ref).node,
    current = resolveFactory(ref).node;
  const cases = read(dir + "/manifest.json").cases;
  for (const row of cases) {
    const { height: h } = row.input,
      cut = h === 640 ? 500 : 216,
      i = row.target.ids[0],
      slot = slots[i];
    assert.deepEqual(row.target.ids, [+i]);
    const find = (n) => n.layers.find((l) => l.slot === slot);
    const old = find(previous),
      panel = row.readback.panels[i],
      asset = row.readback.assets[i],
      tag = h === 640 ? "photo" : "chart";
    const extra = read(dir + "/" + tag + "-extras" + i + ".json");
    assert.equal(extra.key, "#00c745");
    assert.match(extra.text, /ChannelGray/);
    assert.match(extra.text, /MatteMatteNone/);
    assert.equal(row.readback.layerState[i].name, "layer mix");
    assert.equal(panel.file, asset.url);
    assert.equal(
      sha(fs.readFileSync("app/src/mix/" + asset.sha + ".jpg")),
      asset.sha,
    );
    const fresh =
      id === 11
        ? find(current)
        : layer(75, {
            Source: "Scan",
            Scan: "stock:sha256:" + asset.sha,
            Fit: "Tile",
            InternalBlend: "Screen",
            ...(id === 12
              ? { Zoom: 1.92, Mix: 0.52, High: 0.7009, Shoulder: 0.42855 }
              : {
                  Zoom: 1,
                  Mix: 0.32,
                  UnderLow: 0.0405,
                  UnderShoulder: 0.42595,
                  High: 0.9595,
                  Shoulder: 0.5,
                }),
          });
    const p = fresh.params;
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
    assert.deepEqual(panel.toggles, [false, false]);
    assert.deepEqual(panel.radio, [p.Fit === "Fill" ? "0" : "2"]);
    assert.equal(panel.controls[0].text, "Blend\nNormal");
    assert.equal(panel.controls[4].text, "Blend mode\nScreen");
    assert.deepEqual(panel.points.flat(), [
      "0%",
      "100%",
      "100%",
      "0%",
      ...(id === 12
        ? ["0%", "100%", "100%", "100%", "0%", "100%", "70.09%", "14.29%"]
        : id === 83
          ? ["4.05%", "14.81%", "100%", "100%", "0%", "3.7%", "95.95%", "0%"]
          : i === 3
            ? [
                "29.46%",
                "83.93%",
                "100%",
                "100%",
                "25.89%",
                "8.93%",
                "100%",
                "100%",
              ]
            : ["0%", "100%", "100%", "100%", "0%", "100%", "100%", "100%"]),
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
      slot,
      asset,
      old,
      fresh,
      input: row.input.sha256,
      native: row.output.sha256,
      cut,
      before: metric(before, expected, cut),
      after: metric(after, expected, cut),
      factory: id === 11,
    };
    if (id === 11) {
      assert.ok(item.after.max <= 1);
      if (i === 3) {
        const linked = structuredClone(fresh);
        delete linked.params.UnderShoulder;
        item.linked = metric(run(linked), expected, cut);
      }
    } else {
      const [a, b, c] = read(dir + "/one.json");
      assert.deepEqual(a, c);
      assert.equal(a.preview, row.readback.preview);
      assert.notEqual(a.preview, b.preview);
      assert.equal(a.frame, b.frame);
      assert.deepEqual(
        b.state.numbers,
        a.state.numbers.map((x, j) =>
          j === 1 ? (id === 12 ? 0.32 : 0.52) : x,
        ),
      );
      item.previewMix = [a, b, c].map((x) => [x.state.numbers[1], x.preview]);
      const v6 = run({ ...fresh, operatorVersion: 6 });
      item.v6 = metric(v6, expected, cut);
      probes.push({
        label: row.id + "   chart only",
        images: [expected, after, v6],
        cut,
      });
    }
    console.log(
      row.id,
      item.before.mae,
      item.after.mae,
      item.after.max,
      item.linked?.mae,
      item.v6?.mae,
    );
    result.push(item);
    rows.push({
      label:
        row.id +
        "   " +
        p.Fit +
        "   Zoom " +
        p.Zoom +
        "   Screen " +
        p.Mix +
        (item.factory ? "" : "   probe only"),
      images: [expected, before, after],
      cut,
    });
    if (id !== 11 || i !== 3) continue;
    for (let n = 0; n <= 4; n++) {
      const path = dir + "/" + tag + "-prefix" + n,
        meta = read(path + ".json"),
        bytes = fs.readFileSync(path + ".png");
      assert.equal(meta.input.sha256, row.input.sha256);
      assert.equal(meta.preview, sha(bytes));
      assert.deepEqual(
        meta.state.slice(1).map((l) => l.eye === "Hide layer"),
        [1, 2, 3, 4].map((j) => j > 4 - n),
      );
      const w = bytes.readUInt32BE(16);
      assert.ok(w === 480 || w === 481);
      const display = png(bytes, w, h),
        data = new Uint8ClampedArray(480 * h * 4);
      for (let y = 0; y < h; y++)
        data.set(
          display.data.subarray(4 * y * w, 4 * (y * w + 480)),
          4 * y * 480,
        );
      const preview = { width: 480, height: h, data };
      const prefix = (g) =>
        n ? run({ ...g, layers: g.layers.slice(0, n) }) : source;
      const a = prefix(previous),
        b = prefix(current);
      prefixes.push({
        label:
          tag +
          "   " +
          n +
          "   " +
          ["base", "Gaussian", "+ Tile", "+ Dither", "+ Fill"][n] +
          "   PREVIEW ONLY",
        cut: h,
        images: [preview, a, b],
      });
      assert.equal(w, 481);
      const displayAfter = screenProbe(b);
      diagnostic.push({
        tag,
        n,
        label: prefixes.at(-1).label,
        cut,
        images: [preview, screenProbe(a), displayAfter],
        stats: metric(displayAfter, preview, cut),
      });
      if (n === 4)
        full.push({
          tag,
          src: item.src,
          input: item.input,
          old: previous,
          fresh: current,
          before: sha(a.data),
          after: sha(b.data),
          preview: meta.preview,
        });
    }
  }
}
assert.equal(new Set(result.map((x) => x.tag)).size, 6);
sheetFor("compare.png", rows);
sheetFor("probes.png", probes, ["Effect.app", "v4 probe", "v6 probe"]);
sheetFor(
  "display.png",
  diagnostic.filter((x) => x.n === 4),
  ["Effect.app preview", "30a633f display model", "CAP142 display model"],
);
fs.writeFileSync(
  root + "display.json",
  JSON.stringify(
    diagnostic.map(({ tag, n, stats }) => ({ tag, n, ...stats })),
    null,
    2,
  ),
);
sheetFor(
  "full.png",
  prefixes.filter((_, j) => j % 5 === 4),
);
for (const tag of ["chart", "photo"])
  sheetFor(
    tag + ".png",
    prefixes.filter((r) => r.label.startsWith(tag)),
  );
fs.writeFileSync(
  root + "results.json",
  JSON.stringify({ result, full }, null, 2),
);
