import { test } from "node:test";
import assert from "node:assert/strict";
import {
  layer,
  graph,
  resetOperator,
  operatorFlags,
  pack,
  unpack,
} from "../app/src/graph.js";
import { catalog } from "../app/src/recipes.js";
import {
  defaults as measured,
  rasterState,
} from "../scripts/capture/solo119.js";
import { render } from "../app/src/render.js";
import { inputs, reopen } from "./operators/contract.js";
const row = (xs) => ({
  width: xs.length,
  height: 1,
  data: Uint8ClampedArray.from(
    xs.flatMap((x) => [...(Array.isArray(x) ? x : [x, x, x]), 255]),
  ),
});
const rgb = (src, id, p) =>
  Array.from(render(src, graph([layer(id, p)])).data).filter(
    (_, i) => i % 4 !== 3,
  );
test("CAP119 measured Add equals reset, graph restores marker absence", () => {
  for (let id of [6, 11, 13]) {
    let { params, wrapper } = rasterState({ id, values: measured[id] });
    const added = layer(id);
    assert.deepEqual(layer(id, params, wrapper), added);
    const legacy = layer(id, {}, { operatorVersion: undefined });
    const loaded = reopen(graph([legacy])).layers[0];
    assert.equal(operatorFlags(loaded), null);
    assert.deepEqual(resetOperator(loaded), added);
    for (let s of inputs) {
      const g = graph([added]),
        im = render(s, reopen(g));
      for (let i = 3; i < s.data.length; i += 4)
        assert.equal(im.data[i], s.data[i]);
    }
  }
  const old = pack(graph([layer(6)]));
  old.renderer = "raster-4";
  old.version = 4;
  for (const k of ["OffsetR", "OffsetG", "OffsetB"])
    delete old.layers[0].params[k];
  assert.equal(unpack(old).g.layers[0].params.OffsetR, 0);
});
test("Color Matrix rows use input RGB and signed offsets in normalized units", () => {
  const params = {
    RR: 0.4,
    RG: 0.1,
    RB: 0.2,
    GR: 0.15,
    GG: 0.6,
    GB: 0.15,
    BR: 0.2,
    BG: 0.25,
    BB: 0.45,
    OffsetR: 0.15,
    OffsetG: -0.05,
    OffsetB: 0.05,
  };
  assert.deepEqual(rgb(row([[80, 120, 160]]), 6, params), [114, 95, 131]);
});
test("Gradient table keeps exact period endpoint and changes after the observed tolerance", () => {
  const pix = rgb(row([0, 85, 86, 170, 255]), 11, { Repeat: 3 });
  assert.deepEqual(pix.slice(0, 6), [255, 0, 0, 0, 128, 255]);
  assert.ok(pix[6] > 230);
  assert.deepEqual(pix.slice(-6), [0, 128, 255, 0, 128, 255]);
});
test("Threshold ties, source preservation, crossings on both sides and expansion", () => {
  for (const [g, v] of [
    [101, 0],
    [119, 0],
    [92, 92],
    [128, 128],
  ])
    assert.equal(rgb(row([g]), 13, { Threshold: g })[0], v);
  assert.deepEqual(
    rgb(
      row([
        [255, 0, 0],
        [0, 255, 0],
        [0, 0, 255],
      ]),
      13,
      {},
    ),
    [0, 0, 0, 0, 255, 0, 0, 0, 0],
  );
  for (const width of [0, 1, 3]) {
    const base = row(Array.from({ length: 16 }, (_, i) => (i < 8 ? 32 : 200)));
    const colors = rgb(base, 13, { Mode: "Edge", Outline: width });
    assert.deepEqual(
      colors.filter((_, i) => i % 3 === 0),
      Array.from({ length: 16 }, (_, i) =>
        Math.abs(i - 7.5) < width + 1 ? 0 : 255,
      ),
    );
  }
});
test("CAP119 roster separates disabled and repeated instances", () => {
  const refs = catalog.filter((r) =>
    r.node.layers.some((l) => [6, 11, 13].includes(l.id)),
  );
  assert.equal(refs.length, 31);
  const slots = refs.flatMap((r) =>
    r.node.layers.filter((l) => [6, 11, 13].includes(l.id)),
  );
  assert.equal(slots.length, 36);
  assert.equal(slots.filter((l) => l.enabled).length, 33);
});
