import test from "node:test";
import assert from "node:assert/strict";
import { catalog, resolveFactory } from "../app/src/recipes.js";
import {
  layer,
  graph,
  pack,
  unpack,
  resetOperator,
  validate,
} from "../app/src/graph.js";
import { render } from "../app/src/render.js";
import { PrefixCache } from "../app/src/accelerate.js";
import { specs } from "../app/src/spec.js";
import panels from "../qa/v101/panels126.json" with { type: "json" };
import book from "../app/src/recipe-settings.json" with { type: "json" };
const source = {
  width: 3,
  height: 1,
  data: new Uint8ClampedArray([
    185, 65, 65, 255, 65, 185, 65, 128, 65, 65, 185, 1,
  ]),
};
const draw = (l, cache) => [
  ...render(source, graph([l]), null, {}, null, { cache }).data,
];
const reversed = { Black: 255, White: 0, LumaOnly: true };
test("CAP126 ordered Levels and encoded luma preserve chroma and alpha, with a separate historical revision", () => {
  const cache = new PrefixCache();
  const fresh = layer(7, reversed);
  const old = structuredClone(fresh);
  delete old.operatorVersion;
  const saved = unpack(JSON.parse(JSON.stringify(pack(graph([old]))))).g
    .layers[0];
  assert.deepEqual(saved, old);
  const rgb = [250, 130, 130, 255, 70, 190, 70, 128, 130, 130, 250, 1];
  assert.deepEqual(draw(fresh, cache), rgb);
  assert.deepEqual(
    draw(saved, cache),
    [255, 139, 139, 255, 18, 138, 18, 128, 173, 173, 255, 1],
  );
  assert.deepEqual(draw(fresh, cache), rgb);
  assert.deepEqual(
    draw(layer(7, { OutputBlack: 255, OutputWhite: 0, LumaOnly: true })),
    rgb,
  );
  assert.deepEqual(draw(layer(7, { ...reversed, Invert: true })), [
    ...source.data,
  ]);
  assert.deepEqual(
    draw(
      layer(7, { ...reversed, LumaOnly: false, Gamma: 1.04, OutputBlack: 36 }),
    ).slice(0, 4),
    [99, 201, 201, 255],
  );
});
test("CAP126 Levels Add, Reset and midpoint limits, including project-era gamma", () => {
  const add = layer(7);
  assert.deepEqual(add, resolveFactory("effect:levels").node);
  assert.deepEqual(draw(add), [...source.data]);
  const old = layer(7, { Gamma: 0.1, Black: 24, White: 235 });
  delete old.operatorVersion;
  assert.deepEqual(resetOperator(unpack(pack(graph([old]))).g.layers[0]), add);
  assert.equal(old.params.Gamma, 0.1);
  assert.equal(specs[7].controls.Gamma.max, 5);
  assert.equal(specs[8].controls.Gamma.max, 3);
  for (const Gamma of [0.2, 4, 5]) validate(graph([layer(7, { Gamma })]));
  for (const Gamma of [0.19, 5.01])
    assert.throws(() => validate(graph([layer(7, { Gamma })])));
  const src = {
    width: 1,
    height: 1,
    data: new Uint8ClampedArray([64, 64, 64, 255]),
  };
  assert.equal(render(src, graph([layer(7, { Gamma: 4 })])).data[0], 180);
});
test("CAP126 all 26 fresh Levels slots respect endpoint order independently of duplicate names and frame", () => {
  let count = 0,
    inversions = 0;
  const drift = [];
  for (const { ref, node } of catalog) {
    for (const l of node.layers.filter((x) => x.id === 7)) {
      count++;
      const [name, frame, [input, gamma, output, luma]] = panels[l.slot];
      assert.equal(ref, "preset:" + name);
      const p = l.params;
      assert.equal(l.operatorVersion, 2);
      assert.equal(p.Invert, false);
      assert.equal(luma, p.LumaOnly);
      const pair = (a) => a.map((x) => Math.round(Math.abs(x) * 255));
      const measured = [...pair(input), gamma, ...pair(output)];
      if (
        measured.join() !==
        [p.Black, p.White, p.Gamma, p.OutputBlack, p.OutputWhite].join()
      ) {
        assert.notEqual(frame, "UNKNOWN");
        drift.push(name);
      }
      const imported = book.presets[ref].slots[l.slot];
      if (imported.params.Invert) {
        assert.ok(input[0] > -input[1] || output[0] > -output[1]);
        const field = resolveFactory(ref).trace.find((x) => x.slot === l.slot)
          .fields.Invert;
        assert.equal(field.source, "CAP126_ORDERED_ENDPOINTS");
        inversions++;
      }
    }
  }
  assert.deepEqual([count, inversions], [26, 6]);
  assert.deepEqual(drift.sort(), ["receipt scans", "strobe"]);
});
