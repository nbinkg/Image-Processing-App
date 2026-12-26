import "../scripts/capture/preload.js";
import test from "node:test";
import assert from "node:assert/strict";
import { graph, layer, group, mask, unpack, pack } from "../app/src/graph.js";
import { render } from "../app/src/render.js";
import { PrefixCache } from "../app/src/accelerate.js";
import { recipes, resolveFactory } from "../app/src/recipes.js";
import { specs } from "../app/src/spec.js";
function make(w, h, fn) {
  const data = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i++) data.set(fn(i % w, Math.floor(i / w)), 4 * i);
  return { width: w, height: h, data };
}
const chart = make(61, 37, (x, y) => [
  x * 4,
  (y * 15) % 256,
  (x * 17 + y * 3) % 256,
  255,
]);
const mono = make(256, 3, (x, y) => [x, x, x, [255, 151, 1][y]]);
import { adaptivePalette } from "../app/src/draw.js";
import { catalog, rasterOriginal } from "../app/src/recipes.js";
import { sha } from "../scripts/lock.js";
const apply = (src, id, params, opts) =>
  render(src, graph([layer(id, params, opts)])).data;
const edge = (w, h) =>
  make(w, h, (x, y) => [
    x % 11 === 1 ? 255 : 9,
    y % 6 === 2 ? 243 : 66,
    x === 8 && y === 6 ? 255 : x % 9 === 3 ? 114 : 0,
    x === 1 ? 90 : 255,
  ]);
test("signed channel magnification is inert without offset, solo stays on channel", () => {
  for (const src of [edge(64, 45), edge(128, 90)])
    for (const Stretch of [-1, 0, 1.3]) {
      const p = { Stretch, RedX: 0, BlueX: 0 };
      assert.deepEqual(apply(src, 40, p), src.data);
      for (const [channel, key] of [
        [0, "RedX"],
        [2, "BlueX"],
      ])
        for (let sign of [-1, 1]) {
          let out = apply(src, 40, { ...p, [key]: sign * 0.1 });
          assert.ok(out.some((b, i) => b !== src.data[i]));
          assert.ok(
            out.every((b, i) => i % 4 === channel || b === src.data[i]),
          );
        }
    }
});
test("twelve distinct bounded stones preserve outside and coverage at both sizes", () => {
  for (const src of [edge(51, 34), edge(102, 68)]) {
    const hashes = new Set();
    for (const Stone of specs[42].controls.Stone.options) {
      const out = apply(src, 42, { Stone, CenterX: 0, CenterY: 0, Scale: 0.8 });
      assert.deepEqual(out.slice(0, 16), src.data.slice(0, 16));
      assert.ok(out.every((n, i) => i % 4 !== 3 || src.data[i] === n));
      hashes.add(sha(out));
    }
    assert.equal(hashes.size, 12);
    assert.deepEqual(apply(src, 42, { CenterX: -2, Scale: 0.4 }), src.data);
  }
});
test("solo registration moves below one pixel on two sizes and grain zero is deterministic", () => {
  for (let w of [240, 480]) {
    let s = make(w, 8, (x) =>
      Array(3)
        .fill((x % 8) * 32)
        .concat(255),
    );
    for (let plate of "ABC") {
      let p = {
        Grain: 0,
        EnableA: false,
        EnableB: false,
        EnableC: false,
        ["Enable" + plate]: true,
      };
      let keys = [0, 0.001, 0.002].map((v) =>
        sha(
          apply(s, 58, {
            ...p,
            [plate === "B" ? "ShiftX" : "Shift" + plate + "X"]: v,
          }),
        ),
      );
      assert.equal(new Set(keys).size, 3, plate + w);
      assert.deepEqual(apply(s, 58, p), apply(s, 58, { ...p, Seed: 80 }));
    }
  }
});
test("same bitmap Base/Scan under rotation or zoom, fit, blend, partial alpha, key and mask", () => {
  let src = edge(47, 39);
  for (let Fit of ["Stretch", "Fill", "Tile"])
    for (let InternalBlend of ["Normal", "Multiply", "Screen"])
      for (let transform of [{ Zoom: 1.3 }, { Rotation: 17 }]) {
        let run = (Source) =>
          render(
            src,
            graph([
              layer(
                75,
                {
                  Source,
                  Fit,
                  InternalBlend,
                  ...transform,
                  Scan: "bitmap",
                  KeyEnabled: true,
                },
                { masks: [mask()] },
              ),
            ]),
            null,
            { bitmap: src },
          ).data;
        assert.equal(
          sha(run("Base")),
          sha(run("Scan")),
          JSON.stringify([Fit, InternalBlend, transform]),
        );
      }
});
test("Adaptive retains four nearby swatches, ignores transparent color, and freezes on Custom", () => {
  const src = make(17, 3, (x) =>
    x === 0 ? [254, 0, 0, 0] : [188, 76, 185 + (x % 4), 255],
  );
  const palette = adaptivePalette(src.data, 18);
  assert.deepEqual(
    palette.map((c) => c[2]),
    [185, 186, 187, 188],
  );
  for (let Distance of ["OKLab", "RGB", "Luma", "Indexed"]) {
    const a = apply(src, 30, { Distance });
    assert.deepEqual(
      a,
      apply(src, 30, {
        Distance,
        Palette: "Custom",
        Swatches: palette.map((c) => "#" + Buffer.from(c).toString("hex")),
      }),
    );
  }
});
test("Paper distortion disabled, Soft bloom at zero, gain pivot and separate chroma delay", () => {
  assert.deepEqual(
    apply(chart, 61, { Distortion: 0 }),
    apply(chart, 61, { Distortion: 0, DistortionScale: 950 }),
  );
  assert.deepEqual(
    apply(chart, 24, { Intensity: 0, Tonemapper: "Soft shoulder" }),
    chart.data,
  );
  assert.deepEqual(
    [...apply(mono, 8, { Red: 1.5, RedMidpoint: 0.25 }).slice(508, 511)],
    [159, 127, 127],
  );
  assert.notEqual(
    sha(apply(chart, 28, { Fringing: 0, ColorShift: 0.5 })),
    sha(apply(chart, 28, { Fringing: 1.5, ColorShift: 0 })),
  );
});
test("Original separate library identity, ordinary editable graph", () => {
  assert.equal(catalog.length, 144);
  assert.equal(recipes.length, 143);
  assert.equal(catalog.at(-1).name, "BridglandDamnman");
  const g = graph([rasterOriginal.node]);
  assert.equal(
    sha(render(chart, g).data),
    sha(render(chart, unpack(pack(g)).g).data),
  );
});
