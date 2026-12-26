// Offline only. CAP123 replay uses frozen graphs, CAP124 uses fresh factory slots.
import fs from "node:fs";
import assert from "node:assert/strict";
import { createCanvas, ImageData } from "@napi-rs/canvas";
import { series124 } from "./vignette124.js";
import { assertReceipt } from "./series.js";
import { values, existing } from "./print120.js";
import { sha, digest, png } from "./paper.js";
import { cachedFrame, outcome } from "./evaluate.js";
import { lock } from "../lock.js";
import { graph, layer } from "../../app/src/graph.js";
import { priorVignetteDefaults } from "../../app/src/spec.js";
import { catalog } from "../../app/src/recipes.js";
import { render } from "../../app/src/render.js";
import * as echo from "../../tests/echo/fixtures.js";
import "./preload.js";
const root = ".private/cap124/",
  json = (f) => JSON.parse(fs.readFileSync(f));
const prior = json(".private/cap123/results.json"),
  old = prior.rows;
assert.ok(prior.engine.startsWith("60c9ad5c8292"));
const rows = {},
  residuals = {},
  bench = {},
  report = { engine: digest(lock.engine), rows, residuals, bench, dry: 0 },
  images = {};
const group = (name) =>
  structuredClone(catalog.find((p) => p.ref === "preset:" + name).node);
function read(name) {
  const dir = ".private/capture/" + name + "/",
    m = json(dir + "manifest.json");
  const file = (f) => {
    const bytes = fs.readFileSync(dir + f.file);
    assert.equal(sha(bytes), f.sha256);
    return png(bytes, f.width, f.height, true);
  };
  const frames = { input: file(m.input) };
  for (const r of m.cases) {
    assert.equal(r.status, "COMPLETE");
    frames[r.id] = file(r.output);
    if (name.startsWith("teal"))
      assertReceipt(r, fs.readFileSync(dir + r.output.file), (s, t) => {
        assert.equal(
          s.layerState[2].eye,
          name === "teal124" ? "Show layer" : "Hide layer",
        );
        assert.equal(s.layerState[1].eye, t.full ? "Hide layer" : "Show layer");
        assert.equal(s.maskCount, 0);
        assert.deepEqual(values(s), t.values);
        assert.equal(s.controls[0].text, "Blend\nNormal");
        assert.equal(+s.controls[1].inputs[0].value, 100);
      });
  }
  return frames;
}
function test(key, src, ref, cut, graphs, adjust = (x) => x) {
  assert.ok(!rows[key]);
  const row = (rows[key] = {
    input: sha(src.data),
    size: [src.width, src.height],
    nativeSize: [ref.width, ref.height],
    native: sha(ref.data),
    cut,
    results: [],
  });
  const frames = (images[key] = [ref]);
  for (const g of graphs) {
    const { frame, meta } = cachedFrame(
      ".private/cap117/cache",
      { engine: report.engine, graph: g, source: src },
      () => ({ frame: render(src, g) }),
    );
    const im = adjust(frame);
    frames.push(im);
    row.results.push({
      graph: g,
      hash: sha(im.data),
      cache: meta.key,
      ...outcome(ref, im, cut),
    });
  }
  console.log(key, row.results.map((x) => x.mae.toFixed(3)).join(" → "));
  return row;
}
function residual(key, pair, box) {
  const [x0, y0, x1, y1] = box;
  residuals[key] = pair.map(([on, off]) => {
    const w = on.width;
    let n = 0,
      sum = 0,
      power = 0,
      c = 0,
      lag = 0,
      l2 = 0,
      prev = 0,
      prev2 = 0;
    for (let y = y0; y < y1; y++)
      for (let x = x0; x < x1; x++) {
        const i = (y * w + x) * 4,
          R = on.data[i] - off.data[i],
          G = on.data[i + 1] - off.data[i + 1],
          B = on.data[i + 2] - off.data[i + 2];
        const d = 0.2126 * R + 0.7152 * G + 0.0722 * B;
        n++;
        sum += d;
        power += d * d;
        c += (R - G) ** 2;
        if (x > x0) lag += d * prev;
        if (x > x0 + 1) l2 += d * prev2;
        prev2 = prev;
        prev = d;
      }
    return {
      box,
      bias: sum / n,
      luma: Math.sqrt(power / n),
      rg: Math.sqrt(c / n),
      lag: lag / power,
      lag2: l2 / power,
    };
  });
}
function timing(name, src, graphs) {
  const ms = graphs.map(() => []),
    hashes = [];
  for (let i = -1; i < 7; i++)
    for (let j of i % 2 ? [1, 0] : [0, 1]) {
      const t = performance.now(),
        im = render(src, graphs[j]),
        dt = performance.now() - t;
      if (i < 0) hashes[j] = sha(im.data);
      else {
        assert.equal(hashes[j], sha(im.data));
        ms[j].push(dt);
      }
    }
  bench[name] = {
    hashes,
    ms,
    p50: ms.map((a) => a.toSorted((a, b) => a - b)[3]),
  };
}
const stack = group("grainy riso"),
  [vig, ink] = stack.layers;
const [v0, i0] = old.factory.results[1].graph.layers[0].layers;
assert.equal(i0.operatorVersion, 4);
const V = (p) => graph([p]),
  FI = (v, i) => graph([{ ...stack, layers: [v, i] }]);
const prefix = read("print120-58-prefix"),
  fullSet = read("print120-58-full"),
  full = fullSet.full;
const src = prefix.input;
assert.equal(sha(src.data), sha(fullSet.input.data));
const vignette = test("prefix", src, prefix.prefix, 416, [V(v0), V(vig)]);
assert.equal(vignette.results[0].hash, old.vignette.results[0].hash);
const fg = [FI(v0, i0), FI(vig, ink)];
const fullRow = test("full", src, full, 416, fg);
assert.equal(fullRow.results[0].hash, old.factory.results[1].hash);
test("onlyVignette", src, full, 416, [FI(vig, i0)]);
test("onlyInks", src, full, 416, [FI(v0, ink)]);
test("nativePrefix", prefix.prefix, full, 400, [V(i0), V(ink)]);
const portrait = read("riso123-portrait");
test("withoutVignette", portrait.input, portrait.portrait, 500, [
  V(i0),
  V(ink),
]);
const fig = read("riso123-figure");
test("figure", fig.input, fig.figure, 416, [
  old.figureLocalInks.results[1].graph,
  V(group("figure in blue").layers.find((l) => l.id === 58)),
]);
for (const kind of ["chart", "alpha", "photo"]) {
  const { data } = series124(kind);
  const imgs = read("vignette124-" + kind);
  for (const r of data.cases) {
    const v = r.target.values;
    const p = {
      Radius: v[1],
      Aspect: v[2],
      Angle: v[3],
      CenterX: (v[4][0] + 1) / 2,
      CenterY: (1 - v[4][1]) / 2,
      Softness: v[5],
      Transparency: v[6],
      Color: v[7],
      Composite: v[8] === 6 ? "Overlay" : "Normal",
      Strength: v[9],
      Dither: +v[10],
    };
    const op = layer(25, p);
    if (kind === "chart") assert.equal(sha(imgs.input.data), sha(src.data));
    if (kind !== "chart") assert.deepEqual(op.params, vig.params);
    if (r.id === "overlay")
      assert.deepEqual(
        op.params,
        group("y2k flash").layers.find((l) => l.id === 25).params,
      );
    if (r.id === "add") assert.deepEqual(op, layer(25));
    const priorLayer = {
      ...op,
      params:
        r.id === "add"
          ? priorVignetteDefaults
          : kind !== "chart"
            ? v0.params
            : { ...op.params, Transparency: 0, Dither: 0, Composite: "Normal" },
    };
    delete priorLayer.operatorVersion;
    // Only Add, Overlay, photo and alpha have a CAP123 factory baseline.
    const comparison = ["add", "overlay", "photo", "alpha"].includes(r.id)
      ? [V(priorLayer), V(op)]
      : [V(op)];
    const row = test(
      r.id,
      imgs.input,
      imgs[r.id],
      r.size.excludedXYXY[1],
      comparison,
    );
    if (kind === "alpha") {
      assert.equal(row.results[1].alpha, 0);
      assert.equal(outcome(imgs.input, imgs.alpha, 416).alpha, 0);
    }
    if (r.id === "t0") assert.equal(row.results.at(-1).miss, 0);
  }
}
for (const { data } of existing(58)) {
  const r = data.cases[0];
  if (!r.target.mode || r.target.prefix) continue;
  const key = ["B", "C", "AB"].includes(r.id) ? "dry" + r.id : r.id;
  const base = old[key].results[1],
    l = base.graph.layers[0];
  if (l.params.Grain) continue;
  const dataSet = read("print120-58-" + r.id);
  const { data: out } = render(dataSet.input, base.graph);
  assert.equal(sha(out), base.hash);
  assert.equal(sha(dataSet[r.id].data), old[key].native);
  assert.equal(base.hash, old[key].results[0].hash);
  report.dry++;
}
assert.equal(report.dry, 13);
const teal = group("teal and peach"),
  film = teal.layers[3];
assert.ok(film.archived && film.id === 20);
for (const tag of ["teal123", "teal124"]) {
  const set = read(tag),
    on = tag === "teal123";
  assert.equal(sha(set.input.data), sha(src.data));
  for (const [k, n] of [
    ["before", 4],
    ["teal", 5],
  ]) {
    const g = graph(teal.layers.slice(0, n).filter((l) => l.id !== 20 || on));
    const lock = old[k === "teal" ? "teal" : "tealPrefix"].results.at(-1);
    const row = test(tag + k, src, set[k], 416, [g]);
    if (on) assert.equal(row.results[0].hash, lock.hash);
  }
}
const tOn = images.teal123before,
  tOff = images.teal124before;
test("filmSolo", tOff[0], tOn[0], 400, [V(film)]);
for (let [k, x] of [
  ["shadows", 68],
  ["mid", 258],
  ["lights", 390],
]) {
  residual(
    "film" + k,
    [
      [tOn[0], tOff[0]],
      [images.filmSolo[1], tOff[0]],
    ],
    [x, 70, x + 50, 179],
  );
}
const ei = echo.read(echo.file(0));
for (const n of [12, 9, 7, 11, 4, 6, 5]) {
  const key = "echo" + n,
    ref = echo.read(echo.file(n)),
    graphs = old[key].results.map((r) => r.graph);
  if (n === 5) assert.deepEqual(graphs.at(-1), graph([group("echo")]));
  assert.equal(sha(ref.data), old[key].native);
  const row = test(key, ei, ref, 572, graphs, (im) => echo.resize(im, false));
  assert.deepEqual(
    row.results.map((r) => r.hash),
    old[key].results.map((r) => r.hash),
  );
}
assert.equal(rows.echo5.results.at(-1).hash, old.echo5.results.at(-1).hash);
for (let key of ["sky", "hat"]) {
  for (let [a, b] of [
    [11, 12],
    [5, 4],
  ]) {
    const on = images["echo" + a],
      off = images["echo" + b];
    residual(
      "echo" + key + a,
      [
        [on[0], off[0]],
        [on.at(-1), off.at(-1)],
      ],
      echo[key],
    );
  }
}
timing("vignette", src, [V(v0), V(vig)]);
timing("factory", src, fg);
fs.writeFileSync(root + "results.json", JSON.stringify(report, null, 2));
const rowsToShow = [
  [
    "prefix",
    0,
    49,
    104,
    "Vignette · Grainy Riso prefix / white, transparency .85, blend .70",
  ],
  ["full", 24, 32, 170, "Grainy Riso · full factory"],
  [
    "withoutVignette",
    50,
    78,
    196,
    "Grainy Riso · no Vignette / same three plates on a real photo",
  ],
  [
    "photo",
    50,
    60,
    127,
    "Vignette alone · real photo / same settings as first row",
  ],
  [
    "overlay",
    0,
    0,
    98,
    "Y2K Flash · internal Overlay / outer Normal 100% / factory",
  ],
  [
    "figure",
    20,
    57,
    94,
    "Figure in Blue · isolated Risograph / Bright Red, Blue, Yellow",
  ],
  [
    "teal124teal",
    40,
    180,
    94,
    "Teal and Peach · Film Grain Archived OFF / Paper ON",
  ],
  [
    "teal123teal",
    40,
    180,
    94,
    "Teal and Peach · Film Grain Archived ON / Paper ON",
  ],
  ["echo5", 166, 12, 134, "Echo · full / unchanged graph"],
];
const W = 342,
  canvas = createCanvas(
    3 * (W + 10) + 10,
    40 + rowsToShow.reduce((n, r) => n + r[3] + 34, 0),
  ),
  ctx = canvas.getContext("2d");
ctx.fillStyle = "#171717";
ctx.fillRect(0, 0, canvas.width, canvas.height);
ctx.fillStyle = "#fafafa";
ctx.font = "bold 16px Helvetica";
for (const [i, label] of ["Effect.app", "CAP123", "CAP124"].entries())
  ctx.fillText(label, 10 + i * (W + 10), 23);
let y = 36;
for (const [key, x, t, h, label] of rowsToShow) {
  ctx.font = "14px Helvetica";
  ctx.fillText(label, 10, y + 14);
  y += 22;
  const f = images[key];
  for (const [j, im] of [
    f[0],
    key === "echo5" ? f.at(-1) : f[1],
    f.at(-1),
  ].entries()) {
    assert.ok(x + W <= im.width && t + h <= rows[key].cut);
    const buf = new Uint8ClampedArray(W * h * 4);
    for (let i = 0; i < h; i++) {
      const at = ((t + i) * im.width + x) * 4;
      buf.set(im.data.subarray(at, at + 4 * W), i * W * 4);
    }
    ctx.putImageData(new ImageData(buf, W, h), 10 + (W + 10) * j, y);
  }
  y += h + 12;
}
fs.writeFileSync(root + "review.png", canvas.toBuffer("image/png"));
