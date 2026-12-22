// All figures are derived from a single sealed run. Never merge missing PNGs
// with an earlier successful measurement or infer frame synchrony.
import fs from "node:fs";
import assert from "node:assert/strict";
import { root, read, binding, requireFresh, atomic } from "./evidence10.js";
import { hash, identity, rendererLock } from "./case.js";
import { specs } from "../app/src/spec.js";
import { resolveFactory } from "../app/src/recipes.js";
const run = process.env.RASTER_RUN;
if (!run) throw Error("Pass the matching RASTER_RUN");
const file = (f) => root + f + ".json",
  get = (f) => read(file(f)),
  results = (f) => get("runs/" + run + "/" + f);
const meta = binding();
const summaryPath = file("summary");
for (const file of ["index.html", "matrix.csv"])
  fs.rmSync(root + file, { force: true });
atomic(summaryPath, {
  binding: meta,
  status: "BLOCKED_REFERENCE",
  reason: "Pending fresh measurements",
});
const ledger = get("ledger"),
  native = get("prism-reference"),
  quality = get("quality");
for (const record of [ledger, native, quality]) requireFresh(record);
assert.equal(
  hash(fs.readFileSync(file("prism-reference"))),
  ledger.nativeReport,
);
const workers = results("workers"),
  output = results("renders"),
  control = results("controls"),
  chart = results("chart");
const prior = get("../v9/runs/qa9-b0f54e2-03/renders");
assert.equal(output.frozenAt, ledger.frozenAt);
assert.equal(workers.frozenAt, ledger.frozenAt);
const responses = get("readback"),
  db = get("live"),
  mapping = get("mapping").log;
const q = results("summary");
assert.equal(q.run, run);
assert.equal(q.rendererLock, rendererLock);
assert.equal(chart.run, run);
assert.equal(native.status, "MEASURED");
assert.equal(native.input, meta.inputs["samples/prism8.png"]);
assert.equal(native.input, quality.input);
const manifest = get("../v8/prism-manifest");
assert.equal(manifest.records.length, 14);
for (const { id, file, sha256, repeat } of manifest.records) {
  const path = (process.env.RASTER_PRISM_DIR || "DOTAudit") + "/" + file;
  assert.equal(hash(fs.readFileSync(path)), sha256);
  const obs = native.observations.find((a) => a.ref === id);
  assert.deepEqual(obs.graph, ledger.cases[id].graph);
  assert.equal(obs.runs[repeat - 1].nativeFile, sha256);
}
for (const { path, source } of ledger.fixtures)
  assert.equal(hash(fs.readFileSync(path)), source);
for (const [name, { source }] of Object.entries(workers.rows))
  assert.equal(hash(fs.readFileSync("samples/" + name + ".png")), source);
const modePath = file("modes"),
  modes = fs.existsSync(modePath) ? read(modePath) : {};
const retry = fs.existsSync(file("mode-retry")) ? get("mode-retry") : {};
const captures = fs
  .readFileSync(root + "captures.txt", "utf8")
  .trim()
  .split("\n")
  .map((row, i) => {
    const [id, target] = row.split("|");
    assert.equal(Number(id), i);
    assert.ok(target);
    return target;
  });
assert.equal(captures.length, specs.length);
const testset = control.flatMap((s) => Object.values(s.controls)),
  readback = Object.values(responses).flatMap((r) => r.readback);
const all = Object.entries(ledger.cases);
assert.equal(all.length, 220);
assert.equal(output.rows.length, 220);
const summary = {
  binding: meta,
  run,
  baseline: "6c0832ffd4be82c2cfcb2800bb0f15e37f3a33ef",
  frozenAt: ledger.frozenAt,
  hashes: Object.fromEntries(
    ["controls", "workers", "renders", "chart"].map((k) => [
      k,
      hash(fs.readFileSync(file("runs/" + run + "/" + k))),
    ]),
  ),
  artifacts: Object.fromEntries(
    [
      "ledger",
      "quality",
      "prism-reference",
      "readback",
      "modes",
      "mode-retry",
      "audit",
      "gates",
      "media-readback",
    ]
      .filter((k) => fs.existsSync(file(k)))
      .map((k) => [k, hash(fs.readFileSync(file(k)))]),
  ),
  capturePlan: hash(fs.readFileSync(root + "captures.txt")),
  resolvedValues: 0,
  changedValues: 0,
  status: "LOCAL_PASS",
  live: Object.values(db).filter((p) => p.done).length,
  publicFields: {
    attempts: readback.length,
    changedAndRestored: readback.filter((a) => a.changed && a.restored).length,
  },
  localFields: {
    total: testset.length,
    changed: testset.filter((f) => f.changedBytes).length,
    repeatDelta: testset.filter((f) => f.repeatDelta).length,
  },
  localChanges: {},
  projections: {},
  workerChecks: 0,
  settings: mapping.filter((x) => !x.held && x.changed.length).length,
  graphCount: all.length,
  referenceSameStatePresets: 0,
  rows: [],
};
const esc = (v) =>
  String(v ?? "UNKNOWN")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const pretty = (x) => esc(JSON.stringify(x, null, 2));
const header = [
  "ID",
  "UX",
  "Control",
  "Recipe",
  "Output",
  "First local delta",
  "Evidence needed",
  "Audit 0.9",
];
const lines = [header];
const fmt = (s) => Math.round(s * 100) / 100;
const avg = (v) => fmt(v.reduce((a, b) => a + b, 0) / 3);

let html = "";
for (const [ref, r] of all) {
  const local = output.rows.find((a) => a.ref === ref),
    prev = prior.rows.find((a) => a.ref === ref);
  const preset = ref.startsWith("preset:"),
    obs = native.observations.find((a) => a.ref === ref);
  const published = resolveFactory(ref);
  assert.deepEqual(published.graph, r.graph);
  const changes = mapping.filter((m) => m.ref === ref),
    applied = changes.filter((m) => !m.held && m.changed.length);
  const artifact = quality.results[ref];
  const read = responses[ref]?.readback ?? [];
  const changesByInput = {};
  const fingerprints = {};
  for (const [key, v] of Object.entries(workers.rows)) {
    assert.equal(v.results[ref].delta, 0);
    summary.workerChecks++;
    fingerprints[key] = {
      case: identity(ref, v.source, r.graph, v.width, v.height, { runId: run })
        .key,
      ...v.results[ref],
    };
  }
  for (const k of ["chart", "poster"]) {
    assert.equal(local[k].rgbaDelta, 0);
    assert.equal(local.repeatDelta, 0);
    changesByInput[k] = local[k].sha256 !== prev[k].sha256;
    if (changesByInput[k]) (summary.localChanges[k] ??= []).push(ref);
  }
  const status = r.out.split(" ")[0];
  summary.projections[status] = (summary.projections[status] || 0) + 1;
  const id = preset ? undefined : r.layers[0].id;
  const probes = preset ? null : control.find((v) => v.id === id);

  for (const slot of changes.filter((x) => !x.held)) {
    const layer = published.node.layers[slot.render - 1];
    assert.equal(layer.id, slot.id);
    assert.equal(layer.slot, slot.slot);
    for (const [k, v] of Object.entries(slot.values)) {
      assert.deepEqual(layer.params[k], v, ref + " " + slot.slot + "." + k);
      summary.resolvedValues++;
      if (slot.changed.includes(k)) summary.changedValues++;
    }
  }
  const slotKeys = changes.map((s) => s.slot);
  const first = Object.entries(r.result)
    .map(([k, v]) => k.split("/").at(-1) + " " + (v.first09to10 || "—"))
    .join(" / ");
  const sheet = Object.values(chart.cases ?? {}).filter((x) => x.id === ref);
  const ux = db[ref]?.done
    ? "PREVIEW_ONLY · " + db[ref].panels.length + " panel"
    : "BLOCKED_REFERENCE · card";
  const field = preset
    ? applied.length + " / " + r.layers.length + " slot có giá trị mới"
    : Object.keys(probes.controls).length +
      " field local · UI A/B/A " +
      read.filter((q) => q.changed && q.restored).length +
      "/" +
      read.length;
  const recipe = r.layers
    .map((x) => (x.wrapper?.enabled === false ? "OFF " : "") + specs[x.id].name)
    .join(" → ");
  const state = preset ? recipe : id === 37 ? "Still bypass" : "Add / Reset";
  const nativeLabel = obs
    ? (status === "ROI_EXACT" ? status : "DIFFERENT · " + status) +
      " · " +
      (preset ? "APPEARANCE_ONLY" : "PRISM") +
      " · MAE " +
      avg(artifact["09"].zones.all.mae) +
      " → " +
      avg(artifact["10"].zones.all.mae)
    : "BLOCKED_REFERENCE";
  const dark = artifact?.native?.all?.dark;
  const regression =
    dark != null &&
    Math.abs(artifact["10"].zones.all.dark - dark) >
      Math.abs(artifact["09"].zones.all.dark - dark);
  const result =
    nativeLabel +
    (regression ? " · WORSE vùng tối" : "") +
    " · LOCAL_PASS" +
    (sheet.length ? " · chart APPEARANCE_ONLY" : "");
  const audit = r.audit?.at(-1) ?? "";
  const targets = r.layers.map(
    (l, i) => (preset ? i + 1 + ". " : "") + captures[l.id],
  );
  const need = id === 37 ? captures[id] : r.need + " · " + targets.join(" / ");
  const row = [ref, ux, field, state, result, first, need, audit];
  lines.push(row);
  summary.rows.push({
    ref,
    ux,
    field,
    recipe: state,
    output: result,
    first,
    need,
    local: changesByInput,
    fingerprints,
    slotKeys,
    graph: hash(JSON.stringify(r.graph)),
    native: obs?.runs.map((a) => a.key),
    chart: sheet.map((a) => a.key),
  });
  const sources = {
    before: prev,
    after: local,
    workers: fingerprints,
    firstLocalPrefix: first,
    isolatedAndCumulative: r.result,
  };
  const detail = {
    publicPanel: db[ref],
    publicReadback: read,
    modeChanges: modes[ref],
    retries: retry[ref],
    dependentSlots: preset
      ? undefined
      : mapping
          .filter((s) => s.id === id)
          .map(({ ref, slot, render, ui, changed, held }) => ({
            ref,
            slot,
            render,
            ui,
            changed,
            held,
          })),
    controls: preset ? changes : { spec: specs[id], probes },
    layers: r.layers,
    graph: r.graph,
    previous: r.previous,
  };
  html +=
    '<article data-state="' +
    status +
    '" data-label="' +
    esc(ref) +
    '"><summary><b>' +
    esc(ref) +
    "</b><span>" +
    esc(ux) +
    "</span><span>" +
    esc(field) +
    "</span><span>" +
    esc(state) +
    "</span><strong>" +
    esc(result) +
    "</strong></summary>" +
    "<details><summary>Chi tiết từng layer và phép thử</summary><p>" +
    esc(audit) +
    "</p><p>Cần bổ sung " +
    esc(need) +
    "</p><p>Prefix đầu đổi giữa hai bản Raster · " +
    esc(first) +
    "</p>" +
    [
      ["Panel và graph", detail],
      ["Kết quả local", sources],
      ["PNG đối chiếu", { prism: artifact, chart: sheet, scope: obs?.scope }],
    ]
      .map(
        ([name, v]) =>
          "<details><summary>" +
          name +
          "</summary><pre>" +
          pretty(v) +
          "</pre></details>",
      )
      .join("") +
    "</details></article>";
}
assert.equal(summary.workerChecks, 660);
assert.equal(
  summary.localFields.total,
  specs.reduce((sum, s) => sum + Object.keys(s.controls).length, 0),
);
assert.equal(summary.localFields.repeatDelta, 0);
for (const [k, ids] of Object.entries(summary.localChanges))
  console.log(
    k,
    ids.length,
    ids.filter((id) => id.startsWith("preset:")).length,
  );
console.log(summary.localFields, summary.projections, summary.publicFields);
const page = `<!doctype html><html lang=vi><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><title>Raster 1.0 · Kiểm chứng ảnh tĩnh</title><style>
*{box-sizing:border-box}body{background:#18191b;color:#eeeeeb;font:14px/1.55 system-ui;margin:auto;padding:24px;max-width:1540px}a,strong{color:#cced87}h1{font-size:28px}input,select{padding:10px;background:#292a2d;color:white;border:1px solid #555;border-radius:6px}nav{position:sticky;top:0;background:#18191b;padding:12px 0}article{border-top:1px solid #434348;padding:14px 0}article>summary,header{display:grid;grid-template-columns:1.3fr 1fr 1fr 2fr 1.6fr;gap:18px}header{margin-top:18px;color:#aaa}details{padding:4px 8px;background:#25262a;margin-top:6px}summary{cursor:pointer}article>summary{cursor:auto}pre{white-space:pre-wrap;word-break:break-word;max-height:460px;overflow:auto}small{color:#aaa}article[data-state=BLOCKED_REFERENCE] strong{color:#bbb;font-weight:normal}@media(max-width:750px){article>summary{display:flex;flex-direction:column;gap:3px}header{display:none}body{padding:12px}}</style>
<h1>Raster 1.0 · Đối chiếu ảnh tĩnh</h1><p>77 effect · 143 preset · ${summary.settings} slot đổi giá trị. LOCAL_PASS kiểm đường xuất Raster. PREVIEW_ONLY ghi nhận panel công khai. PRISM loại 21 dòng cuối. Hai lần xuất không xác minh seed hoặc thời điểm native. Không có preset đủ trạng thái để kết luận pixel-exact.</p><p><a href=matrix.csv>Bảng CSV</a>　<a href=prefix.png>Ảnh từng tầng</a>　<a href=README.md>Báo cáo</a>　<a href=summary.json>Dữ liệu</a></p>
<small>Build ${meta.build.slice(0, 16)} · ${esc(run)} · Render từ trái sang phải</small>
<nav><input type=search id=q placeholder="Tìm tên hoặc ID"> <select id=filter><option value="">Tất cả</option>${Object.keys(
  summary.projections,
)
  .map((k) => "<option>" + k + "</option>")
  .join(
    "",
  )}</select> <span id=count>220 ID</span><header><b>ID</b><b>UX</b><b>Control</b><b>Recipe</b><b>Output</b></header></nav>
${html}<script>let q=document.querySelector("#q"),filter=document.querySelector("#filter");function update(){let n=0;for(const a of document.querySelectorAll("article")){a.hidden=!a.dataset.label.includes(q.value.toLowerCase().trim())||!a.dataset.state.includes(filter.value);if(!a.hidden)n++}document.querySelector("#count").textContent=n+" ID"}q.oninput=filter.onchange=update</script></html>`;
fs.writeFileSync(root + "index.html", page);
fs.writeFileSync(
  root + "matrix.csv",
  "\ufeff" +
    lines
      .map((row) =>
        row.map((v) => '"' + String(v).replaceAll('"', '""') + '"').join(","),
      )
      .join("\n") +
    "\n",
);
atomic(summaryPath, summary);
