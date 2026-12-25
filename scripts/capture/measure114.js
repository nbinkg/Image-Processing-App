// CAP114 offline replay. Compare residuals in native coordinates, never match
// native and Raster seeds. Local photos, exports and visual proof stay private.
import fs from "node:fs";
import assert from "node:assert/strict";
import { encode } from "fast-png";
import { render } from "../../app/src/render.js";
import { lock } from "../lock.js";
import { sha, digest, png } from "./paper.js";
import { runPath } from "./session.js";
import { studySeries } from "./noise.js";
import { measure } from "./noise-metrics.js";
import { write } from "./store.js";

const data = {},
  sources = {},
  pictures = {};
for (const tag of [
  "512",
  "sweep",
  "transfer",
  "components",
  "astro",
  "fresh",
]) {
  const root = runPath("noise111-" + tag),
    { data: plan } = await studySeries(root, tag);
  const load = (f) => png(fs.readFileSync(root + "/" + f));
  const photo = ["astro", "fresh"].includes(tag),
    key = photo ? "photo" : "chart";
  sources[tag] = {
    manifest: sha(fs.readFileSync(root + "/manifest.json")),
    input: plan.input,
  };
  const src = load(plan.input.file);
  if (pictures[key]) assert.deepEqual(src.data, pictures[key].data);
  else pictures[key] = src;
  for (const r of plan.cases) {
    assert.equal(r.status, "COMPLETE");
    assert.ok(!data[r.id]);
    data[r.id] = {
      photo,
      im: load(r.output.file),
      path: "../../capture/noise111-" + tag + "/" + r.output.file,
      graph: r.target.graph,
      sha: r.output.sha256,
      state: r.expectedState,
    };
  }
}
const report = {
  sources,
  engine: digest(lock.engine),
  protocol: sha(fs.readFileSync(new URL(import.meta.url))),
  fits: {},
  rows: {},
};
const dir = ".private/cap114/" + digest(report).slice(0, 16) + "/";
fs.mkdirSync(dir, { recursive: true });
const base = data.base.im,
  chart = pictures.chart;
const roi = [0, 0, 512, 416];
const boxes = { gray: [0, 80, 512, 176], color: [0, 176, 512, 304] };
const photoBoxes = {
  all: roi,
  face: [178, 68, 270, 165],
  fabric: [78, 305, 195, 409],
  dark: [402, 2, 489, 113],
  bright: [309, 126, 351, 208],
};
const each = ([x, y, X, Y], fn) => {
  for (let j = y; j < Y; j++) for (let i = x; i < X; i++) fn(4 * (j * 512 + i));
};
const t = Array.from({ length: 256 }, (_, i) => (i / 255) ** 2.2);
const inside = (v) => v > 0 && v < 255;
function fit(box) {
  const result = {};
  for (const id of ["E", "mix80"]) {
    const c = data[id].graph.layers[0].params.Chroma;
    let n = 0,
      mae = 0,
      rounded = 0,
      mm = 0,
      rr = 0,
      mr = 0,
      sm = 0,
      sr = 0;
    each(box, (i) => {
      for (let k = i; k < i + 3; k++) {
        const a = data.mono.im.data[k],
          b = data.color.im.data[k],
          v = data[id].im.data[k],
          u = chart.data[k];
        if (![a, b, v, u].every(inside)) continue;
        const m = t[a] - t[u],
          r = t[b] - t[u],
          pred = 255 * (t[u] + (1 - c) * m + c * r) ** (1 / 2.2);
        n++;
        mae += Math.abs(pred - v);
        rounded += Math.abs(Math.round(pred) - v);
        mm += m * m;
        rr += r * r;
        mr += m * r;
        sm += m;
        sr += r;
      }
    });
    result[id] = {
      n,
      c,
      mae: mae / n,
      rounded: rounded / n,
      rmsMono: Math.sqrt(mm / n),
      rmsColor: Math.sqrt(rr / n),
      correlation:
        (n * mr - sm * sr) / Math.sqrt((n * mm - sm ** 2) * (n * rr - sr ** 2)),
    };
  }
  for (const id of ["below", "above", "floor30"]) {
    let n = 0,
      xy = 0,
      xx = 0,
      same = 0,
      full = 0;
    each(box, (i) => {
      for (let k = i; k < i + 3; k++) {
        const a = data.high.im.data[k],
          v = data[id].im.data[k],
          u = chart.data[k];
        full++;
        same += +(v === data.floor30.im.data[k]);
        if (![a, v, u].every(inside)) continue;
        const q = t[u] * (1 - t[u]),
          x = (t[a] - t[u]) * (1 / q - 4),
          y = t[v] - t[a];
        xy += x * y;
        xx += x * x;
        n++;
      }
    });
    result[id] = { n, fitted: xy / xx, sameAs30: same, full };
  }
  return result;
}
for (const [k, box] of Object.entries(boxes)) report.fits[k] = fit(box);
function stats(img, src, box) {
  const m = measure(img, src, box);
  let lo = 0,
    hi = 0;
  const hist = new Uint32Array(511);
  each(box, (i) => {
    for (let j = i; j < i + 3; j++) {
      const v = img.data[j];
      lo += +(v === 0);
      hi += +(v === 255);
      hist[v - src.data[j] + 255]++;
    }
  });
  const q = (p) => {
    let n = 0;
    return hist.findIndex((x) => (n += x) >= p * m.count * 3) - 255;
  };
  return {
    ...m,
    black: lo / (3 * m.count),
    white: hi / (3 * m.count),
    p05: q(0.05),
    p95: q(0.95),
  };
}
const fmt = (m) =>
  [m.Y, m.RG, m.bias, m.lag[0], m.lag[1]].map((x) => x.toFixed(2)).join("/");
const sections = [];
for (const id of [
  "add",
  "fine",
  "coarse",
  "strong",
  "normal",
  "mix80",
  "below",
  "above",
  "floor30",
  "high",
  "large",
  "E",
  "mono",
  "color",
]) {
  const { photo, im, path, graph, sha: hash, state } = data[id];
  const src = photo ? pictures.photo : chart,
    boxesFor = photo ? photoBoxes : boxes;
  const describe = (img, ref) =>
    Object.fromEntries(
      Object.entries(boxesFor).map(([k, box]) => [k, stats(img, ref, box)]),
    );
  const row = (report.rows[id] = {
    graph,
    hash,
    state,
    path,
    native: describe(im, photo ? base : chart),
    versions: {},
  });
  const files = [["Native", path]];
  for (const rev of [1, 4]) {
    const g = structuredClone(graph);
    if (rev === 1) delete g.layers[0].operatorVersion;
    else g.layers[0].operatorVersion = rev;
    const out = render(src, g),
      bytes = Buffer.from(encode(out)),
      file = id + "-v" + rev + ".png";
    assert.equal(sha(out.data), sha(png(bytes).data));
    fs.writeFileSync(dir + file, bytes);
    row.versions[rev] = { ...describe(out, src), rgba: sha(out.data), file };
    files.push([rev === 1 ? "Raster · legacy" : "Raster · v4", file]);
  }
  const k = photo ? "all" : "gray";
  console.log(
    id,
    ...[row.native, row.versions[1], row.versions[4]].map((m) => fmt(m[k])),
  );
  const p = graph.layers[0].params;
  sections.push(
    '<article id="' +
      id +
      '"><h3>' +
      id +
      " · Amount " +
      p.Amount +
      " · Floor " +
      p.Floor +
      " · Chroma " +
      p.Chroma +
      " · Size " +
      p.Size +
      "</h3><section>" +
      files
        .map(
          ([name, f]) =>
            "<figure>" + name + '<div><img src="' + f + '"></div></figure>',
        )
        .join("") +
      "</section></article>",
  );
}
report.base = measure(base, pictures.photo, roi);
console.log(report.base, report.fits);
write(dir + "results.json", report);
fs.writeFileSync(
  dir + "visual.html",
  "<meta charset=utf-8><title>CAP114 · Noise</title><style>body{font:15px system-ui;background:#161616;color:#eee;margin:18px}article{width:max-content}section{display:flex;gap:8px}figure{margin:0}div{overflow:hidden;height:416px;margin-top:6px}img{display:block;width:512px}</style>" +
    sections.join(""),
);
console.log(dir);
