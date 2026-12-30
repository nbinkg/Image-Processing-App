// Requires the same generated bindgen module as tests/wasm156.js.
import assert from "node:assert/strict";
import { fixture, reopen } from "./operators/contract.js";
import { graph, layer, mask } from "../app/src/graph.js";
import { render } from "../app/src/render.js";
import { pilot, supports } from "../app/src/pilot.js";
import { modes } from "../app/src/migration.js";
import { PrefixCache } from "../app/src/accelerate.js";
const executor = pilot("cpu184");
assert.ok(!executor.error, executor.error);
let count = 0;
function check(source, g, label, stage = false) {
  const profile = [],
    a = {},
    b = {};
  const ref = render(source, g, null, {}, null, { palettes: a });
  const trial = render(source, g, null, {}, null, {
    executor,
    profile,
    palettes: b,
  });
  assert.ok(
    profile.some(
      (x) => x.backend === "WASM" && (!stage || x.stage === "composite"),
    ),
    label + " " + JSON.stringify(profile),
  );
  assert.ok(!profile.some((x) => x.backend === "fallback"), label);
  const i = trial.data.findIndex((v, i) => v !== ref.data[i]);
  assert.equal(
    i,
    -1,
    label + " " + i + " " + ref.data[i] + " vs " + trial.data[i],
  );
  assert.deepEqual(a, b);
  count++;
}
const cases = [
  [
    2,
    {
      ApplyMode: "Color",
      Red: [
        [0, 0],
        [50, 68],
        [100, 100],
      ],
    },
  ],
  [
    2,
    {
      ApplyMode: "Luminosity",
      Blue: [
        [0, 0],
        [50, 22],
        [100, 100],
      ],
    },
  ],
  [71, {}],
  [71, { Radius: 5, Strength: -0.5 }],
  [3, { Gamma: 1, Exposure: -1 }],
  [3, { Reinhard: true }],
  [4, { InvertColors: true, PreserveLightness: false }],
  [5, { KeepLuma: true, Zone: "All" }],
  [7, { Invert: true, LumaOnly: false }],
  [8, {}],
  [15, {}],
  [9, { DarkKelvin: 6153, HighlightKelvin: 6878, Gamma: 2.35 }],
  [9, {}],
  [10, {}],
  [10, { Pivot: 0.36, Contrast: 1.27 }],
  [13, {}],
  [13, { Mode: "Edge", Outline: 3, Offset: 2 }],
  [12, {}],
  [12, { Edges: true, Reverse: true }],
  [20, {}],
  [55, {}],
  [16, {}],
  [17, {}],
  [18, {}],
  [21, {}],
  [22, {}],
  [26, {}],
  [27, {}],
  ...[31, 45, 46, 47, 48, 51, 53, 54, 56, 57, 59, 62, 64, 67, 69, 70].map(
    (id) => [id, {}],
  ),
  [28, {}],
  [32, { Warp: 1 }],
  [33, {}],
  [33, { Scale: 10, Round: false }],
  [39, { Angle: 24 }],
  [50, {}],
  [38, {}],
  [40, {}],
  [41, {}],
  [70, { Samples: 3, Box: false, Strength: 0.37 }],
];
for (const [w, h] of [
  [1, 17],
  [33, 1],
  [63, 37],
  [257, 139],
]) {
  const src = fixture(w, h, 2);
  for (const [id, p] of cases) {
    const l = layer(id, p);
    check(src, graph([l]), id + " " + w + " " + JSON.stringify(p));
  }
}
for (const mode of modes)
  for (const pattern of [1, 2]) {
    const l = { ...layer(8), blend: mode, opacity: 0.53, masks: [mask()] };
    check(fixture(65, 39, pattern), graph([l]), mode, true);
  }
const s = fixture(91, 73, 2),
  cache = new PrefixCache();
const g = reopen(graph([layer(8), layer(40), layer(15)]));
for (const v of [0.23, 0.99, 0.23]) {
  g.layers[2].params.Gamma = v;
  assert.deepEqual(
    render(s, g, null, {}, null, { executor, cache }),
    render(s, g),
  );
}
console.log("CAP184 exact", count, "+ cached reopen A/B/A");
const { screens } = await import("../app/src/dither.js");
for (const Pattern of Object.values(screens)) {
  for (const Distance of ["RGB", "OKLab", "Perceptual"]) {
    for (const Scale of [1, 2, 4, 8]) {
      const node = layer(30, {
        Pattern,
        Scale,
        Distance,
        Palette: "Crystals",
        Colors: 18,
      });
      check(s, graph([node]), [Pattern, Scale, Distance].join("/"));
    }
  }
}
check(
  s,
  graph([layer(8), layer(30), layer(30), layer(15)]),
  "dynamic palette prefix",
);
console.log("including cells", count);
const frozen = structuredClone(g);
const draftProfile = [];
assert.deepEqual(
  render(s, g, null, {}, null, { ratio: 0.5, executor, profile: draftProfile }),
  render(s, g, null, {}, null, { ratio: 0.5 }),
);
assert.deepEqual(g, frozen);
assert.equal(pilot(undefined), null);
for (const desc of cases) {
  const node = layer(...desc);
  const unsupported = { ...node, operatorVersion: 999 };
  assert.equal(
    supports(unsupported, { width: 91, height: 73, max: 4096, modern: true }),
    null,
  );
}
