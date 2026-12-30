// CAP183 — independent control probes only, no pigment or texture adjustment.
import fs from "node:fs";
import { encode } from "fast-png";
import assert from "node:assert/strict";
import { png, sha } from "../../scripts/capture/paper.js";
import {
  adapter,
  printParams,
  values,
} from "../../scripts/capture/print120.js";
import { assertReceipt } from "../../scripts/capture/series.js";
import { graph, layer } from "../../app/src/graph.js";
import { render } from "../../app/src/render.js";
import { prepareRiso } from "../../app/src/risoStock.js";
import { decodeStock } from "../../scripts/capture/stock121.js";
await prepareRiso([layer(58)], decodeStock);
const rows = [];
const width = 220,
  height = 136;
const proof = new Uint8Array(4 * width * 2 * height * 4);
function read(tag) {
  const dir = ".private/capture/" + tag + "/",
    r = JSON.parse(fs.readFileSync(dir + "manifest.json")).cases[0];
  assert.equal(r.status, "COMPLETE");
  const bytes = (f) => {
    let b = fs.readFileSync(dir + f.file);
    assert.equal(sha(b), f.sha256);
    return b;
  };
  const {
    width: w,
    height: h,
    excludedXYXY: [, cut],
  } = r.size;
  const b = bytes(r.output),
    d = png(bytes(r.input), w, h, true),
    im = png(b, w, h, true);
  assert.equal(sha(im.data), r.output.rgba);
  let target = r.target;
  if (tag === "grain183-D") {
    const a = r.readback.panels[0];
    assert.equal(a.controls[0].text, "Blend\nNormal");
    assert.equal(a.numbers[0], 100);
    assert.equal(r.readback.layerState[0].masks, 0);
    target = { id: 58, mode: "Still", dimensions: [w, h], values: values(a) };
  } else assertReceipt(r, b, adapter.verify);
  const node = layer(58, printParams(target));
  return {
    params: node.params,
    tag,
    sha: r.output.sha256,
    input: r.input.sha256,
    w,
    h,
    cut,
    native: im.data,
    local: render(d, graph([node])).data,
  };
}
for (const [from, to, key] of [
  ["print120-58-max", "print120-58-contrast", "GrainContrast"],
  ["print120-58-D", "grain183-D", "Grain"],
]) {
  const a = read(from),
    b = read(to);
  for (const k of ["w", "h", "input"]) assert.equal(a[k], b[k]);
  assert.deepEqual({ ...a.params, [key]: b.params[key] }, b.params);
  assert.notEqual(a.params[key], b.params[key]);
  const cut = Math.min(a.cut, b.cut),
    N = a.w * cut;
  const row = {
    from,
    to,
    key,
    input: a.input,
    state: a.params,
    end: b.params[key],
    hashes: [a.sha, b.sha],
    cut,
  };
  let joint = 0,
    m1 = 0,
    m2 = 0;
  for (const kind of ["native", "local"]) {
    let abs = 0,
      sq = 0,
      changed = 0,
      max = 0,
      positive = 0;
    for (let i = 0; i < N * 4; i += 4) {
      let diff = false;
      for (let j = i; j < i + 3; j++) {
        const d = b[kind][j] - a[kind][j];
        abs += Math.abs(d);
        sq += d * d;
        max = Math.max(max, Math.abs(d));
        positive += d > 0;
        diff ||= d !== 0;
        if (kind === "local") {
          const v = b.native[j] - a.native[j];
          joint += v * d;
          m1 += v * v;
          m2 += d * d;
        }
      }
      assert.equal(a[kind][i + 3], b[kind][i + 3]);
      changed += diff;
    }
    row[kind] = {
      changed,
      mae: abs / (3 * N),
      rms: Math.sqrt(sq / (3 * N)),
      max,
      positive,
    };
  }
  assert.ok(m1 && m2, key + " must change both native and local RGB");
  const enabled = "ABCD".split("").filter((ink) => a.params["Enable" + ink]);
  assert.deepEqual(enabled, [key === "GrainContrast" ? "A" : "D"]);
  row.cosine = joint / Math.sqrt(m1 * m2);
  // Columns show native low/high then Raster low/high. Copy only measured pixels.
  assert.ok(cut >= height && a.w >= width);
  for (const [column, data] of [
    a.native,
    b.native,
    a.local,
    b.local,
  ].entries()) {
    for (let y = 0; y < height; y++) {
      const offset =
        4 *
        ((y + Math.floor((cut - height) / 2)) * a.w +
          Math.floor((a.w - width) / 2));
      proof.set(
        data.subarray(offset, offset + 4 * width),
        4 * width * ((rows.length * height + y) * 4 + column),
      );
    }
  }
  console.log(key, row.native, row.local, row.cosine);
  rows.push(row);
}
fs.writeFileSync(".private/cap183/grain.json", JSON.stringify(rows, null, 2));

fs.writeFileSync(
  ".private/cap183/grain.png",
  encode({ width: 4 * width, height: 2 * height, data: proof }),
);
