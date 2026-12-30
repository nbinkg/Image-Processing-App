import test from "node:test";
import assert from "node:assert/strict";
import { layer, graph, operatorFlags } from "../app/src/graph.js";
import { render } from "../app/src/render.js";
import { sampledAdaptive } from "../app/src/draw.js";
import { spotInks, spotNames, inactive } from "../app/src/spec.js";
import { risographInks } from "../app/src/inspector.js";
import { catalog, resolveFactory } from "../app/src/recipes.js";
import { fixture, reopen } from "./operators/contract.js";
import panel from "../qa/v101/panels124.json" with { type: "json" };
import { PrefixCache } from "../app/src/accelerate.js";

test("Adaptive sampler covers 2–18 without changing old projects, Raster distances or small images", () => {
  const selected = (
    Colors,
    operatorVersion = 7,
    Distance = "Perceptual",
    w = 64,
  ) => {
    const l = layer(
      30,
      { Palette: "Adaptive", Colors, Distance },
      { operatorVersion },
    );
    return sampledAdaptive({ ...l.params, ...operatorFlags(l) }, w, 80);
  };
  for (let n = 2; n <= 18; n++) {
    assert.equal(selected(n), true);
    assert.equal(selected(n, 6), [2, 4, 18].includes(n));
    assert.equal(selected(n, 7, "Indexed"), false);
    assert.equal(selected(n, 7, "Luma"), false);
    assert.equal(selected(n, 7, "Perceptual", 63), false);
  }
  const src = fixture(113, 97, 2),
    op = layer(30, { Palette: "Adaptive", Colors: 8 }),
    cache = new PrefixCache();
  const run = (version, c) =>
    render(src, graph([{ ...op, operatorVersion: version }]), null, {}, null, {
      cache: c,
    }).data;
  for (const v of [6, 7, 6]) assert.deepEqual(run(v, cache), run(v));
  assert.notDeepEqual(run(6), run(7));
});

test("Dry spot IDs, exact names, Inspector colors and per-plate factory provenance agree for 12 slots", () => {
  assert.deepEqual(
    Object.keys(spotInks),
    Array.from({ length: 35 }, (_, i) => String(i)),
  );
  assert.equal(new Set(spotNames).size, 35);
  assert.deepEqual(Object.keys(risographInks), spotNames);
  spotNames.forEach((name, id) =>
    assert.equal(risographInks[name], spotInks[id]),
  );
  assert.equal(spotInks[34], "#e3ed55");
  let count = 0;
  for (const { node, ref } of catalog)
    for (const l of node.layers.filter((l) => l.id === 58)) {
      const { values, inkNames } = panel[l.slot],
        { fields } = resolveFactory(ref).trace.find((t) => t.slot === l.slot);
      for (let i = 0; i < 4; i++) {
        const id = values[6 + 9 * i],
          key = "Ink" + "ABCD"[i];
        assert.equal(spotNames[id], inkNames[i]);
        assert.equal(l.params[key], spotInks[id]);
        assert.equal(fields[key].value, spotInks[id]);
        assert.equal(
          fields[key].source,
          [0, 4, 13, 20, 30].includes(id)
            ? "CAP120_DRY_SPOT"
            : "CAP182_DRY_PLATES",
        );
      }
      count++;
    }
  assert.equal(count, 12);
});

test("Tile variation uses image signal independently of seed at zero noise, respects variation and v2", () => {
  const src = fixture(99, 73, 0),
    params = {
      TileNoise: 0,
      Variation: 1,
      Stroke: 0,
      Marker: "Off",
      UVx: 0.47,
    };
  const run = (p) => render(src, graph([layer(35, { ...params, ...p })])).data;
  assert.deepEqual(run({}), run({ Seed: 24 }));
  assert.notDeepEqual(run({}), run({ TransformSource: "Saturation" }));
  assert.notDeepEqual(run({}), run({ TileNoise: 0.5 }));
  assert.deepEqual(run({ Variation: 0 }), run({ TileNoise: 1, Variation: 0 }));
  assert.ok(inactive(35, "TileNoiseSize", params));
  const old = layer(35, {}, { operatorVersion: 2 });
  assert.equal(old.params.TileNoise, undefined);
  assert.equal(old.params.TransformSource, "Random");
  assert.deepEqual(reopen(graph([old])).layers[0], old);
});

test("Key-only screen phase distinguishes translated marks and leaves CMYK and earlier graphs alone", () => {
  const key = {
    C: false,
    M: false,
    Y: false,
    K: true,
    KAngle: 0,
    KInk: "#000000",
    Frequency: 8,
    Paper: "#ffffff",
    Black: 0.84,
    Gain: 0,
    Ragged: 0,
    Seed: 0,
  };
  const layerK = layer(60, key);
  assert.equal(operatorFlags(layerK).screenedKey, true);
  assert.ok(!operatorFlags(layer(60, { ...key, C: true }))?.screenedKey);
  assert.ok(
    !operatorFlags(layer(60, key, { operatorVersion: 3 }))?.screenedKey,
  );
  const src = fixture(128, 128, 0);
  function minimum(shift) {
    src.data.fill(255);
    for (let y = 62; y < 66; y++)
      for (let x = 62 + shift; x < 66 + shift; x++) {
        const i = 4 * (128 * y + x);
        src.data.fill(0, i, i + 3);
      }
    const result = render(src, graph([layerK])).data;
    let min = 255;
    for (let i = 0; i < result.length; i += 4) min = Math.min(min, result[i]);
    return min;
  }
  assert.ok(minimum(0) > minimum(2));
  assert.deepEqual(reopen(graph([layerK])).layers[0], layerK);
});
