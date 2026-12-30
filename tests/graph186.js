// Same wasm-bindgen snapshot as tests/wasm156.js.
import assert from "node:assert/strict";
import { fixture } from "./operators/contract.js";
import { layer, graph, group, mask } from "../app/src/graph.js";
import { render } from "../app/src/render.js";
import { pilot } from "../app/src/pilot.js";
import { PrefixCache } from "../app/src/accelerate.js";
import { working_budget, rectangle } from "../app/src/generated/raster_web.js";
const executor = pilot("cpu184");
const mib = 1024 ** 2;
assert.equal(working_budget(0.5, 4, 4096), 32 * mib);
assert.equal(working_budget(8, 12, 16384), 512 * mib);
assert.equal(rectangle(6000, 4000, 16384, 512 * mib, 0, false), 24000000);
assert.equal(rectangle(6000, 4000, 4096, 128 * mib, 0, false), 0);
assert.ok(rectangle(6000, 4000, 4096, 128 * mib, 0, true) > 0);
assert.equal(rectangle(6000, 4000, 4096, 128 * mib, 128 * mib, true), 0);
let checks = 0;
for (const pattern of [1, 2]) {
  const s = fixture(73, 53, pattern),
    cache = new PrefixCache(3 * s.data.byteLength);
  const nested = group("nested", [layer(3), layer(5), layer(8)]);
  const root = group("parent", [nested, layer(14)]);
  root.blend = "Screen";
  nested.opacity = 0.64;
  const g = graph([layer(6), root, layer(7)]);
  for (const m of [
    ...[
      "Rectangle",
      "Diamond",
      "Triangle",
      "Hexagon",
      "Octagon",
      "Ellipse",
    ].map((shape) => mask("Shape", { shape, angle: -17, geometry: "Circle" })),
    mask("Color"),
    mask("Gradient", { ramp: "Reflected", curve: "Smooth" }),
    ...["Luminance", "Hue", "Saturation", "Combined"].map((channel) =>
      mask("Range", {
        channel,
        maskVersion: 2,
        lightLow: 0.25,
        satHigh: 0.85,
        hueSoft: 0.12,
        feather: 0.52,
      }),
    ),
  ]) {
    root.masks = [
      m,
      mask("Gradient", { operation: "Subtract", opacity: 0.44 }),
    ];
    for (const opacity of [0.7, 0.31, 0.7]) {
      root.opacity = opacity;
      const profile = [];
      const a = render(s, g),
        b = render(s, g, null, {}, null, { executor, profile, cache });
      const j = b.data.findIndex((v, k) => v !== a.data[k]);
      assert.equal(
        j,
        -1,
        JSON.stringify({ m, j, pattern, opacity, a: a.data[j], b: b.data[j] }),
      );
      assert.ok(
        profile.some(
          (p) =>
            p.stage === "composite" &&
            p.maskCount === 2 &&
            p.backend === "WASM",
        ),
        JSON.stringify(profile),
      );
      assert.ok(cache.bytes <= cache.limit);
      const warm = [];
      assert.deepEqual(
        render(s, g, null, {}, null, { executor, profile: warm, cache }),
        a,
      );
      assert.ok(warm.some((p) => p.hit));
      checks++;
    }
  }
  for (const [src, crop] of [
    [s, [0.1, 0.1, 0.7, 0.7]],
    [fixture(73, 53, 3 - pattern), [0, 0, 1, 1]],
    [fixture(56, 81, pattern), [0, 0, 1, 1]],
  ]) {
    g.crop = crop;
    assert.deepEqual(
      render(src, g, null, {}, null, { executor, cache }),
      render(src, g),
    );
    checks++;
  }
}
console.log(
  "CAP186 masks, warm hits, nested edits, alpha/crop/source:",
  checks,
);
for (const pattern of [1, 2]) {
  const src = fixture(79, 61, pattern);
  for (const blend of (await import("../app/src/migration.js")).modes) {
    const g = graph([{ ...layer(8), blend, opacity: 0.3 }, layer(15)]);
    const a = render(src, g),
      b = render(src, g, null, {}, null, { executor });
    assert.deepEqual(b, a, blend);
  }
}
for (const id of [3, 4, 8, 10, 13, 24, 30, 33, 35, 40, 71, 72, 76]) {
  const src = fixture(123, 77, 2),
    g = graph([layer(id)]);
  const profile = [];
  const a = render(src, g, null, {}, null, { ratio: 0.5 }),
    b = render(src, g, null, {}, null, { executor, ratio: 0.5, profile });
  assert.deepEqual(b, a, "proxy " + id);
  assert.ok(
    profile.some((p) => p.backend === "WASM"),
    JSON.stringify(profile),
  );
}
// Alpha changes the visible tone and thus the edge for adjacent samples.
for (const Mode of ["Fill", "Source Fill", "Edge", "Source Edge"]) {
  const src = fixture(65, 39, 1);
  for (const Offset of [0, 2]) {
    const g = graph([layer(13, { Mode, Threshold: 119, Offset, Outline: 1 })]);
    const profile = [];
    const ref = render(src, g),
      actual = render(src, g, null, {}, null, { executor, profile });
    assert.deepEqual(actual, ref, Mode);
    assert.equal(profile[0].backend, "WASM");
  }
}
