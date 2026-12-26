// Local proof only. Requires qa:wave -- --scope=58 plus six CAP122 receipts.
import assert from "node:assert/strict";
import fs from "node:fs";
import { createCanvas, ImageData } from "@napi-rs/canvas";
import { parse } from "csv-parse/sync";
import { digest, png, sha } from "./paper.js";
import { outcome, cachedFrame } from "./evaluate.js";
import { adapter, existing, printParams, values } from "./print120.js";
import { assertReceipt } from "./series.js";
import { decodeStock } from "./stock121.js";
import { lock } from "../lock.js";
import { layer, graph, pack } from "../../app/src/graph.js";
import { catalog } from "../../app/src/recipes.js";
import { render } from "../../app/src/render.js";
import { prepareRiso } from "../../app/src/risoStock.js";
globalThis.OffscreenCanvas = createCanvas;
const root = ".private/cap122/",
  engine = digest(lock.engine),
  cache = ".private/cap117/cache";
const json = (f) => JSON.parse(fs.readFileSync(f));
const wave = json(".private/cap118/58-" + engine.slice(0, 12) + "/wave.json");
assert.equal(wave.engine, engine);
const prior = parse(fs.readFileSync("qa/v101/metrics120.csv"), {
  columns: true,
});
const report = {
    engine,
    html: sha(fs.readFileSync("Raster.html")),
    dry: 0,
    v2: 0,
    rows: {},
  },
  rows = report.rows;
const pictures = new Map();
const im = (file, w, h) => png(fs.readFileSync(file), w, h, true);
const stats = (img) => {
  const v = (x, y) => img.data[4 * (x + img.width * y) + 1];
  let n = 0,
    s = 0,
    p = 0,
    q = 0,
    t = 0,
    sb = 0,
    pb = 0;
  for (let y = 72; y < 172; y++)
    for (let x = 258; x < 318; x++) {
      let a = v(x, y),
        b = v(x + 1, y);
      s += a;
      p += a * a;
      q += a * b;
      sb += b;
      pb += b * b;
      t += +(a < 159);
      n++;
    }
  const m = s / n,
    variance = p / n - m * m;
  return {
    mean: m,
    rms: Math.sqrt(variance),
    lag:
      (q / n - (m * sb) / n) / Math.sqrt(variance * (pb / n - (sb / n) ** 2)),
    dark: t / n,
  };
};
const add = (tag, ref, list, cut, meta) => {
  const imgs = [
    ref,
    ...list.map((r) => {
      const x = im(cache + "/" + r.cache + ".png", ref.width, ref.height);
      assert.equal(sha(x.data), r.rgba);
      return x;
    }),
  ];
  pictures.set(tag, imgs);
  rows[tag] = {
    ...meta,
    cut,
    graph: list[2].graph,
    roiMAE: list.map((r) => r.metrics.mae),
    blocks: list.map((r) => r.metrics.block),
    rgba: imgs.map((x) => sha(x.data)),
    texture: list.map((r) => r.metrics.texture),
  };
  if (
    [
      "fine",
      "grain",
      "hard",
      "soft",
      "max",
      "large",
      "grayscale",
      "add",
    ].includes(tag)
  )
    rows[tag].patch = imgs.map(stats);
  if (["large", "photo", "bubble", "add"].includes(tag))
    fs.writeFileSync(
      root + tag + ".preset.json",
      JSON.stringify(pack(list[2].graph)),
    );
};
const receipts = existing(58);
assert.equal(receipts.length, 32);
for (let { root: d, data } of receipts) {
  const r = data.cases[0],
    tag = r.id,
    { width: w, height: h } = r.size;
  if (!r.target.mode || r.target.prefix === 1) continue;
  const list = [1, 2, 3].map((v) =>
    wave.rows.find(
      (a) =>
        a.key ===
        "print120-58-" + tag + (r.target.prefix ? "-isolated-v" + v : "-v" + v),
    ),
  );
  const old = prior.find(
    (a) =>
      a.case === "58-" + tag + (r.target.prefix ? "-isolated" : "") + "-v2",
  );
  if (old) {
    assert.equal(list[1].rgba, old.rasterRGBA, tag);
    report.v2++;
  }
  if (!list[2].graph.layers[0].params.Grain) {
    assert.equal(list[1].rgba, list[2].rgba);
    assert.ok(list[2].peak <= 1);
    report.dry++;
  }
  add(
    tag,
    im(d + "/" + r.output.file, w, h),
    list,
    r.size.excludedXYXY[1] - (r.target.prefix ? 16 : 0),
    { input: list[2].sourceRGBA, sha: r.output.sha256, receipt: r.key },
  );
}
assert.equal(report.dry, 13);
assert.equal(report.v2, 28);
await prepareRiso([layer(58, {}, { operatorVersion: 3 })], decodeStock);
let pair, pre;
for (const name of ["normal", "blocked", "shift", "photo", "bubble"]) {
  const d = ".private/capture/riso122-" + name + "/",
    data = json(d + "manifest.json");
  const { width: w, height: h } = data.input;
  assert.equal(sha(fs.readFileSync(d + data.input.file)), data.input.sha256);
  for (const r of data.cases) {
    const bytes = fs.readFileSync(d + r.output.file);
    assert.equal(sha(bytes), r.output.sha256);
    assertReceipt(
      r,
      bytes,
      name === "bubble"
        ? (s, t) => {
            assert.equal(s.frame, "0:00.4");
            assert.equal(s.layerState[1].eye, "Show layer");
            assert.equal(
              s.layerState[2].eye,
              t.full ? "Hide layer" : "Show layer",
            );
            assert.equal(s.layerState[2].name, "risograph");
            assert.deepEqual(values(s), t.values);
            assert.equal(s.controls[0].text, "Blend\nNormal");
            assert.equal(+s.controls[1].inputs[0].value, 100);
          }
        : adapter.verify,
    );
    const ref = png(bytes, w, h, true);
    if (name === "normal") {
      pair = r;
      assert.equal(r.output.sha256, rows.grain.sha);
      continue;
    }
    if (name === "blocked") {
      assert.equal(pair.expectedState, r.expectedState);
      assert.equal(pair.input.sha256, r.input.sha256);
      assert.notEqual(r.output.rgba, pair.output.rgba);
      pictures.set("ab", [pictures.get("grain")[0], ref]);
      continue;
    }
    if (r.id === "input") {
      pre = ref;
      continue;
    }
    const src = name === "bubble" ? pre : im(d + data.input.file, w, h);
    if (name === "bubble") {
      // Diagnostic only. Local prefix includes different material and font dependencies.
      const group = structuredClone(
        catalog.find((c) => c.ref === "preset:bubble type").node,
      );
      const op = group.layers.find((l) => l.id === 58),
        source = im(d + data.input.file, w, h);
      const g = graph([group]);
      op.enabled = false;
      const before = render(source, g);
      op.enabled = true;
      report.bubbleFactory = {
        prefix: outcome(pre, before, 400),
        palette: op.params.InkA,
        full: [1, 2, 3].map((v) => {
          if (v > 1) op.operatorVersion = v;
          else delete op.operatorVersion;
          return outcome(ref, render(source, g), 400);
        }),
      };
    }
    const target = structuredClone(r.target);
    if (name === "bubble") {
      // Inactive inks 2/3 have no verified pigment in CAP120. Keep them off.
      for (const k of [14, 23]) {
        assert.equal(target.values[k], false);
        target.values[k + 1] = 0;
      }
    }
    const params = printParams(target),
      cut = r.size.excludedXYXY[1] - (name === "bubble" ? 16 : 0);
    const results = [1, 2, 3].map((v) => {
      const g = graph([
        layer(58, params, {
          uid: "solo",
          operatorVersion: v === 1 ? undefined : v,
        }),
      ]);
      const { frame, meta } = cachedFrame(
        cache,
        { engine, graph: g, source: src },
        () => ({ frame: render(src, g) }),
      );
      return {
        graph: g,
        cache: meta.key,
        rgba: meta.rgba,
        metrics: outcome(ref, frame, cut),
      };
    });
    if (name === "photo") {
      const bytes = fs.readFileSync(d + data.input.file);
      for (const v of [2, 3])
        fs.writeFileSync(
          root + "photo-v" + v + ".project.json",
          JSON.stringify(
            pack(results[v - 1].graph, {
              name: "Portrait.png",
              data: "data:image/png;base64," + bytes.toString("base64"),
            }),
          ),
        );
    }
    add(name, ref, results, cut, {
      input: sha(src.data),
      sha: r.output.sha256,
      receipt: r.key,
    });
  }
}
fs.writeFileSync(root + "results.json", JSON.stringify(report, null, 2));
for (const [tag, r] of Object.entries(rows))
  console.log(tag, ...r.roiMAE.map((v) => v.toFixed(3)));
function sheet(file, sections, cols = [0, 2, 3]) {
  const w = 336,
    gap = 8,
    c = createCanvas(
      (w + gap) * cols.length + gap,
      46 + sections.reduce((s, row) => s + row[3] + 34, 0),
    ),
    cx = c.getContext("2d");
  cx.fillStyle = "#161616";
  cx.fillRect(0, 0, c.width, c.height);
  cx.fillStyle = "#fff";
  cx.font = "bold 16px Helvetica";
  cols.forEach((k, i) =>
    cx.fillText(
      (file === "control"
        ? ["Effect.app  |  200", "Effect.app  |  blocked"]
        : [
            "Effect.app",
            "Raster Add (unmarked)",
            "Raster v2   /   CAP120",
            "Raster v3   /   trial",
          ])[k],
      gap + (w + gap) * i,
      26,
    ),
  );
  let top = 40;
  for (let [tag, x, y, h, label] of sections) {
    cx.font = "14px Helvetica";
    cx.fillText(label, gap, top + 15);
    top += 23;
    cols.forEach((k, i) => {
      const a = pictures.get(tag)[k];
      assert.ok(y + h <= (rows[tag]?.cut ?? 416) && x + w <= a.width);
      const crop = new Uint8ClampedArray(w * h * 4);
      for (let j = 0; j < h; j++) {
        const off = ((j + y) * a.width + x) * 4;
        crop.set(a.data.subarray(off, off + w * 4), j * w * 4);
      }
      cx.putImageData(new ImageData(crop, w, h), gap + (w + gap) * i, top);
    });
    top += h + 11;
  }
  fs.writeFileSync(root + file + ".png", c.toBuffer("image/png"));
}
sheet(
  "control",
  [
    [
      "ab",
      80,
      42,
      212,
      "Plate A   /   Scale 0.18   /   Grain 0.85   /   Softness 0.50",
    ],
  ],
  [0, 1],
);
const list = [
  [
    "fine",
    79,
    72,
    88,
    "A   /   Scale 0.10   /   Grain 0.85   /   Softness 0.50",
  ],
  [
    "grain",
    79,
    72,
    88,
    "A   /   Scale 0.18   /   Grain 0.85   /   Softness 0.50",
  ],
  [
    "large",
    79,
    72,
    110,
    "A   /   Scale 1.09   /   Grain 0.85   /   Softness 0.50",
  ],
  [
    "photo",
    72,
    116,
    245,
    "Photo    /   A   /   Scale 0.50   /   Grain 0.85   /   Softness 0.50",
  ],
  [
    "bubble",
    88,
    66,
    210,
    "Bubble Type    /   Same paused prefix   /   Scale 0.10   /   Grain 1   /   Softness 0.38   /   Contrast 3",
  ],
  [
    "full",
    82,
    32,
    170,
    "Grainy Riso    /   Same prefix   /   Scale 1.09   /   Grain 1   /   Softness 0.37",
  ],
];
sheet("review", list);
sheet("default", list, [0, 1, 3]);
sheet(
  "softness",
  ["hard", "soft", "max"].map((k, i) => [
    k,
    112,
    64,
    128,
    "A   /   Scale 0.18   /   Grain 1   /   Softness " + [0, 0.25, 0.5][i],
  ]),
);
