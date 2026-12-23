// A migration run uses the actual archived sources. Prefix hashes are
// local-to-local. A different prefix alone is never evidence of improvement.
import fs from "node:fs";
import assert from "node:assert/strict";
import { createCanvas, ImageData } from "@napi-rs/canvas";
import { decode } from "fast-png";
import { specs } from "../app/src/spec.js";
import { catalog, resolveFactory, rasterOriginal } from "../app/src/recipes.js";
import { graph, pack, unpack } from "../app/src/graph.js";
import { render } from "../app/src/render.js";
import { hash, root as runPath, run } from "./case.js";
import { atomic, binding, read, requireFresh, root } from "./evidence101.js";
globalThis.OffscreenCanvas = createCanvas;
const old = {},
  v1 = {};
for (const packageName of ["render", "graph", "recipes"]) {
  Object.assign(
    old,
    await import("../.private/v101/old/app/src/" + packageName + ".js"),
  );
  Object.assign(
    v1,
    await import("../.private/v101/v1/app/src/" + packageName + ".js"),
  );
}
const src = (name) => {
  const path = "samples/" + name + ".png",
    bytes = fs.readFileSync(path),
    { width, height, data } = decode(bytes);
  assert.equal(data.length, width * height * 4);
  return { path, width, height, data, file: hash(bytes), rgba: hash(data) };
};
const fixtures = ["ramp9", "hold101", "hold10"].map(src),
  prism = src("prism8"),
  inputs = {};
const counters = {},
  count = (k) => (counters[k] = (counters[k] ?? 0) + 1);
const original = [];
for (const image of [
  prism,
  src("lab101"),
  src("portrait7"),
  fixtures[1],
  fixtures[2],
]) {
  const { data, ...input } = image;
  inputs[input.path] = input;
  const result = [];
  for (let n = 1; n <= 4; n++) {
    const a = v1.render(
      image,
      v1.graph(v1.recipes[64].node.layers.slice(0, n)),
    ).data;
    const b = render(image, graph(rasterOriginal.node.layers.slice(0, n))).data;
    let delta = 0,
      visible = 0;
    for (let j = 0; j < a.length; j++)
      if (a[j] !== b[j]) {
        delta++;
        if (a[j | 3] || b[j | 3]) visible++;
      }
    result.push({ n, previous: hash(a), current: hash(b), delta, visible });
    assert.equal(visible, 0, input.path);
  }
  original.push({ input, prefix: result });
  console.log("v1", input.path, result.at(-1).delta);
}
const examples = [
  "echo",
  "gameboy camera",
  "faded copy",
  "riso print",
  "receipt",
  "fight club",
  "photo booth",
  "teal and peach",
  "shift",
  "abstract comics",
  "kaleidoscope",
  "prism streak",
];
const sheet = createCanvas(11 * 111, examples.length * 2 * 196),
  ctx = sheet.getContext("2d");
ctx.fillStyle = "#202025";
ctx.fillRect(0, 0, sheet.width, sheet.height);
ctx.fillStyle = "#fff";
ctx.font = "12px Arial";
const live = read(root + "live.json"),
  mapping = read(root + "mapping.json"),
  prior = read("qa/v10/ledger.json").cases,
  cases = {};
for (const { data, ...info } of fixtures) inputs[info.path] = info;
const local = { graph, render };
function stages(engine, g, image, detail) {
  const exec = (doc) => hash(engine.render(image, doc).data);
  const all = exec(g),
    solo = [],
    prefix = [];
  assert.equal(exec(g), all);
  const node = g.layers[0],
    list = node.layers ?? [node];
  if (detail)
    for (const [i, l] of list.entries()) {
      solo.push(
        exec(
          engine.graph([
            { ...l, enabled: true, opacity: 1, blend: "Normal", masks: [] },
          ]),
        ),
      );
      prefix.push(
        node.layers
          ? exec(engine.graph([{ ...node, layers: list.slice(0, i + 1) }]))
          : all,
      );
    }
  if (detail) assert.equal(prefix.at(-1), all);
  return { all, solo, prefix };
}
const norm = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
const original10 = read(".private/v101/old/app/src/originals.json").port,
  original11 = read("app/src/originals.json").port;
for (const entry of [...specs, ...catalog]) {
  const { ref, name, number } = entry,
    extra = entry === rasterOriginal,
    prev = extra ? null : old.resolveFactory(ref),
    next = extra
      ? { node: entry.node, graph: graph([entry.node]) }
      : resolveFactory(ref);
  const g = next.graph,
    node = next.node,
    list = node.layers ?? [node],
    panels = live[ref]?.panels ?? [];
  const migration = prev && unpack(old.pack(prev.graph)).g;
  const old9 = prev && unpack({ ...prior[ref].previous, kind: "preset" }).g;
  const check = unpack(pack(g)).g;
  const slots = list.map((l, i) => {
    const ui = list.length - i,
      panel = panels[ui - 1],
      m = mapping.find((q) => q.ref === ref && q.slot === l.slot);
    const label = panel?.text.split("\n")[0],
      aligned = !!label && norm(label) === norm(specs[l.id].name);
    const active = panel?.state === "Hide layer";
    const checks = {};
    for (const [key, value] of Object.entries(m?.mapped ?? {})) {
      assert.deepEqual(l.params[key], value, ref + "/" + l.slot + "/" + key);
      checks[key] = value;
      count("bindingChecks");
    }
    if (!extra) {
      count("instances");
      if (aligned) count("nameAligned");
      if (!panel) count("missingPanel");
      if (panel && l.enabled !== active) count("stateReview");
    }
    return {
      slot: l.slot,
      id: l.id,
      render: i + 1,
      ui,
      label,
      aligned,
      enabled: l.enabled,
      observed: panel?.state,
      checks,
    };
  });
  const results = {};
  for (const [j, image] of fixtures.entries()) {
    const current = stages(local, g, image, j !== 2);
    assert.equal(
      hash(render(image, check).data),
      current.all,
      ref + " roundtrip",
    );
    const result = (results[image.path] = { current });
    if (!prev) continue;
    const previous = stages(old, prev.graph, image, j !== 2);
    const migrated = hash(render(image, migration).data);
    result.previous = previous;
    result.migrated = migrated;
    assert.equal(
      migrated,
      previous.all,
      "migration10 " + ref + " " + image.path,
    );
    count("migrated10");
    if (j === 2) {
      const baseline = prior[ref].result[image.path].outputs[0].all;
      result.migrated9 = hash(render(image, old9).data);
      assert.equal(result.migrated9, baseline, "migration9 " + ref);
      count("migrated9");
      if (original10[ref]) {
        const a = hash(old.render(image, old.graph([original10[ref]])).data),
          b = hash(render(image, graph([original11[ref]])).data);
        assert.equal(a, b, "original " + ref);
        count("originals");
        result.original = a;
      }
    }
    if (j !== 2)
      result.firstLocalDelta =
        current.prefix.findIndex((p, n) => p !== previous.prefix[n]) + 1 ||
        null;
    if (current.all !== previous.all)
      count((number ? "presets" : "effects") + "Changed_" + image.path);
  }
  const row = examples.indexOf(ref.slice(7));
  if (row >= 0) {
    count("sheets");
    for (const [j, q] of [prev, next].entries()) {
      const engine = j ? local : old,
        stack = q.node.layers,
        y = (2 * row + j) * 196;
      ctx.fillText(name + (j ? " · 1.01" : " · 1.0"), 4, y + 14);
      for (let n = 0; n <= stack.length; n++) {
        const img = engine.render(
          prism,
          engine.graph(n ? [{ ...q.node, layers: stack.slice(0, n) }] : []),
        );
        ctx.putImageData(
          new ImageData(new Uint8ClampedArray(img.data), img.width, img.height),
          111 * n,
          y + 20,
        );
        ctx.fillText(
          n ? n + " " + specs[stack[n - 1].id].name : "Input",
          n * 111,
          y + 185,
          108,
        );
      }
    }
  }
  cases[ref] = {
    name,
    number,
    uiStatus: extra
      ? "LOCAL_ORIGINAL"
      : live[ref]?.done
        ? "PANEL_READ"
        : "BLOCKED_REFERENCE",
    frame: live[ref]?.frame ?? "UNKNOWN",
    slots,
    graph: g,
    previous: prev?.graph,
    trace: next.trace,
    results,
    need: prior[ref]?.need,
  };
}
console.log(counters);
atomic(root + "ledger.json", {
  binding: binding(),
  run,
  inputs,
  original,
  counters,
  cases,
});
fs.writeFileSync(root + "prefix.png", sheet.toBuffer("image/png"));
