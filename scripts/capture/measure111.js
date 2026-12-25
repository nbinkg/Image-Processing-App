import fs from "node:fs";
import assert from "node:assert/strict";
import { encode } from "fast-png";
import { graph } from "../../app/src/graph.js";
import { render } from "../../app/src/render.js";
import { lock } from "../lock.js";
import { noiseSeries } from "./noise.js";
import { runPath } from "./session.js";
import { initialize, write } from "./store.js";
import { sha, digest, png } from "./paper.js";
import {
  read,
  resize as scaleEcho,
  file,
  score,
  sky,
} from "../../tests/echo/fixtures.js";
import {
  A,
  D,
  src,
  echo,
  files,
  resize as scaleHold,
} from "../../tests/white107/fixtures.js";

// Pin both previously approved private datasets before writing new renders.
const historical = JSON.parse(fs.readFileSync(".private/echo105/after.json"));
for (const id of [0, 5, 11, 12])
  assert.equal(sha(fs.readFileSync(file(id))), historical.files[id]);
const archived = JSON.parse(fs.readFileSync("qa/v101/white107/after.json"));
for (const id of [0, 1, 4]) assert.deepEqual(files[id], archived.files[id]);
const result = {
  engine: digest(lock.engine),
  protocol: sha(fs.readFileSync(new URL(import.meta.url))),
  charts: {},
  photos: {},
};
const dir =
  ".private/cap111/" +
  result.engine.slice(0, 16) +
  "/" +
  result.protocol.slice(0, 16) +
  "/";
fs.mkdirSync(dir, { recursive: true });
function output(name, img) {
  const bytes = Buffer.from(encode(img));
  assert.equal(sha(png(bytes, img.width, img.height).data), sha(img.data));
  fs.writeFileSync(dir + name + ".png", bytes);
  return { sha: sha(bytes), rgba: sha(img.data) };
}
function measure(img, base, box) {
  assert.equal(img.width, base.width);
  assert.equal(img.height, base.height);
  const [x0, y0, x1, y1] = box,
    w = img.width;
  let count = 0,
    y2 = 0,
    rg = 0,
    bias = 0,
    alpha = 0;
  const lag = [0, 0, 0, 0],
    weights = [0, 0, 0, 0],
    delta = new Float64Array(w * img.height);
  for (let y = y0; y < y1; y++)
    for (let x = x0; x < x1; x++) {
      const k = y * w + x,
        i = 4 * k,
        r = img.data[i] - base.data[i],
        g = img.data[i + 1] - base.data[i + 1],
        b = img.data[i + 2] - base.data[i + 2],
        l = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      alpha += +(base.data[i + 3] !== img.data[i + 3]);
      count++;
      delta[k] = l;
      bias += l;
      y2 += l * l;
      rg += (r - g) ** 2;
      for (let j = 0; j < 4; j++) {
        const d = 1 + (j >> 1);
        if ((j % 2 ? y - y0 : x - x0) < d) continue;
        const other = delta[k - d * (j % 2 ? w : 1)];
        lag[j] += l * other;
        weights[j] += (l * l + other * other) / 2;
      }
    }
  return {
    box,
    count,
    Y: Math.sqrt(y2 / count),
    RG: Math.sqrt(rg / count),
    bias: bias / count,
    alpha,
    lag: lag.map((v, i) => v / (weights[i] || 1)),
  };
}
function bands(img, base) {
  const s = img.width / 512,
    area = (box) =>
      measure(
        img,
        base,
        box.map((v) => v * s),
      );
  return {
    gray: area([0, 80, 512, 176]),
    color: area([0, 176, 512, 304]),
    steps: Array.from({ length: 16 }, (_, j) =>
      area([j * 32, 80, j * 32 + 32, 176]),
    ),
  };
}
const fmt = (m) =>
  [m.Y, m.RG, m.lag[0], m.lag[1], m.lag[2]].map((x) => x.toFixed(2)).join("/");
const variants = [1, 2, 3];
function variant(node, rev) {
  const copy = structuredClone(node);
  if (rev === 1) delete copy.operatorVersion;
  else copy.operatorVersion = rev;
  return copy;
}
for (const width of [512, 256]) {
  const root = runPath("noise111-" + width),
    { data } = noiseSeries(root, width);
  assert.ok(data.cases.every((r) => r.status === "COMPLETE"));
  const input = read(root + "/" + data.input.file),
    folder = width === 512 ? runPath("white-d0") : root,
    parent = width === 512 ? initialize(folder) : data;
  assert.equal(data.input.sha256, parent.input.sha256);
  const ref = parent.cases[0];
  assert.equal(ref.target.mode, null);
  const base = read(folder + "/" + ref.output.file);
  const protectedHeight = (width * 13) / 16;
  assert.deepEqual(
    base.data.subarray(0, 4 * width * protectedHeight),
    input.data.subarray(0, 4 * width * protectedHeight),
    "Base ROI must match",
  );
  const row = (result.charts[width] = {
    manifest: sha(fs.readFileSync(root + "/manifest.json")),
    input: data.input,
    base: ref.output,
    baseCheck: measure(base, input, [0, 0, width, (width * 13) / 16]),
    rows: {},
  });
  for (const r of data.cases) {
    if (!r.target.mode) continue;
    const native = read(root + "/" + r.output.file),
      metrics = (row.rows[r.id] = {
        output: r.output,
        state: r.expectedState,
        native: bands(native, base),
        variants: {},
      });
    for (const rev of variants) {
      const layer = variant(r.target.graph.layers[0], rev),
        g = graph([layer]),
        im = render(input, g);
      metrics.variants[rev] = {
        ...bands(im, input),
        g,
        ...output(width + "-" + r.id + "-v" + rev, im),
      };
    }
    console.log(
      width,
      r.id,
      fmt(metrics.native.gray),
      ...variants.map((v) => fmt(metrics.variants[v].gray)),
    );
  }
}
const noise = echo.layers.find((l) => l.id === 76);
for (const [name, source, base, native, scale, hashes] of [
  [
    "Echo",
    read(file(0)),
    read(file(12)),
    read(file(11)),
    (i) => scaleEcho(i, false),
    [0, 12, 11].map((n) => sha(fs.readFileSync(file(n)))),
  ],
  ["holdout", src, A, D, scaleHold, [0, 1, 4].map((n) => files[n].sha)],
]) {
  const scaled = scale(source),
    roi = [0, 0, native.width, 572],
    row = (result.photos[name] = {
      hashes,
      input: [source.width, source.height],
      native: measure(native, base, roi),
      baseCheck: measure(scaled, base, roi),
      variants: {},
    });
  console.log(name, "native", fmt(row.native));
  for (const rev of variants)
    for (const mode of ["direct", "full"]) {
      const g = graph([variant(noise, rev)]),
        im = mode === "direct" ? render(scaled, g) : scale(render(source, g));
      const value = (row.variants[rev + mode] = {
        ...measure(im, scaled, roi),
        g,
        ...output(name + "-" + mode + "-v" + rev, im),
      });
      console.log(name, rev, mode, fmt(value));
    }
  if (name === "Echo") {
    row.sky = measure(native, base, sky);
    const full = scale(render(source, graph([echo])));
    row.approved = {
      ...score(full, read(file(5))),
      ...output("Echo-approved", full),
      ref: sha(fs.readFileSync(file(5))),
    };
    assert.equal(
      row.approved.rgba,
      historical.rows.find((r) => r.n === 5 && r.mode === "large").rgba,
      "Echo105 approved",
    );
    console.log("Echo approved", row.approved.mae);
  }
}
write(dir + "results.json", result);
console.log(dir);
