import test from "node:test";
import assert from "node:assert/strict";
import {
  graph,
  pack,
  unpack,
  layer,
  resetOperator,
  operatorFlags,
} from "../app/src/graph.js";
import { catalog, resolveFactory } from "../app/src/recipes.js";
import { spotInks, priorVignetteDefaults, inactive } from "../app/src/spec.js";
import { render } from "../app/src/render.js";
import { fixture } from "./operators/contract.js";
import panel from "../qa/v101/panels124.json" with { type: "json" };
import { stock } from "../scripts/capture/print120.js";
import { expectedDownload } from "../scripts/capture/download.js";
const all = catalog.flatMap((p) => p.node.layers);
const draw = (src, l) => render(src, graph([l])).data;
test("CAP124 Vignette Add and six current instances have separate internal and wrapper state", () => {
  const add = layer(25);
  assert.deepEqual(
    [
      add.operatorVersion,
      add.params.Radius,
      add.params.Strength,
      add.params.Softness,
      add.params.Transparency,
      add.params.Dither,
      add.params.Color,
    ],
    [2, 0.65, 1, 1, 1, 1, "#000000"],
  );
  const current = all.filter((l) => l.id === 25 && !l.archived);
  assert.equal(current.length, 6);
  for (const l of current) {
    const { values: v, outer } = panel[l.slot],
      p = l.params;
    assert.deepEqual([l.blend, l.opacity], ["Normal", 1]);
    assert.deepEqual(outer, ["Blend\nNormal", 100]);
    assert.deepEqual(
      [
        p.Shape,
        p.Radius,
        p.Aspect,
        p.Angle,
        p.CenterX,
        p.CenterY,
        p.Softness,
        p.Transparency,
        p.Color,
        p.Composite,
        p.Strength,
        p.Dither,
      ],
      [
        "Ellipse",
        v[1],
        v[2],
        v[3],
        (1 + v[4][0]) / 2,
        (1 - v[4][1]) / 2,
        v[5],
        v[6],
        v[7],
        v[8] === 6 ? "Overlay" : "Normal",
        v[9],
        +v[10],
      ],
    );
    assert.ok(operatorFlags(l).linearVignette);
    const src = fixture(39, 27, 1);
    assert.deepEqual(draw(src, l), draw(src, layer(25, p)));
    assert.deepEqual(
      draw(src, l),
      draw(src, unpack(pack(graph([l]))).g.layers[0]),
    );
  }
});
test("CAP124 archived Vignette, explicit reset and saved alpha semantics", () => {
  for (const wrapper of [{ legacy9: true }, { legacy10: true }]) {
    const legacy = layer(25, {}, wrapper);
    assert.deepEqual(legacy.params, priorVignetteDefaults);
    assert.equal(legacy.operatorVersion, undefined);
  }
  const archive = all.filter((l) => l.id === 25 && l.archived);
  assert.equal(archive.length, 3);
  for (const l of archive) {
    assert.equal(l.operatorVersion, undefined);
    assert.deepEqual(l.params, priorVignetteDefaults);
    assert.equal(operatorFlags({ ...l, operatorVersion: 2 }), null);
    assert.deepEqual(resetOperator(structuredClone(l)), l);
  }
  const old = layer(
    25,
    { Radius: 0, Strength: 1, Transparency: 0.5 },
    { operatorVersion: undefined },
  );
  delete old.operatorVersion;
  const back = unpack(JSON.parse(JSON.stringify(pack(graph([old]))))).g
    .layers[0];
  assert.deepEqual(back, old);
  const src = fixture(32, 24, 0);
  assert.equal(draw(src, back)[3], 128);
  assert.deepEqual(resetOperator(back), layer(25));
});
test("CAP124 color transparency is independent of source alpha, height scale, center and linear-light blend", () => {
  const width = 128,
    height = 100,
    data = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < data.length; i += 4)
    data[i + 3] = [64, 128, 192, 255][(i >> 2) % 4];
  const src = { width, height, data };
  const op = layer(25, {
    CenterX: 0.5 / width,
    CenterY: 0.5 / height,
    Color: "#ffffff",
    Radius: 0.5,
    Softness: 1,
    Dither: 0,
  });
  const a = draw(src, op);
  assert.equal(a[0], 0);
  assert.equal(a[25 * 4], 188);
  assert.equal(a[25 * width * 4], 188);
  assert.equal(a[50 * 4], 255);
  for (let i = 3; i < data.length; i += 4) assert.equal(a[i], data[i]);
  op.params.Transparency = 0;
  assert.deepEqual(draw(src, op), data);
  op.params.Transparency = 0.85;
  op.params.Strength = 0.7;
  assert.equal(draw(src, op)[50 * 4], 203);
  op.params.Transparent = true;
  assert.ok(draw(src, op)[50 * 4 + 3] < data[50 * 4 + 3]);
});
test("CAP124 internal Overlay blends in light space independently from the outer layer", () => {
  const src = {
    width: 3,
    height: 1,
    data: Uint8ClampedArray.from([
      128, 128, 128, 255, 192, 192, 192, 255, 255, 255, 255, 255,
    ]),
  };
  const op = layer(25, {
    Radius: 0,
    Dither: 0,
    Composite: "Overlay",
    Color: "#000000",
  });
  assert.equal(op.blend, "Normal");
  const out = draw(src, op);
  assert.equal(out[0], 0);
  // 192 sRGB -> .5271 linear. Overlaid black leaves 2*.5271 - 1.
  assert.equal(out[4], 66);
  assert.equal(out[8], 255);
  op.params.Composite = "Normal";
  assert.equal(draw(src, op)[4], 0);
});
test("CAP124 ink mapping is indexed by measured native IDs, never inferred from stored user colors", () => {
  for (const [k, color] of Object.entries(stock)) assert.equal(spotInks[k], color);
  const names = {
    0: "Black",
    4: "Blue",
    13: "Yellow",
    20: "Bright Red",
    30: "Fluorescent Pink",
  };
  let seen = 0;
  const fields = new Map(
    catalog
      .filter((p) => p.node.layers.some((l) => l.id === 58))
      .flatMap((p) =>
        resolveFactory(p.ref).trace.map((t) => [t.slot, t.fields]),
      ),
  );
  for (const l of all.filter((l) => l.id === 58)) {
    const { values: v } = panel[l.slot];
    for (let i = 0; i < 4; i++) {
      const ink = stock[v[6 + i * 9]];
      if (ink) {
        assert.equal(panel[l.slot].inkNames[i], names[v[6 + i * 9]]);
        const key = "Ink" + "ABCD"[i];
        assert.equal(l.params[key], ink);
        assert.equal(fields.get(l.slot)[key].value, ink);
        assert.equal(fields.get(l.slot)[key].source, "CAP120_DRY_SPOT");
      }
    }
    assert.equal(l.operatorVersion, 4);
    seen++;
  }
  assert.equal(seen, 12);
  const custom = layer(58, { InkB: "#2355ad" });
  assert.deepEqual(unpack(pack(graph([custom]))).g.layers[0], custom);
});
test("CAP124 Source Threshold disables paper, legacy Noise accepts high saved weights, capture names are scoped", () => {
  for (const mode of ["Source Fill", "Source Edge"])
    assert.ok(inactive(13, "Paper", { Mode: mode }));
  for (const mode of ["Fill", "Edge"])
    assert.ok(!inactive(13, "Paper", { Mode: mode }));
  const l = layer(
    76,
    { Shadows: 2.34, Mids: 1.5, Highlights: 2.34, Size: 9.47 },
    { operatorVersion: 2 },
  );
  assert.deepEqual(unpack(pack(graph([l]))).g.layers[0], l);
  assert.ok(expectedDownload("raster-vig-photo-effectapp.png"));
  assert.ok(!expectedDownload("raster-vig-unknown-effectapp.png"));
});
