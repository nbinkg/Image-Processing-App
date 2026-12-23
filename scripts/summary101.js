// Build the native report only after verifying each measurement against
// the active build. The CORE gate runs independently on an empty checkout.
import fs from "node:fs";
import assert from "node:assert/strict";
import { binding, read, root, atomic, requireFresh } from "./evidence101.js";
import { root as results, run, hash } from "./case.js";
import { specs } from "../app/src/spec.js";
const [core, ledger, native, quality] = [
  results + "core.json",
  ...["ledger", "prism-reference", "quality"].map((f) => root + f + ".json"),
].map(read);
for (const rec of [core, ledger, native, quality]) requireFresh(rec);
assert.equal(core.run, run);
assert.equal(ledger.run, run);
for (const [k, digest] of Object.entries(core.inputs))
  assert.equal(hash(fs.readFileSync(results + k + ".json")), digest);
const mapping = read(root + "mapping.json"),
  live = read(root + "live.json");
import { inherited } from "./inherited101.js";
const oldMap = read("qa/v10/mapping.json").log;
const browser = read(results + "catalog.json");
assert.equal(browser.build, core.binding.build);
assert.equal(browser.workers, core.inputs.workers);
assert.equal(browser.source, hash(fs.readFileSync("samples/orbital.png")));
assert.equal(Object.keys(browser.checks).length, 221);
for (const f of ["star", "star-ui", "delete", "operators"])
  requireFresh(read(root + f + ".json"));
const outputs = {},
  rows = [],
  counts = {},
  consumers = {},
  raw = {};
const stage = (q) =>
  q
    .map((x) =>
      x.id === 37
        ? "Frame drop (still bypass)"
        : specs[x.id].name + (x.enabled ? "" : " (off)"),
    )
    .join(" → ");
const metric = (q) => q.mae.slice(0, 3).reduce((a, b) => a + b / 3, 0);
const csv = (rows) =>
  "\ufeff" +
  rows
    .map((r) =>
      r.map((x) => '"' + String(x ?? "").replaceAll('"', '""') + '"').join(","),
    )
    .join("\n") +
  "\n";
const fields = [
  [
    "ID",
    "slot",
    "UI",
    "operator",
    "panelFrame",
    "rawOrder",
    "type",
    "value",
    "min",
    "max",
    "step",
    "disabled",
    "review1.01",
    "key",
    "graphValue",
  ],
];
const nativeFields = [];
for (const [ref, v] of Object.entries(ledger.cases)) {
  assert.ok(core.cases[ref]);
  let verdict = v.number === 144 ? "LOCAL_ORIGINAL" : "BLOCKED_REFERENCE";
  const m = native.observations.find((x) => x.ref === ref),
    q = quality.results[ref];
  let text = "",
    evidence = null;
  if (m) {
    const a = q["10"].zones.all,
      b = q["101"].zones.all,
      truth = q.native.all;
    const before = metric(a),
      after = metric(b);
    verdict = m.runs.every((t) => !t.roi.changed)
      ? "ROI_EXACT"
      : before === after
        ? "SAME_RGB_MAE"
        : after < before
          ? "LOWER_RGB_MAE"
          : "HIGHER_RGB_MAE";
    text =
      " · " +
      m.scope +
      " · MAE RGB " +
      before.toFixed(4) +
      " → " +
      after.toFixed(4) +
      " · edge " +
      a.edge +
      " → " +
      b.edge +
      " / " +
      truth.edge +
      " native";
    evidence = {
      before,
      after,
      firstLocalDelta: q.firstLocalDelta,
      edge: [a.edge, b.edge, truth.edge],
      dark: [a.dark, b.dark, truth.dark],
      clip: [a.clip, b.clip, truth.clip],
      detail: [a.detail, b.detail, truth.detail],
      scope: m.scope,
      roiExactPixels: m.runs.map((t) => t.roi.pixels - t.roi.changed),
    };
  }
  counts[verdict] = (counts[verdict] || 0) + 1;
  const changes = ["samples/ramp9.png", "samples/hold101.png"].map(
    (f) => v.results[f].firstLocalDelta ?? "—",
  );
  const layers = v.graph.layers[0].layers ?? v.graph.layers;
  const trace = mapping.filter((x) => x.ref === ref);
  for (const l of trace) {
    const n = layers.find((s) => s.slot === l.slot);
    assert.ok(n);
    inherited(
      l,
      oldMap.find((q) => q.ref === ref && q.slot === l.slot),
      n,
    );
    const key = specs[l.id].ref;
    for (let [i, f] of l.fields.entries()) {
      const status =
        f.status === "UNVERIFIED_BINDING"
          ? "EXPLICIT_UNMAPPED_IN_101"
          : f.status;
      raw[status] = (raw[status] || 0) + 1;
      fields.push([
        ref,
        l.slot,
        l.ui,
        key,
        l.frame,
        i + 1,
        f.type,
        f.value,
        f.min,
        f.max,
        f.step,
        f.disabled,
        status,
        f.binding,
        n.params[f.binding],
      ]);
    }
  }
  if (v.number)
    for (const l of v.slots)
      (consumers[specs[l.id].ref] ??= []).push({
        ref,
        slot: l.slot,
        enabled: l.enabled,
        render: l.render,
      });
  for (let [i, p] of (live[ref]?.panels ?? []).entries()) {
    const l = layers[layers.length - i - 1];
    nativeFields.push({
      ref,
      ui: i + 1,
      frame: v.frame,
      slot: l?.slot,
      observed: p.text,
      modeText: p.controls.text,
      state: p.state,
      inputs: p.controls.values.map(
        ([type, value, disabled, min, max, step, checked], j) => ({
          order: j + 1,
          type,
          value,
          disabled,
          min,
          max,
          step,
          checked,
          verdict: "READ_ONLY · separate session",
        }),
      ),
    });
  }
  const download = browser.checks[ref];
  if (ref === "effect:frame drop") assert.equal(download.status, "motion-only");
  else assert.equal(download.rgba, core.cases[ref].hashes.orbital.hash, ref);
  const panel =
    (download.status ? "Still bypass" : "Project + PNG") +
    " · " +
    v.uiStatus +
    " · " +
    (live[ref]?.panels.length ?? 0) +
    " · " +
    v.frame;
  const control = v.number
    ? trace.reduce((n, f) => n + Object.keys(f.mapped).length, 0) +
      " bindings checked this revision"
    : Object.keys(specs[layers[0].id].controls).length + " Raster A/B/A";
  const need =
    v.number === 144
      ? "v0.1 fcd4d68 · 4 opaque exact, 1 alpha hidden RGB delta"
      : (v.uiStatus !== "PANEL_READ" ? "Missing card and panel. " : "") +
        v.need +
        " · full crop + observed state, recorded frame/seed, repeat on hold101";
  const output = verdict + text;
  rows.push([
    ref,
    panel,
    control,
    stage(v.slots),
    output,
    changes.join(" / "),
    need,
  ]);
  outputs[ref] = { download, verdict, evidence, changes, need };
}
assert.equal(rows.length, 221);
const head = [
  "ID",
  "UX · UI readback",
  "Control",
  "Recipe · render ↑",
  "Output · PRISM",
  "Δ 1.0→1.01 · first layer ramp / hold101",
  "Need",
];
const rec = {
  binding: binding(),
  run,
  catalog: hash(fs.readFileSync(results + "catalog.json")),
  counts,
  raw,
  panelRead: Object.values(live).filter((v) => v.done).length,
  fields: core.fields,
  CORE: ledger.counters,
  outputs,
  consumers,
};
atomic(root + "summary.json", rec);
atomic(root + "readback.json", nativeFields);
fs.writeFileSync(root + "matrix.csv", csv([head, ...rows]));
fs.writeFileSync(root + "fields.csv", csv(fields));
const esc = (t) =>
  String(t)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
const tr = (cells, tag = "td") =>
  "<tr>" +
  cells.map((x) => "<" + tag + ">" + esc(x) + "</" + tag + ">").join("") +
  "</tr>";
fs.writeFileSync(
  root + "index.html",
  `<!doctype html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Raster 1.01 · QA</title>
<style>body{color:#eee;background:#171719;font:14px/1.5 system-ui;margin:3vw}h1,th,a{color:#dbfd78}a{margin-right:18px}input{color:inherit;background:#303032;border:0;padding:12px;width:min(82vw,420px);margin:20px 0}table{border-collapse:collapse}th{position:sticky;top:0;background:#222}th,td{padding:11px;text-align:left;vertical-align:top;border-bottom:1px solid #444}td:first-child{font-weight:600;min-width:135px}td:nth-child(4){width:22%}td:nth-child(7){max-width:26vw}td:nth-child(5){overflow-wrap:anywhere}code{overflow-wrap:anywhere}</style>
<h1>Raster 1.01 · 221 ID</h1><p>77 effect · 143 preset tham chiếu · 1 Raster Original. CORE so preview đầy đủ với PNG trên 3 ảnh. NATIVE dùng 14 PNG PRISM cho 7 ID. Chỉ xét 107 × 130 px đầu, bỏ watermark. Nhãn RGB_MAE chỉ so sai số màu trung bình trong vùng đo. Δ là tầng đầu đổi trong Raster. Chưa có PNG từng tầng từ hãng.</p>
<p><code>${esc(run)} · ${rec.binding.build}</code></p>
${["README.md", "matrix.csv", "fields.csv", "ledger.json", "quality.json", "prefix.png", "stones.png", "operators.json", "readback.json", "summary.json", "runs/" + run + "/core.json"].map((f) => '<a href="' + f + '">' + f + "</a>").join(" ")}
<br><input id="filter" placeholder="Lọc theo ID, operator, verdict…"><span id="total">221</span><table><thead>${tr(head, "th")}</thead><tbody>${rows.map((r) => tr(r)).join("")}</tbody></table>
<script>document.querySelector("input").oninput=e=>{let n=0;for(let row of document.querySelectorAll("tbody tr")){row.hidden=!row.textContent.toLowerCase().includes(e.target.value.toLowerCase());if(!row.hidden)n++}document.querySelector("#total").textContent=n}</script></html>`,
);
console.log(rec.counts, rec.raw);
