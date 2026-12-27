// Render the same graph with the freshly built bindgen module in a clean
// checkout. This step is CPU-only. Hardware admission lives in pilot156.js.
import assert from "node:assert/strict";
import { pilot, supports } from "../app/src/pilot.js";
import { graph, layer } from "../app/src/graph.js";
import { fixture, reopen } from "./operators/contract.js";
import { render } from "../app/src/render.js";
import { PrefixCache } from "../app/src/accelerate.js";
const executor = pilot("wasm");
assert.ok(!executor.error, executor.error);
const s = fixture(257, 121, 0),
  cache = new PrefixCache();
const ls = [
  layer(5),
  layer(6),
  layer(3, { Exposure: 1.47 }),
  layer(7, { Gamma: 4, LumaOnly: true }),
];
for (const l of ls) {
  const context = { width: s.width, height: s.height, max: 16384 };
  assert.ok(supports(l, context));
  for (const patch of [
    { opaque: false },
    { width: 16385 },
    { height: 100, max: 10 },
    { format: "float" },
  ])
    assert.equal(supports(l, { ...context, ...patch }), null);
  assert.equal(supports({ ...l, operatorVersion: 99 }, context), null);
}
for (const layers of [
  ls,
  ls.slice().reverse(),
  [ls[0], ls[1], layer(14), ls[3]],
]) {
  const g = reopen(graph(layers)),
    profile = [];
  const ref = render(s, g, null, {}, null, { cache }),
    trial = render(s, g, null, {}, null, { cache, executor, profile });
  assert.deepEqual(trial, ref);
  assert.equal(profile[0].backend, "WASM");
  assert.equal(
    profile.filter((x) => x.backend === "WASM").length,
    layers.some((l) => l.id === 14) ? 2 : 1,
  );
  assert.deepEqual(render(s, g, null, {}, null, { executor }), ref);
}
console.log(
  "PASS WASM opt-in, CPU isolation, split chain and unsupported descriptors",
);
