// CAP137 offline replay. Requires the original private receipts. No export.
import { pathToFileURL } from "node:url";
import fs from "node:fs";
import assert from "node:assert/strict";
import { encode } from "fast-png";
import { adapter, plan, printParams, cases, values } from "./print120.js";
import { assertReceipt } from "./series.js";
import { sha, png } from "./paper.js";
import { outcome } from "./evaluate.js";
import { graph, layer } from "../../app/src/graph.js";
import { render } from "../../app/src/render.js";
import { catalog } from "../../app/src/recipes.js";
const dir = ".private/cap137/";
fs.mkdirSync(dir, { recursive: true });
cases[60].seed137 = { ...cases[60].K, Seed: 1 };
cases[60].cap137 = { ...cases[60].K, InkLimit: 200 };
const results = [],
  screens = new Map();
const round = (v) => +v.toFixed(4);
export async function screenReference(tag, batch = "slot137-") {
  let root,
    data,
    check = adapter.verify;
  const solo = typeof tag === "number";
  if (solo) {
    const api = await import("./pink131.js?batch=" + batch + tag);
    root = api.dir;
    check = api.check;
    data = JSON.parse(fs.readFileSync(root + "/manifest.json"));
  } else ({ root, data } = plan(60, tag));
  const [r] = data.cases,
    {
      width: w,
      height: h,
      excludedXYXY: [, cut],
    } = r.size;
  assert.equal(r.status, "COMPLETE");
  assert.deepEqual(r.size.excludedXYXY, [0, cut, w, h]);
  assert.equal(r.input.crop, "full");
  const file = (info) => {
    const b = fs.readFileSync(root + "/" + info.file);
    assert.equal(sha(b), info.sha256);
    return b;
  };
  const bytes = file(r.output);
  assertReceipt(r, bytes, check);
  const im = png(bytes, w, h),
    src = png(file(r.input), w, h);
  assert.equal(sha(im.data), r.output.rgba);
  let target = r.target,
    factory;
  if (solo) {
    const a = r.readback.panels[2];
    assert.deepEqual(r.target.ids, [2]);
    assert.equal(a.controls[0].text, "Blend\nNormal");
    assert.equal(+a.controls[1].inputs[0].value, 100);
    assert.equal(r.readback.layerState[2].name, "halftone screen");
    target = { id: 60, mode: true, dimensions: [w, h], values: values(a) };
    factory = catalog
      .find((z) => z.ref === "preset:" + r.readback.layerState[0].name)
      .node.layers.find((z) => z.id === 60);
  }
  const p = printParams(target);
  assert.deepEqual([p.C, p.M, p.Y, p.K], [false, false, false, true]);
  return { im, src, r, p, factory, cut, path: root + "/" + r.input.file };
}
async function load(tag) {
  const { im, src, r, p, factory, cut, path } = await screenReference(tag);
  const nodes = [undefined, 2, 3].map((operatorVersion) =>
    layer(60, p, { operatorVersion }),
  );
  const imgs = [im, ...nodes.map((n) => render(src, graph([n])))];
  const metric = (m) => ({ rgba: sha(m.data), mae: outcome(im, m, cut).mae });
  const info = {
    tag,
    src: path,
    input: r.input.sha256,
    native: r.output.sha256,
    cut,
    p,
    metrics: imgs.map(metric),
  };
  if (factory)
    Object.assign(info, {
      factory,
      actual: metric(render(src, graph([factory]))),
    });
  results.push(info);
  console.log(
    tag,
    info.metrics.map((m) => m.mae),
    info.actual?.mae,
  );
  return imgs;
}
// Center of each constant patch. Use the same coordinates for both renders;
// classify the ink, paper and boundary by the corresponding clean image.
function delta(A, B) {
  const zones = {},
    patches = [];
  for (let k = 0; k < 8; k++) {
    let ac = 0,
      bc = 0;
    for (let y = 80; y < 176; y++)
      for (let x = k * 64 + 16; x < k * 64 + 48; x++) {
        const i = (512 * y + x) * 4,
          a = A.data[i],
          b = B.data[i],
          d = b - a;
        ac += +(a < 128);
        bc += +(b < 128);
        const zone =
          k === 0
            ? "solid"
            : k === 7
              ? "paper"
              : a < 40
                ? "inner"
                : a > 226
                  ? "outside"
                  : "edge";
        const z = (zones[zone] ??= { n: 0, mad: 0, xy: 0, xx: 0, yy: 0 });
        z.n++;
        z.mad += Math.abs(d);
        const right = B.data[i + 4] - A.data[i + 4];
        z.xy += d * right;
        z.xx += d * d;
        z.yy += right * right;
      }
    patches.push([round(ac / 3072), round(bc / 3072)]);
  }
  return {
    response: outcome(A, B, 416).mae,
    patches,
    zones: Object.fromEntries(
      Object.entries(zones).map(([key, z]) => [
        key,
        {
          n: z.n,
          mad: round(z.mad / z.n),
          neighborCosine:
            z.xx && z.yy ? round(z.xy / Math.sqrt(z.xx * z.yy)) : null,
        },
      ]),
    ),
  };
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  await replay();
async function replay() {
  for (const t of [
    "K",
    "rough",
    "seed137",
    "cap137",
    "gain",
    "black",
    "limit",
    "angle",
    "low",
    "shape5",
    "lineAngle",
    "K80",
    "portraitK",
    "landK",
    52,
    56,
  ]) {
    const imgs = await load(t);
    if (["K", "rough", "seed137", "cap137", 52, 56].includes(t))
      screens.set(t, imgs);
  }
  const metrics = {};
  for (const [i, id] of ["rough", "seed137", "cap137"].entries()) {
    assert.equal(results[0].input, results[i + 1].input);
    assert.deepEqual(results[i + 1].p, {
      ...results[0].p,
      ...[{ Ragged: 1 }, { Seed: 1 }, { InkLimit: 2 }][i],
    });
    metrics[id] = screens
      .get("K")
      .map((img, j) => delta(img, screens.get(id)[j]));
  }
  const rows = [
    ["K", 0, 72, 112],
    ["rough", 0, 72, 112],
    [52, 0, 16, 182],
    [56, 0, 0, 500],
  ];
  const width = 4 * 512,
    height = rows.reduce((s, r) => s + r[3] + 4, 0),
    data = new Uint8Array(width * height * 4).fill(255);
  let top = 0;
  for (let [tag, x, y, h] of rows) {
    for (const [j, img] of screens.get(tag).entries()) {
      const w = img.width;
      for (let i = 0; i < h; i++) {
        const pos = ((y + i) * w + x) * 4;
        data.set(
          img.data.subarray(pos, pos + w * 4),
          ((top + i) * width + 512 * j) * 4,
        );
      }
    }
    top += h + 4;
  }
  fs.writeFileSync(dir + "compare.png", encode({ width, height, data }));
  fs.writeFileSync(
    dir + "results.json",
    JSON.stringify({ results, metrics }, null, 2),
  );
}
