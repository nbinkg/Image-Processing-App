import fs from "node:fs";
import { createCanvas } from "@napi-rs/canvas";
import { decode } from "fast-png";
import { hash, report, root } from "./case.js";
import { layer, graph, pack } from "../app/src/graph.js";
import { render } from "../app/src/render.js";
import { lum } from "../app/src/core.js";
import { recipes } from "../app/src/recipes.js";
import book from "../app/src/recipe-settings.json" with { type: "json" };
import orig from "../app/src/originals.json" with { type: "json" };
import panels from "../qa/v3/panels.json" with { type: "json" };
import manifest from "../qa/v8/prism-manifest.json" with { type: "json" };
import assert from "node:assert/strict";
globalThis.OffscreenCanvas = createCanvas;
const live = {
  "11-ui2": [21, 18, 1, 2, 0.6, 1],
  "12-ui8": [0, 2, 2, 2, 0.5, 2],
  "13-ui5": [0, 2, 2, 2, 0.5, 1],
  "18-ui3": [21, 7, 4, 1, 2, 0.5, 1],
  "29-ui4": [3, 8, 1, 2, 1.4, 1],
  "40-ui1": [5, 4, 1, 2, 0.9, 3],
  "86-ui3": [6, 12, 2, 1.4, 1.8, 3],
  "87-ui2": [0, 18, 0, 2, 1.3, 1],
  "89-ui3": [21, 18, 1, 2, 0.6, 1],
  "89-ui19": [3, 18, 2, 2, 1.3, 1],
  "94-ui3": [3, 18, 2, 2, 1.3, 1],
  "95-ui2": [0, 2, 1, 2, 0.5, 1],
  "99-ui1": [17, 18, 1, 1.3, 1.2, 2],
  "101-ui2": [3, 12, 2, 2, 1.8, 3],
  "113-ui1": [6, 2, 0, 2, 2.2, 3],
  "138-ui1": [1, 0, 18, 1, 2, 1.3, 1],
  "140-ui1": [2, 0, 2.41, 1],
};
const rows = [];
for (const { node, ref } of recipes)
  for (const l of node.layers)
    if (l.id === 30) {
      const { instance } = book.presets[ref].slots[l.slot];
      const panel = panels[ref].ui.find((q) => q.instance === instance);
      const fields = panel.controls.flatMap((q) =>
        q.inputs
          .filter((t) => t.type === "number")
          .map((v) => [q.label, +v.value]),
      );
      assert.deepEqual(
        fields.map((q) => q[1]),
        [100, ...live[instance]],
      );
      rows.push({
        ref,
        instance,
        slot: l.slot,
        render: panel.render,
        ui: panel.ui,
        panel: panel.name,
        live: Object.fromEntries(fields),
        source: manifest.source,
        frame: "UNKNOWN",
        saved: "UNKNOWN",
        raster: l.params,
        sameNominalStep: l.params.Scale === live[instance].at(-1),
        patternMapping: "UNKNOWN",
        distanceMapping: "UNKNOWN",
      });
    }
assert.equal(rows.length, 17);
const logo = decode(fs.readFileSync("samples/line8.png"));
const src = decode(fs.readFileSync("samples/prism8.png"));
const ramp = {
  width: 256,
  height: 1,
  data: Uint8ClampedArray.from({ length: 1024 }, (_, j) =>
    j % 4 === 3 ? 255 : j >> 2,
  ),
};
function reversals(Distance) {
  const p = recipes.find((r) => r.ref === "preset:faded copy").node.layers[2]
    .params;
  const d = render(
    ramp,
    graph([layer(30, { ...p, Distance, Strength: 0, Gamma: 1, Scale: 1 })]),
  ).data;
  let falls = 0;
  for (let j = 4; j < d.length; j += 4)
    falls += Number(lum(d, j) < lum(d, j - 4));
  return falls;
}
const check = {
  liveAdd: {
    format: "spinbutton value/min/max/step",
    pattern: [0, 0, 22, 1],
    colors: [18, 2, 18, 1],
    distance: [2, 0, 2, 1],
    strength: [2, 0, 2, 0.1],
    gamma: [1.6, 0.5, 5, 0.1],
    pixelStep: [2, 1, 4, 1],
  },
  rows,
  fallsCrystals: { Indexed: reversals("Indexed"), Luma: reversals("Luma") },
};
const rec = manifest.records[2],
  file = (process.env.RASTER_PRISM_DIR || "DOTAudit") + "/" + rec.file;
if (fs.existsSync(file)) {
  const b = fs.readFileSync(file);
  assert.equal(hash(b), rec.sha256);
  const d = decode(b).data,
    n = 107 * 130;
  const runs = [];
  for (const Palette of ["Adaptive", "Custom"])
    for (const Distance of ["Luma", "RGB", "Perceptual", "Indexed"]) {
      const g = graph([
        layer(30, {
          Palette,
          Distance,
          ...(Palette === "Custom" ? { Swatches: manifest.palette } : {}),
        }),
      ]);
      const out = render(src, g).data;
      let changed = 0,
        internalX = 0,
        internalY = 0,
        nativeInternalX = 0,
        nativeInternalY = 0;
      for (let i = 0; i < n * 4; i += 4) {
        const different = (x, y, j) =>
          Number([0, 1, 2].some((k) => x[i + k] !== y[i + k - j]));
        changed += different(d, out, 0);
        if (((i / 4) % 107) % 2) {
          internalX += different(out, out, 4);
          nativeInternalX += different(d, d, 4);
        }
        if (Math.floor(i / 428) % 2) {
          internalY += different(out, out, 428);
          nativeInternalY += different(d, d, 428);
        }
      }
      runs.push({
        Palette,
        Distance,
        changed,
        n,
        internalX,
        internalY,
        nativeInternalX,
        nativeInternalY,
      });
    }
  check.diagnosticOnly = runs;
}
const g = graph([orig.port["preset:teal and peach"]]);
const bytes = fs.readFileSync("samples/portrait7.png");
for (const [type, data] of [
  ["preset", pack(g)],
  [
    "project",
    pack(g, {
      name: "portrait7.png",
      data: "data:image/png;base64," + bytes.toString("base64"),
    }),
  ],
])
  fs.writeFileSync(
    "samples/Teal-Original-v8." + type + ".json",
    JSON.stringify(data, null, 2) + "\n",
  );
report("dither-live.json", check);
console.log(
  "step differs",
  rows.filter((v) => !v.sameNominalStep).length,
  check.fallsCrystals,
  check.diagnosticOnly?.map((r) => [
    r.Palette,
    r.Distance,
    r.changed,
    r.nativeInternalX,
    r.nativeInternalY,
  ]),
);
