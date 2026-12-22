import fs from "node:fs";
import { parse } from "csv-parse/sync";
import { root, report, run, identity } from "./case.js";
import { mapping } from "./field-map.js";
import { specs, inactive, visible } from "../app/src/spec.js";
import { recipes } from "../app/src/recipes.js";
import { graph, layer } from "../app/src/graph.js";

import assert from "node:assert/strict";
const read = (f, d) => (fs.existsSync(f) ? JSON.parse(fs.readFileSync(f)) : d);
const current = (name, d) => read(root + name + ".json", d);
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
let downloads = current("downloads", blocked);
if (
  !manifest ||
  downloads.run !== run ||
  Object.values(downloads.cases || {}).some(
    (r) =>
      !Object.values(manifest.records).some(
        (m) => m.sha256 === r.reference && m.input_sha256 === r.input,
      ),
  )
)
  downloads = blocked;
report("downloads.json", downloads);
const w = current("workers", {}).rows || {},
  probes = current("controls", []),
  receipts = current("catalog", {}).checks || {},
  reset = current("reset", {}).rows || {},
  outcomes = current("outcome", []),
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
const label = (c) => c.display?.split(" / ").slice(1).join(" / ");
for (const s of specs) {
  const e = obs[s.ref],
    add = e.add.controls;
  for (const [order, c] of add.entries()) {
    const binding = mapping(s, c, c),
      opts = new Set();
    if (c.widget.includes("dropdown")) {
      for (const v of [
        c,
        ...ui.filter((l) => l.id === s.id).map((l) => l.controls[order]),
      ]) {
        if (v?.label === c.label && label(v)) opts.add(label(v));
      }
    }
    const local = binding.path
      ?.split("+")
      .map((k) => ({ key: k, ...s.controls[k] }));
    const row = {
      field: binding.id,
      order,
      source: s.ref,
      label: c.label,
      widget: c.widget,
      add: c.inputs,
      display: c.display,
      reset: e.reset?.controls[order]?.inputs,
      observedOptions: [...opts],
      fullOptions: unknown,
      access: c.access,
      unit: order === 1 ? "%" : unknown,
      modeTransitions: e.probes
        .filter((t) => t.order === order && t.mode)
        .map((t) => t.mode.controls.map((c) => c.label)),
      raster: local,
      binding: binding.status,
      rationale:
        binding.reason ||
        (binding.status === "CANDIDATE"
          ? "Candidate by module, slot, label and widget. Unit and rendered equivalence unverified."
          : binding.status),
      needs: c.widget.includes("dropdown")
        ? "Open complete option list, record disabled items and repeat Add/Reset per mode"
        : "Read A/B/A, unit and step. Save reference images before, after, restored at fixed playhead.",
      scale: binding.scale,
    };
    fields.push(row);
    index[binding.id] = row;
  }
  for (const [key, control] of Object.entries(s.controls)) {
    const p = probes[s.id]?.controls[key];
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
      visible(control, layer(s.id).params),
      inactive(s.id, key, layer(s.id).params) || "",
      p?.A,
      p?.B,
      p?.context,
      p?.changedBytes,
      p?.repeatDelta,
      p?.options,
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
  const fieldsMissing = [];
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
        const b = mapping(s, c, a[c.order]),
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
        : "BLOCKED"
      : edits +
        "/" +
        Object.keys(r.controls).length +
        " local change + repeat" +
        (reset[id] ? " · Reset UI" : ""),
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
      (native.length ? "APPEARANCE_ONLY" : "BLOCKED_REFERENCE") +
      (holdout
        ? " · TIDAL UI ↔ PNG " +
          (holdout.previewEqual ? "LOCAL_PASS" : "FAIL") +
          (holdout.nodeEqual ? "" : " · Node differs")
        : ""),
    observation: e ? "REFERENCE_PREVIEW · v3" : "BLOCKED_REFERENCE",
    state: "UNKNOWN",
    source: old.source,
    missing: fieldsMissing,
    asks,
    local: node,
    caseKeys: byId.map((c) => c.key),
    prefixes: prefixes.map((o) => ({
      fixture: o.fixture,
      key: o.key,
      firstDeltaVersus03: o.v3?.firstDelta,
      noResponse: o.prefix
        .filter((p) => !p.roi.changed)
        .map((p) => p.render + " " + p.effect),
    })),
    native: native.map((n) => n.key),
    still: old.still,
  };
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
  explore: explore.ids.length,
  added: explore.ids.filter((id) => !inventory.some((r) => r.id === id)),
  missing: inventory
    .filter((r) => !explore.ids.includes(r.id))
    .map((r) => r.id),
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
  completeOptionLists: 0,
  review: review.length,
  reviewWithProbe: review.filter((r) => r[11] != null).length,
  previewsFromV3: inventory.filter((r) => r.observation.startsWith("REFERENCE"))
    .length,
  resets: Object.keys(reset).length,
  tidalDownloads: tidal.length,
  tidalPreviewPass: tidal.filter((t) => t.previewEqual).length,
  tidalNodeDifferences: tidal.filter((t) => !t.nodeEqual).map((t) => t.id),
  outcomeRepeats: outcomes.length,
  prefixChecks: outcomes.flatMap((c) => c.prefix || []).length,
  prefixUnchanged: outcomes
    .flatMap((c) => c.prefix || [])
    .filter((p) => !p.roi.changed).length,
  appearance: Object.keys(downloads.cases).length,
  reference: downloads.status,
  referenceExact: 0,
  verifiedVendorState: 0,
};
report("summary.json", totals);
report("cases.json", cases);
report("inventory.json", inventory);
const escape = (x) =>
  String(x)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
fs.writeFileSync(
  root + "index.html",
  `<!doctype html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Raster · QA 04</title><style>body{background:#181818;color:#eee;font:14px/1.55 system-ui;margin:3vw}a,summary,th{color:#dbfd78}table{border-collapse:collapse}td,th{padding:10px;vertical-align:top;text-align:left;border-bottom:1px solid #444}th{position:sticky;top:0;background:#222}td:first-child{min-width:200px}td:nth-child(4){width:33%}input{padding:12px;width:300px;margin:16px 0}details{max-width:27vw;font-size:12px}summary{cursor:pointer}</style><h1>Raster · QA 04</h1><p>${run} · 220 ID · ${cases.length} ca nội bộ · ${totals.appearance} mẫu ngoại hình · 0 PNG hãng đã xác nhận cùng trạng thái.</p><p>Panel tham chiếu từ v3. Mở từng ID để xem phần còn thiếu. LOCAL_PASS chỉ so RGBA preview đầy đủ với PNG Raster.</p>${["matrix", "fields", "settings", "controls", "review"].map((k) => '<a href="' + k + '.csv">' + k + ".csv</a>").join("　")}<p><a href="cases.json">Ca Worker</a> · <a href="inventory.json">Graph và yêu cầu capture</a> · <a href="summary.json">Tổng hợp</a>${outcomes.length ? ' · <a href="outcome.json">Prefix và ROI</a>' : ""}</p><input placeholder="Lọc ID, tên hoặc trạng thái…" oninput="for(const r of document.querySelectorAll('tbody tr'))r.hidden=!r.textContent.toLowerCase().includes(this.value.toLowerCase())"><table><thead><tr><th>ID</th><th>UX</th><th>Control</th><th>Recipe</th><th>Output</th></tr></thead><tbody>${inventory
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
