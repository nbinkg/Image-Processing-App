import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { encode } from "fast-png";
import {
  layer,
  graph,
  resetOperator,
  mask,
  pack,
  unpack,
  timeline,
} from "../app/src/graph.js";
import { render, alignDraftPalettes, crop } from "../app/src/render.js";
import { PrefixCache } from "../app/src/accelerate.js";
import { shrink } from "../app/src/proxy.js";
import { fixture } from "../scripts/capture/fixtures117.js";
import { sha, png } from "../scripts/capture/paper.js";
import { roster, score, mapping } from "../scripts/capture/screen118.js";
import { expectedDownload } from "../scripts/capture/download.js";

test("screening keeps unverified units out of probes and metadata scoped", () => {
  const all = roster();
  assert.equal(all.length, 77);
  assert.equal(
    all.reduce((n, e) => n + e.slots, 0),
    837,
  );
  assert.equal(all[30].consumers.length, 16);
  assert.equal(
    mapping(12, { probe: { label: "shadows", from: -0.5, to: -0.36 } }),
    null,
  );
  assert.equal(
    mapping(23, { probe: { label: "threshold", from: 0.5, to: 1.06 } }),
    null,
  );
  assert.ok(expectedDownload("raster-permute118-effectapp (1).png"));
  assert.ok(!expectedDownload("other-permute118-effectapp.png"));
  const a = png(fixture("gray", 64), 64, 64),
    b = png(fixture("comb", 64), 64, 64);
  assert.equal(score("grid", a, a).priority, 0);
  assert.ok(score("grid", a, b).metrics.edgeDelta > 0);
  assert.notEqual(score("grid", a, b).mechanism, score("màu", a, b).mechanism);
});
function check(seed, w, h) {
  let z = seed;
  const pick = (a) =>
    a[((z = (Math.imul(1664525, z) + 1013904223) >>> 0) >>> 8) % a.length];
  const src = png(
    fixture(pick(["permute", "alpha", "comb", "quant"]), w, h),
    w,
    h,
    true,
  );
  const item = layer(
    30,
    {
      Colors: pick([2, 4, 8, 18]),
      Scale: pick([2, 4, 8]),
      Gamma: pick([1, 1.6, 2]),
      Strength: pick([0, 1.3, 2]),
    },
    {
      uid: "active",
      masks: [mask(pick(["Range", "Shape"]), { invert: !!(seed & 2) })],
      blend: pick(["Normal", "Screen", "Multiply"]),
    },
  );
  const g = graph(
    seed & 1 ? [layer(3, { Exposure: 0.4 }), item] : [item],
    seed & 4 ? [0.1, 0, 0.85, 1] : undefined,
  );
  const stack = timeline(g);
  const edit = structuredClone(g);
  edit.layers.at(-1).params.Gamma = 1.23;
  stack.commit(edit);
  stack.undo();
  assert.deepEqual(stack.value, g);
  stack.redo();
  assert.deepEqual(stack.value, edit);
  const doc = unpack(
    JSON.parse(JSON.stringify(pack(stack.value, { name: "f.png" }))),
  ).g;
  assert.deepEqual(doc, edit);
  const cache = new PrefixCache(),
    palettes = {};
  const base = render(src, g, null, {}, null, { cache, palettes });
  const draft = structuredClone(edit);
  const input = crop(src, g.crop);
  alignDraftPalettes(src, draft, {}, cache, input);
  assert.deepEqual(draft.layers.at(-1).params.Swatches, palettes.active);
  const small = shrink(input, 2);
  draft.crop = [0, 0, 1, 1];
  const observed = {};
  render(small, draft, null, {}, null, { ratio: 0.5, palettes: observed });
  assert.deepEqual(observed, palettes);
  const settled = render(src, doc, null, {}, null, { cache, palettes });
  const out = png(
    Buffer.from(encode(render(src, edit))),
    base.width,
    base.height,
    true,
  );
  assert.equal(sha(settled.data), sha(out.data));
  const off = structuredClone(g);
  off.layers.at(-1).enabled = false;
  assert.equal(
    sha(render(src, off, null, {}, null, { cache }).data),
    sha(render(src, graph(off.layers.slice(0, -1), g.crop)).data),
  );
  const reset = resetOperator(structuredClone(item));
  assert.deepEqual(reset.params, layer(30).params);
  assert.equal(reset.operatorVersion, layer(30).operatorVersion);
}
test("seeded edit histories retain palette across proxy, project and PNG", () => {
  const seed = Number(process.env.RASTER_SEED ?? 118);
  for (let n = seed; n < seed + 32; n++) {
    const w = 81 + ((n * 13) % 51),
      h = 75 + ((n * 17) % 57);
    try {
      check(n, w, h);
    } catch (err) {
      // Keep the smallest reproducer on the bounded dimension grid with the same failing assertion.
      let size = [w, h];
      for (const [x, y] of [
        [64, 64],
        [80, 64],
        [81, 75],
        [96, 81],
        [w, h],
      ]) {
        if (x * y >= size[0] * size[1]) continue;
        try {
          check(n, x, y);
        } catch (f) {
          if (
            f.stack.match(/at check .*?:([0-9]+):/)?.[1] ===
            err.stack.match(/at check .*?:([0-9]+):/)?.[1]
          )
            size = [x, y];
        }
      }
      fs.mkdirSync(".private/cap118", { recursive: true });
      fs.writeFileSync(
        ".private/cap118/min-" + n + ".json",
        JSON.stringify({
          seed: n,
          w,
          h,
          size,
          line: err.stack.split("\n").find((s) => s.includes("at check")),
        }),
      );
      throw err;
    }
  }
});
test("draft cannot borrow a palette across prefix, crop, source, asset or revision", () => {
  const a = png(fixture("comb", 128), 128, 128),
    b = png(fixture("permute", 128), 128, 128);
  const g = graph([layer(3), layer(30, { Colors: 4 }, { uid: "test" })]);
  const cache = new PrefixCache();
  render(a, g, null, { scan: a }, null, { cache, palettes: {} });
  for (const k of ["prefix", "crop", "asset", "source", "revision", "wrap"]) {
    const change = structuredClone(g),
      d = change.layers[1];
    if (k === "prefix") change.layers[0].params.Exposure = 1;
    if (k === "crop") change.crop = [0, 0, 0.8, 1];
    if (k === "revision") d.operatorVersion = 4;
    if (k === "wrap") d.legacy10 = true;
    alignDraftPalettes(
      k === "source" ? b : a,
      change,
      { scan: k === "asset" ? b : a },
      cache,
      b,
    );
    assert.equal(d.params.Palette, "Adaptive", k);
  }
  const cold = graph([layer(30, { Colors: 4 }, { uid: "a" })]);
  const colors = {};
  render(b, cold, null, {}, null, { palettes: colors });
  alignDraftPalettes(b, cold, {}, cache, b);
  assert.deepEqual(cold.layers[0].params.Swatches, colors.a);
});
test("hidden colors are diagnostic only, even at a sharp alpha boundary", () => {
  const a = png(fixture("alpha", 128), 128, 128, true),
    b = structuredClone(a);
  for (let i = 0; i < b.data.length; i += 4)
    if (!b.data[i + 3]) b.data[i] ^= 255;
  for (const family of ["grid", "màu", "màu + ô"]) {
    const r = score(family, a, b);
    assert.ok(r.metrics.mae > 0);
    assert.equal(r.priority, 0);
  }
});
