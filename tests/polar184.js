import assert from "node:assert/strict";
import { fixture, reopen } from "./operators/contract.js";
import { graph, layer, mask } from "../app/src/graph.js";
import { render } from "../app/src/render.js";
import { pilot, supports } from "../app/src/pilot.js";
import { catalog } from "../app/src/recipes.js";
const executor = pilot("cpu184");
const curve = [
  [0, 50],
  [17, 94],
  [89, 25],
  [100, 50],
];
const tests = [];
for (const Strength of [0, 0.01, 0.5, 1])
  tests.push(
    layer(0, {
      Strength,
      Exposure: -1,
      ShadowLight: 1.05,
      LightHighlight: 0.9,
      Tint: "#01ffea",
      Shadows: "#f36821",
      HighlightsSat: 1.5,
    }),
  );
for (const Model of ["HSV", "OKLab"])
  for (const Amount of [0, 0.67, 1])
    tests.push(
      layer(1, {
        Model,
        Amount,
        HueVsSaturation: curve,
        HueVsLight: curve,
        Shift: 5,
        Target: 90,
        Width: 150,
      }),
    );
for (const Angle of [-95, 0, 15, 90])
  for (const Box of [false, true])
    tests.push(
      layer(68, {
        Angle,
        Box,
        BothDirections: !Box,
        Length: 4.33,
        EnableMask: Box,
        MaskRotation: 27,
        BlurOpacity: 0.23,
        InternalBlend: Box ? "Lighten" : "Multiply",
      }),
    );
for (const Angle of [-45, 0, 45, 90]) {
  tests.push(
    layer(23, {
      Angle,
      Intensity: 4,
      HighlightBoost: 1,
      Threshold: 10,
      SampleDensity: 2,
      Length: 13,
      ColorAmount: 0.37,
    }),
  );
  tests.push(
    layer(25, {
      Angle,
      Dither: 1,
      Composite: "Screen",
      Strength: 0.67,
      Aspect: 1.7,
    }),
  );
}
for (const r of catalog)
  for (const l of r.node.layers)
    if (l.enabled && !l.archived && [0, 1, 23, 25, 68].includes(l.id))
      tests.push({ ...l, opacity: 1, blend: "Normal", masks: [] });
let count = 0;
for (const [w, h] of [
  [1, 9],
  [97, 1],
  [61, 57],
  [221, 139],
]) {
  const src = fixture(w, h, 2);
  for (const l of tests) {
    if (process.argv.includes("--light") && ![23, 25].includes(l.id)) continue;
    const g = reopen(graph([l])),
      profile = [];
    const a = render(src, g).data;
    const b = render(src, g, null, {}, null, { executor, profile }).data;
    assert.equal(profile.length, 1);
    assert.equal(profile[0].backend, "WASM", JSON.stringify(profile));
    const i = b.findIndex((v, i) => a[i] !== v);
    assert.equal(i, -1, JSON.stringify([l.id, l.slot, i, a[i], b[i], w, h]));
    count++;
  }
}
for (const id of [0, 1, 23, 25, 68]) {
  const original = layer(id);
  for (const version of [999, 1])
    assert.equal(
      supports(
        { ...original, operatorVersion: version },
        { width: 32, height: 32, max: 4096, modern: true },
      ),
      null,
    );
  const src = fixture(59, 33, 1),
    g = graph([
      { ...original, opacity: 0.37, blend: "Screen", masks: [mask()] },
    ]);
  assert.deepEqual(
    render(src, g, null, {}, null, { executor }),
    render(src, g),
  );
}
console.log(
  "CAP184 polar and motion",
  count,
  "exact plus alpha wrapper and revision guards",
);

// Long synchronous GPU/CPU calls must not suppress the row heartbeat.
assert.equal(
  supports(layer(23, { Rays: 10, SampleDensity: 60 }), {
    width: 3840,
    height: 2160,
    max: 4096,
    modern: true,
  }),
  null,
);
assert.equal(
  supports(layer(25, { Transparent: true }), {
    width: 89,
    height: 61,
    max: 4096,
    modern: true,
  }),
  null,
);
