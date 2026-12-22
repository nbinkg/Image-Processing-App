import { createCanvas } from "@napi-rs/canvas";
import fs from "node:fs";
import { encode, decode } from "fast-png";
import { recipes } from "../app/src/recipes.js";
import { specs } from "../app/src/spec.js";
import { graph, layer } from "../app/src/graph.js";
import { render } from "../app/src/render.js";
import { PrefixCache } from "../app/src/accelerate.js";
import { hash, identity } from "./case.js";
import originals from "../app/src/originals.json" with { type: "json" };
globalThis.OffscreenCanvas = createCanvas;
const base = "../.private/v8/v7/app/src/";
const old = Object.assign(
  {},
  ...(await Promise.all(
    ["graph", "render", "recipes"].map((f) => import(base + f + ".js")),
  )),
);
const file = "samples/prism8.png";
if (!fs.existsSync(file)) {
  const canvas = createCanvas(107, 151),
    c = canvas.getContext("2d");
  const g = c.createLinearGradient(0, 0, 88, 137);
  for (const [n, color] of [
    "#18226f",
    "#229b7c",
    "#ffe39a",
    "#d7583f",
    "#ae45fa",
  ].entries())
    g.addColorStop(n / 4, color);
  c.fillStyle = g;
  c.fillRect(0, 0, 107, 151);
  for (let j = 0; j < 11; j++) {
    c.fillStyle = j % 2 ? "#eeeabc" : "#141222";
    c.beginPath();
    c.moveTo(4, 24 + j * 10);
    c.lineTo(100, 12 + j * 9);
    c.lineTo(67 - j * 3, 35 + j * 10);
    c.fill();
  }
  c.fillStyle = "#171128";
  c.font = "bold 16px sans-serif";
  c.fillText("PRISM / 08", 7, 146);
  fs.writeFileSync(file, canvas.toBuffer("image/png"));
}
const logo = "samples/line8.png";
if (!fs.existsSync(logo)) {
  const canvas = createCanvas(110, 72),
    c = canvas.getContext("2d");
  c.strokeStyle = "#aaff02";
  c.lineWidth = 0.7;
  for (let i = 0; i < 5; i++) {
    c.beginPath();
    c.arc(31, 35, 13 + i * 3, 0, Math.PI * 2);
    c.stroke();
  }
  c.fillStyle = "#5f88ff";
  c.font = "14px sans-serif";
  c.fillText("Aa/08", 57, 39);
  c.fillStyle = "#f33053aa";
  c.fillRect(5, 64, 99, 1);
  fs.writeFileSync(logo, canvas.toBuffer("image/png"));
}
const cases = [file, logo];
const output = { graphs: {}, fixtures: [], failures: [] };
function changed(a, b) {
  let count = 0,
    max = 0;
  for (let j = 0; j < a.length; j += 4) {
    const v = Math.max(
      ...[0, 1, 2, 3].map((k) => Math.abs(a[j + k] - b[j + k])),
    );
    max = Math.max(v, max);
    if (v) count++;
  }
  return { count, max };
}
for (const path of cases) {
  const bytes = fs.readFileSync(path),
    src = decode(bytes);
  if (src.channels !== 4) throw Error("RGBA required");
  const { width, height } = src;
  const fixture = {
    path,
    width,
    height,
    input: hash(bytes),
    decoded: hash(src.data),
    rows: [],
  };
  console.log(path, width, height);
  output.fixtures.push(fixture);
  for (const { id, ref, node = layer(id) } of [...specs, ...recipes]) {
    const prev =
      id == null ? old.recipes.find((r) => r.ref === ref).node : old.layer(id);
    const g = graph([node]),
      state = identity(ref, fixture.input, g, width, height, {
        runId: "stages08",
      });
    output.graphs[ref] = g;
    const cache = new PrefixCache(),
      second = new PrefixCache(),
      oc = new PrefixCache();
    const layers = node.layers ?? [node],
      baseline = prev.layers ?? [prev];
    const row = {
      ref,
      state,
      stages: [],
      firstDelta: null,
      native: id === 37 ? "MOTION_ONLY" : "BLOCKED_REFERENCE",
    };
    fixture.rows.push(row);
    const runs = (graph, engine = render, cache = null) =>
      engine(src, graph, null, {}, null, { cache }).data;
    const repeat = (a, b, type) => {
      if (hash(a) !== hash(b)) output.failures.push([path, ref, type]);
      return hash(a);
    };
    for (let j = 0; j < layers.length; j++) {
      const l = layers[j],
        prior = baseline[j];
      const solo = graph([
        {
          ...l,
          enabled: true,
          archived: false,
          masks: [],
          opacity: 1,
          blend: "Normal",
        },
      ]);
      const isolated = repeat(runs(solo), runs(solo), "isolated " + j);
      const prefix = graph(layers.slice(0, j + 1)),
        op = old.graph(baseline.slice(0, j + 1));
      const current = runs(prefix, render, cache),
        before = runs(op, old.render, oc);
      const rgba = repeat(current, runs(prefix, render, second), "prefix " + j);
      const delta = changed(current, before);
      if (delta.count) row.firstDelta ??= j + 1;
      row.stages.push({
        index: j + 1,
        id: l.id,
        slot: l.slot,
        isolated,
        rgba,
        prior: hash(before),
        delta,
        material: l.material,
        sameOperator: prior.id === l.id,
      });
    }
    const final = runs(g);
    const encoded = encode({
      data: final,
      width,
      height,
      channels: 4,
      depth: 8,
    });
    row.png = hash(encoded);
    row.rgba = repeat(final, decode(encoded).data, "png");
    if (row.rgba !== row.stages.at(-1).rgba)
      output.failures.push([path, ref, "wrapper"]);
    if (originals.port[ref]) {
      const orig = graph([originals.port[ref]]);
      row.original = repeat(runs(orig), runs(orig), "original");
      row.originalGraph = hash(JSON.stringify(orig));
    }
  }
  console.log(
    "done",
    fixture.rows.length,
    "stages",
    fixture.rows.flatMap((r) => r.stages).length,
  );
  fs.writeFileSync("qa/v8/stages.json", JSON.stringify(output));
}
console.log("failures", output.failures);
if (output.failures.length) process.exitCode = 1;
