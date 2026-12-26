import "../../scripts/capture/preload.js";
import fs from "node:fs";
import { parse } from "csv-parse/sync";
import { sha, inputs, checkCatalog } from "./contract.js";
import { checkAssets, checkBuiltins } from "./assets.js";
import assert from "node:assert/strict";
import { catalog } from "../../app/src/recipes.js";
import book from "../../app/src/recipe-settings.json" with { type: "json" };
const dir = "qa/v101/operators/";
const save = (name, val) =>
  fs.writeFileSync(dir + name + ".json", JSON.stringify(val, null, 1) + "\n");
const csv = (file, rows) => {
  const q = (x) => '"' + String(x ?? "").replaceAll('"', '""') + '"';
  fs.writeFileSync(
    dir + file + ".csv",
    [Object.keys(rows[0]), ...rows.map(Object.values)]
      .map((r) => r.map(q).join(","))
      .join("\n") + "\n",
  );
};
const prior = JSON.parse(fs.readFileSync(dir + "baseline.json"));
const before = new Map(
  parse(fs.readFileSync(dir + "baseline.csv"), { columns: true }).map((v) => [
    v.slot,
    v,
  ]),
);
const { slots, groups, effects } = checkCatalog();
assert.deepEqual(groups, prior.groups);
// Historical screen readings only. Keep panel and factory frames separate.
const panel = Map.groupBy(
  parse(fs.readFileSync("qa/v101/fields.csv"), { columns: true, bom: true }),
  (r) => r.slot,
);
const materials = [];
const output = slots.map((s) => {
  const node = catalog.find((c) => c.ref === s.ref).node.layers[s.index - 1];
  const raw = book.presets[s.ref]?.slots[s.slot],
    p = node.params;
  const b = before.get(s.slot);
  const readings = (panel.get(s.slot) ?? []).filter(
    (r) => r.ID === s.ref && r.operator === raw?.operator,
  );
  const missing = readings.filter(
    (r) => r["review1.01"] === "EXPLICIT_UNMAPPED_IN_101",
  );
  const flags = s.runtime?.flags;
  const route = !flags
    ? "still bypass"
    : s.id === 23
      ? flags.legacy11
        ? "legacy star"
        : "bounded star"
      : s.id === 30
        ? p.Palette === "Adaptive"
          ? flags.legacy11
            ? "legacy histogram"
            : "stable histogram"
          : flags.resolveRamp
            ? "custom ramp"
            : p.Palette
        : s.id === 75
          ? flags.legacy9
            ? "legacy surface"
            : p.Source === "Scan" || p.Source === "Base"
              ? "bitmap"
              : "surface"
          : s.id === 70
            ? flags.centeredZoom
              ? "triplet"
              : "radial taps"
            : s.id === 61
              ? flags.legacy9
                ? "legacy paper"
                : flags.whiteRelief
                  ? "White v2"
                  : "scanPaper " + p.Mode
              : s.id === 76
                ? flags.fineNoise
                  ? "fine noise"
                  : "standard noise"
                : [19, 24].includes(s.id)
                  ? p.Composite +
                    (p.Composite === "Screen" && flags.nonnegativeScreen
                      ? " bounded"
                      : "") +
                    " / " +
                    (p.Tonemapper ?? "clip")
                  : s.id === 20
                    ? flags.legacy9
                      ? "legacy grain"
                      : "grain"
                    : s.id === 2
                      ? p.Interpolation + "/" + p.ApplyMode
                      : "standard";
  const solo = sha(s.pairs.map((q) => q.solo)),
    prefix = sha(s.pairs.map((q) => q.stack));
  assert.equal(solo, b.solo_pair_sha256, s.slot);
  assert.equal(prefix, b.prefix_pair_sha256, s.slot);
  const policy = raw ? (raw.revisionPolicy ?? "standard") : "original";
  if (s.material) {
    const m = book.materials[s.material];
    materials.push({
      preset: s.ref,
      slot: s.slot,
      id: s.id,
      material: s.material,
      descriptor: m,
      descriptorHash: sha(m),
      dimensions: "generated at input size",
      sampling: node.legacy9
        ? "legacy surface"
        : s.id === 75
          ? "surface " + p.Fit
          : "map surface",
      params: p,
      opacity: node.opacity,
      blend: node.blend,
      masks: node.masks,
      nativeHash: null,
      nativeDimensions: null,
      status: s.native,
    });
  }
  const different = s.pairs.some((v) => v.drift);
  if (policy === "standard") assert.equal(different, false, s.slot);
  assert.equal(s.mapping, "OK");
  return {
    preset: s.ref,
    render: s.index,
    slot: s.slot,
    effect: s.operator,
    instance: raw?.instance,
    frame: raw?.frame,
    panelFrames101: [...new Set(readings.map((r) => r.panelFrame))].join("|"),
    unmappedFields101: readings.length ? missing.length : "UNKNOWN",
    route,
    enabled: s.enabled,
    archived: s.archived,
    policy,
    old: b.marker,
    oldAdd: b.add,
    oldDrift: b.different,
    current: s.marker,
    add: s.add,
    dispatch: s.runtime
      ? Object.keys(s.runtime.flags)
          .filter((k) => s.runtime.flags[k])
          .join("+") || "base"
      : "still-bypass",
    drift: different ? "EXPLICIT_EXCEPTION" : "NONE",
    mappingBefore: b.mapping,
    localMapping: s.mapping,
    matchedRGBA: "EQUAL",
    context: s.pairs.some((v) => v.context) ? "PREFIX_DIFF" : "SAME",
    native: s.native === "ECHO_ROI" ? "ECHO_STACK_ROI" : s.native,
    wrapperBlend: node.blend,
    opacity: node.opacity,
    material: s.material,
    font: s.font,
    mode: s.role ?? p.Mode ?? p.Shape ?? p.Palette,
    maskCount: node.masks.length,
    seed: p.Seed,
    paramsSHA: s.params,
    stateSHA: s.state,
    soloSHA: solo,
    prefixSHA: prefix,
  };
});
const assets = checkAssets(),
  builtins = checkBuiltins();
for (const [j, row] of assets.entries()) {
  assert.equal(row.cacheStale, false);
  assert.equal(row.cold, prior.assets[j].cold);
}
csv("slots", output);
csv(
  "effects",
  effects.map(({ id, name, add, rgba }) => {
    const r = output.filter((_, j) => slots[j].id === id);
    return {
      id,
      name,
      add,
      slots: r.length,
      previousDrift: r.filter((x) => x.oldDrift === "1").length,
      exceptions: r.filter((x) => x.policy !== "standard").length,
      postDrift: r.filter((x) => x.drift !== "NONE").length,
      assets: r.filter((x) => x.material).length,
      isolated: "ADD_RESET_EQUAL",
      rgba1: rgba[0],
      rgba2: rgba[1],
    };
  }),
);
save("assets", {
  inputs: inputs.map(({ width, height, data }) => ({
    width,
    height,
    rgba: sha(data),
  })),
  materials,
  assets,
  builtins,
});
const counts = (k) =>
  Object.fromEntries(
    [...new Set(output.map((r) => r[k]))].map((t) => [
      t,
      output.filter((s) => s[k] === t).length,
    ]),
  );
console.log({
  before: counts("oldDrift"),
  after: counts("drift"),
  policy: counts("policy"),
  native: counts("native"),
  context: counts("context"),
  builtins: builtins.length,
  assets: assets.length,
  materialCount: materials.length,
  presets: new Set(materials.map((r) => r.preset)).size,
});
