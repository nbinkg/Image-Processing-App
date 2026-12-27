import test from "node:test";
import assert from "node:assert/strict";
import {
  graph,
  layer,
  resetOperator,
  pack,
  unpack,
  operatorFlags,
} from "../app/src/graph.js";
import { render } from "../app/src/render.js";
import { catalog } from "../app/src/recipes.js";
import { namedInks } from "../app/src/dither.js";
import { resolvePalette, paletteHex } from "../app/src/draw.js";
import panels from "../qa/v101/palettes136.json" with { type: "json" };
const src = {
  width: 1,
  height: 1,
  data: new Uint8ClampedArray([128, 128, 128, 255]),
};
const pixel = (n) => [...render(src, graph([n])).data];
const params = {
  Interpolation: "Natural",
  Red: [
    [0, 75],
    [100, 75],
  ],
  Green: [
    [0, 20],
    [100, 20],
  ],
  Blue: [
    [0, 40],
    [100, 40],
  ],
};
test("Curves internal Rec.709 preserves wrapper weights and historical projects", () => {
  const normal = layer(2, params),
    top = pixel(normal);
  assert.equal(normal.operatorVersion, 2);
  const [r, g, b] = top;
  const oldY = 0.3 * r + 0.59 * g + 0.11 * b,
    Y = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  const expected = (mode, y) => [
    ...[r, g, b].map((c) => Math.round(mode === "Color" ? c + 128 - y : y)),
    255,
  ];
  for (const ApplyMode of ["Color", "Luminosity"]) {
    const fresh = layer(2, { ...params, ApplyMode }),
      historic = structuredClone(fresh);
    delete historic.operatorVersion;
    const reopened = unpack(pack(graph([historic]))).g.layers[0];
    assert.deepEqual(reopened, historic);
    assert.deepEqual(pixel(reopened), expected(ApplyMode, oldY));
    assert.deepEqual(pixel(fresh), expected(ApplyMode, Y));
    assert.deepEqual(
      pixel({ ...normal, blend: ApplyMode }),
      expected(ApplyMode, oldY),
    );
    assert.deepEqual(
      pixel({ ...fresh, opacity: 0.54 }),
      expected(ApplyMode, Y).map((v, k) =>
        k === 3 ? 255 : Math.round(128 + 0.54 * (v - 128)),
      ),
    );
    assert.deepEqual(resetOperator(reopened), layer(2));
  }
});
test("Riso curves preserve the original four functions. Pure blue exercises gamut projection", () => {
  const n = catalog
    .flatMap((r) => r.node.layers)
    .find((l) => l.slot === "sd85c544c8523");
  const image = { ...src, data: new Uint8ClampedArray([0, 0, 241, 255]) };
  const rgba = [...render(image, graph([n])).data];
  assert.equal(rgba[0], rgba[1]);
  assert.ok(Math.abs(rgba[0] - 57) <= 1);
  assert.deepEqual(rgba.slice(2), [255, 255]);
});
test("Five active named palettes use panel order and count. Saved Custom and changed colors survive", () => {
  assert.equal(panels.length, 5);
  for (const panel of panels) {
    const n = catalog
        .flatMap((r) => r.node.layers)
        .find((l) => l.slot === panel.slot),
      p = n.params;
    assert.equal(p.Palette, panel.palette);
    assert.equal(p.Colors, panel.count);
    assert.deepEqual(
      namedInks[p.Palette].split(" ").map((x) => "#" + x),
      panel.colors,
    );
    assert.deepEqual(p.Swatches, panel.colors.slice(0, panel.count));
    const current = resolvePalette({ ...p, ...operatorFlags(n) }).palette;
    assert.deepEqual(paletteHex(p, current), p.Swatches);
    const saved = structuredClone(n);
    saved.params.Palette = "Custom";
    const im = {
      width: 32,
      height: 16,
      data: Uint8ClampedArray.from({ length: 32 * 16 * 4 }, (_, i) =>
        i % 4 === 3 ? 255 : (i * 37) % 256,
      ),
    };
    assert.deepEqual(
      render(im, graph([n])).data,
      render(im, graph([saved])).data,
    );
    saved.params.Swatches[0] = "#123456";
    const loaded = unpack(pack(graph([saved]))).g.layers[0];
    assert.deepEqual(loaded, saved);
    assert.notEqual(loaded.params.Swatches[0], p.Swatches[0]);
  }
});
