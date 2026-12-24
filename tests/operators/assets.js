import assert from "node:assert/strict";
import { inputs, fixture, sha } from "./contract.js";
import * as graphAPI from "../../app/src/graph.js";
import { graph, layer, pack, unpack } from "../../app/src/graph.js";
import { resolveFactory } from "../../app/src/recipes.js";
import { specs } from "../../app/src/spec.js";
import { PrefixCache } from "../../app/src/accelerate.js";
import { render } from "../../app/src/render.js";

export function checkAssets() {
  const rows = [];
  const asset = fixture(13, 9, 1),
    other = fixture(13, 9, 0),
    reshape = { ...asset, width: 9, height: 13 };
  const probes = [
    [
      43,
      { Shape: "Sprite", Pitch: 7 },
      "Canvas drawImage / centered square / rotated",
    ],
    ...[44, 59, 65].flatMap((id) =>
      ["Tile", "Stretch", "Fill"].map((Fit) => [
        id,
        { Map: "Scan", Fit, Zoom: 1.3 },
        "floor / Y * alpha / MapCurve",
      ]),
    ),
    ...["Tile", "Stretch", "Fill"].flatMap((Fit) =>
      ["Normal", "Multiply", "Screen"].map((InternalBlend, j) => [
        75,
        {
          Source: "Scan",
          Fit,
          Zoom: 1.3,
          InternalBlend,
          Rotation: [0, 17, 90][j],
        },
        "pixel center / floor / RGBA",
      ]),
    ),
  ];
  for (const [id, p, sampling] of probes) {
    const node = layer(id, { ...p, Scan: "fixture.png" }),
      g = graph([node]),
      reopened = unpack(JSON.parse(JSON.stringify(pack(g)))).g;
    const add = resolveFactory(specs[id].ref).node;
    Object.assign(add.params, node.params);
    for (const src of inputs) {
      const cache = new PrefixCache();
      const run = (n, a, c) =>
        render(src, n, null, a ? { "fixture.png": a } : {}, null, { cache: c })
          .data;
      const a = run(g, asset, cache);
      assert.throws(() => run(g, null, cache), /scan|sprite/i);
      assert.deepEqual(run(reopened, asset), a);
      assert.deepEqual(run(graph([add]), asset), a);
      if (graphAPI.resetOperator) {
        const reset = graphAPI.resetOperator(structuredClone(node));
        Object.assign(reset.params, node.params);
        assert.deepEqual(run(graph([reset]), asset), a);
      }
      const b = run(g, other, cache);
      assert.deepEqual(b, run(g, other));
      assert.notDeepEqual(sha(a), sha(b), id + " ignored asset");
      assert.deepEqual(run(g, asset, cache), a);
      const warm = run(g, reshape, cache),
        cold = run(g, reshape);
      const cacheStale = sha(warm) !== sha(cold);
      rows.push({
        id,
        mode: p,
        sampling,
        blend: node.blend,
        opacity: node.opacity,
        params: node.params,
        input: sha(src.data),
        asset: sha(asset.data),
        dimensions: [13, 9],
        alt: sha(other.data),
        rgba: sha(a),
        altRGBA: sha(b),
        reshape: [9, 13],
        warm: sha(warm),
        cold: sha(cold),
        cacheStale,
        native: "BLOCKED_ASSET",
      });
    }
  }
  return rows;
}

export function checkBuiltins() {
  const rows = [];
  for (const [id, k] of [
    [43, "Shape"],
    [44, "Map"],
    [59, "Map"],
    [65, "Map"],
    [75, "Source"],
  ]) {
    for (const option of specs[id].controls[k].options) {
      if (option === "Scan" || option === "Sprite") continue;
      const node = layer(id, { [k]: option });
      const reopened = unpack(
        JSON.parse(JSON.stringify(pack(graph([node])))),
      ).g;
      const add = resolveFactory(specs[id].ref).node;
      add.params[k] = option;
      const rgba = inputs.map((src) => {
        const a = render(src, reopened).data;
        assert.deepEqual(a, render(src, graph([add])).data);
        const stale = {
          ...node,
          params: { ...node.params, Scan: "not-linked" },
        };
        assert.deepEqual(a, render(src, graph([stale])).data);
        return sha(a);
      });
      rows.push({ id, option, rgba });
    }
  }
  return rows;
}
