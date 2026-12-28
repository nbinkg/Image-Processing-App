// No network. Historical PNGs and QA outputs remain local.
import fs from "node:fs";
import assert from "node:assert/strict";
import { createCanvas, ImageData } from "@napi-rs/canvas";
import { sha, digest } from "../scripts/capture/paper.js";
import { assertReceipt } from "../scripts/capture/series.js";
import { graph, unpack, pack } from "../app/src/graph.js";
import { catalog } from "../app/src/recipes.js";
import { render } from "../app/src/render.js";
import { decodeStock, hashes } from "../scripts/capture/stock121.js";
import { decodeMix } from "../scripts/capture/mixStock.js";
import { mixFiles } from "../app/src/mixStock.js";
import {
  read,
  file,
  graphFor,
  states,
  resize,
  score,
  hat,
  sky,
} from "./echo/fixtures.js";
import "../scripts/capture/preload.js";

const start = performance.now(),
  dir = process.argv.includes("--cap163")
    ? ".private/cap163/"
    : ".private/cap162/",
  get = (f) => fs.readFileSync(f),
  json = (f) => JSON.parse(get(f));
const group = (name) =>
  structuredClone(catalog.find((p) => p.ref === "preset:" + name).node);
const out = { echo: [], dither: [], protected: [], stocks: {}, first: {} };
const compare = (a, b, cut = a.height) => {
  assert.deepEqual([a.width, a.height], [b.width, b.height]);
  let changes = 0,
    max = 0,
    abs = 0,
    alpha = 0;
  const n = cut * a.width;
  for (let i = 0; i < n * 4; i += 4) {
    let changed = false;
    for (let k = i; k < i + 3; k++) {
      const diff = Math.abs(a.data[k] - b.data[k]);
      max = Math.max(max, diff);
      abs += diff;
      changed ||= diff !== 0;
    }
    alpha += a.data[i + 3] !== b.data[i + 3];
    changes += changed;
  }
  return { n, changes, max, alpha, mae: abs / (3 * n) };
};
function sheet(name, imgs, labels, cut) {
  const { width: w } = imgs[0],
    c = createCanvas(w * imgs.length, cut + 25),
    ctx = c.getContext("2d");
  ctx.fillStyle = "#222";
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.fillStyle = "white";
  ctx.font = "13px sans-serif";
  imgs.forEach((a, i) => {
    ctx.fillText(labels[i], i * w + 8, 18);
    ctx.putImageData(
      new ImageData(new Uint8ClampedArray(a.data), w, a.height),
      i * w,
      25,
    );
  });
  fs.writeFileSync(dir + name + ".png", c.toBuffer("image/png"));
}
const v10 = await import("../.private/v101/old/app/src/recipes.js");
const old = await import("../.private/v101/old/app/src/render.js");
const g10 = await import("../.private/v101/old/app/src/graph.js");
const portrait = read("samples/portrait7.png"),
  factory = json("qa/v101/runs/ci-cap161/factory.json");
assert.equal(sha(get("samples/portrait7.png")), factory.input);
const checks = factory.checks.filter((c) => c.id.startsWith("preset:"));
assert.equal(checks.length, 143);
assert.equal(checks.filter((c) => c.current.changed).length, 117);
for (const name of ["echo", "gameboy camera"]) {
  const ref = "preset:" + name,
    prior = v10.recipes.find((r) => r.ref === ref).node,
    current = group(name);
  const row = checks.find((c) => c.id === ref);
  const prefixes = current.layers.map((l, i) => {
    const g = g10.graph([{ ...prior, layers: prior.layers.slice(0, i + 1) }]),
      f = graph([{ ...current, layers: current.layers.slice(0, i + 1) }]);
    const saved = unpack(g10.pack(g, { name: "portrait7.png" })).g;
    const a = old.render(portrait, g),
      b = render(portrait, f),
      c = render(portrait, saved);
    return {
      id: l.id,
      prior: digest(g),
      fresh: digest(f),
      priorRGBA: sha(a.data),
      freshRGBA: sha(b.data),
      savedRGBA: sha(c.data),
      ...compare(a, b),
    };
  });
  const last = prefixes.at(-1);
  assert.deepEqual(
    [last.priorRGBA, last.freshRGBA, last.changes],
    [row.prior.sha, row.current.sha, row.current.changed],
  );
  out.first[name] = prefixes;
  console.log(
    name,
    prefixes.map((p) => [p.id, p.changes, p.priorRGBA === p.savedRGBA]),
  );
}
const original = json(".private/echo105/after.json"),
  records = json(".private/cap123/results.json").rows,
  src = read(file(0));
assert.equal(sha(get(file(0))), original.files[0]);
out.source = {
  input: original.files[0],
  decoded: sha(src.data),
  size: [src.width, src.height],
  archive: sha(get(".private/echo105/after.json")),
  replay: sha(get(".private/cap123/results.json")),
};
for (const n of states) {
  const ref = read(file(n)),
    r = records["echo" + n];
  assert.equal(sha(get(file(n))), original.files[n]);
  assert.deepEqual(
    [sha(src.data), sha(ref.data), r.cut],
    [r.input, r.native, 572],
  );
  const g = graph(n === 12 ? [] : [graphFor(group("echo"), n)]);
  const now = resize(render(src, g), false);
  const variants = r.results.map((c) => {
    const a = resize(render(src, c.graph), false);
    assert.equal(sha(a.data), c.hash);
    return {
      graph: digest(c.graph),
      rgba: c.hash,
      metrics: compare(a, ref, r.cut),
      hat: score(a, ref, hat).mean,
      sky: score(a, ref, sky).luma,
    };
  });
  assert.equal(sha(now.data), variants.at(-1).rgba);
  out.echo.push({
    n,
    scope: n === 5 ? "full" : n === 6 || n === 7 ? "prefix" : "diagnostic",
    sourceFile: original.files[n],
    rgba: r.native,
    graph: digest(g),
    variants,
  });
  console.log(
    n,
    variants.map((c) => c.metrics.mae.toFixed(3)),
  );
  if (n === 5 || n === 7) {
    const oldImage = resize(render(src, r.results[0].graph), false);
    sheet(
      "echo" + n,
      [ref, oldImage, now],
      [
        "Effect.app #" + n,
        "Historical " + (n === 5 ? "Noise2 Paper2" : "Zoom2"),
        "Current " + (n === 5 ? "Noise4 Paper6" : "Zoom2"),
      ],
      572,
    );
  }
}
const receipt = (batch, id) => {
  const folder = ".private/capture/" + batch + "/",
    raw = get(folder + "manifest.json"),
    m = JSON.parse(raw),
    r = m.cases.find((x) => x.id === id);
  const load = (v) => {
    const f = folder + v.file;
    assert.equal(sha(get(f)), v.sha256);
    return read(f);
  };
  const src = load(r.input),
    ref = load(r.output),
    { width: w, height: h } = src,
    cut = r.size.excludedXYXY[1];
  assert.deepEqual(
    [
      r.status,
      r.input.crop,
      r.size.excludedXYXY,
      ref.width,
      ref.height,
      sha(ref.data),
      digest(r.readback),
    ],
    ["COMPLETE", "full", [0, cut, w, h], w, h, r.output.rgba, r.expectedState],
  );
  return {
    r,
    src,
    ref,
    cut,
    bytes: get(folder + r.output.file),
    meta: {
      batch,
      id,
      manifest: sha(raw),
      input: r.input.sha256,
      decoded: sha(src.data),
      output: r.output.sha256,
      rgba: r.output.rgba,
      state: r.expectedState,
      frame: r.readback.frame ?? "UNKNOWN",
      size: [w, h],
      cut,
    },
  };
};
for (const batch of [
  "dither115-screen",
  "dither115-photo",
  "dither117-blind",
]) {
  const { r, src, ref, cut, meta } = receipt(batch, "game");
  const groupNode = group("gameboy camera"),
    l = groupNode.layers[1];
  const controls = r.readback.controls;
  assert.deepEqual(
    controls[4].inputs.slice(0, 4).map((x) => x.value),
    l.params.Swatches,
  );
  assert.deepEqual(
    [1, 2, 5, 6, 7, 8, 9].map((i) => +controls[i].inputs[0].value),
    [100, 5, 4, 1, 2, 0.9, 3],
  );
  assert.deepEqual(
    [
      controls[0].text,
      r.readback.maskCount,
      r.readback.layerState.length,
      l.operatorVersion,
      l.params.Scale,
      l.params.Pattern,
      l.params.Distance,
    ],
    ["Blend\nNormal", 0, 1, 5, 4, "Bayer", "Perceptual"],
  );
  const solo = graph([l]),
    now = render(src, solo);
  const legacy = v10.recipes.find((x) => x.ref === "preset:gameboy camera").node
    .layers[1];
  const before = old.render(src, g10.graph([legacy]));
  const tests = {};
  for (const [name, settings] of Object.entries({
    baseline: {},
    pitch3: { Scale: 3 },
    cross: { Pattern: "Cross grid" },
    rgb: { Distance: "RGB" },
  })) {
    const g = structuredClone(solo);
    Object.assign(g.layers[0].params, settings);
    const a = render(src, g);
    tests[name] = compare(a, ref, cut);
  }
  const cells = new Set();
  for (let i = 0; i < src.width * cut; i++)
    if (ref.data[4 * i] !== now.data[4 * i])
      cells.add(
        Math.floor(i / src.width / 4) * src.width +
          Math.floor((i % src.width) / 4),
      );
  out.dither.push({
    ...meta,
    scope: "solo",
    graph: digest(solo),
    raster: sha(now.data),
    legacy: compare(before, ref, cut),
    cells: cells.size,
    tests,
  });
  console.log(batch, tests.baseline, cells.size);
  sheet(
    batch,
    [ref, before, now],
    ["Effect.app solo", "1.0 Cross grid 3", "Current Bayer 4"],
    cut,
  );
}
for (const [batch, id] of [
  ["faded143", "full"],
  ["pink131", "photoFull"],
  ["pink131", "photoTowel"],
  ["crumpled134", "photoB"],
  ["crumpled134", "chartB"],
  ["smudged161-61", "61-ui1-chart"],
  ["smudged161-61", "61-ui1-photo"],
]) {
  const { r, src, ref, cut, bytes, meta } = receipt(batch, id);
  const { check } = await import(
    "../scripts/capture/pink131.js?batch=" + batch
  );
  assertReceipt(r, bytes, check);
  const node = group(r.readback.layerState[0].name);
  if (batch === "smudged161-61")
    node.layers = node.layers.filter((l) => l.slot === "s9a1bf33b0ea6");
  const g = graph([node]),
    a = render(src, g);
  assert.deepEqual(unpack(pack(g)).g, g);
  out.protected.push({
    ...meta,
    graph: digest(g),
    raster: sha(a.data),
    ...compare(a, ref, cut),
  });
  console.log(batch, id, out.protected.at(-1).mae);
  sheet(batch + id, [ref, a], ["Effect.app " + id, "CAP161"], cut);
}
for (const [f, h] of [
  ...Object.entries(hashes),
  ...Object.keys(mixFiles).map((h) => [h, h]),
]) {
  const { data, width, height } = await (f === h
    ? decodeMix(h)
    : decodeStock(f));
  out.stocks[h] = { width, height, rgba: sha(data) };
}
out.elapsed = performance.now() - start;
fs.writeFileSync(dir + "receipts.json", JSON.stringify(out, null, 2));
