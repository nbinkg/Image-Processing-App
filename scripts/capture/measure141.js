// Offline replay. Read the native receipts and the QA-only freeze without
// importing the live capture driver or touching the Chrome profile.
import fs from "node:fs";
import assert from "node:assert/strict";
import { encode } from "fast-png";
import { sha, png } from "./paper.js";
import { assertReceipt } from "./series.js";
import { build, chart, edgeChart, settings, colors } from "./contract141.js";
import { graph, layer, operatorFlags } from "../../app/src/graph.js";
import { render } from "../../app/src/render.js";
import { catalog } from "../../app/src/recipes.js";
const base = ".private/cap141/",
  json = (f) => JSON.parse(fs.readFileSync(f));
const ledger = json("qa/v101/ledger141.json"),
  { freeze } = ledger;
for (const [file, hash] of Object.entries(freeze.files))
  assert.equal(sha(fs.readFileSync(file)), hash);
const rows = [],
  results = [];
const numbers = (s) =>
  s.controls.flatMap((c) =>
    c.inputs.filter((i) => i.type === "number").map((i) => +i.value),
  );
function median(img, i) {
  const x = Math.floor((((i % 7) + 0.5) * 480) / 7),
    y = Math.floor(i / 7) * 80 + 40;
  return [0, 1, 2].map((c) => {
    const vals = [];
    for (let j = y - 24; j <= y + 24; j++)
      for (let k = x - 24; k <= x + 24; k++)
        vals.push(img.data[4 * (j * 480 + k) + c]);
    return vals.sort((a, b) => a - b)[1200];
  });
}
function metric(native, img, cut) {
  const end = cut * 480 * 4;
  let sum = 0,
    max = 0,
    changed = 0;
  for (let i = 0; i < end; i++) {
    const d = Math.abs(native.data[i] - img.data[i]);
    if (i % 4 === 3) {
      assert.equal(d, 0);
      continue;
    }
    sum += d;
    max = Math.max(max, d);
    if (d) changed++;
  }
  return {
    mae: sum / (cut * 480 * 3),
    max,
    changed,
    rgba: sha(img.data),
    roi: sha(img.data.subarray(0, end)),
  };
}
for (const tag of ["A", "AB", "edge", "photo"]) {
  const { dir, check } = await import("./pink131.js?batch=gate141-" + tag);
  const [r] = json(dir + "/manifest.json").cases;
  const file = (o) => {
    const bytes = fs.readFileSync(dir + "/" + o.file);
    assert.equal(sha(bytes), o.sha256);
    return bytes;
  };
  const s = r.readback,
    output = file(r.output),
    input = file(r.input),
    photo = tag === "photo",
    matrix = tag.startsWith("A");
  const h = photo ? 640 : 320,
    cut = photo ? 500 : 216;
  assertReceipt(r, output, check);
  assert.equal(r.status, "COMPLETE");
  assert.equal(r.output.sha256, ledger.native[tag]);
  assert.equal(r.input.crop, "full");
  assert.deepEqual(r.size, {
    width: 480,
    height: h,
    excludedXYXY: [0, cut, 480, h],
  });
  assert.equal(s.maskCount, 0);
  const src = png(input, 480, h),
    native = png(output, 480, h);
  assert.equal(sha(native.data), r.output.rgba);
  let graphs, profiles, medians;
  if (matrix) {
    assert.equal(sha(input), sha(chart()));
    assert.equal(s.layerState.length, tag.length);
    assert.deepEqual(r.target.ids, tag === "A" ? [0] : [1, 0]);
    for (const [j, c] of [...tag].reverse().entries()) {
      assert.equal(s.layerState[j].eye, "Hide layer");
      assert.equal(s.layerState[j].name, "color matrix");
      assert.equal(s.panels[j].controls[0].text, "Blend\nNormal");
      assert.deepEqual(numbers(s.panels[j]), settings[c]);
    }
    graphs = [build(tag)];
  } else {
    const ring = photo ? 0 : 1;
    if (photo)
      assert.ok(Date.parse(freeze.at) < Date.parse(r.attempts[0].started));
    else assert.equal(sha(input), sha(edgeChart()));
    assert.deepEqual(r.target.ids, [0, 12]);
    assert.equal(s.layerState[0].name, "kitsch");
    assert.equal(s.layerState[0].eye, "Hide group");
    assert.equal(s.layerState[12].name, "blur/sharp");
    assert.ok(
      s.layerState
        .slice(1)
        .every((l, i) => (l.eye === "Hide layer") === (i === 11)),
    );
    assert.deepEqual(
      s.panels[12].controls.map((c) => c.text),
      ["Blend\nNormal", "Opacity", "blurriness", "threshold", "ringing"],
    );
    assert.deepEqual(numbers(s.panels[12]), [100, 1, 1, ring]);
    const old = structuredClone(
      catalog
        .find((r) => r.ref === "preset:kitsch")
        .node.layers.find((l) => l.slot === "sba9c626bdf65"),
    );
    assert.ok(
      !old.archived &&
        old.enabled &&
        old.opacity === 1 &&
        old.blend === "Normal" &&
        !old.masks.length,
    );
    assert.deepEqual(old.params, {
      Radius: 2,
      Strength: -1,
      Threshold: 1,
      Ringing: 1,
    });
    delete old.operatorVersion;
    old.params.Ringing = ring;
    const trial = { ...old, operatorVersion: 2 };
    assert.deepEqual(operatorFlags(trial), freeze.flags);
    graphs = [graph([old]), graph([trial])];
  }
  const rendered = graphs.map((g) => render(src, g)),
    metrics = rendered.map((img) => metric(native, img, cut));
  if (matrix) {
    medians = colors.map((v, i) => ({
      input: v,
      native: median(native, i),
      raster: median(rendered[0], i),
    }));
    assert.equal(metrics[0].changed, 0);
    rows.push([src, native, rendered[0], cut]);
  } else {
    const swap = structuredClone(graphs[1]);
    swap.layers[0].params.Ringing = 1 - swap.layers[0].params.Ringing;
    assert.equal(sha(render(src, swap).data), metrics[1].rgba);
    if (!photo) {
      assert.equal(metrics[1].rgba, freeze.edge);
      profiles = [native, ...rendered].map((im) => {
        const line = (x, y) =>
          Array.from(
            { length: 27 },
            (_, i) => im.data[4 * (480 * y + x - 13 + i)],
          );
        return {
          step: line(240, 40),
          light: line(120, 120),
          dark: line(360, 120),
          lineEnd: line(120, 80),
        };
      });
    }
    rows.push([native, ...rendered, cut]);
  }
  results.push({
    tag,
    input: r.input.sha256,
    native: r.output.sha256,
    nativeRGBA: r.output.rgba,
    state: r.expectedState,
    frame: s.frame,
    seed: s.seed,
    path: dir + "/" + r.input.file,
    cut,
    graphs,
    metrics,
    profiles,
    medians,
  });
  console.log(
    tag,
    metrics.map((m) => [m.mae, m.max, m.changed]),
  );
}
const width = 1440,
  height = rows.reduce((s, row) => s + row[3] + 4, 0) - 4,
  data = new Uint8Array(width * height * 4).fill(255);
let offset = 0;
for (const [l, m, r, cut] of rows) {
  for (const [j, img] of [l, m, r].entries())
    for (let y = 0; y < cut; y++)
      data.set(
        img.data.subarray(1920 * y, 1920 * (y + 1)),
        4 * ((offset + y) * width + 480 * j),
      );
  offset += cut + 4;
}
fs.writeFileSync(base + "compare.png", encode({ data, width, height }));
fs.writeFileSync(base + "results.json", JSON.stringify(results, null, 2));
