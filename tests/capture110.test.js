import { priorPortra } from "./operators/contract.js";
import { historicalEcho } from "../scripts/capture/historicalEcho.js";
import test from "node:test";
import assert from "node:assert/strict";
import { encode } from "fast-png";
import {
  chart,
  png,
  sha,
  digest,
  resolveCase,
  plan,
} from "../scripts/capture/paper.js";
import { accept, halfChart } from "../scripts/capture/series.js";
import { fields, expected } from "../scripts/capture/ui.js";
test("new download with the same PNG or RGBA only accepted for an explicit state-matched repeat", () => {
  const target = resolveCase(plan[3]),
    input = { file: "raster-chart-256.png", sha256: "src" };
  const readback = {
    canvas: 1,
    format: "PNG",
    maskCount: 0,
    layerState: [
      { name: "paper scan", eye: "Hide layer", group: false, masks: 0 },
    ],
    controls: expected(target).map((v, order) => ({
      label: fields[order],
      order,
      text: order ? fields[order] : "Blend\nNormal",
      inputs: order
        ? ["number", "range"].map((type) => ({
            type,
            value: String(v),
            disabled: false,
          }))
        : [],
    })),
  };
  const state = digest(readback),
    file = "raster-chart-256-effectapp.png",
    bytes = halfChart(chart()),
    im = png(bytes, 256, 256);
  const parent = {
    target,
    input,
    key: "p",
    readback,
    attempts: [
      {
        file,
        started: new Date(1).toISOString(),
        receipt: { inode: 1, device: 1 },
      },
    ],
    output: { width: 256, height: 256, rgba: sha(im.data), sha256: sha(bytes) },
  };
  const row = {
    target,
    input,
    id: "r",
    readback,
    expectedState: state,
    repeatOf: "p",
    size: { width: 256, height: 256 },
    attempts: [
      {
        started: new Date(5).toISOString(),
        before: [file],
        file: "raster-chart-256-effectapp (1).png",
        stem: "raster-chart-256",
        state,
        afterState: state,
        fileSHA: sha(bytes),
        receipt: {
          created: 7,
          modified: 7,
          inode: 2,
          device: 1,
          bytes: bytes.length,
        },
      },
    ],
  };
  assert.deepEqual(accept(row, bytes, [parent]).repeat, {
    key: "p",
    samePNG: true,
    sameRGBA: true,
  });
  const other = Buffer.from(encode(im, { zlib: { level: 0 } })),
    copy = structuredClone(row);
  copy.attempts[0].receipt.bytes = other.length;
  copy.attempts[0].fileSHA = sha(other);
  assert.deepEqual(accept(copy, other, [parent]).repeat, {
    key: "p",
    samePNG: false,
    sameRGBA: true,
  });
  for (const change of [
    (r) => delete r.repeatOf,
    (r) => (r.attempts[0].file = file),
    (r) => (r.attempts[0].receipt.inode = 1),
    (r) => (r.attempts[0].receipt.created = 1),
    (r) => (r.attempts[0].before = []),
    (r) => (r.attempts[0].afterState = "wrong"),
    (r) => (r.input.sha256 = "other"),
    (r) => (r.readback.controls[7].inputs[0].value = "0"),
  ]) {
    const bad = structuredClone(row);
    change(bad);
    assert.throws(() => accept(bad, bytes, [parent]), /BLOCKED/);
  }
});

import { inputs, sha as hash, reopen } from "./operators/contract.js";
import { graph, layer } from "../app/src/graph.js";
import { render } from "../app/src/render.js";
import book from "../app/src/recipe-settings.json" with { type: "json" };
import { catalog } from "../app/src/recipes.js";
import originals from "../app/src/originals.json" with { type: "json" };
import baseline from "../qa/v101/operators/baseline.json" with { type: "json" };
// 9c9d1d9 on Linux and macOS. Keep host glyphs out of the portable
// pixel contract, including both ASCII passes. Only substitute fillText
// inside this synchronous probe. Real font round trips run on every host.
const portable = {
  "preset:receipt": {
    graph: "8f2d7a48e050b1faa70d359b4fe2a23796d614b645a31d35a084075b8e9e1af1",
    rgba: [
      "762a6762022f487de7652e2a349bffcbd709a157ac0b1a532c7e6f08c2d4a24d",
      "af454db74a4252e7f24e7bff04ac4bf70eb6834f5d5ae0c7f3e91964dc60439e",
    ],
  },
  "preset:marathon": {
    graph: "f0c783b2a589e9153a9844be1101103f7c301148234b9735f48284ecc88cd0da",
    rgba: [
      "d116d0e366031e2d57c36d929a620fb124cf0be355a4e86ca5bbad0b307a3c58",
      "7b78351ee9303016ec797110503f73188bc4495ac54dd43bf20611cd83bb0dd0",
    ],
  },
};
function glyphFixture(width, height) {
  const canvas = createCanvas(width, height);
  canvas.getContext("2d").fillText = function (str, x, y) {
    if (str.trim()) this.fillRect(x, y, 1 + (str.charCodeAt(0) % 3), 2);
  };
  return canvas;
}
import { createCanvas } from "@napi-rs/canvas";
const pixels = (g) => inputs.map((src) => hash(render(src, g).data));
// From 9c9d1d9 recipe-settings.json. CAP166 replaces these five factory
// inputs with real scans, which are absent from the saved White graphs.
// CAP167. Keep the original map type for blur as well as displacement.
const savedPaper = {
  sfa8e12882c14: [
    "m83c8d0230212",
    { Radius: 3, Map: "Scratches", Seed: 5779 },
    65,
  ],
  s1b485d6522b3: ["m83c8d0230212", { Map: "Scratches", Seed: 5779 }, 65],
  sece3e156b5af: [
    "m83c8d0230212",
    {
      Mix: 1,
      InternalBlend: "Screen",
      Source: "Scratches",
      Seed: 5779,
      Fit: "Tile",
      Zoom: 1.93,
    },
  ],
  s2a033a8a88a6: [
    "mc3b6eaef5d81",
    {
      Mix: 0.42,
      InternalBlend: "Multiply",
      Source: "Cotton",
      Seed: 4815,
      Zoom: 1,
    },
  ],
  s38304f0343e4: ["m9bceb3b5bb21", { Map: "Cotton", Seed: 4901, Amount: 2 }],
  se8a5d6a0c0b5: [
    "m9bceb3b5bb21",
    {
      Source: "Cotton",
      Seed: 4901,
      Mix: 0.61,
      InternalBlend: "Multiply",
      Zoom: 1,
    },
  ],
  sc12ed8dd4336: [
    "m121d85e5630d",
    {
      Source: "Fibres",
      Seed: 4709,
      Mix: 1,
      InternalBlend: "Overlay",
      Zoom: 1.4,
    },
  ],
  s295f26f0fde5: ["m7bb627bc99bd", { Map: "Fibres", Seed: 5292, Amount: 12 }],
  sfe64fc39cff8: [
    "m7bb627bc99bd",
    {
      Source: "Fibres",
      Seed: 5292,
      Mix: 1,
      InternalBlend: "Hard Light",
      Zoom: 1,
    },
  ],
};
test("White consumers and original Teal retain saved pixels under matching font inputs", () => {
  const consumers = catalog.filter((r) =>
    r.node.layers.some((l) => l.id === 61 && l.params.Mode === "White"),
  );
  assert.equal(consumers.length, 25);
  for (const { ref, node } of [
    ...consumers,
    { ref: "teal:original", node: originals.port["preset:teal and peach"] },
  ]) {
    // Replay CAP110 saved graphs against the original golden. Their
    // standard Noise slots were unmarked. Keep Echo's approved marker.
    const prior =
      ref === "preset:echo" ? historicalEcho(node) : structuredClone(node);
    priorPortra(prior);
    // CAP110 saved White projects used evenly spaced linear stops and
    // the v3 bloom transfer with unit boost, before live panel remapping.
    for (const l of prior.layers) {
      if (l.id === 24) {
        l.operatorVersion = 3;
        l.params.Boost = 1;
      }
      if (l.id === 11 && l.params.Stops.length > 1) {
        // CAP110 stored these defaults even for slots driven by Stops.
        const old = book.presets[ref].slots[l.slot].params;
        l.params.Shadows = old.Shadows ?? "#15214a";
        l.params.Middle = old.Middle ?? "#ff4669";
        l.params.Highlights = old.Highlights ?? "#ffb760";
        l.params.Stops.forEach((s, i, a) => {
          s.at = i / (a.length - 1);
          s.mode = "Linear";
          s.mid = 0.5;
        });
      }
    }
    // Rebuild the saved procedural snapshot; stock bindings are fresh only.
    prior.layers = prior.layers.map((l) => {
      if (savedPaper[l.slot]) {
        const [material, params, mapId = 44] = savedPaper[l.slot];
        const mix = params.Source
          ? {
              Fit: "Fill",
              Rotation: 0,
              KeyEnabled: false,
              Key: "#00c745",
              Tolerance: 0.05,
              Softness: 0.1,
              Despill: 1,
              Matte: false,
            }
          : {};
        return layer(
          params.Source ? 75 : mapId,
          { Scale: 36, ...mix, ...params },
          {
            slot: l.slot,
            material,
            enabled: true,
            opacity: 1,
            blend: "Normal",
            masks: [],
          },
        );
      }
      if (l.id !== 75 || ![4, 6].includes(l.operatorVersion)) return l;
      const s = book.presets[ref].slots[l.slot];
      // 9c9d1d9 saved Receipt Scans as Dust. Reading the new recipe here
      // would replay the stock scan instead of the historical project.
      if (l.slot === "s4f5c52f94d06")
        return layer(
          75,
          {
            InternalBlend: "Screen",
            Source: "Dust",
            Scale: 36,
            Seed: 9794,
            Mix: 0.52,
            Fit: "Tile",
            Zoom: 1.46,
            Rotation: 0,
            KeyEnabled: false,
            Key: "#00c745",
            Tolerance: 0.05,
            Softness: 0.1,
            Despill: 1,
            Matte: false,
          },
          { ...s.wrapper, slot: l.slot, material: "mdc68b5c20b98" },
        );
      // CAP110 (9c9d1d9) predates the two CAP155 flecks bindings.
      // Reconstruct the stored procedural inputs independently of fresh stock.
      if (["sf3ae420ea708", "s073191f6c9ff"].includes(l.slot)) {
        const tile = l.slot === "sf3ae420ea708";
        return layer(
          75,
          {
            Source: "Dust",
            Scale: 36,
            Seed: 7422,
            InternalBlend: "Hard Mix",
            Mix: 1,
            Fit: tile ? "Tile" : "Fill",
            Zoom: tile ? 1 : 5,
            Rotation: 0,
            KeyEnabled: false,
            Key: "#00c745",
            Tolerance: 0.05,
            Softness: 0.1,
            Despill: 1,
            Matte: false,
          },
          { ...s.wrapper, slot: l.slot, material: "mbb8db95e449f" },
        );
      }
      return layer(75, s.params, {
        ...s.wrapper,
        slot: l.slot,
        material: s.material,
      });
    });
    for (const l of prior.layers) {
      if (l.id === 7) {
        // Replay the stored inversion flag and the pre-CAP126 luma weights.
        delete l.operatorVersion;
        l.params.Invert =
          book.presets[ref].slots[l.slot].params.Invert ?? false;
      }
      if (l.id === 58 && l.operatorVersion === 4) {
        delete l.operatorVersion;
        // Restore historical literal inks rather than the new native ID mapping.
        const old = book.presets[ref].slots[l.slot].params;
        for (const k of ["InkA", "InkB", "InkC", "InkD"])
          if (old[k]) l.params[k] = old[k];
      }
      // 9c9d1d9 Bronze Vessel predates CAP181's normalized radius,
      // shifted focus, strength units and sampling controls. Reconstruct
      // the serialized 122-ui12 instance, not a fresh factory layer.
      if (l.id === 66) {
        assert.equal(l.slot, "s79717b6f1aa7");
        delete l.operatorVersion;
        l.params = {
          CenterX: 0.5, CenterY: 0.5, Radius: 0.22, Feather: 0.2,
          Aspect: 1, Strength: 8, Rotation: -12, Focus: "Ellipse",
          Blades: 5, Roundness: 0.63, BladeRotation: -19, Anamorphic: 1.91,
          Catadioptric: 0, ApertureFeather: 0.9,
        };
      }
      if (l.id === 61 && l.operatorVersion === 6) delete l.operatorVersion;
      if (l.id === 76 && l.operatorVersion === 4) delete l.operatorVersion;
    }
    // Pre-CAP119 White consumers had unmarked gradients and paper Fill.
    for (const l of prior.layers) {
      // 9c9d1d9 predates CAP176. These unmarked projects stored literal
      // Warmth and the old equal-K defaults, unlike today's factory slots.
      if (l.id === 9) {
        const warmth = { s7818d05a082f: -0.52, s52975e0179d0: 0.4 };
        assert.ok(Object.hasOwn(warmth, l.slot));
        delete l.operatorVersion;
        l.params = { Warmth: warmth[l.slot], Tint: 0, DarkKelvin: 6500, HighlightKelvin: 6500, Gamma: 1 };
      }
      // 9c9d1d9 stored these curves in HSV, before the factory radio
      // correction and polar wheel pairs. Never migrate saved graphs here.
      if (l.id === 1) {
        delete l.operatorVersion;
        l.params.Model = "HSV";
      }
      if (l.id === 0) delete l.params.Wheels;
      // 9c9d1d9 also predates the four CAP174 tone markers.
      if ([0, 2, 3, 4, 8, 10, 14, 15, 71, 72].includes(l.id)) delete l.operatorVersion;
      if (l.id === 11 || l.id === 13) delete l.operatorVersion;
      if (l.id === 13) {
        delete l.params.InkBlend;
        delete l.params.BlendStrength;
        l.params.Mode = "Fill";
      }
    }
    // CAP110 graphs used Dither v3 and the stored, unconverted slot params.
    for (const l of prior.layers)
      if (l.id === 30) {
        l.operatorVersion = 3;
        const s = book.presets[ref].slots[l.slot];
        Object.assign(l.params, s.params);
        // A v3 snapshot saved the measured prefix as Custom, even for Ocean.
        if (s.origin?.Palette === "CAP136_PANEL") l.params.Palette = "Custom";
      }
    const g = graph([prior]),
      saved = reopen(g);
    const expected = baseline.groups.find((x) => x.ref === ref);
    const actual = pixels(saved);
    const fixture = portable[ref];
    if (!fixture || process.platform === "darwin")
      assert.deepEqual(actual, expected.rgba, ref);
    if (fixture) {
      assert.equal(hash(prior), fixture.graph, ref);
      assert.deepEqual(actual, pixels(g), ref);
      const original = globalThis.OffscreenCanvas;
      try {
        globalThis.OffscreenCanvas = glyphFixture;
        assert.deepEqual(pixels(saved), fixture.rgba, ref);
      } finally {
        globalThis.OffscreenCanvas = original;
      }
    }
  }
});
