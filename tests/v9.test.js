import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { decode } from "fast-png";
import { graph, layer, unpack, pack } from "../app/src/graph.js";
import { render } from "../app/src/render.js";
import { resolveFactory, recipes } from "../app/src/recipes.js";
import { PrefixCache } from "../app/src/accelerate.js";
import { staticPalette } from "../app/src/draw.js";
const image = decode(fs.readFileSync("samples/prism8.png"));
const recipe = (n) => recipes[n - 1].node;
const pixel = (r, g, b, a = 255) => ({
  width: 1,
  height: 1,
  data: Uint8ClampedArray.of(r, g, b, a),
});
const gray = (n) => pixel(n, n, n);
test("Dither Indexed respects actual cardinality on empty / uniform / two-bin inputs", () => {
  for (const input of [
    gray(218),
    pixel(0, 1, 2, 0),
    {
      width: 2,
      height: 1,
      data: Uint8ClampedArray.of(20, 40, 60, 255, 255, 255, 255, 125),
    },
  ]) {
    // Keep the v9 first-cell threshold explicit. Fresh Pattern 0 is seeded now.
    const l = layer(
        30,
        { Distance: "Indexed", Colors: 18, Pattern: "Bayer" },
        { uid: "d" },
      ),
      palettes = {};
    const out = render(input, graph([l]), null, {}, null, { palettes }).data;
    assert.equal(palettes.d.length, input.width);
    assert.equal(out.at(-1), input.data.at(-1));
    assert.ok(
      out.slice(0, 3).every((v, k) => !input.data[3] || v === input.data[k]),
    );
  }
});
test("Palette reflects actual layer input and survives prefix hit and source change", () => {
  const cache = new PrefixCache(),
    l = layer(30, {}, { uid: "d" }),
    g = graph([layer(3, { Exposure: -1 }), l]);
  const run = (src) => {
    const palettes = {};
    const out = render(src, g, null, {}, null, { cache, palettes });
    return { palettes, out };
  };
  const first = run(image);
  assert.deepEqual(run(image), first);
  assert.notDeepEqual(run(gray(96)).palettes, first.palettes);
  assert.deepEqual(run(image), first);
  Object.assign(l.params, { Palette: "Custom", Swatches: first.palettes.d });
  assert.deepEqual(staticPalette(l.params), first.palettes.d);
  assert.deepEqual(run(image).out, first.out);
});
test("Signed Transform and background alpha. Rotation and scaling do not stretch the last row", () => {
  const src = {
    width: 8,
    height: 8,
    data: new Uint8ClampedArray(256).fill(255),
  };
  src.data[4 * (4 * 8 + 4) + 3] = 96;
  const l = layer(49, {
    Rotation: 0,
    Scale: 0.5,
    Transparent: true,
    Background: "#112233",
    BackgroundAlpha: 0.5,
  });
  const out = render(src, graph([l])).data;
  for (let y = 0; y < 8; y++)
    for (let x = 0; x < 8; x++)
      if (x < 2 || x >= 6 || y < 2 || y >= 6)
        assert.deepEqual(
          [...out.slice((8 * y + x) * 4, (8 * y + x) * 4 + 4)],
          [17, 34, 51, 128],
        );
  l.params.Scale = 1;
  assert.deepEqual(render(src, graph([l])).data, src.data);
  const group = recipe(15);
  assert.equal(group.layers[3].params.Scale, 2 ** -0.31);
  assert.equal(group.layers[3].params.Background, "#f0ede6");
  assert.deepEqual(
    ["HueVsHue", "HueVsSaturation", "HueVsLight"].map(
      (k) => group.layers[6].params[k].length,
    ),
    [5, 4, 3],
  );
});
test("Echo gray 128 uses panel curves, Gameboy keeps four independent inks", () => {
  const out = render(gray(128), graph([recipe(6).layers[2]])).data;
  assert.ok(
    [130, 119, 138].every((v, k) => Math.abs(v - out[k]) <= 2),
    String(out),
  );
  const l = recipe(40).layers[1];
  // Panel step 3 is four rendered pixels. Old saved graphs retain 3 px.
  assert.equal(l.params.Scale, 4);
  assert.equal(l.params.Pattern, "Bayer");
  assert.deepEqual(l.params.Swatches, [
    "#0f0f0f",
    "#465d84",
    "#93ca61",
    "#f0f0f0",
  ]);
  assert.equal(l.params.Palette, "Custom");
});
test("All candidate assignments resolve by slot, survive pack/unpack and leave factory unchanged", () => {
  const frozen = JSON.stringify(recipes);
  for (const r of recipes) {
    const a = resolveFactory(r.ref, undefined, "candidate");
    const b = unpack(pack(a.graph)).g;
    assert.deepEqual(b, a.graph);
    for (const [i, q] of a.trace.entries())
      for (const [k, f] of Object.entries(q.fields))
        assert.deepEqual(f.value, b.layers[0].layers[i].params[k]);
  }
  assert.equal(frozen, JSON.stringify(recipes));
});
test("Version 8 Adaptive and Luma do not migrate as legacy v7 modes", () => {
  const g = graph([layer(30, { Distance: "Luma" }), layer(49)]);
  const input = { ...pack(g), version: 8, renderer: "raster-8" };
  delete input.layers[1].params.Background;
  delete input.layers[1].params.BackgroundAlpha;
  const prior = structuredClone(input);
  const upgraded = unpack(input).g;
  assert.equal(upgraded.layers[1].params.BackgroundAlpha, 0);
  assert.equal(upgraded.layers[0].params.Distance, "Luma");
  assert.equal(upgraded.layers[0].params.Palette, "Adaptive");
  assert.deepEqual(prior, input);
});
test("Previous Adaptive sampling path remains renderable and independent of UI inspection", () => {
  const l = layer(30, { Palette: "Adaptive v7" }, { uid: "old" }),
    g = graph([l]),
    palettes = {};
  const a = render(image, g, null, {}, null, { palettes });
  assert.equal(palettes.old.length, 18);
  assert.deepEqual(render(image, g).data, a.data);
});
test("Signed ink isolations match the direction of the two UI patch sweeps", () => {
  const src = decode(fs.readFileSync("samples/patch9.png"));
  const p = recipe(15).layers[1].params;
  assert.equal(p.Separation, "Hue lightness");
  assert.deepEqual([p.ShiftX, p.ShiftY], [0, 0]);
  for (const operatorVersion of [undefined, 4])
    for (const [Solo, k, y] of [
      ["A", "ARed", 0],
      ["B", "BGreen", 16],
    ]) {
      const plate = (n) =>
        render(
          src,
          graph([
            layer(58, { ...p, Solo, Grain: 0, [k]: n }, { operatorVersion }),
          ]),
        ).data;
      const low = plate(-2),
        high = plate(3),
        pos = y * src.width * 4;
      assert.ok(high[pos + 2] > low[pos + 2] + 100);
      assert.deepEqual(
        high.slice(pos, pos + 3),
        // At zero tone v4 still lays InkScatter of this ink over the paper.
        operatorVersion === 4
          ? Uint8ClampedArray.from([240, 237, 230], (paper, i) => {
              const ink = parseInt(
                p["Ink" + Solo].slice(1 + i * 2, 3 + i * 2),
                16,
              );
              return paper * (1 - p.InkScatter * (1 - ink / 255));
            })
          : Uint8ClampedArray.of(240, 237, 230),
      );
      assert.deepEqual(
        high.slice(32 * 128 * 4, 48 * 128 * 4),
        low.slice(32 * 128 * 4, 48 * 128 * 4),
      );
    }
});
test("Paper coordinates at common grid points retain pattern and fiber phase", () => {
  const node = layer(55, {
    Pattern: "Linen",
    PatternSize: 17,
    FiberLength: 13,
    FiberAmount: 0,
    Density: 1,
    Fiber: 0.6,
    Mottling: 0,
    Felt: 0,
    Relief: 0.7,
  });
  const draw = (w) =>
    render(
      { width: w, height: w, data: new Uint8ClampedArray(w * w * 4).fill(255) },
      graph([node]),
    ).data;
  const a = draw(32),
    b = draw(64);
  for (let y = 0; y < 32; y++)
    for (let x = 0; x < 32; x++)
      assert.equal(a[(y * 32 + x) * 4], b[(2 * y * 64 + 2 * x) * 4]);
});
test("Curves uses its own component mode before outer layer opacity and blend", () => {
  const [first, ...others] = recipe(15).layers;
  assert.equal(first.params.ApplyMode, "Luminosity");
  assert.equal(others.at(-1).params.ApplyMode, "Normal");
  assert.equal(first.blend, "Normal");
  const src = pixel(72, 99, 114, 123);
  const run = (mode, opacity = 1, operatorVersion) =>
    render(
      src,
      graph([
        layer(
          2,
          {
            Red: [
              [0, 0],
              [50, 78],
              [100, 100],
            ],
            ApplyMode: mode,
          },
          { opacity, operatorVersion },
        ),
      ]),
    ).data;
  const a = run("Normal"),
    b = run("Color"),
    c = run("Luminosity");
  const luminance = (d) => 0.3 * d[0] + 0.59 * d[1] + 0.11 * d[2];
  assert.ok(Math.abs(luminance(b) - luminance(src.data)) < 1);
  assert.ok(Math.abs(luminance(c) - luminance(a)) < 1);
  assert.equal(c[1] - c[0], 99 - 72);
  assert.equal(c[3], 123);
  assert.notDeepEqual(a, c);
  assert.deepEqual(run("Color", 0), src.data);
  const y709 = (d) => 0.2126 * d[0] + 0.7152 * d[1] + 0.0722 * d[2];
  assert.ok(Math.abs(y709(run("Color", 1, 2)) - y709(src.data)) < 1);
  assert.ok(Math.abs(y709(run("Luminosity", 1, 2)) - y709(a)) < 1);
  const archived = pack(graph([layer(2, {}, { operatorVersion: undefined })]));
  archived.version = 8;
  archived.renderer = "raster-8";
  delete archived.layers[0].params.ApplyMode;
  assert.equal(unpack(archived).g.layers[0].params.ApplyMode, "Normal");
});
