// Serve no files. This report links local PNGs relative to the ignored folder.
import fs from "node:fs";
import { names, dir } from "./fixtures.js";
const metrics = JSON.parse(fs.readFileSync("qa/v101/white107/after.json"));
const ref = (k) => "../reference/" + names["ABCD".indexOf(k) + 1];
const result = (k) => metrics.rows.find((r) => r.name === k);
const fig = (src, title, stats = "") =>
  "<figure><figcaption>" +
  title +
  "<small>" +
  stats +
  '</small></figcaption><a href="' +
  src +
  '"><img src="' +
  src +
  '" alt="' +
  title +
  '"></a></figure>';
function section(mode) {
  const render = (k, title) => {
    const row = result(k + "-" + mode);
    return fig(row.name + ".png", title, "MAE " + row.error.mae.toFixed(3));
  };
  return (
    "<section>" +
    ["B", "C"]
      .map(
        (k) =>
          "<h2>" +
          k +
          " · White · Contrast " +
          (k === "B" ? "1.56" : "0") +
          "</h2><div>" +
          fig(ref(k), "Effect.app", "576 × 720") +
          render(k + "1", "v1 · Standard") +
          render(k + "2", "v2 · Echo") +
          render(k + "3", "v3 · Candidate") +
          "</div>",
      )
      .join("") +
    "</section>"
  );
}
const noise = (file, name, m) =>
  fig(
    file,
    name,
    "RMS Y / R−G &nbsp; " + m.luma.toFixed(3) + " / " + m.rg.toFixed(3),
  );
const html = `<!doctype html><html lang="vi"><meta charset="UTF-8">
<title>Raster · White & Noise</title>
<style>body{background:#181818;color:#eee;font:14px system-ui;margin:24px}h1,h2{font-weight:520}small{float:right;color:#ccc}h2{font-size:17px;margin:27px 0 12px}figure{margin:0}div{display:grid;gap:12px;grid-template-columns:repeat(4,minmax(280px,1fr));overflow:auto}img{width:100%;display:block;margin-top:7px}p{color:#bbb}input{accent-color:#cffc79}label{margin-right:20px;cursor:pointer}#direct:checked~section:first-of-type,#full:checked~section:nth-of-type(2){display:none}#one:checked~section div,#one:checked~div{grid-template-columns:repeat(4,576px)}</style>
<h1>Raster · Paper Scan White / Noise</h1>
<p>So trên cùng ảnh, ROI 576 × 572 phía trên. Giữ nguyên watermark. Chọn ảnh để mở PNG.</p>
<input type="radio" name="route" id="full" checked><label for="full">Render gốc 736 × 920 → 576 × 720</label>
<input type="radio" name="route" id="direct"><label for="direct">Render trực tiếp 576 × 720</label>
<input type="checkbox" id="one"><label for="one">1:1</label>
${section("full")}${section("direct")}
<h2>D · Noise · hai đường render</h2><div>${fig(ref("A"), "A · Base")}${noise(ref("D"), "Effect.app", metrics.nativeD)}${noise("D2-full.png", "v2 · Thu sau", result("D2-full").signal)}${noise("D2-direct.png", "v2 · Thu trước", result("D2-direct").signal)}</div>
<p>Vân và hạt có thể khác vị trí. Sai số pixel của hai trường ngẫu nhiên không đo được mức hạt. Bản candidate chỉ dùng qua graph kiểm thử.</p></html>`;
fs.writeFileSync(dir + "compare.html", html);
