// Local, read-only replay. Native PNGs and all image crops stay in .private.
import fs from "node:fs";
import assert from "node:assert/strict";
import { createCanvas, ImageData } from "@napi-rs/canvas";
import { encode } from "fast-png";
import { sha, png, digest } from "./paper.js";
import { series } from "./series.js";
import { paper121 } from "./paper121.js";
import { initialize, write } from "./store.js";
import { stocks, hashes } from "./stock121.js";
import { outcome, cachedFrame } from "./evaluate.js";
import { edgeResponse } from "./metrics.js";
import { graph, pack, layer } from "../../app/src/graph.js";
import { render } from "../../app/src/render.js";
import { lock } from "../lock.js";
import * as hold from "../../tests/white107/fixtures.js";
import * as echo from "../../tests/echo/fixtures.js";
const engine = digest(lock.engine),
  root = ".private/cap121/" + engine.slice(0, 12) + "/";
fs.mkdirSync(root, { recursive: true });
await stocks();
const start = performance.now();
const proof = { engine, hashes, rows: [], inputs: {}, hits: 0, renders: 0 };
const crops = new Map();
function compare(name, src, native, cut, g, info) {
  assert.ok(
    src.data.length === 4 * src.width * src.height &&
      native.data.length === 4 * native.width * native.height,
  );
  const row = {
    name,
    ...info,
    cut,
    g,
    src: [src.width, src.height, sha(src.data)],
    ref: [native.width, native.height, sha(native.data)],
    results: [],
  };
  const resize = src.width !== native.width || src.height !== native.height;
  const fit = (im) =>
    name.startsWith("Echo")
      ? echo.resize(im, false)
      : hold.resize(im, native.width, native.height);
  const small = resize ? fit(src) : src;
  let frames = [native];
  const base = g.layers.length === 0;
  const paper = (doc) =>
    doc.layers.flatMap((n) => n.layers ?? [n]).find((l) => l.id === 61);
  const first = paper(g);
  for (const rev of base
    ? [1]
    : [first.operatorVersion === 2 && name.startsWith("Echo") ? 2 : 1, 5, 6]) {
    const test = structuredClone(g),
      node = paper(test);
    if (!base) {
      if (rev === 1) delete node.operatorVersion;
      else node.operatorVersion = rev;
    }
    for (const full of resize && !base ? [false, true] : [false]) {
      const source = full ? src : small;
      const { frame, hit, meta } = cachedFrame(
        ".private/cap117/cache",
        { engine, graph: test, source },
        () => ({ frame: render(source, test) }),
      );
      proof[hit ? "hits" : "renders"]++;
      const image = full ? fit(frame) : frame;
      const metrics = outcome(native, image, cut);
      let peak = 0,
        near = 0;
      for (let i = 0; i < 4 * cut * image.width; i++) {
        const delta = Math.abs(native.data[i] - image.data[i]);
        peak = Math.max(peak, delta);
        if (delta <= 1 && i % 4 !== 3) near++;
      }
      const r = {
        rev,
        path: full ? "full-resize" : "direct",
        cache: meta.key,
        rgba: sha(image.data),
        ...metrics,
        peak,
        withinOne: near / (cut * image.width * 3),
      };
      if (["chart3", "half1", "warp"].includes(name)) {
        r.edge = edgeResponse(source, image, 1);
        row.nativeEdge = edgeResponse(source, native, 1);
      }
      row.results.push(r);
      if (!full) frames.push(image);
      if (rev === 6 && !base && ["light", "dark"].includes(name))
        write(root + name + ".preset.json", pack(test));
    }
  }
  if (base && name === "base") assert.equal(row.results[0].miss, 0);
  if (!base) crops.set(name, frames);
  proof.rows.push(row);
  console.log(
    name,
    row.results.map((r) => r.mae.toFixed(3)).join(" "),
    row.results.at(-1).peak,
  );
}
const parent = ".private/capture/white-d0";
for (const kind of [
  "chart",
  "repeat",
  "half",
  "portrait",
  "chart121",
  "photo121",
]) {
  const dir =
    kind === "chart"
      ? parent
      : kind.endsWith("121")
        ? ".private/capture/paper121-" + kind.slice(0, -3)
        : ".private/capture/white110-" + kind;
  const data =
    kind === "chart"
      ? initialize(dir)
      : kind.endsWith("121")
        ? paper121(kind === "photo121").data
        : series(parent, dir, kind).data;
  const load = (f, w, h) => png(fs.readFileSync(dir + "/" + f), w, h);
  const im = load(data.input.file, data.input.width, data.input.height);
  proof.inputs[kind] = {
    input: data.input,
    dir,
    manifest: sha(fs.readFileSync(dir + "/manifest.json")),
  };
  for (const [i, r] of data.cases.entries()) {
    assert.equal(r.status, "COMPLETE");
    const native = load(r.output.file, r.output.width, r.output.height);
    compare(
      kind.endsWith("121") ? r.id : kind + i,
      im,
      native,
      r.output.excludedXYXY[1],
      r.target.graph,
      {
        input: kind,
        state: digest(r.readback),
        file: r.output.file,
        native: r.output.sha256,
      },
    );
  }
}
const frozen = JSON.parse(fs.readFileSync("qa/v101/white107/after.json"));
assert.deepEqual(frozen.files.slice(0, 4), hold.files.slice(0, 4));
for (let [i, ref] of [hold.A, hold.B, hold.C].entries())
  compare(
    "CAP107-" + "ABC"[i],
    hold.src,
    ref,
    572,
    graph(i ? [hold.op(61, 2, i === 2 ? { Contrast: 0 } : {})] : []),
    {
      input: hold.files[0],
      native: hold.files[i + 1].sha,
      state: "historical settings",
    },
  );
const archived = JSON.parse(fs.readFileSync(echo.dir + "after.json"));
for (const n of [0, 12, 13, 5])
  assert.equal(sha(fs.readFileSync(echo.file(n))), archived.files[n]);
const portrait = echo.read(echo.file(0));
for (const n of [12, 13, 5]) {
  const g = graph(n === 12 ? [] : [echo.graphFor(hold.echo, n)]);
  compare("Echo" + n, portrait, echo.read(echo.file(n)), 572, g, {
    input: archived.files[0],
    native: archived.files[n],
    state: "historical settings",
  });
  if (n === 5)
    assert.equal(
      proof.rows
        .at(-1)
        .results.find((x) => x.rev === 2 && x.path === "full-resize").rgba,
      archived.rows.find((r) => r.n === 5 && r.mode === "large").rgba,
    );
}
function sheet(file, panels) {
  const w = 255,
    h = 148;
  const canvas = createCanvas(4 * w, panels.length * (h + 24)),
    c = canvas.getContext("2d");
  c.fillStyle = "#17171b";
  c.fillRect(0, 0, canvas.width, canvas.height);
  c.fillStyle = "white";
  c.font = "13px monospace";
  for (const [j, [name, x, y]] of panels.entries()) {
    const frames = crops.get(name);
    const top = j * (h + 24);
    for (const [k, im] of frames.entries()) {
      assert.ok(
        x + w <= im.width &&
          y + h <= proof.rows.find((r) => r.name === name).cut,
      );
      c.fillText(
        [
          name + " / Native",
          name.startsWith("Echo") ? "Approved v2" : "Standard",
          name.startsWith("black") || name === "dark"
            ? "v5 = Standard Black"
            : "White v5",
          "Stock v6",
        ][k],
        k * w + 6,
        top + 17,
      );
      c.putImageData(
        new ImageData(new Uint8ClampedArray(im.data), im.width, im.height),
        k * w - x,
        top + 24 - y,
        x,
        y,
        w,
        h,
      );
    }
  }
  fs.writeFileSync(root + file + ".png", canvas.toBuffer("image/png"));
}
sheet("comparison", [
  ["chart4", 0, 48],
  ["white2", 0, 68],
  ["black", 254, 68],
  ["blackTone", 254, 68],
  ["chart1", 194, 264],
  ["warp", 220, 264],
  ["half1", 0, 60],
]);
sheet("photos", [
  ["light", 100, 48],
  ["dark", 100, 48],
  ["light", 170, 338],
  ["dark", 170, 338],
  ["CAP107-B", 140, 220],
  ["Echo13", 160, 286],
  ["Echo5", 160, 286],
]);
proof.ms = Math.round(performance.now() - start);
write(root + "results.json", proof);
console.log(root, proof.hits, proof.renders, proof.ms);
