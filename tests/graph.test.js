import test from "node:test";
import assert from "node:assert/strict";
import {
  layer,
  mask,
  group,
  graph,
  validate,
  pack,
  unpack,
  timeline,
} from "../app/src/graph.js";
import { recipes } from "../app/src/recipes.js";
import { specs } from "../app/src/spec.js";
import { render, coverage } from "../app/src/render.js";
import { flatten } from "../app/src/io.js";
import { encode, decode } from "fast-png";
import fs from "node:fs";
const row = (values, a = 255) => ({
  width: values.length,
  height: 1,
  data: new Uint8ClampedArray(values.flatMap((v) => [v, v, v, a])),
});
const src = row([0, 121, 60, 80, 255, 130, 98, 35, 251]);
const out = (s, ...ls) => render(s, graph(ls)).data;
const bytes = (a, b) =>
  assert.equal(Buffer.compare(Buffer.from(a), Buffer.from(b)), 0);
test("Pixel sort by contiguous selection, both directions and rotated axes", () => {
  let run = (Angle, src1 = src) =>
    out(src1, layer(34, { Low: 0.2, High: 0.6, Angle }));
  assert.deepEqual(run(0), row([0, 60, 80, 121, 255, 98, 130, 35, 251]).data);
  assert.deepEqual(run(180), row([0, 121, 80, 60, 255, 130, 98, 35, 251]).data);
  assert.deepEqual(run(90, { ...src, width: 1, height: 9 }), run(0));
  assert.deepEqual(run(360), run(0));
});
test("Wrapper, group, inverse, intersections and mask opacity", () => {
  const s = row([60, 60, 60, 60, 60], 128),
    f = layer(3, { Exposure: 1, Gamma: 1 }),
    m = mask("Shape", { size: 0.25, feather: 0 });
  for (let w of [{ enabled: false }, { opacity: 0 }])
    assert.deepEqual(out(s, { ...f, ...w }), s.data);
  assert.deepEqual(
    out(s, { ...group("g", [f]), masks: [m] }),
    row([60, 120, 120, 120, 60], 128).data,
  );
  assert.deepEqual(
    out(s, { ...f, masks: [{ ...m, invert: true }] }),
    row([120, 60, 60, 60, 120], 128).data,
  );
  assert.deepEqual(
    out(s, { ...f, masks: [{ ...m, opacity: 0.5 }], opacity: 0.5 }),
    row([60, 75, 75, 75, 60], 128).data,
  );
  for (let [operation, v] of [
    ["Subtract", 0],
    ["Intersect", 1],
  ])
    assert.equal(coverage([m, { ...m, operation }], s.data, 8, 5, 1), v);
  assert.equal(coverage([mask("Gradient")], s.data, 8, 5, 1), 0.5);
  assert.equal(
    coverage([mask("Color", { color: "#3c3c3c" })], s.data, 8, 5, 1),
    1,
  );
  let l = layer(75, { Mix: 0.28 }, { blend: "Screen" });
  out(s, l);
  assert.equal(l.params.Mix, 0.28);
  assert.deepEqual(
    out(s, { ...f, blend: "Multiply" }),
    row([74, 74, 74, 74, 74], 128).data,
  );
});
test("Tone landmark does not move and order matters", () => {
  const s = row([0, 0, 0, 246, 0, 0, 0]),
    a = layer(72, { Radius: 2 }),
    b = layer(13);
  for (let id of [2, 3, 7, 10, 14, 15]) {
    let d = out(s, layer(id)).filter((_, i) => i % 4 === 0);
    assert.equal(d.indexOf(Math.max(...d)), 3);
  }
  assert.notDeepEqual(out(s, a, b), out(s, b, a));
});
test("Repeatable seed, A B A, graph integrity", () => {
  let g = graph([layer(76, { Seed: 123 }), recipes[4].node], [0, 0, 0.6, 1]);
  let s = timeline(g);
  s.commit(graph());
  s.undo();
  assert.equal(s.value, g);
  s.redo();
  assert.deepEqual(s.value, graph());
  let a = out(src, layer(76, { Seed: 7 })),
    b = out(src, layer(76, { Seed: 8 }));
  assert.notDeepEqual(a, b);
  assert.deepEqual(out(src, layer(76, { Seed: 7 })), a);
  let p = pack(g, { name: "a.png", data: "sensitive" });
  assert.deepEqual(unpack(JSON.parse(JSON.stringify(p))).g, g);
  let preset = pack(g);
  assert.ok(!preset.crop && !JSON.stringify(preset).includes("sensitive"));
  assert.throws(() => unpack({ ...p, version: 99 }));
  assert.throws(() => validate(graph([{ ...layer(1), id: 104 }])));
  assert.throws(() =>
    validate(graph([layer(35, { Offsets: "not an offset" })])),
  );
});
test("Alpha glyphs roundtrip and premultiplied blur on black and white", () => {
  let s = decode(fs.readFileSync("samples/alpha.png")),
    d = render(s, graph());
  bytes(s.data, d.data);
  let decoded = decode(encode(d));
  bytes(decoded.data, s.data);
  let edges = 0;
  for (let bg of ["#000000", "#ffffff"]) {
    let f = flatten(new Uint8ClampedArray(decoded.data), bg);
    for (let i = 0; i < s.data.length; i += 4) {
      let a = s.data[i + 3] / 255;
      if (a === 0 || a === 1) continue;
      edges++;
      for (let k = 0; k < 3; k++)
        assert.ok(
          Math.abs(
            f[i + k] -
              s.data[i + k] * a -
              (bg === "#ffffff" ? 255 : 0) * (1 - a),
          ) <= 0.501,
        );
    }
    let result = out(
      {
        width: 3,
        height: 1,
        data: new Uint8ClampedArray([0, 0, 0, 0, 255, 98, 2, 255, 0, 0, 0, 0]),
      },
      layer(72, { Radius: 1 }, { operatorVersion: undefined }),
    );
    assert.deepEqual([...result.slice(0, 3)], [255, 98, 2]);
  }
  assert.ok(edges > 1000);
  console.log("semi-transparent samples per matte", edges / 2);
});
test("Independent complete recipe structures", () => {
  assert.equal(specs.length, 77);
  assert.equal(recipes.length, 143);
  for (let r of recipes) validate(graph([r.node]));
  assert.equal(
    new Set(recipes.map((r) => JSON.stringify(r.node.layers))).size,
    143,
  );
  assert.equal(recipes[4].node.layers.filter((l) => l.enabled).length, 6);
});
