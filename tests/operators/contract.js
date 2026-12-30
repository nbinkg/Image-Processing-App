import { mixSlots } from "../../app/src/mixStock.js";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { createCanvas } from "@napi-rs/canvas";
import { PrefixCache } from "../../app/src/accelerate.js";
import {
  specs,
  defaults,
  priorVignetteDefaults, priorGridDefaults,
  spotInks,
} from "../../app/src/spec.js";
import * as graphAPI from "../../app/src/graph.js";
import { catalog, resolveFactory } from "../../app/src/recipes.js";
import { render } from "../../app/src/render.js";
import book from "../../app/src/recipe-settings.json" with { type: "json" };
import originals from "../../app/src/originals.json" with { type: "json" };
globalThis.OffscreenCanvas = createCanvas;
const { graph, pack, unpack } = graphAPI;
export const sha = (x) =>
  createHash("sha256")
    .update(ArrayBuffer.isView(x) ? x : JSON.stringify(x))
    .digest("hex");
export function fixture(width, height, pattern) {
  const data = new Uint8ClampedArray(4 * width * height);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const c = ((x >> 2) ^ (y >> 2)) & 1;
      data.set(
        pattern === 0
          ? [(255 * x) / (width - 1), (255 * y) / (height - 1), 255 * c, 255]
          : [
              (19 * x + 23 * y) % 256,
              (3 * x + 41 * y) % 256,
              c ? 230 : 9,
              pattern === 1 ? (x % 6 === 0 ? 0 : y % 4 === 0 ? 100 : 255) : 255,
            ],
        4 * (y * width + x),
      );
    }
  return { width, height, data };
}
export const inputs = [fixture(32, 24, 0), fixture(37, 31, 1)];
export const reopen = (g) =>
  unpack(JSON.parse(JSON.stringify(pack(g, { name: "fixture.png" })))).g;
// Reconstruct the actual pre-CAP125 snapshot for historical goldens.
export function priorPortra(node) {
  for (const l of node.layers) {
    if (
      l.id === 20 &&
      l.archived &&
      l.operatorVersion === 2 &&
      l.params.GrainStock === "Kodak Portra 800"
    ) {
      delete l.operatorVersion;
      l.params.GrainStock = "Raster";
      l.params.RelativeScale = true;
    }
  }
  return node;
}
const key = (l) =>
  [
    l.operatorVersion || "-",
    l.legacy9 ? "L9" : "",
    l.legacy10 ? "L10" : "",
  ].join("");
const diff = (a, b) => !Buffer.from(a).equals(Buffer.from(b));
const fresh = (id) => resolveFactory(specs[id].ref).node;
function reset(l) {
  const node = structuredClone(l);
  if (graphAPI.resetOperator) {
    graphAPI.resetOperator(node);
    return node;
  }
  // Pre-refactor UI Reset, for the baseline run only.
  delete node.legacy9;
  delete node.legacy10;
  Object.assign(node, graphAPI.operatorRevision(node.id));
  node.params = defaults(node.id);
  return node;
}
const isolation = (node, source) => ({
  ...node,
  enabled: true,
  opacity: 1,
  blend: "Normal",
  masks: source.masks,
  params: structuredClone(source.params),
});
export function checkCatalog(onlyId) {
  const slots = [],
    effects = [],
    groups = [];
  for (const [id, s] of specs.entries()) {
    if (onlyId !== undefined && onlyId !== id) continue;
    const add = fresh(id),
      r = resolveFactory(s.ref, undefined, "reset").node;
    assert.deepEqual(add, r);
    const old = { ...add, legacy9: true, legacy10: true };
    assert.deepEqual(reset(old), add);
    const rgba = inputs.map((src) => {
      const out = render(src, graph([add])).data;
      assert.deepEqual(render(src, graph([reset(old)])).data, out);
      return sha(out);
    });
    effects.push({ id, name: s.name, add: key(add), rgba });
  }
  for (const { ref, node } of [
    ...catalog,
    { ref: "teal:original", node: originals.port["preset:teal and peach"] },
  ]) {
    if (onlyId !== undefined && !node.layers.some((l) => l.id === onlyId))
      continue;
    const g = graph([node]),
      opened = reopen(g);
    const rgba = inputs.map((src) => {
      const a = render(src, g).data;
      assert.deepEqual(render(src, opened).data, a, ref);
      return sha(a);
    });
    groups.push({ ref, rgba });
    if (ref === "teal:original") continue;
    const entry = book.presets[ref];
    if (entry)
      assert.deepEqual(
        node.layers.map((l) => l.slot),
        entry.order,
      );
    const caches = inputs.map(() => new PrefixCache());
    for (const [index, l] of node.layers.entries()) {
      if (onlyId !== undefined && l.id !== onlyId) continue;
      const { id, params: p } = l,
        slot = l.slot ?? "original-" + (index + 1),
        s = entry?.slots[slot],
        material = book.materials[l.material];
      if (entry) {
        assert.equal(s.id, id);
        assert.equal(specs[id].ref, s.operator);
        const expected = {
          ...(id === 25 && l.archived ? priorVignetteDefaults : defaults(id)),
          ...(id===35 && s.params.Layout !== 'Tiles' ? priorGridDefaults : {}),
          ...s.params,
        };
        if (
          id === 20 &&
          s.wrapper?.archived &&
          s.observed?.stock === "Type / Kodak Portra 800"
        )
          Object.assign(expected, {
            GrainStock: "Kodak Portra 800",
            RelativeScale: false,
          });
        // The current 26 native Levels instances express inversion via their endpoints only.
        if (id === 7) expected.Invert = false;
        if (id === 58)
          for (const [i, k] of (s.observed?.inkIds ?? []).entries())
            if (spotInks[k]) expected["Ink" + "ABCD"[i]] = spotInks[k];
        if (id === 76) {
          // Explicit v11 recipe defaults, independent of fresh Noise Add.
          Object.assign(
            expected,
            { Amount: 0.35, Floor: 0, Chroma: 0.2, Mids: 1, Highlights: 1 },
            s.params,
          );
        }
        if (id === 30 && s.observed) {
          expected.Scale = [0, 1, 2, 4, 8][s.params.Scale];
          expected.Pattern = {
            0: "Random",
            1: "Bayer 16",
            3: "Oblique 256",
            5: "Bayer",
            6: "Bayer 8",
            17: "Checker",
            21: "Clustered print",
          }[s.observed.pattern];
          expected.Distance = ["RGB", "Perceptual", "OKLab"][
            s.observed.distance
          ];
        }
        if (id === 44 && slot === "se085599ffd45")
          Object.assign(expected, {
            Map: "Scan",
            Scan: "stock:sha256:" + mixSlots.s35143f7801d4.sha,
            Fit: "Fill",
            Zoom: 1,
            Amount: 0.36,
            Angle: 0,
            MapCurve: [
              [0, 44.64],
              [100, 58.04],
            ],
          });
        if (id === 75 && mixSlots[slot]) {
          const { sha, ...gate } = mixSlots[slot];
          Object.assign(expected, {
            Source: "Scan",
            Scan: "stock:sha256:" + sha,
            ...gate,
          });
        }
        if (s.paletteId) expected.Swatches = book.palettes[s.paletteId];
        assert.deepEqual(p, expected, slot);
        for (const [k, v] of Object.entries(s.wrapper))
          assert.deepEqual(l[k], v, slot + ":" + k);
      }
      const role = p.Source ?? p.Map;
      const mapping =
        material &&
        (role !== material.role ||
          p.Seed !== material.seed ||
          p.Scale !== material.scale)
          ? "MATERIAL_ID_CONFLICT"
          : "OK";
      // Match the historical Add context for archived stock and transform sampling.
      const archivedStock =
        l.archived && ((id === 20 && p.GrainStock === "Kodak Portra 800") ||
        (id === 49 && p.Sampling === "Bilinear"));
      const factory = isolation(l, l),
        add = isolation(
          archivedStock
            ? graphAPI.layer(id, p, { archived: true })
            : id === 75 || id === 44 || id === 65
              ? graphAPI.layer(id, p)
              : fresh(id),
          l,
        ),
        r = isolation(reset(l), l);
      const matched = { ...add };
      for (const k of ["operatorVersion", "legacy9", "legacy10"]) {
        delete matched[k];
        if (Object.hasOwn(l, k)) matched[k] = l[k];
      }
      const retained = [25, 30, 40, 60].includes(id) && l.archived;
      if (retained) matched.archived = true;
      const runtime = [];
      const pairs = inputs.map((src, j) => {
        const solo = (n, ctx = {}) =>
          render(src, graph([n]), null, {}, null, ctx).data;
        const a = solo(factory, { onOperator: (d) => runtime.push(d) }),
          b = solo(add);
        assert.ok(!diff(retained ? a : b, solo(r)), slot + " Reset divergence");
        assert.ok(
          !diff(a, solo(matched)),
          slot + " same revision engine divergence",
        );
        if (key(factory) === key(add))
          assert.ok(!diff(a, b), slot + " engine divergence");
        const prefix = render(
          src,
          graph(node.layers.slice(0, index + 1)),
          null,
          {},
          null,
          { cache: caches[j] },
        ).data;
        return {
          solo: sha(a),
          add: sha(b),
          stack: sha(prefix),
          drift: diff(a, b),
          context: diff(a, prefix),
        };
      });
      const font =
        id === 29
          ? "monospace/" + p.Glyphs
          : id === 73
            ? p.Font + "/" + p.Weight
            : id === 74 && p.Caption
              ? "monospace/caption"
              : "";
      const native = ref.startsWith("raster:")
        ? "ORIGINAL"
        : material
          ? "BLOCKED_ASSET"
          : font
            ? "BLOCKED_FONT"
            : ref === "preset:echo"
              ? "ECHO_ROI"
              : "BLOCKED_REFERENCE";
      slots.push({
        ref,
        index: index + 1,
        slot,
        id,
        operator: specs[id].name,
        marker: key(l),
        add: key(add),
        mapping,
        material: l.material,
        role,
        enabled: l.enabled,
        archived: !!l.archived,
        params: sha(p),
        state: sha(l),
        font,
        native,
        pairs,
        runtime: runtime[0],
      });
    }
  }
  if (onlyId !== undefined) {
    assert.equal(effects.length, 1);
    return { effects, slots, groups };
  }
  assert.equal(effects.length, 77);
  assert.equal(slots.length, 837);
  assert.equal(groups.length, 145);
  return { effects, slots, groups };
}
