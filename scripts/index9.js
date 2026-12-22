// Read-only local audit, no network, no embedded artwork.
import fs from "node:fs";
import assert from "node:assert/strict";
import { specs } from "../app/src/spec.js";
const read = (f) => JSON.parse(fs.readFileSync("qa/v9/" + f + ".json"));
const ledger = read("ledger"),
  panel = read("panel-audit").cases,
  aba = read("readback"),
  modes = { ...read("modes"), ...read("expanded"), ...read("detail") },
  scan = read("live"),
  contract = read("contracts").fixtures[0].rows;
assert.equal(ledger.frozenAt, read("lock").frozenAt);
const enc = (v) =>
  String(v ?? "UNKNOWN")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const show = (v) => enc(JSON.stringify(v));
let html = `<!doctype html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Raster 0.9 · Hồ sơ ảnh tĩnh</title>
<style>*{box-sizing:border-box}body{font:14px/1.5 system-ui;color:#e5e3dc;background:#19191c;margin:auto;max-width:1450px;padding:22px}h1{font-size:26px}nav{position:sticky;top:0;background:#19191c;padding:12px 0;z-index:1}input,select,button{font:inherit;color:inherit;background:#303037;border:1px solid #494950;border-radius:4px;padding:8px;max-width:100%}input{width:42%}article{border-top:1px solid #46464b}header,summary{display:grid;grid-template-columns:1fr .74fr .95fr 1.4fr 1.18fr;gap:15px;padding:13px 0;cursor:pointer}header,b,a,h3{color:#edc985}summary:hover{background:#26262a}small{color:#bfbebc}details[open]{background:#232327;padding:10px}details[open] details{background:#2a2a30}table{width:100%;font-size:13px;border-collapse:collapse;table-layout:fixed;overflow-wrap:anywhere}td,th{padding:6px;text-align:left;border-bottom:1px solid #44444a}code{overflow-wrap:anywhere}pre{white-space:pre-wrap;overflow-wrap:anywhere}section{margin:6px 0;padding:10px;background:#1c1c21}i{color:#aaa} @media(max-width:750px){header{display:none}summary{display:flex;flex-direction:column;gap:4px}body{padding:12px}table{font-size:11px}td,th{padding:2px}}</style>
<h1>Raster 0.9 · 77 effect và 143 preset</h1>
<p>Mở từng ID để xem thứ tự render, giá trị Add, Match và bản thử. Panel v3, trạng thái đang xem và graph Raster là ba nguồn độc lập. Các trường còn thiếu vẫn là UNKNOWN.</p>
<p>Output đo PRISM ở y &lt; 130. CLOSER chỉ xét MAE RGB. Biên và độ hạt cần xem riêng. BLOCKED_REFERENCE thiếu PNG đối chiếu PRISM. Đổi được giá trị trên giao diện chưa xác minh được pixel.</p>
<a href="prefix.png">Ảnh từng tầng</a>　<a href="matrix.csv">CSV</a>　<a href="README.md">Phạm vi và giới hạn</a>　<a href="trials.zip">113 bản thử</a>
<nav><input id="search" placeholder="Tìm ID, slot hoặc effect trong preset"><select id="filter"><option value="">Tất cả</option>${["CLOSER", "WORSE", "ROI_EXACT", "UNCHANGED", "BLOCKED_REFERENCE", "APPLIED", "HELD"].map((s) => "<option>" + s + "</option>").join("")}</select>　<span id="total"></span><header><b>ID</b><b>UX</b><b>Control</b><b>Recipe</b><b>Output</b></header></nav>`;
for (const [ref, c] of Object.entries(ledger.cases)) {
  const v = panel[ref],
    live = scan[ref],
    readback = aba[ref]?.readback ?? [],
    switches = modes[ref]?.steps ?? [],
    bounds = contract.find((x) => x.ref === ref)?.bounds ?? [];
  const count = c.layers.filter((l) => l.diff.length).length;
  const preset = ref.startsWith("preset:");
  const prefix = Object.values(c.result)
    .map((v) => v.first08to09 || "—")
    .join(" / ");
  const name = c.layers.map((l) => specs[l.id].name).join(" → ");
  html +=
    '<article data-status="' +
    enc(c.out + " " + c.layers.map((x) => x.action).join(" ")) +
    '" data-label="' +
    enc([ref, name, ...c.layers.map((l) => l.slot)].join(" ").toLowerCase()) +
    '"><details><summary><b>' +
    enc(ref) +
    "</b><span>" +
    enc(v.status) +
    "<br>" +
    live.panels.length +
    " panel</span><span>" +
    (preset
      ? v.rows.filter((x) => x.match).length +
        " vị trí cùng tên<br>" +
        count +
        " slot có bản thử"
      : readback.filter((v) => v.changed && v.restored).length +
        "/" +
        readback.length +
        " ô số A→B→A<br>" +
        switches.filter((v) => v.restored).length +
        "/" +
        switches.length +
        " mode<br>" +
        bounds.filter((v) => v.changed).length +
        "/" +
        bounds.length +
        " biên đổi RGBA") +
    "</span><span>" +
    enc(name) +
    "</span><span>" +
    enc(c.out) +
    "</span></summary>";
  html +=
    "<p>Tầng đầu đổi RGBA so với 0.8 trên ramp / holdout　" +
    prefix +
    "　·　Frame đọc được " +
    enc(c.frame) +
    "</p>";
  if (!preset)
    html +=
      "<details><summary>Đọc lại giá trị</summary><pre>" +
      enc(
        JSON.stringify(
          { readback, switches: switches.map(({ b, ...v }) => v) },
          null,
          2,
        ),
      ) +
      "</pre></details>";
  for (const [j, x] of c.layers.entries()) {
    const rec = v.rows[j],
      data = live.panels[rec.ui - 1];
    html +=
      "<section><h3>" +
      x.render +
      " · " +
      enc(specs[x.id].name) +
      "　<small>UI " +
      rec.ui +
      "　" +
      enc(x.slot) +
      "　" +
      enc(x.action) +
      "</small></h3>";
    html +=
      "<p>v3 " +
      enc(rec.oldFrame) +
      "　·　Live " +
      enc(rec.liveFrame) +
      "　·　Saved UNKNOWN　·　Radio " +
      show(rec.switched) +
      "</p><code>" +
      show(x.wrapper) +
      "</code>";
    html +=
      "<table><tr><th>Raster</th><th>Add</th><th>Match</th><th>Nguồn</th><th>Thử</th><th>Điều kiện</th></tr>";
    for (const [k, f] of Object.entries(rec.local))
      html +=
        "<tr><td>" +
        enc(k) +
        "</td><td>" +
        show(f.add) +
        "</td><td>" +
        show(f.resolved) +
        "</td><td>" +
        enc(f.origin) +
        "</td><td>" +
        (x.diff.includes(k)
          ? show(f.trial) + "<br>" + enc(f.trialOrigin)
          : "—") +
        "</td><td>" +
        enc(f.gate) +
        "</td></tr>";
    html +=
      "</table><details><summary>Panel và đối chiếu</summary><pre>" +
      enc(data?.controls.text) +
      "</pre><table><tr><th>v3</th><th>Gợi ý trường</th><th>Trạng thái</th><th>Giá trị v3 / live</th></tr>";
    for (const p of rec.result)
      html +=
        "<tr><td>" +
        p.order +
        " " +
        enc(p.label) +
        "</td><td>" +
        enc(p.path) +
        "</td><td>" +
        enc(p.status) +
        "</td><td>" +
        p.inputs
          .map(
            (y) =>
              show(y.old) +
              " / " +
              show(y.live) +
              (y.disabled ? " (locked)" : ""),
          )
          .join("<br>") +
        "</td></tr>";
    html += "</table></details></section>";
  }
  html += "<p>Cần bổ sung　" + enc(c.need) + "</p></details></article>";
}
html += `<script>const q=document.querySelector('#search'),s=document.querySelector('#filter');function refresh(){let i=0;for(const a of document.querySelectorAll("article")){a.hidden=!a.dataset.label.includes(q.value.toLowerCase().trim())||!a.dataset.status.includes(s.value);if(!a.hidden)i++}document.querySelector('#total').textContent=i+' ID'}q.oninput=s.onchange=refresh;refresh()</script></html>`;
fs.writeFileSync("qa/v9/index.html", html);
