// Run after the offline and consumer checks. The gallery only links images
// from the private workspace. It never embeds sources or ships with Raster.
import fs from "node:fs";
import assert from "node:assert/strict";
import { dir, read, refs, states, score, hash } from "./fixtures.js";
const json = (k) => JSON.parse(fs.readFileSync(dir + k + ".json"));
const old = json("before"),
  current = json("after"),
  browser = json("offline"),
  r = refs();
const row = (t, n, m) => t.rows.find((x) => x.n === n && x.mode === m);
const title = {
  4: "Echo không Noise",
  5: "Full Echo",
  6: "Echo không Paper Scan",
  7: "Zoom Blur · hai mask",
  8: "Zoom Blur · Shape",
  9: "Zoom Blur · không mask",
  10: "Zoom Blur · Range",
  11: "Noise",
  12: "Base",
  13: "Paper Scan",
};
const consumers = json("consumers").rows.filter((x) => x.name === "hold");
const f = (x) => x.toFixed(3);
assert.equal(browser.results.length, 24);
assert.ok(browser.results.every((x) => x.channels === 0));
const build = hash(fs.readFileSync("Raster.html"));
assert.equal(
  browser.results.find((x) => x.tag === "after" && x.state === "applied").build,
  build,
);
const extended = [];
const list = [];
for (const n of states) {
  const cols = [];
  for (const m of ["small", "large"]) {
    const a = row(old, n, m),
      b = row(current, n, m);
    const d = ["before", "after"].map((tag) =>
      score(
        read(dir + tag + "-" + m + "-" + n + ".png"),
        r[n],
        [0, 0, 540, 640],
      ),
    );
    extended.push({ n, m, d });
    if (n !== 12) assert.ok(d[1].mae < d[0].mae);
    cols.push(f(a.metric.mae) + " → " + f(b.metric.mae));
  }
  list.push("| " + n + " · " + title[n] + " | " + cols.join(" | ") + " |");
}
fs.writeFileSync(dir + "expanded.json", JSON.stringify(extended, null, 2));
fs.writeFileSync(
  dir + "results.md",
  "# Echo · MAE RGB ngoài watermark\n\n| Trạng thái | 540×720 | 1113×1483 rồi thu nhỏ |\n|---|---|---|\n" +
    list.join("\n") +
    "\n\n## Consumer theo preset\n\n" +
    consumers
      .map(
        (x) =>
          "- " +
          x.ref +
          " · " +
          x.uses.map((l) => l.id + (l.enabled ? "" : " OFF")).join(", ") +
          " · " +
          (x.after === x.before ? "giữ RGBA" : "đổi, bản lưu cũ giữ RGBA"),
      )
      .join("\n") +
    "\n",
);
let html = `<!doctype html><html lang="vi"><meta charset=utf-8><meta name="viewport" content="width=device-width"><title>Echo · Raster</title>
<style>body{background:#18191a;color:#edece6;font:15px/1.5 system-ui;max-width:1680px;margin:auto;padding:1rem}h1,h2{letter-spacing:-.03em}nav{display:flex;flex-wrap:wrap;gap:.5rem}nav a,button{background:#333536;border:1px solid #525252;color:#fff;border-radius:6px;padding:.45rem .7rem;font:inherit;text-decoration:none;cursor:pointer}header{position:sticky;top:0;padding:12px 0;background:#18191afc}header button[aria-pressed=true]{background:#dff785;color:#111}section{padding:1rem 0 2rem;border-top:1px solid #414141;scroll-margin-top:80px}article{display:flex;gap:10px}figure{flex:1;margin:0}img{width:100%;max-width:540px}figcaption{color:#ccc;margin-bottom:.6em}strong{color:#dff785}p{max-width:980px}a{color:inherit}</style>
<h1>Echo · So ảnh xuất</h1><p>Pasted 1113×1483. Ảnh hãng 540×720. MAE RGB đo trên cột 0–539, hàng 0–571 để tránh watermark và vùng lân cận. Seed hãng chưa biết. So độ hạt riêng trong noise-stats.json. Bấm vào ảnh để xem kích thước gốc.</p>
<nav>${[5, ...states.filter((n) => n !== 5)].map((n) => '<a href="#n' + n + '">' + n + " " + title[n] + "</a>").join("")}</nav>
<header><button aria-pressed="true" onclick="choose('large')">Render gốc rồi thu nhỏ</button> <button aria-pressed="false" onclick="choose('small')">Render 540×720</button></header>`;
for (const n of [5, ...states.filter((n) => n !== 5)]) {
  html += '<section id="n' + n + '"><h2>' + n + " · " + title[n] + "</h2>";
  for (const m of ["large", "small"]) {
    html +=
      '<div data-mode="' +
      m +
      '" ' +
      (m === "small" ? "hidden" : "") +
      "><article>";
    for (const tag of ["native", "before", "after"]) {
      const src =
        tag === "native"
          ? "../reference/echo/image-effectapp%20(" + n + ").png"
          : tag + "-" + m + "-" + n + ".png";
      const caption =
        tag === "native"
          ? "Effect.app"
          : (tag === "before" ? "Raster · 160fc12" : "Raster · bản sửa") +
            " · MAE " +
            f(row(tag === "before" ? old : current, n, m).metric.mae);
      html +=
        "<figure><figcaption>" +
        caption +
        '</figcaption><a href="' +
        src +
        '"><img loading="lazy" src="' +
        src +
        '" alt="' +
        caption +
        '"></a></figure>';
    }
    html += "</article></div>";
  }
  html += "</section>";
}
html +=
  '<h2>Holdout · không có ảnh hãng</h2><article><figure>Trước<br><img src="hold-night7-before.png"></figure><figure>Sau<br><img src="hold-night7-after.png"></figure></article><script>function choose(m){for(let el of document.querySelectorAll("[data-mode]"))el.hidden=el.dataset.mode!==m;document.querySelectorAll("button").forEach((b,i)=>b.setAttribute("aria-pressed",String(i===(m==="large"?0:1))))}</script></html>';
for (const [, p] of html.matchAll(/src="([^"]+)"/g))
  assert.ok(fs.existsSync(dir + decodeURIComponent(p)));
fs.writeFileSync(dir + "compare.html", html);
console.log(build, list.join("\n"));
