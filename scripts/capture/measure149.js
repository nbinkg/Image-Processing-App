// CAP149 local replay. No network calls. Keep receipt bundles and freeze.json private.
import assert from "node:assert/strict";
import fs from "node:fs";
import { png, sha } from "./paper.js";
import { assertReceipt } from "./series.js";
import { createCanvas, ImageData } from "@napi-rs/canvas";
import { render } from "../../app/src/render.js";
import { resolveFactory } from "../../app/src/recipes.js";
import "./preload.js";
import { graph, validate } from "../../app/src/graph.js";
const start = performance.now();
const path = ".private/cap149/";
async function receipt(batch) {
  const { dir, check } = await import("./pink131.js?batch=" + batch);
  const r = JSON.parse(fs.readFileSync(dir + "/manifest.json")).cases[0];
  const raw = (x) => {
    const b = fs.readFileSync(dir + "/" + x.file);
    assert.equal(sha(b), x.sha256);
    return b;
  };
  assertReceipt(r, raw(r.output), check);
  const {
    width: w,
    height: h,
    excludedXYXY: [, cut],
  } = r.size;
  assert.deepEqual(
    [w, cut, r.input.crop, r.readback.maskCount],
    [480, h === 320 ? 216 : 500, "full", 0],
  );
  const native = png(raw(r.output), w, h).data;
  assert.equal(sha(native), r.output.rgba);
  const src = png(raw(r.input), w, h);
  return { r, src, native, cut };
}
function compare(label, tag, src, native, cut, out, headers) {
  const n = 480 * cut,
    k = n * 4;
  const sheet = createCanvas(480 * (1 + out.length), cut + 36),
    ctx = sheet.getContext("2d");
  ctx.fillStyle = "#16191c";
  ctx.fillRect(0, 0, sheet.width, 36);
  ctx.fillStyle = "white";
  ctx.font = "15px sans-serif";
  function error(d) {
    let sum = 0,
      max = 0,
      pixels = 0,
      gt5 = 0;
    for (let i = 0; i < k; i += 4) {
      let m = 0;
      for (let j = i; j < i + 3; j++) {
        let x = Math.abs(d[j] - native[j]);
        sum += x;
        m = Math.max(m, x);
      }
      assert.equal(d[i + 3], native[i + 3]);
      pixels += m > 0;
      gt5 += m > 5;
      max = Math.max(m, max);
    }
    return {
      mae: sum / (n * 3),
      max,
      pixels,
      gt5,
      roiSHA: sha(d.slice(0, k)),
      fullSHA: sha(d),
    };
  }
  const data = [native, ...out];
  data.forEach((d, i) => {
    ctx.fillText(
      label + "   /   " + ["Effect.app", ...headers][i],
      i * 480 + 10,
      23,
    );
    ctx.putImageData(
      new ImageData(new Uint8ClampedArray(d.subarray(0, k)), 480, cut),
      i * 480,
      36,
    );
  });
  fs.writeFileSync(path + tag + ".png", sheet.toBuffer("image/png"));
  const res = out.map(error);
  console.log(
    tag,
    res.map((x) => [x.mae, x.max, x.gt5]),
  );
  return { native: sha(native.slice(0, k)), res };
}
async function torn() {
  const { r, src, native, cut } = await receipt("gate149-torn");
  assert.deepEqual(r.target.ids, [6]);
  assert.equal(
    r.input.sha256,
    "713106b086675c15a4a5d229d63ff396b52e87348167945ab2e619867f169e4f",
  );
  const l = resolveFactory("preset:torn photo").node.layers.find(
    (l) => l.slot === "s84c0522bba0e",
  );
  const a = r.readback.panels[6];
  assert.deepEqual(a.radio, ["1"]);
  assert.deepEqual(a.numbers.slice(0, 4), [
    100,
    l.params.HueSoftness,
    l.params.LumaSoftness,
    l.params.Amount,
  ]);
  const exact = structuredClone(l.params);
  let ix = 0;
  for (const key of ["HueVsHue", "HueVsSaturation", "HueVsLight"])
    exact[key] = l.params[key].map(() => {
      let [x, y] = a.points[ix++];
      return [parseFloat(x), +(100 - parseFloat(y)).toFixed(2)];
    });
  assert.equal(ix, a.points.length);
  const out = [
    l.params,
    { ...l.params, Model: "OKLab" },
    { ...exact, Model: "OKLab" },
  ].map((params) => render(src, graph([{ ...l, params }])).data);
  const webFile = path + "web-OKLab.png";
  if (fs.existsSync(webFile)) {
    const actual = png(fs.readFileSync(webFile), 480, 320).data;
    const chrome = compare(
      "Torn Photo",
      "chrome",
      src,
      native,
      cut,
      [out[0], actual],
      ["Raster HSV", "Raster OKLab · Chrome"],
    );
    fs.writeFileSync(
      path + "browser-chart.json",
      JSON.stringify(chrome, null, 2),
    );
  }
  const m = compare("Torn Photo", "torn", src, native, cut, out.slice(0, 2), [
    "Raster HSV",
    "Raster OKLab · stored knots",
  ]);
  const alt = compare(
    "Torn Photo",
    "geometry",
    src,
    native,
    cut,
    out.slice(1),
    ["Raster OKLab · stored", "Raster OKLab · panel coordinates"],
  );
  let patches = [];
  for (let j = 0; j < 40; j++) {
    let i = 4 * ((Math.floor(j / 10) * 40 + 20) * 480 + (j % 10) * 48 + 24);
    let colors = [src.data, native, ...out].map((d) =>
      Array.from(d.slice(i, i + 3)),
    );
    patches.push(colors);
    if ([7, 10, 11, 12, 39].includes(j)) console.log(colors);
  }
  fs.writeFileSync(
    path + "chart.json",
    JSON.stringify({ m, alt, patches, exact }, null, 2),
  );
}

const json = (f) => JSON.parse(fs.readFileSync(f + ".json"));
const historical = json("qa/v101/readback"),
  map = json("qa/v101/mapping");
const controls = [];
for (const [tag, name, i] of [
  ["torn", "torn photo", 6],
  ["old", "old editorial", 1],
  ["y2k", "y2k flash", 3],
  ["portra", "handheld portra", 1],
]) {
  const dir = ".private/capture/gate149-" + tag + "/",
    m = json(dir + "pink"),
    test = json(dir + "probe");
  const a = m.panels[i],
    l = resolveFactory("preset:" + name).node.layers.find((l) => l.id === 1);
  const raw = historical.find((s) => s.slot === l.slot),
    info = map.find((s) => s.slot === l.slot);
  assert.equal(m.name, name);
  assert.equal(test.s.maskCount, 0);
  assert.equal(test.s.layerState[i].eye, "Hide layer");
  assert.equal(
    test.s.layerState.filter((l) => l.eye === "Hide layer").length,
    1,
  );
  assert.equal(sha(fs.readFileSync(dir + m.input.file)), m.input.sha256);
  assert.equal(test.screens.length, 3);
  assert.equal(new Set(test.screens).size, 1);
  assert.equal(a.controls[0].text, "Blend\nNormal");
  assert.equal(a.controls[2].text, "Model\nHSV\nOKLAB");
  assert.deepEqual(a.radio, ["1"]);
  assert.equal(info.fields.find((f) => f.type === "radio").value, 1);
  assert.equal(
    raw.inputs.find((f) => f.type === "radio" && f.checked).value,
    "1",
  );
  const {
    HueSoftness,
    LumaSoftness,
    Amount,
    HueVsHue,
    HueVsSaturation,
    HueVsLight,
    Model,
  } = l.params;
  assert.deepEqual(a.numbers.slice(0, 4), [
    100,
    HueSoftness,
    LumaSoftness,
    Amount,
  ]);
  const knots = a.points.map(([x, y]) => [
    parseFloat(x),
    +(100 - parseFloat(y)).toFixed(4),
  ]);
  const stored = [...HueVsHue, ...HueVsSaturation, ...HueVsLight];
  assert.equal(knots.length, stored.length);
  const delta = Math.max(
    ...knots.flatMap((v, j) => v.map((x, k) => Math.abs(x - stored[j][k]))),
  );
  controls.push({
    tag,
    name,
    index: i,
    slot: l.slot,
    frame: m.frame,
    preview: test.screens[0],
    native: "OKLAB",
    Model,
    HueSoftness,
    LumaSoftness,
    Amount,
    knots,
    delta: +delta.toFixed(4),
  });
}
assert.equal(controls[0].preview, controls[1].preview);
assert.deepEqual(
  json(".private/capture/gate149-torn/pink").panels[6],
  json(".private/capture/gate149-old/pink").panels[1],
);
fs.writeFileSync(path + "controls.json", JSON.stringify(controls, null, 2));
await torn();

const runs = [],
  frozen = json(path + "freeze");
assert.equal(sha(fs.readFileSync("app/src/spatial.js")), frozen.sourceSHA);
const loop = json(".private/capture/mix142-83/one");
assert.deepEqual(loop[0], loop[2]);
const [A, B, B2, A2] = json(".private/capture/gate149-contour/restored");
assert.deepEqual(A, A2);
assert.deepEqual(B, B2);
const control = structuredClone(A.panel);
control.points[4][1] = "50%";
assert.deepEqual(control, B.panel);
const prev = frozen.prev,
  slot = frozen.node.slot;
const calc = (src, x) => render(src, validate(graph([x]))).data;
for (const [tag, batch, w] of [
  ["A", "mix142-83", 0.4815],
  ["B", "gate149-b", 0.25],
  ["photo", "gate149-photo", 0.4815],
]) {
  const { r, src, native, cut } = await receipt(batch);
  const l = resolveFactory("preset:contour lines").node.layers.find(
      (x) => x.slot === slot,
    ),
    p = r.readback.panels[3],
    stock = r.readback.assets[3];
  assert.equal(l.params.SourceLowSoftness, 0.4815);
  if (tag === "B") l.params.SourceLowSoftness = w;
  if (tag === "A") {
    assert.equal(loop[0].preview, r.readback.preview);
    assert.deepEqual(A.panel, p);
    assert.equal(
      r.output.sha256,
      "0690265ed5d3fda155c31add75b1c97616c044a5f95a0c81aaa1dd2d5b8c7cc5",
    );
  }
  if (tag === "B") {
    assert.equal(r.readback.preview, B.preview);
    assert.deepEqual(B.panel, p);
    assert.equal(r.input.sha256, runs[0].input);
  }
  assert.equal(l.params.Scan, "stock:sha256:" + stock.sha);
  assert.deepEqual(r.target.ids, [3]);
  assert.deepEqual(p.points, [
    ["0%", "100%"],
    ["100%", "0%"],
    ["4.05%", "14.81%"],
    ["100%", "100%"],
    ["0%", w === 0.25 ? "50%" : "3.7%"],
    ["95.95%", "0%"],
  ]);
  assert.deepEqual(p.numbers, [100, 0.32, 1, 0, 0.05, 0.1, 1, 0, 0]);
  assert.deepEqual(p.toggles, [false, false]);
  assert.deepEqual(p.radio, ["2"]);
  assert.equal(p.controls[0].text, "Blend\nNormal");
  assert.equal(p.controls[4].text, "Blend mode\nScreen");
  assert.equal(r.readback.frame, "0:00.2");
  const old = structuredClone(l);
  delete old.params.SourceLowSoftness;
  const before = calc(src, prev),
    v4 = calc(src, old),
    after = calc(src, l);
  if (tag === "photo") {
    assert.equal(sha(after), frozen.prediction);
    assert.equal(
      sha(fs.readFileSync(".private/capture/disp130-photo/raster-holdout.png")),
      r.input.sha256,
    );
    assert.ok(Date.parse(r.attempts[0].started) > Date.parse(frozen.at));
  } else
    assert.equal(
      sha(v4),
      "a9b6af8b786a70ccc8a5a994b1c463037bb786abcf75563bb756bc3384febc15",
    );
  const result = compare(
    "Contour " + tag,
    tag,
    src,
    native,
    cut,
    [v4, after],
    ["stock · no lower ramp", "stock · width " + w],
  );
  if (tag !== "B")
    compare(
      "Contour " + tag,
      "factory-" + tag,
      src,
      native,
      cut,
      [before, after],
      ["Raster b326f61", "Raster · gated stock"],
    );
  runs.push({
    tag,
    batch,
    state: r.expectedState,
    input: r.input.sha256,
    output: r.output.sha256,
    frame: r.readback.frame,
    stock: stock.sha,
    roi: [0, 0, 480, cut],
    w,
    previous: sha(before),
    ...result,
  });
}
fs.writeFileSync(path + "results.json", JSON.stringify(runs, null, 2));
console.log("Replay ms", performance.now() - start);
