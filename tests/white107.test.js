import assert from "node:assert/strict";
import test from "node:test";
import {
  graph,
  layer,
  mask,
  pack,
  unpack,
  resetOperator,
} from "../app/src/graph.js";
import { catalog, resolveFactory } from "../app/src/recipes.js";
import { render } from "../app/src/render.js";
import { PrefixCache } from "../app/src/accelerate.js";
import { fixture, inputs } from "./operators/contract.js";
import { encode, decode } from "fast-png";
const draw = (src, l, ctx = {}) =>
  render(src, graph([l]), null, {}, null, ctx).data;
const withPaper = (src, p) =>
  draw(
    src,
    layer(
      61,
      { Mode: "White", Distortion: 0, Amount: 1, ...p },
      { operatorVersion: 3 },
    ),
  );
function flat(v) {
  const s = fixture(64, 48, 0);
  for (let i = 0; i < s.data.length; i += 4) s.data.set([v, v, v, 255], i);
  return s;
}
test("White candidate: ramp slope is retained at zero contrast over arbitrary amount and brightness", () => {
  const src = fixture(64, 21, 0);
  for (const Amount of [0, 0.23, 0.77, 1])
    for (const Brightness of [-0.75, 0.09, 0.8]) {
      const a = withPaper(src, {
        Contrast: 0,
        Amount,
        Brightness,
        TextureScale: 2,
        Seed: 817,
      });
      for (let i = 0; i < a.length; i++)
        assert.ok(
          Math.abs(a[i] - (src.data[i] + (255 - src.data[i]) * 0.5 * Amount)) <=
            0.500001,
        );
    }
});
test("Contrast acts about the paper midpoint before Screen, then Amount. No source tonemapping", () => {
  const dark = flat(0),
    src = inputs[0];
  for (const Contrast of [0, 0.01, 0.5, 1, 1.56, 2, 3]) {
    const p = { Contrast, Brightness: 0.23, Seed: 518 };
    const black = fixture(src.width, src.height, 0);
    black.data.fill(0);
    for (let i = 3; i < black.data.length; i += 4) black.data[i] = 255;
    const field = withPaper(black, p),
      out = withPaper(src, { ...p, Amount: 0.63 });
    for (let i = 0; i < out.length; i++) {
      const base = src.data[i];
      assert.ok(
        Math.abs(out[i] - (base + (((255 - base) * field[i]) / 255) * 0.63)) <=
          1,
      );
    }
    const a = withPaper(dark, p),
      b = withPaper(dark, { ...p, Contrast: Contrast / 2 });
    for (let i = 0; i < a.length; i++)
      if (i % 4 !== 3 && a[i] > 0 && a[i] < 255)
        assert.ok(Math.abs(b[i] - (127.5 + a[i]) / 2) <= 1);
  }
  const a = withPaper(dark, { Brightness: 0.1, Contrast: 1 }),
    b = withPaper(dark, { Brightness: 0.2, Contrast: 1 });
  for (let i = 0; i < a.length; i++)
    if (i % 4 !== 3) assert.ok(Math.abs(b[i] - a[i] - 25.5) <= 0.51);
});
test("Distortion samples only the image, brightness only the material, transparency is stable", () => {
  const p = { Contrast: 1.3, Brightness: 0.12 };
  assert.deepEqual(
    withPaper(flat(47), p),
    withPaper(flat(47), { ...p, Distortion: 9 }),
  );
  const src = inputs[1],
    hidden = structuredClone(src);
  for (let i = 0; i < src.data.length; i += 4)
    if (!src.data[i + 3]) hidden.data.set([100, 20, 255], i);
  const a = withPaper(src, p),
    b = withPaper(src, { ...p, Distortion: 2 });
  assert.notDeepEqual(a, b);
  assert.deepEqual(a, withPaper(src, { ...p, DistortionScale: 910 }));
  assert.deepEqual(b, withPaper(hidden, { ...p, Distortion: 2 }));
  for (let i = 3; i < b.length; i += 4) assert.equal(b[i], src.data[i]);
  assert.deepEqual(
    withPaper(inputs[0], { Amount: 0, Distortion: 20 }),
    inputs[0].data,
  );
});
test("No implicit promotion, same resolved revision renders identically via Add, Reset, preset, save and cache", () => {
  assert.ok(
    !catalog.some((x) =>
      x.node.layers.some((l) => l.id === 61 && l.operatorVersion === 3),
    ),
  );
  const echo = resolveFactory("preset:echo").node;
  const cache = new PrefixCache();
  for (const [id, v] of [
    [61, 4],
    [61, 5],
    [61, 3],
    [61, 2],
    [76, 2],
  ]) {
    const factory = structuredClone(echo.layers.find((l) => l.id === id));
    assert.equal(factory.operatorVersion, layer(id).operatorVersion);
    const add = resolveFactory("effect:" + factory.name.toLowerCase()).node,
      reset = resetOperator(structuredClone(factory));
    for (const l of [add, reset])
      assert.equal(l.operatorVersion, id === 76 ? 4 : 6);
    for (const l of [factory, add, reset]) {
      Object.assign(l, {
        operatorVersion: v,
        params: structuredClone(factory.params),
        masks: [mask("Shape")],
        blend: "Screen",
        opacity: 0.8,
      });
    }
    for (const src of inputs) {
      const plain = draw(src, add);
      for (const l of [factory, reset, add]) {
        const saved = unpack(JSON.parse(JSON.stringify(pack(graph([l]))))).g
          .layers[0];
        assert.equal(saved.operatorVersion, v);
        assert.deepEqual(draw(src, saved), plain);
        assert.deepEqual(draw(src, saved, { cache }), plain);
      }
      assert.deepEqual(
        new Uint8ClampedArray(decode(encode({ ...src, data: plain })).data),
        plain,
      );
    }
  }
  const old = layer(61, { Mode: "Black" });
  delete old.operatorVersion;
  assert.deepEqual(
    draw(inputs[0], old),
    draw(inputs[0], { ...old, operatorVersion: 3 }),
  );
  const prior = {
    ...old,
    legacy10: true,
    params: { ...old.params, Mode: "White" },
  };
  assert.deepEqual(
    draw(inputs[0], prior),
    draw(inputs[0], { ...prior, operatorVersion: 3 }),
  );
});
test("Noise v2 on flat fields: amount, pitch, chroma, tonal weights, floor and seed", () => {
  const noise = (s, p) =>
    draw(
      s,
      layer(
        76,
        { Chroma: 0, Amount: 0.5, Size: 1, ...p },
        { operatorVersion: 2 },
      ),
    );
  const src = flat(128),
    a = noise(src, {}),
    b = noise(src, { Amount: 1 }),
    c = noise(src, { Size: 0.5 }),
    d = noise(src, { Size: 2 });
  for (let i = 0; i < a.length; i += 4) {
    assert.equal(a[i], a[i + 1]);
    assert.equal(a[i], a[i + 2]);
    assert.ok(Math.abs(b[i] - 128 - 2 * (a[i] - 128)) <= 1);
    assert.ok(Math.abs((c[i] - 128) * 2 - (a[i] - 128)) <= 1);
    const x = (i / 4) % 64,
      y = Math.floor(i / 256);
    assert.equal(d[i], a[4 * ((x >> 1) + 64 * (y >> 1))]);
  }
  const chroma = noise(src, { Chroma: 0.7 });
  assert.ok(chroma.some((x, i) => !(i % 4) && x !== chroma[i + 1]));
  assert.notDeepEqual(a, noise(src, { Seed: 4 }));
  assert.deepEqual(a, noise(src, {}));
  assert.deepEqual(noise(src, { Amount: 0 }), src.data);
  assert.deepEqual(noise(flat(30), { Floor: 0.2 }), flat(30).data);
  for (const v of [32, 128, 216]) {
    const s = flat(v),
      t = v / 255,
      ref = noise(s, {});
    for (const [k, f] of [
      ["Shadows", (1 - t) ** 2],
      ["Mids", 2 * t * (1 - t)],
      ["Highlights", t * t],
    ]) {
      const q = noise(s, { Shadows: 0, Mids: 0, Highlights: 0, [k]: 1 });
      for (let i = 0; i < q.length; i += 4)
        assert.ok(Math.abs(q[i] - v - (ref[i] - v) * f) <= 1);
    }
  }
});

test("White v4 opts into signed subpixel displacement only and preserves v3 transfer", () => {
  const run = (src, params, version = 4) =>
    draw(
      src,
      layer(
        61,
        {
          Mode: "White",
          Amount: 0.77,
          Brightness: 0.09,
          Distortion: 1,
          DistortionScale: 500,
          ...params,
        },
        { operatorVersion: version },
      ),
    );
  assert(
    !catalog.some((x) =>
      x.node.layers.some((l) => l.id === 61 && l.operatorVersion === 4),
    ),
  );
  for (const src of inputs) {
    for (const Contrast of [0, 1, 1.56, 3])
      for (const Brightness of [-0.1, 0.09, 0.3]) {
        const p = { Contrast, Brightness, Distortion: 0 };
        assert.deepEqual(run(src, p), run(src, p, 3));
      }
    const hidden = structuredClone(src);
    for (let i = 0; i < src.data.length; i += 4)
      if (!src.data[i + 3]) hidden.data.fill(137, i, i + 3);
    const a = run(src, {});
    assert.deepEqual(a, run(hidden, {}));
    for (let i = 3; i < a.length; i += 4) assert.equal(a[i], src.data[i]);
  }
  for (const level of [0, 47, 255])
    assert.deepEqual(run(flat(level), {}), run(flat(level), { Distortion: 0 }));
  const src = flat(0);
  for (let y = 0; y < src.height; y++)
    for (let x = 0; x < src.width; x++) {
      const i = 4 * (x + y * src.width);
      if (x % 8 >= 4) src.data.fill(255, i, i + 3);
    }
  const params = { Contrast: 3, Brightness: -1 },
    out = run(src, params);
  let changed = 0,
    n = 0;
  for (let i = 0; i < out.length; i += 4) {
    const side = (i / 4) % 4;
    if (side === 1 || side === 2) assert.equal(out[i], src.data[i]);
    else {
      n++;
      changed += out[i] !== src.data[i];
      assert(Math.abs(out[i] - src.data[i]) <= Math.ceil(255 * 0.77 * 0.75));
    }
    assert.equal(out[i], out[i + 1]);
    assert.equal(out[i], out[i + 2]);
  }
  assert(changed / n > 0.35 && changed / n < 0.6);
  assert.deepEqual(out, run(src, params));
  assert.notDeepEqual(out, run(src, { ...params, Seed: 1837 }));
});

test("White v5 screens neutral paper over the bare displaced result without rewriting v3/v4", () => {
  const src = fixture(64, 48, 0);
  const run = (version, p) =>
    draw(
      src,
      layer(
        61,
        { Mode: "White", Distortion: 1, DistortionScale: 500, ...p },
        { operatorVersion: version },
      ),
    );
  assert(
    !catalog.some((x) =>
      x.node.layers.some((l) => l.id === 61 && l.operatorVersion === 5),
    ),
  );
  for (const Amount of [0, 0.35, 0.77, 1]) {
    const bare = run(5, { Contrast: 3, Brightness: -1, Amount });
    assert.deepEqual(bare, run(4, { Contrast: 3, Brightness: -1, Amount }));
    const neutral = run(5, { Contrast: 0, Amount });
    for (let i = 0; i < bare.length; i++)
      if (i % 4 !== 3)
        assert(
          Math.abs(neutral[i] - (bare[i] + ((255 - bare[i]) * Amount) / 2)) <=
            1,
        );
    for (const Contrast of [0, 1, 1.56, 3]) {
      const p = { Amount, Contrast, Distortion: 0, Brightness: 0.09 };
      assert.deepEqual(run(5, p), run(3, p));
    }
  }
  const a = structuredClone(inputs[1]),
    b = structuredClone(a);
  for (let i = 0; i < b.data.length; i += 4)
    if (!b.data[i + 3]) b.data.fill(128, i, i + 3);
  const l = layer(61, { Mode: "White", Distortion: 1 }, { operatorVersion: 5 });
  assert.deepEqual(draw(a, l), draw(b, l));
});
