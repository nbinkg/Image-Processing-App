import { layer, graph } from "../../app/src/graph.js";
import { specs } from "../../app/src/spec.js";
import { render } from "../../app/src/render.js";
import { pilot } from "../../app/src/pilot.js";
import { fixture } from "../../tests/operators/contract.js";
const e = pilot("cpu184"),
  results = [],
  failed = [];
for (let id of [
  20, 55, 71, 3, 4, 5, 7, 8, 9, 10, 12, 13, 15, 16, 17, 18, 21, 22, 26, 27, 28,
  30, 31, 32, 33, 38, 39, 40, 41, 45, 46, 47, 48, 50, 51, 53, 54, 56, 57, 59,
  62, 64, 67, 69, 70,
]) {
  const fixtureA = fixture(48, 32, 2),
    fixtureB = fixture(127, 84, 2);
  const params = specs[id].controls;
  for (const [k, s] of Object.entries(params)) {
    for (const v of s.type === "number"
      ? [s.min, s.max]
      : typeof s.value === "boolean"
        ? [!s.value]
        : Array.isArray(s.options)
          ? s.options
          : []) {
      if (v == null || v === s.value) continue;
      let l = layer(id, { [k]: v });
      let g = graph([l]);
      for (const src of [fixtureA, fixtureB]) {
        const profile = [];
        let a;
        try {
          a = render(src, g).data;
        } catch {
          continue;
        }
        const b = render(src, g, null, {}, null, { executor: e, profile }).data;
        if (!profile.some((p) => p.backend === "WASM")) continue;
        results.push(id);
        const i = a.findIndex((x, i) => x !== b[i]);
        if (i !== -1) failed.push([id, k, v, src.width, i, a[i], b[i]]);
      }
    }
  }
}
console.log(results.length, failed.length);
console.log(failed.slice(0, 24));
if (failed.length || !results.length)
  throw Error("CAP184 endpoint mismatch or missing execution");
