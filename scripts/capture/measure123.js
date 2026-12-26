// Run from the repository root. Offline replay only. No new capture on resume.
import assert from "node:assert/strict";
import fs from "node:fs";
import { createCanvas, ImageData } from "@napi-rs/canvas";
import { series123 } from "./riso123.js";
import { existing, adapter, printParams, values } from "./print120.js";
import { assertReceipt } from "./series.js";
import { sha, png, digest } from "./paper.js";
import { cachedFrame, outcome } from "./evaluate.js";
import { stocks, decodeStock } from "./stock121.js";
import { graph, layer, pack } from "../../app/src/graph.js";
import { catalog } from "../../app/src/recipes.js";
import { prepareRiso } from "../../app/src/risoStock.js";
import { render } from "../../app/src/render.js";
import { lock } from "../lock.js";
import * as echo from "../../tests/echo/fixtures.js";
globalThis.OffscreenCanvas = createCanvas;
const root = ".private/cap123/",
  cache = ".private/cap117/cache",
  engine = digest(lock.engine);
const json = (path) => JSON.parse(fs.readFileSync(path));
const report = { engine, rows: {}, dry: 0, matchedV3: 0 };
const old = json(".private/cap122/results.json");
const group = (ref) =>
  structuredClone(catalog.find((x) => x.ref === "preset:" + ref).node);
const images = new Map();
await stocks();
await prepareRiso([layer(58, {}, { operatorVersion: 4 })], decodeStock);
function measure(name, src, ref, cut, graphs, adjust = (x) => x) {
  assert.ok(!Object.hasOwn(report.rows, name), "Duplicate comparison " + name);
  const frames = [],
    row = { input: sha(src.data), native: sha(ref.data), cut, results: [] };
  for (const g of graphs) {
    const { frame, meta } = cachedFrame(
      cache,
      { engine, graph: g, source: src },
      () => ({ frame: render(src, g) }),
    );
    const im = adjust(frame);
    const result = outcome(ref, im, cut);
    row.results.push({
      graph: g,
      hash: sha(im.data),
      cache: meta.key,
      ...result,
    });
    frames.push(im);
  }
  images.set(name, [ref, ...frames]);
  report.rows[name] = row;
  console.log(name, row.results.map((x) => x.mae.toFixed(3)).join(" "));
  return row.results;
}
function plates(name, src, ref, cut, t, prior) {
  const params = printParams(t);
  const graphs = [3, 4].map((operatorVersion) =>
    graph([layer(58, params, { operatorVersion, uid: "solo" })]),
  );
  const [v3, v4] = measure(name, src, ref, cut, graphs);
  if (prior) {
    assert.equal(sha(ref.data), prior.rgba[0]);
    assert.equal(sha(src.data), prior.input);
    assert.equal(v3.hash, prior.rgba[3], name);
    report.matchedV3++;
  }
  if (!params.Grain) {
    assert.equal(v3.hash, v4.hash);
    report.dry++;
  }
  if (name === "portrait")
    for (const [j, g] of graphs.entries())
      fs.writeFileSync(
        root + "Riso-v" + (j + 3) + ".preset.json",
        JSON.stringify(pack(g)),
      );
}
function read(dir, data, r) {
  const file = (f) =>
    png(
      fs.readFileSync(dir + "/" + f),
      data.input.width,
      data.input.height,
      true,
    );
  assert.equal(
    sha(fs.readFileSync(dir + "/" + data.input.file)),
    data.input.sha256,
  );
  assert.equal(
    sha(fs.readFileSync(dir + "/" + r.output.file)),
    r.output.sha256,
  );
  return [file(data.input.file), file(r.output.file), r.size.excludedXYXY[1]];
}
const cap120 = existing(58);
assert.equal(cap120.length, 32);
let prefix;
for (const { root: d, data } of cap120) {
  const r = data.cases[0],
    t = r.target,
    [src, ref, cut] = read(d, data, r);
  if (!t.mode) {
    assert.equal(outcome(ref, src, cut).miss, 0);
    continue;
  }
  if (t.prefix) {
    const gr = group("grainy riso");
    const op = gr.layers[1];
    if (t.prefix === 1) {
      prefix = ref;
      op.enabled = false;
      measure("vignette", src, ref, cut, [graph([gr])]);
      continue;
    }
    plates(
      "isolated",
      prefix,
      ref,
      cut - 16,
      { ...t, prefix: null, values: values(r.readback.stack[2]) },
      old.rows.full,
    );
    const variants = [3, 4].map((operatorVersion) => {
      const g = structuredClone(gr);
      g.layers[1].operatorVersion = operatorVersion;
      return graph([g]);
    });
    assert.equal(op.operatorVersion, 4);
    const legacy = structuredClone(gr);
    delete legacy.layers[1].operatorVersion;
    measure("factoryUnmarked", src, ref, cut, [graph([legacy])]);
    measure("factory", src, ref, cut, variants);
    measure(
      "factoryOnPrefix",
      prefix,
      ref,
      cut - 16,
      variants.map((g) => graph([g.layers[0].layers[1]])),
    );
    measure(
      "mappedOnLocal",
      src,
      ref,
      cut,
      variants.map((g, i) =>
        graph([
          g.layers[0].layers[0],
          report.rows.isolated.results[i].graph.layers[0],
        ]),
      ),
    );
  } else {
    const key = ["B", "C", "AB"].includes(r.id) ? "dry" + r.id : r.id;
    plates(key, src, ref, cut, t, old.rows[r.id]);
  }
}
assert.equal(report.dry, 13);
for (const name of [
  "normal",
  "blocked",
  "shift",
  "photo",
  "bubble",
  "figure",
  "teal",
]) {
  const dir =
    ".private/capture/" +
    (name === "teal"
      ? "teal123"
      : name === "figure"
        ? "riso123-figure"
        : "riso122-" + name);
  const data = json(dir + "/manifest.json");
  let before;
  for (const r of data.cases) {
    const [src, ref, cut] = read(dir, data, r);
    assertReceipt(
      r,
      fs.readFileSync(dir + "/" + r.output.file),
      name === "teal" || name === "bubble"
        ? (s, t) => {
            assert.equal(s.format, "PNG");
            assert.deepEqual(values(s), t.values);
            assert.equal(
              s.layerState[name === "bubble" ? 2 : 1].eye,
              t.full ? "Hide layer" : "Show layer",
            );
            assert.equal(s.maskCount, 0);
            assert.equal(+s.controls[1].inputs[0].value, 100);
            assert.equal(s.controls[0].text, "Blend\nNormal");
          }
        : adapter.verify,
    );
    if (name === "normal" || name === "blocked") {
      assert.equal(sha(ref.data) === old.rows.grain.rgba[0], name === "normal");
      continue;
    }
    if (name === "teal" || name === "bubble") {
      if (!r.target.full) {
        before = ref;
        continue;
      }
      if (name === "teal") {
        const gr = group("teal and peach"),
          paper = gr.layers.at(-1),
          legacy = structuredClone(gr);
        assert.deepEqual(values(r.readback), [
          0,
          paper.params.Amount,
          paper.params.TextureScale,
          paper.params.Brightness,
          paper.params.Contrast,
          paper.params.Distortion,
          paper.params.DistortionScale,
        ]);
        delete legacy.layers.at(-1).operatorVersion;
        measure("tealPrefix", src, before, cut, [
          graph(gr.layers.slice(0, -1)),
        ]);
        measure("tealPaper", before, ref, cut - 16, [
          graph([legacy.layers.at(-1)]),
          graph([paper]),
        ]);
        measure("teal", src, ref, cut, [graph([legacy]), graph([gr])]);
        continue;
      }
      plates(
        name,
        before,
        ref,
        cut - 16,
        {
          ...r.target,
          id: 58,
          mode: "Still",
          values: r.target.values.map((v, k) => ([15, 24].includes(k) ? 0 : v)),
        },
        old.rows.bubble,
      );
    } else {
      plates(name, src, ref, cut, r.target, old.rows[name]);
      if (name === "figure") {
        const local = group("figure in blue").layers.find((l) => l.id === 58);
        const matched = report.rows.figure.results[1].graph.layers[0];
        const delta = Object.keys(local.params).filter(
          (k) => local.params[k] !== matched.params[k],
        );
        assert.deepEqual(delta.sort(), ["InkA", "InkB", "InkC", "InkD"]);
        measure(
          "figureLocalInks",
          src,
          ref,
          cut,
          [3, 4].map((operatorVersion) =>
            graph([{ ...local, operatorVersion }]),
          ),
        );
      }
    }
  }
}
for (const [kind, run] of [
  ["chart", series123()],
  ["vertical", series123(false, true)],
  ["horizontal", series123(false, "land")],
  ["portrait", series123(true)],
]) {
  for (let r of run.data.cases)
    plates(
      r.id === "ABC" ? kind : r.id,
      ...read(run.root, run.data, r),
      r.target,
    );
}
const noise = json(".private/cap114/e752e23f15ccc5d6/results.json").rows.E;
const nsrc = png(
  fs.readFileSync(".private/capture/noise111-512/raster-chart-512.png"),
);
const nref = png(
  fs.readFileSync(".private/capture/noise111-512/E-f6fd52423d20.png"),
);
assert.equal(
  sha(fs.readFileSync(".private/capture/noise111-512/E-f6fd52423d20.png")),
  noise.hash,
);
const N = structuredClone(noise.graph);
N.layers[0].operatorVersion = 4;
assert.equal(
  measure("noise114", nsrc, nref, 416, [noise.graph, N])[1].hash,
  noise.versions[4].rgba,
);
const echo121 = json(".private/cap121/ff598b396010/results.json").rows.find(
  (x) => x.name === "Echo5",
);
const archived = json(echo.dir + "after.json");
const input = echo.read(echo.file(0));
for (const n of [0, ...echo.states]) {
  assert.equal(sha(fs.readFileSync(echo.file(n))), archived.files[n]);
  if (!n) continue;
  const combos =
    n === 5
      ? [
          [2, 2],
          [6, 2],
          [2, 4],
          [6, 4],
        ]
      : [7, 8, 9, 10, 12].includes(n)
        ? [[6, 4]]
        : [
            [2, 2],
            [6, 4],
          ];
  const variants = combos.map(([p, v]) => {
    const gr = echo.graphFor(group("echo"), n);
    for (let l of gr.layers)
      if (l.id === 61 || l.id === 76) l.operatorVersion = l.id === 61 ? p : v;
    return graph(n === 12 ? [] : [gr]);
  });
  const results = measure(
    "echo" + n,
    input,
    echo.read(echo.file(n)),
    572,
    variants,
    (im) => echo.resize(im, false),
  );
  if (n === 5)
    for (let i = 0; i < 2; i++)
      assert.equal(
        results[i].hash,
        echo121.results.find(
          (x) => x.path === "full-resize" && x.rev === combos[i][0],
        ).rgba,
      );
}
const manifest = json("qa/v8/prism-manifest.json");
assert.equal(sha(fs.readFileSync("samples/prism8.png")), manifest.source);
for (let r of manifest.records.filter(
  (x) => x.id === "preset:teal and peach",
)) {
  const f = "DOTAudit/" + r.file;
  assert.equal(sha(fs.readFileSync(f)), r.sha256);
  if (r.repeat === 1) {
    const ref = echo.read(f);
    measure(
      "prism",
      echo.read("samples/prism8.png"),
      ref,
      ref.height - 21,
      report.rows.teal.results.map((r) => r.graph),
    );
  }
}
assert.equal(
  Object.values(report.rows).filter((row) => {
    const op = row.results[0].graph.layers[0];
    return op?.id === 58 && op.params.Grain === 0;
  }).length,
  report.dry,
);
fs.writeFileSync(root + "results.json", JSON.stringify(report, null, 2));
const sections = [
  [
    "portrait",
    56,
    76,
    240,
    "Real photo     ·     3 plates     ·     Scale 1.09    /    Softness 0.37",
  ],
  [
    "isolated",
    64,
    32,
    158,
    "Grainy Riso     ·     matched native prefix + ink settings",
  ],
  [
    "factory",
    64,
    32,
    120,
    "Grainy Riso     ·     full factory, including Vignette and local inks",
  ],
  [
    "figure",
    60,
    70,
    106,
    "Figure in Blue     ·     isolated three-ink readback    /    Scale 0.18",
  ],
  [
    "echo5",
    126,
    50,
    197,
    "Echo     ·     Paper 2 + Noise 2     →     Paper 6 + Noise 4",
  ],
  [
    "teal",
    73,
    187,
    158,
    "Teal and Peach     ·     full factory     /     Film Grain archived",
  ],
];
const width = 362,
  gap = 10,
  canvas = createCanvas(
    3 * (width + gap) + gap,
    48 + sections.reduce((a, s) => a + s[3] + 36, 0),
  ),
  ctx = canvas.getContext("2d");
ctx.fillStyle = "#161616";
ctx.fillRect(0, 0, canvas.width, canvas.height);
ctx.fillStyle = "#fff";
ctx.font = "bold 16px Helvetica";
for (let [i, s] of [
  "Effect.app",
  "CAP122   /   Riso v3",
  "CAP123   /   Riso v4",
].entries())
  ctx.fillText(s, gap + i * (gap + width), 26);
let top = 40;
for (let [name, x, y, h, title] of sections) {
  ctx.font = "14px Helvetica";
  ctx.fillText(title, gap, top + 16);
  top += 24;
  const frames = images.get(name);
  for (let [j, f] of [frames[0], frames[1], frames.at(-1)].entries()) {
    assert.ok(y + h <= report.rows[name].cut && x + width <= f.width);
    const data = new Uint8ClampedArray(width * h * 4);
    for (let k = 0; k < h; k++) {
      const offset = ((y + k) * f.width + x) * 4;
      data.set(f.data.subarray(offset, offset + width * 4), k * width * 4);
    }
    ctx.putImageData(
      new ImageData(data, width, h),
      gap + j * (width + gap),
      top,
    );
  }
  top += h + 12;
}
fs.writeFileSync(root + "review.png", canvas.toBuffer("image/png"));
