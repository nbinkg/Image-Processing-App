// Render the same graph with the freshly built bindgen module in a clean
// checkout. This step is CPU-only. Hardware admission lives in pilot156.js.
import { checks160 } from "./noise160.js";
import { scanChecks } from "./scans159.js";
import assert from "node:assert/strict";
import { nested, mixed, chains } from "./tone157.js";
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
    layers.some((l) => l.id === 14 && !l.params.Normalize) ? 2 : 1,
  );
  assert.deepEqual(render(s, g, null, {}, null, { executor }), ref);
}
console.log(
  "PASS WASM opt-in, CPU isolation, split chain and unsupported descriptors",
);

for (const g of [
  nested(),
  mixed(),
  graph([
    layer(14),
    layer(4, { Hue: 0, Saturation: 1.4 }),
    layer(11, { Repeat: 3, Shift: 0.28 }),
  ]),
]) {
  const profile = [];
  const ref = render(s, g);
  assert.deepEqual(
    render(s, reopen(g), null, {}, null, { executor, profile }),
    ref,
  );
  assert.deepEqual(
    chains(profile),
    g.layers[1].layers
      ? ["WASM:3", "WASM:5/6", "WASM:7"]
      : ["WASM:" + g.layers.map((l) => l.id).join("/")],
  );
}
for (const [l, x, expected] of [
  [layer(4, { Hue: 0, Saturation: 1.4 }), [211, 61, 161], [248, 39, 178]],
  [layer(14, { Red: 0.3, Green: 0.59, Blue: 0.11 }), [200, 55, 255], [120, 120, 120]],
]) {
  const src = { width: 1, height: 1, data: new Uint8ClampedArray([...x, 255]) };
  const profile = [];
  assert.deepEqual(
    [...render(src, graph([l]), null, {}, null, { executor, profile }).data],
    [...expected, 255],
  );
  assert.equal(profile[0].backend, "WASM");
}
console.log("PASS CAP157 coupled ties and nested graph");

// CAP158: independent JS oracle, including truncated borders and coverage.
// Graph admission stays opaque-only. The raw kernel also has to handle alpha.
const { blur } = await import("../app/src/blur.js");
const { blend } = await import("../app/src/render.js");
const { operatorFlags, mask } = await import("../app/src/graph.js");
const { wasmChain } = await import("../app/src/pilot.js");
const soft = layer(71, { Strength: -1 });
const neighborhood = [
  ...[
    [0, 0],
    [0.2, 0],
    [0.5, 0],
    [3, 0],
    [14, 0],
    [2.34, -0.85],
    [2.34, 0.85],
    [60, 2],
    [60, -2],
  ].map(([Radius, Aspect]) => layer(72, { Radius, Aspect })),
  layer(72, { BlurOpacity: 0.59, InternalBlend: "Screen" }),
  layer(72, { BlurOpacity: 0.23 }),
  layer(72, { BlurOpacity: 0 }),
  soft,
  layer(71, { Strength: -0.55, Radius: 1 }),
  layer(71, { Strength: -1, Radius: 0 }),
  layer(24),
  layer(24, { Intensity: 0 }),
  layer(24, { Knee: 0, BackgroundGain: 1.5 }),
  layer(24, {
    Intensity: 2.94,
    Threshold: 207,
    Composite: "Add",
    Boost: 0.22,
    ToneIndex: 7,
  }),
];
let probes = 0;
for (const [width, height, kind] of [
  [1, 1, "solid"],
  [1, 71, "line"],
  [49, 1, "line"],
  [41, 79, "impulse"],
  [83, 32, "edge"],
  [45, 29, "solid"],
  [57, 41, "alpha"],
  [128, 95, "rgb"],
]) {
  const src = fixture(width, height, kind === "alpha" ? 1 : 2);
  if (kind !== "rgb" && kind !== "alpha")
    for (let i = 0; i < width * height; i++) {
      const x = i % width,
        v =
          kind === "solid"
            ? 137
            : kind === "line"
              ? +(i === 17) * 255
              : kind === "impulse"
                ? +(i === 0 || i === Math.floor((width * height) / 2)) * 255
                : x < width / 2
                  ? 64
                  : 192;
      src.data.set([v, v, 255 - v, 255], 4 * i);
    }
  for (const l of neighborhood) {
    const op = supports(l, { width, height, max: 16384 });
    assert.ok(op);
    const raw = blur(
      l.id,
      src.data,
      width,
      height,
      { ...l.params, ...operatorFlags(l) },
      null,
      null,
      blend,
    );
    assert.deepEqual(wasmChain(src.data, [op]), raw);
    const profile = [],
      g = graph([l]);
    assert.deepEqual(
      render(src, g, null, {}, null, { executor, profile }),
      render(src, g),
    );
    assert.deepEqual(
      chains(profile),
      kind === "alpha" ? ["CPU:" + l.id] : ["WASM:" + l.id],
    );
    probes++;
  }
}
const dims = { width: s.width, height: s.height, max: 16384 };
for (const l of [soft, layer(72), layer(24)]) {
  assert.equal(supports(l, { ...dims, ratio: 0.5 }), null);
  for (const patch of [
    { opacity: 0.9 },
    { blend: "Screen" },
    { archived: true },
    { masks: [mask()] },
    { operatorVersion: undefined },
  ])
    assert.equal(supports({ ...l, ...patch }, dims), null);
  const g = graph([layer(5), l, layer(6)]),
    profile = [];
  assert.deepEqual(
    render(s, g, null, {}, null, { executor, profile, ratio: 0.5 }),
    render(s, g, null, {}, null, { ratio: 0.5 }),
  );
  assert.deepEqual(chains(profile), ["WASM:5", "CPU:" + l.id, "WASM:6"]);
}
for (const l of [
  layer(71),
  layer(71, { Strength: -1, Threshold: 0.99 }),
  layer(71, { Strength: -1, Radius: 3 }),
  layer(24, { Spread: 0.01 }),
  layer(24, { Radius: 5 }),
  layer(24, { Composite: "Lighten" }),
  layer(24, { UnresolvedTone: 7 }),
])
  assert.equal(supports(l, dims), null);
assert.equal(
  supports(layer(72, { Radius: 60, Aspect: 2 }), {
    ...dims,
    width: 3840,
    height: 2160,
  }),
  null,
);
assert.throws(
  () => wasmChain(new Uint8ClampedArray(4), [supports(soft, dims)]),
  /dimensions/,
);
const tailCache = new PrefixCache();
for (const [i, Red] of [0.2, 0.4, 0.2].entries()) {
  const g = graph([layer(72), layer(24), layer(5, { Red }, { uid: "tail" })]),
    profile = [];
  assert.deepEqual(
    render(s, g, null, {}, null, {
      executor,
      profile,
      cache: tailCache,
      active: "tail",
    }),
    render(s, g),
  );
  if (i) assert.ok(profile[0].hit);
  if (i === 1) assert.deepEqual(chains(profile), ["WASM:5"]);
}
console.log(
  "PASS neighborhood raw/graph",
  probes,
  "+ scoped fallback and warm tail",
);

console.log("PASS scan checks", (await scanChecks("wasm")).checks);

console.log("PASS Noise / ordered checks", (await checks160("wasm")).total);

// CAP184 runs against the same generated module, after the legacy gates.
await import("./migration184.js");
await import("./polar184.js");
await import("./routes185.js");
await import("./graph186.js");
