// Offline authoring. Never applied to opened projects. One ledger entry per
// observed field, including ambiguous or unbound fields and frame provenance.
import fs from "node:fs";
import { specs } from "../app/src/spec.js";
import { valid, unpack } from "../app/src/graph.js";
import { defaults as prior } from "../.private/v101/old/app/src/spec.js";
import { recipes as historic } from "../.private/v101/v1/app/src/recipes.js";
const read = (p) => JSON.parse(fs.readFileSync(p)),
  base = ".private/v101/old/app/src/",
  write = (path, value) =>
    fs.writeFileSync(path, JSON.stringify(value, null, 1) + "\n");
const live = read("qa/v10/live.json"),
  book = read(base + "recipe-settings.json"),
  old = read("qa/v10/mapping.json").log,
  mapping = [];
const originals = read(base + "originals.json");
for (const [k, l] of Object.entries(originals.port)) {
  originals.port[k] = unpack({
    kind: "preset",
    version: 10,
    renderer: "raster-10",
    layers: [l],
  }).g.layers[0];
}
originals.renderer = 11;
fs.writeFileSync("app/src/originals.json", JSON.stringify(originals));
const original = unpack({
  kind: "preset",
  version: 1,
  renderer: "raster-1",
  layers: [historic[64].node],
}).g.layers[0];
original.name = "BridglandDamnman";
original.layers[3].params.Distortion = 0;
write("app/src/bridgland.json", original);
book.version = 11;
for (const r of old) {
  const { id, ref, slot, ui, render } = r,
    s = book.presets[ref].slots[slot],
    panel = live[ref].panels[ui - 1]?.controls,
    fields = [],
    mapped = {};
  const row = {
    ref,
    slot,
    id,
    ui,
    render,
    frame: r.panelFrame,
    fields,
    mapped,
    held: r.held,
    revision: r.archived ? "archived" : "current",
  };
  mapping.push(row);
  for (const [
    type,
    value,
    disabled,
    min,
    max,
    step,
    checked,
  ] of panel?.values ?? []) {
    if (type === "radio" && value === "original") break;
    if (!value || type === "range" || (type === "radio" && !checked)) continue;
    fields.push({
      type,
      value:
        type === "checkbox"
          ? checked
          : type === "color"
            ? value
            : Number(value),
      min,
      max,
      step,
      disabled,
      status: "UNVERIFIED_BINDING",
    });
  }
  if (fields.length) fields[0].status = "WRAPPER_OPACITY";
  const items = fields.slice(1),
    v = items.map((q) => q.value);
  const p = s.params;
  if (r.held) {
    s.wrapper.legacy10 = true;
    continue;
  }
  function set(key, value, j, source = "PANEL_VALUE") {
    const c = specs[id].controls[key],
      input = items[j];
    if (!c || !valid(c, value)) {
      if (input) input.status = "OUT_OF_RANGE";
      return;
    }
    p[key] = value;
    (s.origin ??= {})[key] = source;
    mapped[key] = value;
    if (input) Object.assign(input, { binding: key, status: source });
  }
  const put = (keys) =>
    keys.split(" ").forEach((k, j) => {
      if (k !== "-") set(k, v[j], j);
    });
  switch (id) {
    case 8:
      if (v.length === 9)
        put(
          "RedMidpoint GreenMidpoint BlueMidpoint Red Green Blue RedGamma GreenGamma BlueGamma",
        );
      break;
    case 20:
      if (specs[id].controls.GrainStock.options.includes(r.nativeStock))
        set("GrainStock", r.nativeStock, null, "PROCEDURAL_APPROX");
      break;
    case 23:
      if (v.length >= 11) {
        set("HighlightBoost", v[3], 3);
        set("ColorAmount", v[10], 10);
      }
      break;
    case 25:
      if (v.length >= 9) {
        put("Radius Aspect Angle - - Softness - Color Strength");
        set("CenterX", 0.5 + v[3] / 2, 3, "POSITION_APPROX");
        set("CenterY", 0.5 - v[4] / 2, 4, "POSITION_APPROX");
      }
      break;
    case 40:
      if (v.length === 5) {
        put("RedX BlueX Stretch");
        set("CenterX", (1 + v[3]) / 2, 3, "POSITION_APPROX");
        set("CenterY", (1 - v[4]) / 2, 4, "POSITION_APPROX");
        p.Distance = p.RedY = p.BlueY = 0;
      }
      break;
    case 42:
      if (v.length >= 16)
        put(
          "CenterX CenterY Scale Facets Irregularity Seed Roundness TiltX TiltY Spin Refraction Clarity Chroma Reflection Proximity Quality",
        );
      break;
    case 66:
      if (v.length >= 14)
        put(
          "- - - - Rotation - - - Blades Roundness BladeRotation ApertureFeather Anamorphic Catadioptric",
        );
      break;
    case 61:
      if (v.length === 7 && v[0] === 1) set("Mode", "Black", 0, "MODE_APPROX");
      break;
  }
  // Preserve previous defaults when unrelated to the new mechanism.
  for (const [key, value] of Object.entries(prior(id)))
    if (
      !Object.hasOwn(p, key) &&
      JSON.stringify(specs[id].controls[key].value) !== JSON.stringify(value)
    )
      p[key] = value;
  if (id === 28 && p.Wobble > 2) s.wrapper.legacy10 = true;
}
write("app/src/recipe-settings.json", book);
fs.writeFileSync("qa/v101/mapping.json", JSON.stringify(mapping));
