import test from "node:test";
import assert from "node:assert/strict";
import { graph, layer, pack, unpack } from "../app/src/graph.js";
import { render } from "../app/src/render.js";

const gray = (n) => ({
  width: n,
  height: n,
  data: Uint8ClampedArray.from({ length: 4 * n * n }, (_, i) =>
    i % 4 === 3 ? 255 : 250,
  ),
});
function old(l) {
  const prior = structuredClone(l);
  if (prior.id === 24) prior.operatorVersion = 2;
  else delete prior.operatorVersion;
  return unpack(pack(graph([prior]))).g.layers[0];
}
for (const [id, options] of [
  [19, {}],
  [24, { Tonemapper: "Clip" }],
  [24, { Tonemapper: "Soft shoulder" }],
]) {
  test(
    "Screen headroom and stored revision " + id + " " + JSON.stringify(options),
    () => {
      for (const n of [8, 64]) {
        const src = gray(n),
          run = (l) => render(src, graph([l])).data;
        const sequence = [];
        for (const Intensity of [1, 2, 3, 4]) {
          // Keep the historical v3/v2 comparison at its original settings.
          const l = layer(
            id,
            {
              ...(id === 24 ? { Knee: 0, Threshold: 160, Boost: 1 } : {}),
              ...options,
              Intensity,
              BackgroundGain: 1.5,
              Composite: "Screen",
            },
            { operatorVersion: 3 },
          );
          assert.equal(l.operatorVersion, 3);
          const out = run(l);
          assert.ok(out.every((x) => x === 255));
          sequence.push([...run(old(l)).slice(0, 3)]);
          assert.deepEqual(run(unpack(pack(graph([l]))).g.layers[0]), out);
          for (const Composite of ["Screen", "Add", "Lighten"]) {
            l.params.Composite = Composite;
            for (const BackgroundGain of Composite === "Screen"
              ? [0, 0.5, 1, 1.01]
              : [1.5, 2]) {
              l.params.BackgroundGain = BackgroundGain;
              assert.deepEqual(run(l), run(old(l)));
            }
          }
        }
        if (n === 8)
          assert.deepEqual(
            sequence,
            id === 19
              ? [
                  [255, 255, 255],
                  [147, 255, 255],
                  [33, 255, 255],
                  [0, 245, 255],
                ]
              : [255, 152, 40, 0].map((x) => [x, x, x]),
          );
      }
    },
  );
}
