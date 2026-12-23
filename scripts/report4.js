import { contracts, included, toolTabs } from "../app/src/inspector.js";
import fs from "node:fs";
import { parse } from "csv-parse/sync";
import { root, report, run, identity, rendererLock, hash } from "./case.js";
import { mapping } from "./field-map.js";
import { specs, inactive, visible } from "../app/src/spec.js";
import { recipes } from "../app/src/recipes.js";
import { graph, layer } from "../app/src/graph.js";

import assert from "node:assert/strict";
const read = (f, d) => (fs.existsSync(f) ? JSON.parse(fs.readFileSync(f)) : d);
const current = (name, d) => read(root + name + ".json", d);
const supplement = current("supplement8", null);
const extra8 =
  supplement?.rendererLock === rendererLock && supplement.run === run
    ? supplement.rows
    : {};
const obs = read("qa/v3/panels.json"),
  historic = read("qa/v3/inventory.json"),
  explore = read("qa/v4/explore.json");
const csv = (name, headers, rows) =>
  fs.writeFileSync(
    root + name + ".csv",
    "\ufeff" +
      [headers, ...rows]
        .map((row) =>
          row
            .map(
              (x) =>
                '"' +
                (typeof x === "object"
                  ? JSON.stringify(x)
                  : String(x ?? "UNKNOWN")
                ).replaceAll('"', '""') +
                '"',
            )
            .join(","),
        )
        .join("\n") +
      "\n",
  );
const blocked = {
  run,
  status: "BLOCKED_REFERENCE",
  cases: {},
  missing: ["No manifest or downloads for this run"],
};
const manifest = read(
  (process.env.RASTER_REFERENCE_DIR || "effect-still-codex-handoff-v2-qa") +
    "/reference-manifest.json",
);
let downloads = current("downloads", current("chart", blocked));
if (!Object.keys(downloads.cases || {}).length)
  downloads = current("chart", downloads);
if (
  !manifest ||
  downloads.run !== run ||
  Object.values(downloads.cases || {}).some(
    (r) =>
      r.rendererLock !== rendererLock ||
      r.run !== run ||
      r.synthetic !== (manifest.synthetic === true) ||
      !Object.values(manifest.records).some(
        (m) =>
          hash(JSON.stringify(m)) === r.recordHash &&
          m.sha256 === r.reference &&
          m.input_sha256 === r.input,
      ),
  )
)
  downloads = blocked;
if (downloads === blocked || !fs.existsSync(root + "downloads.json"))
  report("downloads.json", blocked);
const active = current("active6", {}).rows || [];
const trace = current("trace", {}),
  checks = current("factory", {}).checks || [];
const w = current("workers", {}).rows || {},
  probes = current("controls", []),
  receipts = current("catalog", {}).checks || {},
  reset = current("reset", {}).rows || {},
  outcomes = current("outcome", []),
  arc = current("kite-ui", {}).rows || [],
  tidal = current("tidal-ui", {}).rows || [];
const ui = Object.values(obs).flatMap((e) => e.ui || []);
const fields = [],
  instances = [],
  index = {},
  review = [],
  local = [],
  inventory = [],
  cases = [];
const unknown = "UNKNOWN";
const variants = current("panels5", {}).rows || [],
  seen = new Set(variants.flatMap((v) => v.observed.map((f) => f.id)));
const overrides = read("qa/v4/recipe-fields.json");

const label = (c) => c.display?.split(" / ").slice(1).join(" / ");
for (const s of specs) {
  const e = obs[s.ref],
    add = e.add.controls;
  for (const [order, c] of add.entries()) {
    const binding = mapping(s, c, add),
      opts = new Set();
    if (c.widget.includes("dropdown")) {
      for (const v of [
        c,
        ...ui
          .filter((l) => l.id === s.id)
          .flatMap((l) =>
            l.controls.filter(
              (t) =>
                t.widget === c.widget &&
                mapping(s, t, l.controls).id === binding.id,
            ),
          ),
      ]) {
        if (v?.label === c.label && label(v)) opts.add(label(v));
      }
    }
    const local = binding.path
      ?.split("+")
      .map((k) => ({ key: k, ...s.controls[k] }));
    const row = {
      field: binding.id,
      historicalRow: s.ref + "#" + order,
      order,
      source: s.ref,
      label: c.label,
      widget: c.widget,
      add: c.inputs,
      display: c.display,
      reset: e.reset?.controls[order]?.inputs,
      observedOptions: [...opts],
      fullOptions:
        Array.isArray(c.fullOptions) && c.fullOptions.length
          ? c.fullOptions
          : unknown,
      access: c.access,
      unit: order === 1 ? "%" : unknown,
      modeTransitions: e.probes
        .filter((t) => t.order === order && t.mode)
        .map((t) => t.mode.controls.map((c) => c.label)),
      raster: local,
      binding: binding.path ? "CANDIDATE" : "UNKNOWN",
      accessAndMapping: binding.status,
      axisFields: binding.path
        ?.split("+")
        .map(
          (k) =>
            contracts[s.id].flatMap((g) => g.fields).find((f) => f.key === k)
              ?.id ?? k,
        ),
      nativeOutput: "BLOCKED_REFERENCE",
      rationale:
        binding.reason ||
        (binding.status === "CANDIDATE"
          ? "Candidate by module, group context and field signature. Unit and rendered equivalence unverified."
          : binding.status),
      needs: c.widget.includes("dropdown")
        ? "Open complete option list, record disabled items and repeat Add/Reset per mode"
        : "Read A/B/A, unit and step. Save reference images before, after, restored at fixed playhead.",
      scale: binding.scale,
    };
    fields.push(row);
    index[s.ref + "#" + order] = row;
  }
  for (const [key, control] of Object.entries(s.controls)) {
    const p = probes[s.id]?.controls[key];
    const f = contracts[s.id]
      .flatMap((g) => g.fields)
      .find((f) => f.key === key);
    local.push([
      s.ref + "." + key,
      s.ref,
      key,
      control.label,
      control.type,
      control.unit,
      control.min,
      control.max,
      control.step,
      control.value,
      control.options,
      control.when ?? control.any,
      included(layer(s.id), f),
      inactive(s.id, key, layer(s.id).params) || "",
      p?.A,
      p?.B,
      p?.context,
      p?.changedBytes,
      p?.repeatDelta,
      p?.options,
      f.id,
      f.group,
      f.axis,
      f.widget,
      f.role,
      f.scale,
      reset[s.ref]?.contracts?.includes(f.id)
        ? "DOM_AT_ADD"
        : !visible(control, layer(s.id).params)
          ? seen.has(f.id)
            ? "DOM_CONDITIONAL"
            : "CONDITIONAL"
          : "NOT_OBSERVED",
      !p
        ? "NOT_RUN"
        : p.repeatDelta
          ? "UNSTABLE"
          : p.changedBytes
            ? f.role === "preview"
              ? "PREVIEW_RESPONSE"
              : "LOCAL_RESPONSE"
            : "NO_RESPONSE",
      "BLOCKED_REFERENCE",
    ]);
  }
}
for (const row of parse(fs.readFileSync("qa/v3/readback.csv"), {
  bom: true,
  columns: true,
})) {
  if (row.Verdict === "CHANGED_RESTORED") continue;
  const f = index[row.ID + "#" + row.Order],
    s = specs.find((x) => x.ref === row.ID),
    key = f?.raster?.[row.Input]?.key ?? f?.raster?.[0]?.key;
  const p = probes[s.id]?.controls[key];
  review.push([
    f?.field,
    row.Label,
    row.Input,
    row.A,
    row.B,
    row.Verdict,
    row["Changed quadrants"],
    row["Residual quadrants"],
    key,
    p?.A,
    p?.B,
    p?.changedBytes,
    p?.repeatDelta,
    row["Next capture"],
    "No new vendor measurement",
  ]);
}
for (let r of [...specs, ...recipes]) {
  let id = r.ref,
    e = obs[id],
    node = r.node || layer(r.id),
    old = historic.find((h) => h.id === id);
  const native = Object.values(downloads.cases).filter((v) => v.id === id);
  const asks = [...old.asks];
  if (id !== "effect:frame drop")
    asks.push(
      "TIDAL 320×480 · cùng SHA, crop đầy đủ. Ghi mode, seed, playhead, trạng thái lưu riêng. Hai PNG gốc và PNG từng tầng, ROI watermark theo file.",
    );
  const fieldsMissing = e
    ? []
    : ["UNKNOWN_DENOMINATOR · capture full footer panel"];
  for (const [fixture, group] of Object.entries(w)) {
    let item = group.results[id];
    assert.equal(item.delta, 0);
    cases.push({
      ...identity(id, group.source, graph([node]), group.width, group.height),
      fixture,
      ...item,
      status: "LOCAL_PASS",
    });
  }
  const byId = cases.filter((c) => c.id === id);
  const preset = !!r.node;
  if (e) {
    for (const l of preset
      ? e.ui
      : [
          {
            id: r.id,
            instance: "Add",
            frame: e.add.frame,
            controls: e.add.controls,
          },
        ]) {
      const s = specs[l.id],
        a = obs[s.ref].add.controls,
        child = preset ? node.layers[l.render - 1] : node;
      assert.equal(child.id, l.id);
      for (const c of l.controls) {
        const b = mapping(s, c, l.controls),
          raw = b.path
            ?.split("+")
            .map((k) =>
              k === "@opacity"
                ? child.opacity
                : k === "@blend"
                  ? child.blend
                  : child.params[k],
            );
        if (b.status === "UNKNOWN" || b.status === "BLOCKED")
          fieldsMissing.push(
            l.instance + " · " + b.id + " " + c.label + " (" + b.status + ")",
          );
        instances.push([
          id,
          l.instance,
          l.ui,
          l.render,
          b.id,
          l.frame,
          unknown,
          c.label,
          c.display,
          c.inputs,
          b.path,
          raw,
          b.status,
          b.scale,
        ]);
      }
    }
  }
  const summary = probes[r.id]?.controls,
    edits = Object.values(summary || {}).filter(
      (c) => c.changedBytes && c.repeatDelta === 0,
    ).length;
  const prefixes = outcomes.filter((c) => c.id === id && c.repeat === 1);
  const holdout = tidal.find((t) => t.id === id);
  const tested = active.filter((a) => a.id === r.id && !preset);
  const rec = {
    id,
    ux: receipts[id]?.rgba
      ? "Offline project + PNG · ORBITAL"
      : r.id === 37
        ? "Bypass only"
        : "NOT_RUN",
    control: preset
      ? e
        ? "v3 panel · " + e.frame + " · saved UNKNOWN"
        : "UNKNOWN_DENOMINATOR"
      : edits +
        "/" +
        Object.keys(r.controls).length +
        " local change + repeat" +
        (reset[id] ? " · Reset UI" : "") +
        (tested.length
          ? " · DOM → Worker → PNG " +
            tested.filter((t) => t.pngRGBA && t.restored).length +
            " · Node differs " +
            tested.filter((t) => t.status === "NODE_DIFFERENCE").length
          : ""),
    recipe: preset
      ? node.layers
          .map(
            (l) =>
              l.name +
              (!l.enabled ? " OFF" : "") +
              (l.archived ? " archived" : ""),
          )
          .join(" → ")
      : r.mode,
    output:
      (byId.length ? "LOCAL_PASS × " + byId.length : "NOT_RUN") +
      " · " +
      (native.length
        ? native
            .map(
              (n) =>
                (n.synthetic
                  ? "SYNTHETIC "
                  : n.measurement === "NODE_ONLY"
                    ? "NODE_ONLY "
                    : "BROWSER ") + n.verdict,
            )
            .join(", ")
        : "BLOCKED_REFERENCE") +
      (arc.some((a) => a.id === id && a.previewEqual)
        ? " · KITE UI ↔ PNG LOCAL_PASS"
        : "") +
      (holdout
        ? " · TIDAL UI ↔ PNG " +
          (holdout.previewEqual ? "LOCAL_PASS" : "FAIL") +
          (holdout.nodeEqual ? "" : " · Node differs")
        : ""),
    observation: e ? "REFERENCE_PREVIEW · v3" : "BLOCKED_REFERENCE",
    state: native.some(
      (n) =>
        !n.synthetic &&
        n.measurement === "BROWSER_DOWNLOAD" &&
        n.referenceState === "VERIFIED",
    )
      ? "VERIFIED_CASES_ONLY"
      : "UNKNOWN",
    source: old.source,
    missing: fieldsMissing,
    asks,
    local: node,
    caseKeys: byId.map((c) => c.key),
    prefixes: prefixes.map((o) => ({
      fixture: o.fixture,
      key: o.key,
      firstDeltaVersus08: o.v8?.firstDelta,
      noResponse: o.prefix
        .filter((p) => !p.roi.changed)
        .map((p) => p.render + " " + p.effect),
    })),
    native: native.map((n) => n.key),
    still: old.still,
  };
  const diagnostic = checks.find((x) => x.id === id);
  if (diagnostic) {
    rec.output +=
      " · Portrait7 " +
      (diagnostic.prior
        ? diagnostic.current.changed + " px Δ vs 0.8"
        : "local only");
    if (trace[id]?.warnings.length)
      rec.recipe +=
        " · " +
        (trace[id]?.warnings ?? [])
          .map((x) => x.warning)
          .filter((x, i, a) => i === a.indexOf(x))
          .join(", ");
  }
  const proof = extra8[id];
  if (proof) {
    rec.comparison8 = proof;
    const delta = proof.stages.map((x) => x.firstDelta ?? "–").join("/");
    rec.output +=
      " · A/A solo + prefix × " +
      proof.stages[0].stages +
      " · PRISM/LINE tầng đầu khác v7 " +
      delta;
    if (proof.bounds)
      rec.control +=
        " · min/max Add " +
        proof.bounds.changed +
        "/" +
        proof.bounds.n +
        " đổi RGBA";
    if (proof.original) {
      rec.recipe += " · Portrait 96×128 Original " + proof.original;
      rec.output += " · mở lại v7 " + (proof.reopen ? "RGBA =" : "RGBA ≠");
    }
    for (const k of proof.curves)
      rec.control += " · " + k.slot + " Curves " + k.geometry;
    for (const d of proof.dither)
      rec.control +=
        " · " +
        d.slot +
        " Dither UI " +
        d.step +
        "px " +
        (d.match ? "= nominal" : "≠ nominal") +
        " · pattern/distance UNKNOWN";
    if (proof.prism) {
      const roi = proof.prism.roi;
      rec.ux += " · PRISM PNG ×2 mỗi app";
      rec.native.push(...proof.prism.keys);
      rec.output =
        rec.output.replace("BLOCKED_REFERENCE", "BLOCKED_SAME_STATE") +
        " · PRISM A/A ổn định · khác " +
        roi.changed +
        "/" +
        roi.pixels +
        " px, y < 130 · " +
        (id === "effect:curves" ? "Add identity ROI" : "APPEARANCE_ONLY");
      rec.asks.push(
        "PRISM 107×151 · ghi panel tại export, seed và frame, PNG sau từng tầng. Giữ nguyên watermark.",
      );
    }
    if (id === "effect:curves") {
      rec.control += " · Add 4 đường chéo · thử Natural/Legacy";
      const { reset, combined } = proof.chart;
      rec.output +=
        " · chart y < " +
        reset.to +
        " Reset? Δ" +
        reset.changed +
        ", Master+Red? Δ" +
        combined.changed +
        "/" +
        combined.count;
      rec.asks.push(
        "Chart 512, knots 50→75 Master và 50→25 Red, xuất riêng rồi cùng bật, ghi chính xác tọa độ và Reset.",
      );
    }
    if (id === "effect:dither") {
      rec.control +=
        " · Add Adaptive 18, codes 0/2, strength 2, gamma 1.6, step 2";
      rec.asks.push(
        "PRISM cùng palette, PNG A/B/A cho từng pattern, distance, gamma và bước 1–4.",
      );
    }
  }
  inventory.push(rec);
}
assert.equal(new Set(cases.map((c) => c.key)).size, cases.length);
const col = [
  "id",
  "ux",
  "control",
  "recipe",
  "output",
  "observation",
  "state",
  "still",
  "missing",
  "asks",
  "source",
];
csv(
  "matrix",
  col,
  inventory.map((r) => col.map((k) => r[k])),
);
csv(
  "controls",
  [
    "Stable ID",
    "Effect",
    "Key",
    "Label",
    "Widget",
    "Unit",
    "Min",
    "Max",
    "Step",
    "Add",
    "Options",
    "Visibility",
    "Visible at Add",
    "Disabled reason at Add",
    "A",
    "B",
    "Context",
    "Changed bytes",
    "Repeat delta",
    "Options tested",
    "Descriptor ID",
    "Group",
    "Axes",
    "UI widget",
    "Role",
    "Local conversion",
    "UI presence",
    "Behavior",
    "Native outcome",
  ],
  local,
);
csv(
  "fields",
  Object.keys(fields[0]),
  fields.map((f) => Object.keys(fields[0]).map((k) => f[k])),
);
csv(
  "settings",
  [
    "ID",
    "Instance",
    "UI",
    "Render",
    "Field",
    "Frame",
    "Saved",
    "Label",
    "Display",
    "Observed values",
    "Local key",
    "Local values",
    "Mapping",
    "Scale",
  ],
  instances,
);
csv(
  "review",
  [
    "Stable field",
    "Label",
    "Index",
    "A v3",
    "B v3",
    "v3 outcome",
    "Changed",
    "Residual",
    "Local key",
    "Local A",
    "Local B",
    "Local change",
    "Repeat delta",
    "Capture",
    "Reference status",
  ],
  review,
);
const addOnly = fields.filter((f) => f.widget.includes("dropdown"));
const totals = {
  run,
  ids: inventory.length,
  explorePresets: recipes.filter((r) => explore.ids.includes(r.ref)).length,
  footer: recipes.filter((r) => !explore.ids.includes(r.ref)).map((r) => r.ref),
  uiVerifiedDescriptors: seen.size,
  historicalOverrides: overrides.length,
  unknownOverrideFrame: overrides.filter((r) => r.frame === "UNKNOWN").length,
  observedInstances: recipes.reduce(
    (n, r) => n + (obs[r.ref]?.ui.length || 0),
    0,
  ),
  independentInstances: recipes.reduce((n, r) => n + r.node.layers.length, 0),
  explore: explore.ids.length,
  added: explore.ids.filter((id) => !inventory.some((r) => r.id === id)),
  missing: inventory
    .filter((r) => !explore.ids.includes(r.id))
    .map((r) => r.id),
  activeBrowser: active.filter((r) => r.status !== "MIGRATION_ONLY").length,
  workerPNG: active.filter((r) => r.after === r.pngRGBA && r.pngRGBA).length,
  previewOnly: active.filter(
    (r) => r.status === "PREVIEW_ONLY" && r.pngRGBA === r.before,
  ).length,
  restoredBrowser: active.filter((r) => r.restored).length,
  nodeDifferences: active.filter((r) => r.status === "NODE_DIFFERENCE").length,
  localCases: cases.length,
  uiDownloads: inventory.filter((r) => r.ux.startsWith("Offline")).length,
  localFields: local.length,
  localChanged: local.filter((r) => r[17] > 0 && r[18] === 0).length,
  addRows: fields.length,
  unknownAdd: fields.filter((f) => f.binding === "UNKNOWN").length,
  settingRows: instances.length,
  unknownBindings: instances.filter((i) => i[12] === "UNKNOWN").length,
  blockedBindings: instances.filter((i) => i[12] === "BLOCKED").length,
  dropdowns: addOnly.length,
  dropdownsWithSomeObserved: addOnly.filter((c) => c.observedOptions.length)
    .length,
  completeOptionLists: addOnly.filter(
    (c) => Array.isArray(c.fullOptions) && c.fullOptions.length,
  ).length,
  blockedOptionLists: addOnly.filter((c) => c.access === "BLOCKED").length,
  unknownOptionLists: addOnly.filter(
    (c) => c.access !== "BLOCKED" && !Array.isArray(c.fullOptions),
  ).length,
  review: review.length,
  reviewWithProbe: review.filter((r) => r[11] != null).length,
  previewsFromV3: inventory.filter((r) => r.observation.startsWith("REFERENCE"))
    .length,
  resets: Object.keys(reset).length,
  kiteDownloads: arc.length,
  kitePreviewPass: arc.filter((t) => t.previewEqual).length,
  kiteNodeDifferences: arc.filter((t) => !t.nodeEqual).map((t) => t.id),
  domFields: local.filter((r) => r[26] === "DOM_AT_ADD").length,
  rendererLock,
  tidalDownloads: tidal.length,
  tidalPreviewPass: tidal.filter((t) => t.previewEqual).length,
  tidalNodeDifferences: tidal.filter((t) => !t.nodeEqual).map((t) => t.id),
  outcomeRepeats: outcomes.length,
  prefixChecks: outcomes.flatMap((c) => c.prefix || []).length,
  prefixUnchanged: outcomes
    .flatMap((c) => c.prefix || [])
    .filter((p) => !p.roi.changed).length,
  appearance: Object.values(downloads.cases).filter(
    (n) => !n.synthetic && n.verdict === "APPEARANCE_ONLY",
  ).length,
  reference: Object.values(downloads.cases).some(
    (r) => r.measurement === "NODE_ONLY",
  )
    ? "NODE_ONLY"
    : downloads.status,
  referenceExact: Object.values(downloads.cases).filter(
    (c) =>
      !c.synthetic &&
      c.measurement === "BROWSER_DOWNLOAD" &&
      c.verdict === "PIXEL_EXACT",
  ).length,
  matchedStatePNG: Object.values(downloads.cases).filter(
    (c) =>
      !c.synthetic &&
      c.measurement === "BROWSER_DOWNLOAD" &&
      c.referenceState === "VERIFIED",
  ).length,
  synthetic: Object.values(downloads.cases)
    .filter((c) => c.synthetic)
    .map((c) => c.verdict),
  verifiedVendorState: Object.values(downloads.cases).filter(
    (c) =>
      !c.synthetic &&
      c.measurement === "BROWSER_DOWNLOAD" &&
      c.referenceState === "VERIFIED",
  ).length,
};
totals.prismPairs = Object.values(extra8).filter((r) => r.prism).length;
totals.soloPrefixIDs = Object.keys(extra8).length;
report("summary.json", totals);
report(
  "contract.json",
  specs.map((s) => ({
    id: s.ref,
    still: s.mode,
    groups: contracts[s.id],
    tabs: toolTabs(s.id),
    interaction: active.filter((a) => a.id === s.id),
    localVisibility:
      "app/src/inspector.js included + app/src/spec.js visible / inactive. Mode and disabled observations in panels5.json",
    localReset: layer(s.id).params,
    native: fields.filter((r) => r.source === s.ref),
    reset: reset[s.ref],
    modeScenarios: variants.filter((v) => v.id === s.ref),
    localProbes: probes[s.id]?.controls,
  })),
);
csv(
  "instances",
  [
    "Preset",
    "Instance",
    "Render",
    "UI",
    "Effect",
    "Local enabled",
    "Archived",
    "Blend",
    "Opacity",
    "Masks in order",
    "Internal blend",
    "Scan",
    "Local parameters",
    "Observed enabled",
    "Observed archived",
    "Observed blend",
    "Observed opacity",
    "Observed crop",
    "Observed wrapper",
    "Mask observations by owner name",
    "Historical override (snapshot only)",
    "Factory slot",
    "Material",
    "Local asset status",
    "Frame observed",
    "Saved native",
    "Panel",
    "Binding candidates",
    "Unresolved",
    "Native outcome",
  ],
  recipes.flatMap((r) =>
    r.node.layers.map((l, j) => {
      const a = obs[r.ref]?.ui.find((o) => o.render === j + 1),
        rows = instances.filter((i) => i[0] === r.ref && i[1] === a?.instance);
      return [
        r.ref,
        a?.instance ?? r.ref + "." + j,
        j + 1,
        a?.ui,
        specs[l.id].ref,
        l.enabled,
        l.archived ?? false,
        l.blend,
        l.opacity,
        l.masks,
        l.params.InternalBlend,
        l.params.Scan,
        l.params,
        a?.enabled,
        a?.archived,
        a?.blend,
        a?.opacity,
        obs[r.ref]?.crop,
        obs[r.ref]?.group,
        obs[r.ref]?.masks.filter((m) => m.ownerTitle === a?.name),
        overrides.find((o) => o.ref === r.ref && o.instance === a?.instance),
        l.slot,
        l.material,
        l.material
          ? "PROCEDURAL_SUBSTITUTE"
          : l.params.Scan
            ? "RELINK"
            : l.id === 73
              ? "SYSTEM_FONT"
              : [16, 17, 18, 21, 22, 55, 61, 75].includes(l.id)
                ? "INDEPENDENT_SUBSTITUTE"
                : "NO_EXTERNAL_ASSET",
        a?.frame,
        "UNKNOWN",
        a ? "OBSERVED" : "UNKNOWN_DENOMINATOR",
        a ? rows.filter((i) => i[12] === "CANDIDATE").length : null,
        a
          ? rows.filter((i) => ["UNKNOWN", "BLOCKED"].includes(i[12])).length
          : "UNKNOWN_DENOMINATOR",
        "BLOCKED_REFERENCE",
      ];
    }),
  ),
);
report("cases.json", cases);
report("inventory.json", inventory);
const escape = (x) =>
  String(x)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
fs.writeFileSync(
  root + "index.html",
  `<!doctype html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Raster · Supplement 1.01</title><style>body{background:#181818;color:#eee;font:14px/1.55 system-ui;margin:3vw}a,summary,th{color:#dbfd78}table{border-collapse:collapse}td,th{padding:10px;vertical-align:top;text-align:left;border-bottom:1px solid #444}th{position:sticky;top:0;background:#222}td:first-child{min-width:200px}td:nth-child(4){width:33%}input{padding:12px;width:300px;margin:16px 0}details{max-width:27vw;font-size:12px}summary{cursor:pointer}</style><h1>Raster · Supplement 1.01</h1><p>${run} · 220 ID tham chiếu · ${cases.length} ca nội bộ · ${totals.appearance} chart ngoại hình · ${totals.prismPairs} cặp PRISM · ${totals.matchedStatePNG} PNG chart xác minh đủ trạng thái · ${totals.referenceExact} PIXEL_EXACT. Synthetic ${totals.synthetic.join(", ")}</p><p>Panel tham chiếu từ v3. Mở từng ID để xem phần còn thiếu. LOCAL_PASS chỉ so RGBA preview đầy đủ với PNG Raster.</p>${["matrix", "instances", "fields", "settings", "controls", "review"].map((k) => '<a href="' + k + '.csv">' + k + ".csv</a>").join("　")}<p><a href="contract.json">Inspector</a> · <a href="cases.json">Ca Worker</a> · <a href="inventory.json">Graph và yêu cầu capture</a> · <a href="summary.json">Tổng hợp</a>${outcomes.length ? ' · <a href="outcome.json">Prefix và ROI</a>' : ""}</p><input placeholder="Lọc ID, tên hoặc trạng thái…" oninput="for(const r of document.querySelectorAll('tbody tr'))r.hidden=!r.textContent.toLowerCase().includes(this.value.toLowerCase())"><table><thead><tr><th>ID</th><th>UX</th><th>Control</th><th>Recipe</th><th>Output</th></tr></thead><tbody>${inventory
    .map(
      (r) =>
        "<tr><td>" +
        escape(r.id) +
        "<details><summary>Chi tiết</summary>" +
        escape(r.observation) +
        "<br>" +
        r.missing.map(escape).join("<br>") +
        "<br>" +
        r.asks.map(escape).join("<br>") +
        "</details></td>" +
        col
          .slice(1, 5)
          .map((k) => "<td>" + escape(r[k]) + "</td>")
          .join("") +
        "</tr>",
    )
    .join("")}</tbody></table></html>`,
);
console.log(totals);
