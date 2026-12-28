// Gameboy actual preset, including the order of Free's resize vs quantization.
import fs from "node:fs";
import assert from "node:assert/strict";
import { createCanvas, ImageData } from "@napi-rs/canvas";
import { assertReceipt } from "../scripts/capture/series.js";
import { sha, digest } from "../scripts/capture/paper.js";
import { graph } from "../app/src/graph.js";
import { catalog } from "../app/src/recipes.js";
import { render } from "../app/src/render.js";
import { read, resize, file } from "./echo/fixtures.js";
const start = performance.now(),
  dir = process.argv.includes("--cap163")
    ? ".private/cap163/"
    : ".private/cap162/",
  get = (f) => fs.readFileSync(f);
const batch = async (name) => {
  const { dir: path, check } = await import(
    "../scripts/capture/pink131.js?batch=" + name
  );
  const raw = get(path + "/manifest.json"),
    m = JSON.parse(raw);
  const result = {},
    meta = [];
  for (const c of m.cases) {
    const load = (f) => {
      const b = get(path + "/" + f.file);
      assert.equal(sha(b), f.sha256);
      return read(path + "/" + f.file);
    };
    assert.equal(c.status, "COMPLETE");
    const src = load(c.input),
      native = load(c.output),
      { width, height } = native;
    assert.equal(sha(native.data), c.output.rgba);
    assert.deepEqual(
      [src.width, src.height, c.input.crop],
      [c.input.width, c.input.height, "full"],
    );
    assertReceipt(c, get(path + "/" + c.output.file), (s, t) => {
      assert.deepEqual(s.dimensions, [width, height]);
      check(s, { ...t, input: { ...t.input, width, height } });
    });
    const p = c.readback.panels[1];
    if (p) {
      assert.deepEqual(p.numbers.slice(0, 7), [100, 5, 4, 1, 2, 0.9, 3]);
      assert.equal(p.controls[0].text, "Blend\nNormal");
      assert.deepEqual(
        p.controls[4].inputs.slice(0, 4).map((x) => x.value),
        dither.params.Swatches,
      );
    }
    meta.push({
      id: c.id,
      source: c.input.sha256,
      decoded: sha(src.data),
      native: c.output.sha256,
      rgba: c.output.rgba,
      state: c.expectedState,
      size: c.size,
      frame: c.readback.frame,
      ids: c.target.ids,
      preview: c.readback.preview,
    });
    result[c.id] = native;
    result.input = src;
  }
  return { ...result, meta: { name, manifest: sha(raw), cases: meta } };
};
const node = catalog.find((x) => x.ref === "preset:gameboy camera").node;
const [curve, dither] = node.layers;
const run = (src, layers) => render(src, graph(layers));
const quant = (a) => run(a, [dither]);
const small = await batch("game162"),
  big = await batch("game162large");
const smallCut = 500,
  bigCut = 572;
function diff(a, b, cut) {
  assert.deepEqual([a.width, a.height], [b.width, b.height]);
  let max = 0,
    n = 0,
    sum = 0,
    alpha = 0,
    colors = new Set(),
    cells = new Set(),
    offGrid = 0;
  for (let y = 0; y < cut; y++)
    for (let x = 0; x < a.width; x++) {
      const i = 4 * (y * a.width + x);
      let v = 0;
      for (let k = i; k < i + 3; k++) {
        const d = Math.abs(a.data[k] - b.data[k]);
        sum += d;
        max = Math.max(max, d);
        v += d;
      }
      if (a.data[i + 3] !== b.data[i + 3]) alpha++;
      if (v) {
        n++;
        cells.add((y >> 2) * a.width + (x >> 2));
      }
      colors.add((a.data[i] << 16) | (a.data[i + 1] << 8) | a.data[i + 2]);
      if (a.data[i] !== a.data[i - 4 * ((x % 4) + a.width * (y % 4))])
        offGrid++;
    }
  return {
    n,
    cells: cells.size,
    max,
    mae: sum / (cut * a.width * 3),
    alpha,
    colors: colors.size,
    offGrid,
  };
}
function compare(name, images, cut) {
  const { width: w } = images[0][1],
    canvas = createCanvas(w * images.length, cut + 27),
    c = canvas.getContext("2d");
  c.fillStyle = "#12151b";
  c.fillRect(0, 0, canvas.width, canvas.height);
  c.fillStyle = "#fff";
  c.font = "14px sans-serif";
  images.forEach(([label, img], i) => {
    c.fillText(label, w * i + 8, 19);
    c.putImageData(
      new ImageData(new Uint8ClampedArray(img.data), w, img.height),
      w * i,
      27,
    );
  });
  fs.writeFileSync(dir + name + ".png", canvas.toBuffer("image/png"));
  return Object.fromEntries(
    images.map(([label, img]) => [
      label,
      { rgba: sha(img.data), ...diff(img, images[0][1], cut) },
    ]),
  );
}
const a = run(small.input, [curve]),
  b = run(small.input, [node]);
const original = read(file(0)),
  base = read(file(12));
assert.equal(sha(big.input.data), sha(original.data));
const down = resize(big.input, false);
const cells = quant(small.curves);
const out = {
  native: [small.meta, big.meta],
  graph: digest(graph([node])),
  slot: dither.slot,
  small: compare(
    "game-solo",
    [
      ["Native solo", small.solo],
      ["Raster #30", quant(small.input)],
    ],
    smallCut,
  ),
  curve: diff(a, small.curves, smallCut),
  full: compare(
    "game-full",
    [
      ["Native full", small.full],
      ["Raster full", b],
      ["Raster #30 after native Curves", cells],
    ],
    smallCut,
  ),
  large: compare(
    "game-scale",
    [
      ["Native Free 540 x 720", big.solo],
      [
        "Raster original, resized after Dither",
        resize(quant(big.input), false),
      ],
      ["Input resized first, then Raster Dither", quant(down)],
    ],
    bigCut,
  ),
  exactBase: diff(quant(base), big.solo, bigCut),
  area: diff(quant(resize(big.input, true)), big.solo, bigCut),
  base: diff(down, base, bigCut),
};
out.elapsed = performance.now() - start;
fs.writeFileSync(dir + "game.json", JSON.stringify(out, null, 2));
console.log(JSON.stringify({ ...out, native: undefined }, null, 0));
