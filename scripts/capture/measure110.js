import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { encode } from "fast-png";
import { render } from "../../app/src/render.js";
import {
  op,
  run,
  resize,
  C,
  files,
  scaled,
} from "../../tests/white107/fixtures.js";
import { lock } from "../lock.js";
import { png, digest, sha } from "./paper.js";
import { initialize } from "./store.js";
import { series } from "./series.js";
import {
  transfer,
  rgbError,
  edgeResponse,
  photoResponse,
  material,
} from "./metrics.js";

const parent = ".private/capture/white-d0",
  original = initialize(parent);
const study = {
  engine: digest(lock.engine),
  inputs: {},
  pairs: {},
  material: {},
  comparisons: [],
};
const reports = [];
study.white107 = files;
study.transfer = {};
assert.deepEqual(
  files,
  JSON.parse(fs.readFileSync("qa/v101/white107/after.json")).files,
);
const root = ".private/cap110";
const load = (dir, file, w, h) =>
  png(fs.readFileSync(path.join(dir, file)), w, h);
const source = (dir, d) =>
  load(dir, d.input.file, d.input.width, d.input.height);
const native = (dir, r) =>
  load(dir, r.output.file, r.output.width, r.output.height);
const jobs = { chart: { data: original, dir: parent } };
for (const k of ["repeat", "portrait", "half"]) {
  const dir = ".private/capture/white110-" + k;
  if (!fs.existsSync(dir + "/manifest.json")) throw Error("Missing " + k);
  const { data } = series(parent, dir, k);
  assert(data.cases.every((r) => r.status === "COMPLETE"));
  jobs[k] = { data, dir };
}
const saveKey = digest([
  study.engine,
  files,
  sha(fs.readFileSync(".private/reference/holdout-F-paper-c3.png")),
  Object.values(jobs).map(({ dir }) =>
    sha(fs.readFileSync(dir + "/manifest.json")),
  ),
  ...["metrics", "measure110"].map((n) =>
    sha(fs.readFileSync(new URL(n + ".js", import.meta.url))),
  ),
]);
const folder = path.join(root, saveKey);
fs.mkdirSync(folder, { recursive: true });
function keep(file, bytes) {
  const target = path.join(folder, file);
  if (!fs.existsSync(target)) fs.writeFileSync(target, bytes, { flag: "wx" });
  else assert.equal(sha(fs.readFileSync(target)), sha(bytes));
}
const links = ({ dir }, r) =>
  path.relative(folder, path.join(dir, r.output.file));
for (const [name, job] of Object.entries(jobs)) {
  const { data, dir } = job;
  const src = source(dir, data),
    rows = data.cases,
    refs = rows.map((r) => native(dir, r));
  study.inputs[name] = {
    input: data.input,
    manifest: path.relative(folder, dir + "/manifest.json"),
    sha: sha(fs.readFileSync(dir + "/manifest.json")),
    outputs: rows.map((r) => r.output),
  };
  if (name === "repeat") {
    study.repeat = rows[0].output.repeat;
    continue;
  }
  const portrait = name === "portrait",
    chart = name === "chart";
  const cut = rows.at(-1).output.excludedXYXY[1];
  const a = chart ? 5 : 0,
    b = chart ? 3 : 1;
  const pair = (study.pairs[name] = { cut });
  const response = (off, on) =>
    portrait
      ? photoResponse(off, on, refs[a], refs[b], cut)
      : edgeResponse(off, on, rows[b].target.graph.layers[0].params.Amount);
  pair.native = response(refs[a], refs[b]);
  const opacity = rows[b].target.graph.layers[0].params.Amount;
  if (chart)
    study.transfer.chart = {
      native: transfer(refs[a], refs[b], refs[4], refs[1], opacity, cut),
    };
  if (portrait)
    study.transfer.photo = {
      native: transfer(refs[a], refs[b], null, C, opacity, cut),
    };
  if (chart) study.material.native = material(src, refs[4]);
  if (portrait) {
    const previous = fs.readFileSync(
      ".private/reference/holdout-F-paper-c3.png",
    );
    study.historicalFMatch = sha(previous) === rows[1].output.sha256;
    study.base = rgbError(
      refs[0],
      load(".private/reference", "holdout-A-base.png", 576, 720),
      cut,
    );
  }
  const panels = rows.map((r, i) => [["Native", links(job, r)]]);
  for (const mode of portrait ? ["full", "direct"] : ["full"]) {
    for (const v of [3, 4, 5]) {
      const tag = "v" + v + "-" + mode;
      const decoded = [];
      for (const [j, r] of rows.entries()) {
        const g = structuredClone(r.target.graph);
        if (g.layers.length) g.layers[0].operatorVersion = v;
        const input = mode === "direct" ? resize(src) : src;
        const raw = render(input, g),
          out = portrait && mode === "full" ? resize(raw) : raw;
        const file = name + "-" + j + "-" + tag + ".png",
          bytes = Buffer.from(encode(out));
        const im = png(bytes, out.width, out.height);
        assert.equal(sha(im.data), sha(out.data));
        decoded.push(im);
        const err = rgbError(refs[j], im, cut);

        keep(file, bytes);
        panels[j].push([tag + " · " + err.mae.toFixed(5), file]);
        study.comparisons.push({
          name,
          j,
          tag,
          graph: g,
          rgba: sha(im.data),
          file,
          ...err,
        });
      }
      pair[tag] = response(decoded[a], decoded[b]);
      if (chart) {
        study.material[tag] = material(src, decoded[4]);
        study.transfer.chart[tag] = transfer(
          decoded[a],
          decoded[b],
          decoded[4],
          decoded[1],
          opacity,
          cut,
        );
      }
      if (portrait) {
        const layer = op(61, v, { Contrast: 0 });
        const neutral =
          mode === "full" ? resize(run(src, layer)) : run(scaled, layer);
        study.transfer.photo[tag] = {
          ...transfer(decoded[a], decoded[b], null, neutral, opacity, cut),
          neutralError: rgbError(neutral, C, cut),
        };
      }
    }
  }
  for (const [j, shots] of panels.entries())
    reports.push(
      "<h2>" +
        name +
        " · " +
        (rows[j].id ?? rows[j].target.id) +
        "</h2><section>" +
        shots
          .map(
            ([title, url]) =>
              "<figure>" +
              title +
              '<a href="' +
              url +
              '"><img src="' +
              url +
              '"></a></figure>',
          )
          .join("") +
        "</section>",
    );
}
keep("metrics.json", JSON.stringify(study, null, 2) + "\n");
keep(
  "index.html",
  '<!doctype html><html lang="vi"><meta charset="utf-8"><title>CAP110</title><style>body{margin:24px;background:#181818;color:white;font:15px system-ui}section{display:flex;gap:12px;overflow:auto}figure{flex:1;min-width:230px;margin:0}img{display:block;width:100%;margin-top:10px}a{color:#acf}</style><h1>CAP110 · Paper White</h1><a href="metrics.json">Số đo từng vùng</a><p>MAE RGB ngoài watermark. Full xử lý ảnh gốc rồi thu nhỏ nếu cần. Direct xử lý ở kích thước xuất. Bấm ảnh để xem 1:1.</p>' +
    reports.join("") +
    "</html>",
);
console.log(folder);
