// Offline replay on the original receipts. Never obtain references from the app under test.
import fs from "node:fs";
import { createCanvas } from "@napi-rs/canvas";
import assert from "node:assert/strict";
import { encode, decode } from "fast-png";
import { sha } from "../../scripts/capture/paper.js";
import { values, printParams, stock } from "../../scripts/capture/print120.js";
import { screenReference } from "../../scripts/capture/measure137.js";
import { graph, layer, operatorFlags } from "../../app/src/graph.js";
import { render } from "../../app/src/render.js";
import { spotNames, spotInks } from "../../app/src/spec.js";
import { ditherSettings } from "../../app/src/dither.js";
import { paletteHex, resolvePalette } from "../../app/src/draw.js";
import { catalog } from "../../app/src/recipes.js";
import "../../scripts/capture/preload.js";
const group183 = process.argv.includes("--group183");
const path = group183 ? "cap183" : "cap182";
const prior = name => import("../../.private/" + path + "/app/src/" + name + ".js");
const { catalog: old } = await prior("recipes");
const { layer: originalLayer } = await prior("graph");
const { render: priorRender } = await prior("render");
const t0 = performance.now(),
  root = ".private/" + path + "/",
  rows = [];
const json = (file) => JSON.parse(fs.readFileSync(file));
const panel124 = json("qa/v101/panels124.json");
function receipt(batch, id) {
  const dir = ".private/capture/" + batch + "/",
    m = json(dir + "manifest.json"),
    r = id ? m.cases.find((x) => x.id === id) : m.cases[0];
  assert.equal(r.status, "COMPLETE");
  const load = (f) => {
    const raw = fs.readFileSync(dir + f.file);
    assert.equal(sha(raw), f.sha256);
    const im = decode(raw);
    if (f.rgba) assert.equal(sha(im.data), f.rgba);
    assert.equal(im.channels, 4);
    return im;
  };
  const src = load(r.input),
    im = load(r.output),
    cut = r.size.excludedXYXY[1];
  assert.deepEqual([src.width, src.height], [im.width, im.height]);
  assert.deepEqual(r.size.excludedXYXY, [0, cut, im.width, im.height]);
  const panel = r.readback.panels?.[0];
  if (panel) {
    assert.deepEqual(r.target.ids, [0]);
    assert.equal(panel.controls[0].text, "Blend\nNormal");
    assert.equal(panel.numbers[0], 100);
    assert.equal(r.readback.layerState[0].masks, 0);
  }
  return { src, im, cut, r, panel };
}
function compare(tag, { src, im, r, cut }, a, b, extra = {}) {
  let { width: w, height: h } = src;
  const run = (l) => render(src, graph([l])).data;
  const images = [im.data, group183 ? priorRender(src, graph([a])).data : run(a), run(b)];
  const metric = (d) => {
    let total = 0,
      blocks = 0,
      max = 0,
      count = 0;
    for (let y = 0; y < cut; y += 8)
      for (let x = 0; x < w; x += 8)
        for (let c = 0; c < 3; c++) {
          let sum = 0;
          for (let v = y; v < Math.min(y + 8, cut); v++)
            for (let u = x; u < Math.min(w, x + 8); u++) {
              const i = (v * w + u) * 4 + c,
                e = d[i] - im.data[i];
              assert.equal(d[i - c + 3], im.data[i - c + 3]);
              total += Math.abs(e);
              max = Math.max(max, Math.abs(e));
              sum += e;
              count += Math.abs(e) > 20;
            }
          blocks += Math.abs(sum);
        }
    return {
      mae: +(total / (w * cut * 3)).toFixed(5),
      block8: +(blocks / (w * cut * 3)).toFixed(5),
      max,
      channelsOver20: count,
      rgba: sha(d),
    };
  };
  const row = {
    tag,
    input: sha(src.data),
    native: r.output.sha256,
    roi: [0, 0, w, cut],
    height: h,
    params: b.params,
    revision: b.operatorVersion,
    old: metric(images[1]),
    current: metric(images[2]),
    ...extra,
  };
  rows.push(row);
  const data = new Uint8Array(3 * w * cut * 4);
  images.forEach((d, i) => {
    for (let y = 0; y < cut; y++)
      data.set(d.subarray(y * w * 4, (y + 1) * w * 4), 4 * w * (3 * y + i));
  });
  fs.writeFileSync(
    root + tag + ".png",
    encode({ width: w * 3, height: cut, data }),
  );
  console.log(
    tag,
    row.old.mae,
    row.current.mae,
    row.current.max,
    row.old.block8,
    row.current.block8,
  );
}
for (const tag of ["full", "blind", "photo", "photo12", ...(group183 ? ["independent","second"] : [])]) {
  const s = receipt((["independent","second"].includes(tag) ? "dither183-" : "dither182-") + tag),
    t = s.r.target;
  const p = ditherSettings(
    {
      Palette: t.palette,
      Scale: t.step,
      Strength: t.strength,
      Colors: t.colors,
      Gamma: t.gamma,
    },
    t,
  );
  const node = layer(30, p),
    native = s.r.readback.controls[4].inputs
      .slice(0, t.colors)
      .map((x) => x.value);
  const palette = (l) =>
    paletteHex(
      p,
      resolvePalette(
        { ...l.params, ...operatorFlags(l) },
        s.src.data,
        s.src.width,
        s.src.height,
      ).palette,
    );
  const prior = group183 ? originalLayer(30,p) : layer(30, p, { operatorVersion: 6 });
  compare("count-" + tag, s, prior, node, {
    nativePalette: native,
    oldPalette: palette(prior),
    palette: palette(node),
  });
}
if (!group183) {
for (const prefix of ["plates182-", "proof182-"])
  for (let i = 0; i < (prefix.startsWith("plates") ? 8 : 2); i++) {
    const s = receipt(prefix + i),
      v = values(s.panel),
      q = structuredClone(v);
    const inks = {},
      prev = {};
    for (let j = 0; j < 4; j++) {
      let k = j * 9 + 6,
        n = q[k],
        key = "Ink" + "ABCD"[j];
      assert.equal(s.panel.controls[k + 2].text.split("\n")[1], spotNames[n]);
      q[k] = 0;
      inks[key] = spotInks[n];
      const l = old
        .flatMap((r) => r.node.layers)
        .find(
          (l) =>
            l.id === 58 && panel124[l.slot].inkNames.includes(spotNames[n]),
        );
      if (l)
        prev[key] =
          l.params[
            "Ink" + "ABCD"[panel124[l.slot].inkNames.indexOf(spotNames[n])]
          ];
      else if (stock[n]) prev[key] = stock[n];
    }
    const p = printParams({ id: 58, mode: true, values: q });
    compare(
      prefix + i,
      s,
      layer(58, { ...p, ...prev }),
      layer(58, { ...p, ...inks }),
      { priorKnown: Object.keys(prev) },
    );
  }
const pre = receipt("stock167-full-15", "15-prefix1-photo"),
  post = receipt("stock167-full-15", "15-prefix2-photo");
assert.equal(pre.r.input.sha256, post.r.input.sha256);
assert.deepEqual(pre.r.target.ids, [10]);
assert.deepEqual(post.r.target.ids, [10, 9]);
const riso = (cat) =>
  cat
    .find((e) => e.ref === "preset:riso print")
    .node.layers.find((l) => l.id === 58);
compare(
  "riso-print",
  { ...post, src: pre.im, cut: 400 },
  riso(old),
  riso(catalog),
);
}
for (const tag of group183 ? [
  "182-edge","183-edge","183-edge2","183-edge3","183-edge4","183-edge5","183-edgePhoto","181-gridPhoto"
] : [
  "181-luma",
  "182-light",
  "182-sat",
  "182-transform",
  "182-satPhoto",
  "182-transformPhoto",
  "181-grid",
  "181-gridPhoto",
  "181-random",
  "182-blend",
  "182-wide",
]) {
  const s = receipt("group" + tag),
    a = s.panel,
    n = a.numbers;
  const params = {
    Density: n[1],
    UVx: n[13],
    UVy: n[14],
    StretchX: 2 ** n[15],
    StretchY: 2 ** -n[16],
    Rotate: n[17],
    Variation: n[18],
    Stroke: n[22],
    MarkerSize: n[24],
  };
  const oldNode = originalLayer(
    35,
    { ...params, TransformSource: n[19] ? "Random" : "Luminance" },
    { operatorVersion: 2 },
  );
  const node = layer(35, {
    ...params,
    TransformSource: a.controls[21].text.split("\n")[1],
    TileNoise: n[19],
    TileNoiseSize: n[20],
  });
  if (group183 && tag.includes("edge")) assert.equal(node.params.TransformSource, "Edges");
  // Edges was not selectable. Use the prior Lightness default at the same settings.
  compare("grid" + tag, s, group183 ? originalLayer(35, { ...node.params,
    TransformSource: tag.includes("edge") ? "Lightness" : node.params.TransformSource }) : oldNode, node);
}
if (group183) {
  for (const tag of ["clean","rough","line"]) {
    const s = receipt("screen183-" + tag);
    const p = printParams({id:60,mode:true,dimensions:[s.src.width,s.src.height],values:values(s.panel)});
    compare("probe"+tag, s, originalLayer(60,p), layer(60,p));
  }
  for (const slot of [52,56]) {
    const s = await screenReference(slot,"slot138-");
    compare("clean"+slot, s, originalLayer(60,s.p), layer(60,s.p));
  }
}
for (const tag of [
  "K",
  "kBlue",
  "shape5",
  "angle",
  "lineAngle",
  "cap137",
  "seed137",
  "rough",
  "portraitK",
  "landK",
  52,
  56,
  "photo",
  "marks",
]) {
  const s = ["photo", "marks"].includes(tag)
    ? receipt("screen182-" + tag)
    : await screenReference(tag);
  const p =
    s.p ??
    printParams({
      id: 60,
      mode: true,
      dimensions: [s.src.width, s.src.height],
      values: values(s.panel),
    });
  if (tag === 52 || tag === 56) {
    const node = catalog
      .find((e) => e.ref === "preset:" + s.r.readback.layerState[0].name)
      .node.layers.find((l) => l.id === 60);
    for (const [key, value] of Object.entries(p))
      assert.equal(node.params[key], value, key);
  }
  compare(
    "screen" + tag,
    s,
    group183 ? originalLayer(60,p) : layer(60, p, { operatorVersion: undefined }),
    layer(60, p),
  );
}
fs.writeFileSync(
  root + "review.json",
  JSON.stringify({ rows, ms: performance.now() - t0 }, null, 2),
);

// Copy original pixels 1:1. Text and gutters live outside the measured crops.
function sheet() {
  const rows = group183 ? [
    ["screen56","Cotton · Round 200 / 45°"],
    ["screenphoto","Line · 117 / 0°"],
    ["screen52","Line · tone chart"],
    ["grid182-edge","Grid Split · Edges / prior control Lightness"],
    ["grid183-edgePhoto","Grid Split · Edges / prior control Lightness"],
    ["grid181-gridPhoto","Grid Split · default noise phase"],
    ["count-blind","Adaptive 8 · portrait 432 × 576"],
    ["count-second","Adaptive 8 · independent photo 480 × 640"],
  ] : [
    [
      "screenphoto",
      "Halftone   /   Line 117    ·    K only, 0°, roughness 0.43",
    ],
    [
      "screen56",
      "Halftone   /   Cotton photo    ·    Round 200, 45°, roughness 0.60",
    ],
    ["screen52", "Halftone   /   Line 117    ·    tone chart"],
    [
      "riso-print",
      "Risograph   /   Riso Print    ·    native input immediately before ink",
    ],
    ["proof182-1", "Risograph   /   dry plates    ·    photo B"],
    [
      "count-blind",
      "Dither   /   Adaptive 8    ·    portrait 432 × 576, split still differs",
    ],
    ["count-photo", "Dither   /   Adaptive 8    ·    photo 480 × 640"],
    ["grid182-satPhoto", "Grid Split   /   Saturation    ·    noise off"],
    ["grid182-transformPhoto", "Grid Split   /   Lightness    ·    noise off"],
    [
      "grid181-gridPhoto",
      "Grid Split   /   default    ·    noise phase differs",
    ],
  ];
  const w = 252,
    h = 124,
    gap = 8,
    W = 3 * w + 4 * gap,
    H = 42 + (h + 32) * rows.length;
  const cvs = createCanvas(W, H),
    c = cvs.getContext("2d");
  c.fillStyle = "#191a1f";
  c.fillRect(0, 0, W, H);
  c.fillStyle = "#f0f0f4";
  c.font = "bold 15px Helvetica";
  ["Effect.app", group183 ? "Raster CAP182" : "Raster CAP181", group183 ? "Raster CAP183" : "Raster CAP182"].forEach((name, i) =>
    c.fillText(name, gap + i * (w + gap), 26),
  );
  c.font = "13px Helvetica";
  rows.forEach(([, label], i) => c.fillText(label, gap, 59 + i * (h + 32)));
  const data = new Uint8Array(c.getImageData(0, 0, W, H).data);
  for (const [i, [name]] of rows.entries()) {
    const src = decode(fs.readFileSync(root + name + ".png")),
      width = src.width / 3;
    const x = Math.floor((width - w) / 2),
      y = Math.floor((src.height - h) / 2);
    for (let j = 0; j < 3; j++)
      for (let line = 0; line < h; line++) {
        const k = 4 * ((line + y) * src.width + x + width * j),
          a = 4 * ((line + 66 + i * (h + 32)) * W + gap + j * (w + gap));
        data.set(src.data.subarray(k, k + w * 4), a);
      }
  }
  fs.writeFileSync(root + "proof.png", encode({ width: W, height: H, data }));
}
sheet();
