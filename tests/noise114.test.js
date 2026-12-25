import test from "node:test";
import assert from "node:assert/strict";
import { graph, layer, resetOperator, pack, unpack } from "../app/src/graph.js";
import { catalog, resolveFactory } from "../app/src/recipes.js";
import { render } from "../app/src/render.js";
import { inputs, fixture, reopen } from "./operators/contract.js";
import { noisePlan, visualPlan } from "../scripts/capture/noise.js";
import { expectedDownload } from "../scripts/capture/download.js";
import { measure } from "../scripts/capture/noise-metrics.js";
import { png } from "../scripts/capture/paper.js";

const add = () => resolveFactory("effect:noise").node;
const params = {
  Amount: 0.9,
  Size: 1,
  Chroma: 0.8,
  Seed: 27,
  Shadows: 1,
  Mids: 0.5,
  Highlights: 0.8,
  Floor: 0.02,
};
const prior = {
  ...params,
  Amount: 0.35,
  Chroma: 0.2,
  Mids: 1,
  Highlights: 1,
  Floor: 0,
};
test("CAP114 fresh state, manifests, and sparse v11 slots remain distinct", () => {
  const a = add();
  assert.equal(a.operatorVersion, 4);
  assert.deepEqual(a.params, params);
  assert.deepEqual(a, resolveFactory("effect:noise", undefined, "reset").node);
  const old = layer(76, {}, { operatorVersion: undefined });
  assert.deepEqual(old.params, prior);
  for (const version of [1, 9, 10, 11]) {
    const d = pack(graph([structuredClone(old)]));
    d.version = version;
    d.renderer = "raster-" + version;
    if (version < 10) delete d.layers[0].params.Floor;
    if (version < 2)
      for (const k of ["Shadows", "Mids", "Highlights"])
        delete d.layers[0].params[k];
    const saved = unpack(JSON.parse(JSON.stringify(d))).g.layers[0];
    assert.equal(saved.operatorVersion, undefined);
    assert.deepEqual(saved.params, prior);
    assert.deepEqual(resetOperator(saved), a);
  }
  const shift = resolveFactory("preset:shift").node.layers.find(
    (l) => l.id === 76,
  );
  assert.deepEqual(shift.params, {
    ...prior,
    Size: 0.5,
    Amount: 1.25,
    Seed: 0,
  });
  assert.equal(
    noisePlan(512).cases[0].key,
    "66173ec533ef2bee7389e19c6d57f9417a927ba288073558297678c6a90c0af6",
  );
  assert.equal(expectedDownload("astro114-effectapp (4).png"), true);
  assert.equal(expectedDownload("astro114-effectapp-old.png"), false);
  assert.throws(() => visualPlan(Buffer.alloc(2)), /BLOCKED_PHOTO/);
});
test("CAP114 affected slots use Add/Reset semantics except the approved Echo instance", () => {
  let total = 0,
    pinned = 0,
    enabled = 0;
  for (const { ref, node } of catalog) {
    const slots = node.layers.filter((l) => l.id === 76);
    if (!slots.length) continue;
    for (const n of slots) {
      total++;
      if (ref === "preset:echo") {
        assert.equal(n.operatorVersion, 2);
        pinned++;
        continue;
      }
      assert.equal(n.operatorVersion, 4);
      if (node.enabled && n.enabled) enabled++;
      const a = add(),
        b = resetOperator(layer(76, {}, { operatorVersion: 2 }));
      const solo = layer(76, n.params, { operatorVersion: n.operatorVersion });
      for (const x of [a, b]) x.params = structuredClone(n.params);
      for (const src of inputs) {
        const rgba = (l) => render(src, reopen(graph([l]))).data;
        assert.deepEqual(rgba(a), rgba(solo), n.slot);
        assert.deepEqual(rgba(b), rgba(solo), n.slot);
      }
    }
  }
  assert.deepEqual([total, pinned, enabled], [42, 1, 39]);
});
test("CAP114 every native slider tick renders with stable alpha, and floor plateau is deliberate", () => {
  const src = fixture(48, 48, 1);
  const draw = (p) => render(src, graph([layer(76, p)])).data;
  for (const [k, start, end] of [
    ["Amount", 0, 300],
    ["Size", 50, 300],
    ["Chroma", 0, 100],
    ["Floor", 0, 30],
    ["Shadows", 0, 100],
    ["Mids", 0, 100],
    ["Highlights", 0, 100],
  ]) {
    let prev;
    for (let i = start; i <= end; i++) {
      const out = draw({ [k]: i / 100 });
      for (let j = 3; j < out.length; j += 4) assert.equal(out[j], src.data[j]);
      if (prev) {
        if (k === "Floor" && i > 25) assert.deepEqual(out, prev);
        else assert.notDeepEqual(out, prev, k + " " + i);
      }
      prev = out;
    }
  }
  const clean = draw({ Amount: 0 });
  assert.deepEqual(clean, draw({ Shadows: 0, Mids: 0, Highlights: 0 }));
});
test("CAP114 photo-scale fine to coarse response and channel mixing on opaque chart", () => {
  const src = png(noisePlan(512).bytes);
  const draw = (p) => render(src, graph([layer(76, p)]));
  const band = [0, 80, 512, 176];
  const size = [0.5, 1, 2, 3].map((Size) => measure(draw({ Size }), src, band));
  assert.ok(size[0].lag[0] < 0.2 && size[3].lag[0] > 0.8);
  assert.ok(size.slice(1).every((s, i) => s.lag[0] > size[i].lag[0]));
  const chroma = [0, 0.2, 0.46, 0.8, 1].map(
    (Chroma) => measure(draw({ Chroma }), src, band).RG,
  );
  assert.equal(chroma[0], 0);
  assert.ok(chroma.slice(1).every((v, i) => v > chroma[i]));
});

test("CAP114 tone controls address their own band and Amount increases RMS across the range", () => {
  const src = png(noisePlan(512).bytes);
  const box = (k) => [k * 32, 80, k * 32 + 32, 176];
  const energy = (p, steps = [1, 7, 14]) => {
    const out = render(src, graph([layer(76, p)]));
    return steps.map((k) => measure(out, src, box(k)).Y);
  };
  const off = { Shadows: 0, Mids: 0, Highlights: 0 };
  for (const [i, field] of ["Shadows", "Mids", "Highlights"].entries()) {
    // Native E vs mid0 differs at gray 17 and 238. The zones overlap
    // there. Use endpoints for isolation and Floor > 0 for headroom.
    const isolated = (value) =>
      energy({ ...off, Floor: 0.11, [field]: value }, [0, 7, 15]);
    const a = isolated(0.5),
      b = isolated(1);
    assert.ok(b[i] > a[i] && a[i] > 0);
    for (let j = 0; j < 3; j++) if (j !== i) assert.equal(b[j], 0);
  }
  const midOnly = energy({ ...off, Mids: 1 });
  assert.ok(midOnly[0] > 0 && midOnly[2] > 0);
  assert.ok(midOnly[0] < midOnly[1] && midOnly[2] < midOnly[1]);
  let previous = [0, 0, 0];
  for (const Amount of [0.1, 0.5, 0.9, 1.7, 2.2, 3]) {
    const current = energy({ Amount });
    assert.ok(current.every((v, i) => v > previous[i]));
    previous = current;
  }
});
