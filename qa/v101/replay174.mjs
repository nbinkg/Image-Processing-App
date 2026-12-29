// Offline only. Requires the private matched receipts, plus a git archive
// of ea8092b app/src in .private/cap174/head/. Never overwrite those files.
import fs from "node:fs";
import assert from "node:assert/strict";
import { encode } from "fast-png";
import { reuse156 } from "../../scripts/capture/reuse156.js";
import { get } from "../../scripts/capture/closure170.js";
import { sha, png } from "../../scripts/capture/paper.js";
import { assertReceipt } from "../../scripts/capture/series.js";
import { verifySolo, rasterState } from "../../scripts/capture/solo119.js";
import {
  linear,
  rgbLinear,
  oklab,
  encodeRGB,
  triple,
} from "../../scripts/capture/color161.js";
import { predict } from "../../scripts/capture/temperature154.js";
import { graph, layer } from "../../app/src/graph.js";
import { render } from "../../app/src/render.js";
import { zoneWeights } from "../../app/src/tone.js";
import { render as previous } from "../../.private/cap174/head/app/src/render.js";
import { layer as prior } from "../../.private/cap174/head/app/src/graph.js";

const q = ".private/cap174/",
  root = ".private/capture/",
  json = (p) => JSON.parse(fs.readFileSync(p)),
  start = performance.now();
const captures = [],
  scores = {},
  diagnostic = {};
function score(a, b, cut, width = 480, keep = () => true) {
  let sum = 0,
    max = 0,
    changed = 0,
    n = 0,
    over5 = 0;
  for (let i = 0; i < width * cut * 4; i += 4) {
    if (!keep(i)) continue;
    n++;
    assert.equal(a[i + 3], b[i + 3]);
    let peak = 0;
    for (let k = 0; k < 3; k++) {
      const v = Math.abs(a[i + k] - b[i + k]);
      sum += v;
      peak = Math.max(peak, v);
    }
    max = Math.max(max, peak);
    changed += +(peak > 0);
    over5 += +(peak > 5);
  }
  assert(n);
  return { n, mae: sum / (3 * n), max, changed, over5, rgba: sha(b) };
}
function board(name, cut, ...images) {
  let out = new Uint8Array(cut * 1920 * images.length);
  for (let y = 0; y < cut; y++)
    images.forEach((b, j) =>
      out.set(
        b.subarray(y * 1920, (y + 1) * 1920),
        (images.length * y + j) * 1920,
      ),
    );
  fs.writeFileSync(
    q + name + ".png",
    encode({ width: 480 * images.length, height: cut, data: out }),
  );
}
const load = (name, tag = "solo") => get(name, tag, captures);
for (let { stats } of await reuse156([2, 3, 4, 5, 6, 7, 11, 14])) {
  scores[stats.name] = stats;
}
for (const saved of json(".private/cap136/results.json").slice(1)) {
  const name = "slot136-" + saved.key;
  const { src, native, cut, r } = await load(
    name,
    json(root + name + "/manifest.json").cases[0].id,
  );
  const n = saved.fresh,
    result = render(src, graph([n])).data;
  assert.equal(sha(result), saved.after.rgba);
  const p = r.readback.panels[r.target.ids[0]];
  assert.deepEqual(p.radio, [n.params.ApplyMode === "Color" ? "1" : "2"]);
  const points = ["Master", "Red", "Green", "Blue"].flatMap((k) =>
    n.params[k].flatMap(([x, y]) => [x, 100 - y]),
  );
  assert.equal(points.length, p.points.length * 2);
  assert.ok(
    p.points
      .flat()
      .every((s, i) => Math.abs(+parseFloat(s).toFixed(2) - points[i]) < 0.011),
  );
  scores[name] = { id: 2, ...score(native, result, cut) };
}
for (const line of fs
  .readFileSync("qa/v101/metrics119.csv", "utf8")
  .split("\n")
  .filter((s) => s.startsWith("13-"))) {
  const [tag, input, state, output, rgba] = line.split(","),
    name = "solo119-" + tag;
  const folder = root + name + "/",
    r = json(folder + "manifest.json").cases[0],
    bytes = (f) => fs.readFileSync(folder + f.file);
  const raw = bytes(r.input),
    out = bytes(r.output);
  assertReceipt(r, out, verifySolo);
  assert.deepEqual([sha(raw), sha(out), r.status], [input, output, "COMPLETE"]);
  const { params, wrapper } = rasterState(r.target),
    { width: w, height: h, excludedXYXY: roi } = r.size;
  const result = render(
    png(raw, w, h),
    graph([layer(13, params, wrapper)]),
  ).data;
  assert.equal(sha(result), rgba);
  scores[name] = {
    id: 13,
    input,
    state: r.expectedState,
    archiveState: state,
    output,
    ...score(png(out, w, h).data, result, roi[1], w),
  };
}
for (let name of fs
  .readdirSync(root)
  .sort()
  .filter(
    (x) => /^adjust174-/.test(x) && fs.existsSync(root + x + "/manifest.json"),
  )) {
  const { src, native, cut, r } = await load(name),
    p = r.readback.panels[0],
    a = json(root + name + "/aba.json");
  assert.deepEqual(a.A, a.A2);
  assert.deepEqual(a.A.s, p);
  for (let probe of [a.A, a.B]) assert.equal(new Set(probe.hashes).size, 1);
  assert.notEqual(a.A.hashes[0], a.B.hashes[0]);
  assert.equal(a.A.hashes[0], r.readback.preview);
  assert.deepEqual(
    [p.numbers[0], p.controls[0].text, r.readback.maskCount, r.target.ids],
    [100, "Blend\nNormal", 0, [0]],
  );
  const id = +name.split("-")[1],
    [, u, v, w, x, y, z, i, j, k] = p.numbers;
  const params = {
    3: {
      Exposure: u,
      Gamma: v,
      GamutMapping: w,
      Reinhard: p.toggles[0],
      ShowClipping: p.toggles[1],
    },
    8: {
      RedMidpoint: u,
      GreenMidpoint: v,
      BlueMidpoint: w,
      Red: x,
      Green: y,
      Blue: z,
      RedGamma: i,
      GreenGamma: j,
      BlueGamma: k,
    },
    10: { Contrast: u, Pivot: v, OutputMapping: w, Gamma: x },
    12: {}, // only local Add comparator; numeric shadows have no matching field
    15: {
      Shadows: p.controls[2].inputs[0]?.value,
      Highlights: p.controls[3].inputs[0]?.value,
      RedGamma: u,
      GreenGamma: v,
      BlueGamma: w,
    },
  }[id];
  const old = graph([prior(id, params)]),
    after = graph([layer(id, params)]);
  const baseline = previous(src, old).data,
    local = render(src, after).data;
  assert.deepEqual(render(src, old).data, baseline);
  const s = (scores[name] = {
    id,
    params,
    matched: id !== 12,
    before: score(native, baseline, cut),
    after: score(native, local, cut),
    ms: json(root + name + "/elapsed.json"),
  });
  if (id === 3 || id === 8 || id === 15) assert.ok(s.after.max <= 1);
  board(name, cut, native, baseline, local);
}
{
  const { src, native, cut, r } = await load("precision171", "pair");
  const layers = (f) =>
    r.target.ids.map((i) => {
      const p = r.readback.panels[i];
      assert.deepEqual(p.toggles, [false, false]);
      assert.equal(p.numbers[2], 1);
      return f(3, { Exposure: p.numbers[1], Gamma: 1 });
    });
  const before = previous(src, graph(layers(prior))).data,
    after = render(src, graph(layers(layer))).data;
  scores.precision171 = {
    id: 3,
    before: score(native, before, cut),
    after: score(native, after, cut),
  };
  assert.equal(scores.precision171.after.max, 0);
  board("pair174", cut, native, before, after);
}
// CAP169 D is the matched full-amount OKLab anchor. Compare the amount
// domain without confusing errors in the full-strength transform with it.
for (const model of ["HSV", "OKLab"]) {
  const prefix = "hue174-" + model.toLowerCase();
  const half = await load(prefix + "50");
  const full =
    model === "HSV" ? await load(prefix + "100") : await load("hue169-D", "D");
  assert.equal(full.r.input.sha256, half.r.input.sha256);
  const { src, cut, native } = half;
  for (const a of [half, full]) {
    const k = a === half ? 0.5 : 1,
      p = a.r.readback.panels[0];
    assert.deepEqual(p.numbers.slice(1, 4), [0, 0, k]);
    assert.deepEqual(p.radio, [model === "HSV" ? "0" : "1"]);
    assert.deepEqual(
      p.points,
      [50, 50, 35, 35, 50, 50].map((v, i) => [i % 2 ? "100%" : "0%", v + "%"]),
    );
    const l = layer(1, {
      Model: model,
      Amount: k,
      HueSoftness: 0,
      LumaSoftness: 0,
      HueVsSaturation: [
        [0, 65],
        [100, 65],
      ],
    });
    const js = render(src, graph([l])).data;
    scores[prefix + 100 * k] = { id: 1, ...score(a.native, js, cut) };
    if (k === 0.5) board(prefix, cut, a.native, js);
  }
  const hypotheses = {};
  for (const g of [1, 2.2, "sRGB"]) {
    const d = src.data.slice();
    for (let i = 0; i < cut * 1920; i++)
      if (i % 4 !== 3) {
        const x = d[i],
          y = full.native[i];
        d[i] =
          g === "sRGB"
            ? encodeRGB([0.5 * (linear[x] + linear[y])])[0]
            : ((x ** g + y ** g) / 2) ** (1 / g);
      }
    hypotheses[g] = score(native, d, cut);
  }
  diagnostic[model] = hypotheses;
}
for (const name of ["grade170-shadow", "grade174-shadow", "grade170-blind"]) {
  const { src, r, native, cut } = await load(name, "shadow"),
    a = r.readback.panels[0];
  const pivot = name.includes("174") ? -0.5 : 0.5;
  const params = {
    BlackShadow: -3,
    ShadowLight: pivot,
    LightHighlight: 1.2,
    HighlightSpecular: 2,
    Falloff: 0.5,
  };
  assert.deepEqual(a.numbers, [
    100,
    ...[0, 0, 1, 0, 0, 0].flatMap((n) => [n * 0.3, n * 175, 0, 1]),
    ...Object.values(params),
    1,
    0,
    0,
  ]);
  const angle = (175 * Math.PI) / 180,
    all = [];
  for (const m of [1, 2]) {
    let d = src.data.slice(),
      bands = [];
    for (let i = 0; i < cut * 1920; i += 4) {
      let pixel = triple(src.data, i),
        [r, g, b] = pixel.map((x) => linear[x]),
        [L, A, B] = oklab(pixel);
      let y = Math.round(2048 * (0.2126 * r + 0.7152 * g + 0.0722 * b)) / 2048;
      let w = zoneWeights(Math.log2(Math.max(1e-6, y) / 0.18), {
        ...params,
        Falloff: 0.5 * m,
      })[1];
      let rgb = rgbLinear(
        L,
        A + 0.045 * Math.cos(angle) * w,
        B + 0.045 * Math.sin(angle) * w,
      );
      bands.push(
        !w
          ? "outside"
          : r === g && g === b
            ? "gray"
            : rgb.every((x) => x > 0 && x < 1)
              ? "inside"
              : "gamut",
      );
      d.set(encodeRGB(rgb), i);
    }
    all.push(d);
    const stats = { all: score(native, d, cut) };
    for (let band of new Set(bands))
      stats[band] = score(native, d, cut, 480, (i) => bands[i / 4] === band);
    diagnostic[name + "-width" + m] = stats;
  }
  board(name, cut, native, ...all);
}
{
  const F = json("qa/v101/forecast174.json");
  for (const [j, t] of ["reverse", "changed"].entries()) {
    const r = await load("temperature169-" + t);
    assert.deepEqual(F.refs[j], captures.at(-1));
  }
  const { src, native, r, cut } = await load("temperature174-reverse");
  assert.deepEqual(
    r.readback.panels[0].numbers.slice(0, 4),
    [100, 8156, 6153, 1],
  );
  assert.equal(r.input.sha256, F.refs[0].input);
  const d = predict(src.data, F.M, 1);
  assert.equal(sha(d), F.hash);
  const js = render(
    src,
    graph([
      layer(9, {
        DarkKelvin: 8156,
        HighlightKelvin: 6153,
        Gamma: 1,
        Warmth: 0,
        Tint: 0,
      }),
    ]),
  ).data;
  diagnostic.endpoint = {
    composition: score(native, d, cut),
    production: score(native, js, cut),
    M: F.M,
  };
  board("temperature", cut, native, js, d);
}
const pairs = [
  ["12-add", "12-shadow"],
  ["10-signed", "10-map"],
  ["10-edge", "10-edgefull"],
];
for (let [a, b] of pairs) {
  const r = (t) => json(root + "adjust174-" + t + "/manifest.json").cases[0],
    img = (t) =>
      png(
        fs.readFileSync(root + "adjust174-" + t + "/" + r(t).output.file),
        480,
        320,
      ).data;
  assert.deepEqual(r(a).input, r(b).input);
  diagnostic[a + " → " + b] = score(img(a), img(b), 216);
}
const report = { ms: performance.now() - start, captures, scores, diagnostic };
fs.writeFileSync(q + "evidence.json", JSON.stringify(report, null, 2));
console.log(report.ms, Object.keys(scores).length, captures.length);
