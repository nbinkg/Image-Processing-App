import { fixture, reopen } from "./operators/contract.js";
import { layer, graph } from "../app/src/graph.js";
import { render } from "../app/src/render.js";
import { pilot } from "../app/src/pilot.js";
import { catalog } from "../app/src/recipes.js";
import { prepareRiso } from "../app/src/risoStock.js";
import { stocks, decodeStock } from "../scripts/capture/stock121.js";
import assert from "node:assert/strict";
const ids =
  process.argv[1].endsWith("routes185.js") && process.argv.length > 2
    ? process.argv.slice(2).map(Number)
    : [
        2, 3, 14, 19, 20, 25, 29, 30, 34, 35, 36, 40, 42, 43, 44, 48, 49, 51,
        52, 54, 58, 60, 61, 63, 65, 66, 72, 74, 75,
      ];
const nodes = catalog
  .flatMap((r) => r.node.layers)
  .filter(
    (l) => l.enabled && ids.includes(l.id) && ![44, 65, 75].includes(l.id),
  );
const layers = [...nodes, ...ids.map((id) => layer(id))];
if (ids.includes(61)) await stocks();
await prepareRiso(layers, decodeStock);
const executor = pilot("cpu184");
const covered = {},
  diff = [],
  skipped = [];
for (let node of layers) {
  const l = { ...node, opacity: 1, blend: "Normal", masks: [] },
    g = reopen(graph([l]));
  let ran = false;
  for (let [w, h] of [
    [47, 31],
    [88, 67],
    [128, 95],
    ...(l.id === 60 ? [[323, 481]] : []),
  ]) {
    const s = fixture(w, h, 2),
      profile = [],
      a = {},
      b = {};
    const ref = render(s, g, null, {}, null, { palettes: a });
    const out = render(s, g, null, {}, null, {
      executor,
      profile,
      palettes: b,
    });
    assert.deepEqual(a, b);
    assert.ok(
      !profile.some((x) => x.backend === "fallback"),
      JSON.stringify([node.slot, profile]),
    );
    const i = out.data.findIndex((x, i) => ref.data[i] !== x);
    if (i >= 0) diff.push([node.id, node.slot, w, i, ref.data[i], out.data[i]]);
    if (profile.some((x) => x.backend === "WASM")) {
      ran = true;
      covered[node.id] = (covered[node.id] || 0) + 1;
    }
  }
  if (!ran) skipped.push([node.id, node.slot ?? "add"]);
}
console.log(
  JSON.stringify({
    covered,
    skipped,
    differences: diff.length,
    first: diff.slice(0, 12),
  }),
);
assert.deepEqual(skipped, []);
assert.equal(diff.length, 0);
for (let id of ids) assert.ok(covered[id] > 0, "no WASM " + id);

// Exercise the opacity fence before a second layer and the nontrivial K
// prefilter. An auxiliary composite is not proof of kernel dispatch.
if (ids.includes(52)) {
  const src = fixture(91, 71, 2),
    g = reopen(
      graph([
        layer(52, {
          RotateZ: 23,
          CameraZoom: -1.28,
          FOV: 60,
          BackgroundAlpha: 0,
        }),
        layer(2, {
          Master: [
            [0, 3],
            [50, 71],
            [100, 94],
          ],
        }),
        layer(72, { Radius: 2 }),
      ]),
    );
  const profile = [],
    a = render(src, g),
    b = render(src, g, null, {}, null, { executor, profile });
  assert.deepEqual(b, a);
  assert.ok(a.data.some((x, i) => i % 4 === 3 && x === 0));
  assert.deepEqual(
    profile.map((s) => s.backend + ":" + s.id),
    ["WASM:52", "WASM:2", "WASM:72"],
  );
}
if (ids.includes(42)) {
  for (const Stone of [
    "Crystal",
    "Prism",
    "Diamond",
    "Drop",
    "Quartz",
    "Kaleidoscope",
    "Strips",
    "Wedge",
    "Ball",
    "Rod",
    "Lens",
    "Melted glass",
  ]) {
    const src = fixture(73, 57, 1),
      g = graph([layer(42, { Stone })]),
      profile = [];
    for (let i = 3; i < src.data.length; i += 4)
      if (!src.data[i]) src.data.fill(0, i - 3, i);
    assert.deepEqual(
      render(src, g, null, {}, null, { executor, profile }),
      render(src, g),
      Stone,
    );
    assert.equal(profile[0].variant, "glass");
  }
}
