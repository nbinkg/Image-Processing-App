import test from "node:test";
import assert from "node:assert/strict";
import {
  layer,
  graph,
  pack,
  unpack,
  operatorFlags,
  resetOperator,
} from "../app/src/graph.js";
import { render } from "../app/src/render.js";
import { catalog } from "../app/src/recipes.js";
import { ditherSettings, screens } from "../app/src/dither.js";
const p = ditherSettings(
  { Palette: "Crystals", Colors: 18, Gamma: 0.6, Strength: 2, Scale: 1 },
  { pattern: 21, distance: 1 },
);
const src = { width: 80, height: 3, data: new Uint8ClampedArray(80 * 3 * 4) };
const at = (x, y) => 4 * (x + y * src.width);
// CAP117 quant-dots. After gamma and screen offset, red falls to -10.111
// in the first patch and green rises to 259.211 in the second.
src.data.set([26, 78, 186, 255], at(26, 0));
src.data.set([79, 247, 85, 255], at(79, 2));
src.data.set([79, 247, 85, 61], at(71, 2));
const run = (n) => render(src, graph([n])).data;
const sample = (d, x, y) => [...d.slice(at(x, y), at(x, y) + 4)];
test("CAP181 P21/weighted bounds screen targets before choosing the ink. v5 and Archived retain original assignments", () => {
  const fresh = layer(30, p);
  assert.equal(fresh.operatorVersion, 8);
  assert.equal(operatorFlags(fresh).boundedDither, true);
  const next = run(fresh);
  assert.deepEqual(sample(next, 26, 0), [36, 36, 61, 255]);
  assert.deepEqual(sample(next, 79, 2), [82, 162, 151, 255]);
  assert.deepEqual(sample(next, 71, 2), [82, 162, 151, 61]);
  for (const wrapper of [{ operatorVersion: 5 }, { archived: true }]) {
    const n = layer(30, p, wrapper);
    assert.equal(n.operatorVersion, 5);
    const original = run(n);
    assert.deepEqual(sample(original, 26, 0), [1, 63, 175, 255]);
    assert.deepEqual(sample(original, 79, 2), [160, 213, 194, 255]);
    const loaded = unpack(pack(graph([n]))).g.layers[0];
    assert.deepEqual(loaded, n);
    assert.deepEqual(run(loaded), original);
    const reset = resetOperator(loaded);
    assert.equal(reset.operatorVersion, n.archived ? 5 : 8);
    reset.params = { ...fresh.params };
    assert.deepEqual(run(reset), n.archived ? original : next);
  }
});
test("CAP181 no RGB, OKLab, alternate screen or zero strength drift, only two fresh clustered slots eligible", () => {
  for (const edit of [
    { Distance: "RGB" },
    { Distance: "OKLab" },
    { Strength: 0 },
    ...Object.values(screens)
      .filter((s) => s !== screens[21])
      .map((Pattern) => ({ Pattern })),
  ]) {
    const n = layer(30, { ...p, ...edit });
    assert.deepEqual(
      run(n),
      run({ ...n, operatorVersion: 5 }),
      JSON.stringify(edit),
    );
  }
  const selected = catalog.flatMap((r) =>
    r.node.layers.filter((l) => l.id === 30 && operatorFlags(l)?.boundedDither),
  );
  assert.deepEqual(selected.map((l) => l.slot).sort(), [
    "s24df4fb0804b",
    "se32d58c67d11",
  ]);
  for (const n of selected)
    assert.deepEqual(
      run({ ...n, blend: "Normal", opacity: 1, masks: [] }),
      run(layer(30, p)),
    );
});
