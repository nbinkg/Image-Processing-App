import fs from "node:fs";
import assert from "node:assert/strict";
import {
  refs,
  states,
  hash,
  file,
  dir,
  read,
  store,
  hat,
  sky,
  roi,
  score,
  resize,
  graphFor,
} from "./fixtures.js";
const tag = process.argv[2] || "after";
const path =
  tag === "before" ? "../../.private/echo105/old/app/src/" : "../../app/src/";
const { catalog } = await import(path + "recipes.js"),
  { render } = await import(path + "render.js"),
  { graph } = await import(path + "graph.js");
const echo = catalog.find((x) => x.ref === "preset:echo").node;
const r = refs(),
  base = resize(r[0], false);
store("bilinear", base);
const files = Object.fromEntries(
  [0, ...states].map((n) => [n, hash(fs.readFileSync(file(n)))]),
);
const result = { files, roi, hat, sky, rows: [] };
const full = tag === "before" || tag === "after";
for (const n of states) {
  if (
    !full &&
    !(
      tag === "zoom" ? [7, 8, 9, 10] : tag === "paper" ? [4, 5, 13] : [11, 6, 5]
    ).includes(n)
  )
    continue;
  const g = graph([graphFor(echo, n)]);
  for (const mode of full || tag === "noise" ? ["small", "large"] : ["small"]) {
    const img = render(mode === "small" ? base : r[0], g),
      out = mode === "small" ? img : resize(img, false);
    if (n === 5 && mode === "large") store(tag + "-full-size", img);
    const at = (y) =>
      Array.from(out.data.slice((y * 540 + 267) * 4, (y * 540 + 267) * 4 + 3));
    const row = {
      n,
      mode,
      g,
      rgba: store(tag + "-" + mode + "-" + n, out),
      metric: score(out, r[n]),
      hat: score(out, r[n], hat).mean,
      nativeHat: score(r[n], r[n], hat).mean,
      inside: at(540),
      outside: at(566),
    };
    const cap = [239, 98, 268, 122];
    row.cap = score(out, r[n], cap).mean;
    row.nativeCap = score(r[n], r[n], cap).mean;
    if (n === 11) {
      row.sky = score(out, base, sky);
      row.nativeSky = score(r[11], r[12], sky);
      row.area = score(
        mode === "large" ? resize(img, true) : img,
        mode === "large" ? resize(r[0], true) : base,
        sky,
      );
    }
    if (n === 13 || n === 5) {
      const input = n === 13 ? r[12] : r[6];
      const paper = render(input, graph([echo.layers[3]]));
      row.isolated = score(paper, r[n]);
      row.isolatedCap = score(paper, r[n], cap).mean;
      row.isolatedHat = score(paper, r[n], hat).mean;
    }
    result.rows.push(row);
    console.log(
      n,
      mode,
      row.metric.mae.toFixed(3),
      row.metric.rmse.toFixed(3),
      n === 11
        ? [row.sky.luma, row.sky.rg, row.area.luma, row.area.rg].map((x) =>
            x.toFixed(2),
          )
        : n === 9
          ? [row.inside, row.outside]
          : row.hat.map(Math.round),
    );
  }
}
if (tag === "after") {
  const old = JSON.parse(fs.readFileSync(dir + "before.json"));
  assert.deepEqual(old.files, files);
  for (const [i, row] of result.rows.entries()) {
    const restored = structuredClone(row.g);
    for (const node of restored.layers[0].layers) {
      if (node.id === 2) continue;
      assert.equal(node.operatorVersion, 2);
      delete node.operatorVersion;
      for (const m of node.masks) {
        assert.equal(m.maskVersion, 2);
        delete m.maskVersion;
        if (m.type === "Shape") {
          assert.equal(m.geometry, "Circle");
          delete m.geometry;
        } else {
          assert.equal(m.lightSoft, 0.5);
          delete m.lightSoft;
        }
      }
    }
    assert.deepEqual(old.rows[i].g, restored);
    if (row.n !== 12) assert.ok(row.metric.mae < old.rows[i].metric.mae);
  }
}
fs.writeFileSync(dir + tag + ".json", JSON.stringify(result, null, 1));
