import fs from "node:fs";
import assert from "node:assert/strict";
import { effects, presets, catalog } from "./data.js";
import { specs } from "../app/src/spec.js";
import { recipes } from "../app/src/recipes.js";
import { lock } from "./lock.js";
const read = (k) => JSON.parse(fs.readFileSync("qa/" + k + ".json"));
const results = read("renders").rows,
  checks = read("controls");
let { frozenAt, ...expected } = read("lock");
assert.deepEqual(expected, lock);
const esc = (v) =>
  String(v)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const rows = [];
const modes = {
  motion: "Chỉ motion",
  history: "Giả lập lịch sử",
  seed: "Trạng thái cố định",
  direct: "Trực tiếp",
};
const checkpoint = [2, 13, 34, 35, 60];
for (let s of [...specs, ...recipes]) {
  let preset = !!s.node,
    i = preset ? s.number : s.id,
    e = preset ? presets[i - 1] : effects[i],
    cat = catalog.find((c) => c[0] === s.ref),
    result = results.find((r) => r.ref === s.ref);
  assert.ok(result && cat && cat[1] === s.name);
  let reference = preset && [1, 5].includes(i);
  let ids = preset
    ? s.node.layers.filter((l) => l.enabled).map((l) => l.id)
    : [i];
  let selected = ids.map((j) => specs[j].mode);
  let motion = selected.includes("motion");
  let kind =
    !preset && motion
      ? "motion"
      : selected.includes("history")
        ? "history"
        : motion || selected.includes("seed")
          ? "seed"
          : "direct";
  let time = modes[kind] + (motion && preset ? " · bỏ Frame Drop" : "");
  if (
    preset &&
    [62, 82, 88, 89, 111, 121, 124, 131, 139].includes(i) &&
    kind === "direct"
  )
    time = modes.seed;
  let status =
    kind === "motion"
      ? "Bypass, không có bản still trung thực"
      : "Dùng được · xấp xỉ, chưa xác minh";
  let evidence = preset
    ? e[3] +
      " · " +
      e[4] +
      (reference ? " + panel 20–21/12 và PNG chart" : "") +
      " · " +
      e[6]
    : e[3] + " · " + e[4];
  let gap = preset
    ? e[10] + " Cần panel " + s.name + " và PNG cùng input, seed, thời điểm."
    : "Cần panel " +
      s.name +
      " sau Reset, các mode và PNG A/B khi đổi " +
      Object.keys(s.controls).slice(0, 2).join(", ") +
      ". " +
      e[9];
  if (reference)
    gap =
      "Cần PNG " +
      s.name +
      " 384×512 trên poster và log cả hai lần xuất (phiên bản, seed, thời điểm, stack, mask, blend). " +
      (i === 1
        ? "Cần quy tắc tách mực, đơn vị Frequency và UV."
        : "Cần hai radius, mode contour, UV và thông số giấy.");
  if (!preset && i === 2)
    gap =
      "Cần panel từng kênh sau kéo điểm và PNG gray ramp để xác định nội suy cùng thứ tự kênh.";
  if (!preset && i === 37)
    gap =
      "Cần chuỗi đầu vào và tick đã giữ. Một ảnh không mang thông tin cadence.";
  if (!preset && i === 64)
    gap = "Cần chuỗi frame trước và buffer ban đầu để tái tạo đúng lịch sử.";
  let probes = preset ? [] : Object.values(checks[i].controls);
  let proof =
    kind === "motion"
      ? "Kiểm bypass"
      : (preset
          ? "Recipe và khôi phục"
          : probes.filter((p) => p.changedBytes && p.repeatDelta === 0).length +
            "/" +
            probes.length +
            " control có phản ứng") +
        (!preset && checkpoint.includes(i) ? " · cơ chế riêng" : "") +
        (reference ? " · đo chart" : "");
  let test = proof + " · PNG ×2 · A/B/A Δ" + result.repeatDelta;
  let design = preset
    ? s.node.layers
        .map(
          (l) =>
            l.name + (l.id === 37 ? " (bỏ qua)" : l.enabled ? "" : " (tắt)"),
        )
        .join(" → ")
    : s.description;
  let referenceStatus = reference
    ? "Đo ngoại hình · BLOCKED_REFERENCE"
    : "BLOCKED_REFERENCE";
  rows.push({
    id: s.ref,
    kind: preset ? "Preset" : "Module",
    name: s.name,
    source: preset ? e[5] : e[2],
    evidence,
    implementation: status,
    mode: time,
    design,
    test,
    chartChanged: result.chart.changed,
    posterChanged: result.poster.changed,
    reference: referenceStatus,
    gap,
    details: {
      ...(preset ? { recipe: s.node } : { spec: s, probe: checks[i] }),
      result,
    },
  });
}
assert.equal(new Set(rows.map((r) => r.id)).size, 219);
let flat = rows.map(({ details, ...r }) => r);
const csv = (v) => '"' + String(v).replaceAll('"', '""') + '"';
fs.writeFileSync(
  "qa/inventory.csv",
  "\ufeff" +
    [Object.keys(flat[0]), ...flat.map((r) => Object.values(r))]
      .map((r) => r.map(csv).join(","))
      .join("\r\n"),
);
fs.writeFileSync("qa/inventory.json", JSON.stringify(rows, null, 2));
let html = rows
  .map(
    (r) =>
      '<tr data-kind="' +
      r.kind +
      '" data-id="' +
      esc(r.id) +
      '"><td><b>' +
      esc(r.name) +
      "</b><br><small>" +
      esc(r.id) +
      "</small><details><summary>Chi tiết JSON</summary><pre>" +
      esc(JSON.stringify(r.details, null, 2)) +
      '</pre></details></td><td><a href="' +
      esc(r.source) +
      '">Nguồn</a> · ' +
      esc(r.evidence) +
      "</td><td><strong>" +
      esc(r.mode) +
      "</strong><br>" +
      esc(r.implementation) +
      "<p>" +
      esc(r.design) +
      "</p></td><td>" +
      esc(r.test) +
      "<p>Pixel đổi<br>" +
      r.chartChanged +
      " / " +
      r.posterChanged +
      "</p><small>" +
      r.reference +
      "</small></td><td>" +
      esc(r.gap) +
      "</td></tr>",
  )
  .join("");
fs.writeFileSync(
  "qa/index.html",
  `<!doctype html><html lang="vi"><meta charset="utf-8"><title>Raster · Kiểm kê</title>
<style>body{font:14px/1.5 system-ui;background:#141516;color:#dde0e1;margin:24px}h1{font-weight:570;letter-spacing:-1px}input,select{font:inherit;background:#27292c;color:white;border:1px solid #444;border-radius:6px;padding:8px 12px}header{position:sticky;top:0;background:#141516;padding:10px 0}table{width:100%;min-width:980px;border-collapse:collapse;table-layout:fixed}th,td{text-align:left;vertical-align:top;border-top:1px solid #45474a;padding:14px 12px;overflow-wrap:anywhere}th{position:sticky;top:59px;background:#242628}th:first-child{width:14%}th:nth-child(3){width:24%}th:nth-child(4){width:15%}a,b,summary{color:#cdff69}strong{color:#f8c887}small{color:#aaa}summary{cursor:pointer;margin-top:10px}pre{max-height:380px;overflow:auto;background:#111;white-space:pre-wrap}p{color:#afb4ba}</style>
<h1>Raster / Kiểm kê 219 ID</h1>
<p>77 module · 141 preset Explore · 1 preset footer. Tất cả là công thức độc lập. Chưa có PASS_REFERENCE. Bấm chi tiết để xem giá trị của Raster, seed, mask, kiểm control và hash ảnh.</p>
<p>Pixel đổi so với input theo thứ tự chart 512² / poster 384×512. Δ là số byte khác khi nạp lại graph và quay về chart. PNG ×2 kiểm buffer sau giải mã cả hai ảnh. Control có phản ứng chưa chứng minh đúng hành vi gốc.</p>
<header><input id="q" type="search" placeholder="Tên hoặc ID"> <select id="k"><option value="">Mọi nhóm</option><option>Module</option><option>Preset</option></select> <select id="m"><option value="">Mọi trạng thái</option><option>Trực tiếp</option><option>Trạng thái cố định</option><option>Giả lập lịch sử</option><option>Chỉ motion</option><option>bỏ Frame Drop</option><option>cơ chế riêng</option><option>đo chart</option></select> <span id="count">219</span></header>
<table><thead><tr><th>ID</th><th>Quan sát từ gói</th><th>Thiết kế Raster</th><th>QA nội bộ</th><th>Còn thiếu để đối chiếu</th></tr></thead><tbody>${html}</tbody></table>
<script>function filter(){let n=0;for(let tr of document.querySelectorAll('tbody tr')){tr.hidden=!tr.dataset.id.includes(q.value.trim().toLowerCase())||(k.value&&k.value!==tr.dataset.kind)||!(tr.cells[2].textContent+tr.cells[3].textContent).includes(m.value);if(!tr.hidden)n++}document.getElementById('count').textContent=n}document.oninput=filter</script></html>`,
);
console.log(
  "QA rows",
  rows.length,
  "classes",
  Object.fromEntries(
    Object.values(modes).map((m) => [
      m,
      rows.filter((r) => r.kind === "Module" && r.mode === m).length,
    ]),
  ),
);
