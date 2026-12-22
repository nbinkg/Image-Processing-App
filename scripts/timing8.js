import fs from "node:fs";
import assert from "node:assert/strict";
import { specs } from "../app/src/spec.js";
const dir = "qa/v8/";
const read = (name) => JSON.parse(fs.readFileSync(dir + name + ".json"));
const quantile = (xs, q = 0.5) =>
  xs.toSorted((a, b) => a - b)[Math.ceil(xs.length * q) - 1];
const f = (n) => n.toFixed(1);
const lines = ["# Timing · Raster 0.8", ""];
function table(header, rows) {
  lines.push(
    "| " + header.join(" | ") + " |",
    "|" + header.map(() => "---").join("|") + "|",
    ...rows.map((r) => "| " + r.join(" | ") + " |"),
    "",
  );
}
const [old, now, factory] = ["before", "final", "factory"].map(read);
for (const v of [old, now, factory]) {
  assert.equal(v.cpu, old.cpu);
  assert.equal(v.node, old.node);
  assert.equal(v.results.length, 6);
}
lines.push(
  old.cpu +
    " · Node " +
    old.node +
    " · ms. Portrait7 vẽ phủ khung. Cột v7 và v8 chạy cùng công thức đã lưu v7, CPU. Đổi opacity lớp cuối thành 0.71, cache hai buffer. SHA-256 RGBA trùng cho cả 6 ảnh và 6 lần sửa. Cột Match mới dùng recipe v8, không so tốc độ như một tối ưu thuần.",
  "",
);
const rows = old.results.map((a, i) => {
  const b = now.results[i],
    c = factory.results[i];
  for (const k of ["input", "width", "height", "ref"])
    assert.ok(a[k] === b[k] && b[k] === c[k]);
  for (const k of ["output", "edit"]) assert.equal(a[k], b[k]);
  const warm = (r) => quantile(r.times.slice(1));
  const ops = (r) => r.profile.filter((s) => !s.hit).length;
  const both = (x, y) => f(x) + " → " + f(y);
  return [
    a.ref,
    a.width + "×" + a.height,
    a.times.length - 1,
    both(a.times[0], b.times[0]),
    both(warm(a), warm(b)),
    both(a.ms, b.ms),
    ops(a) + " → " + ops(b),
    f(warm(c)),
    f(c.ms),
  ];
});
table(
  [
    "Preset",
    "Ảnh",
    "n warm",
    "Lần đầu v7 → v8",
    "Warm p50 v7 → v8",
    "Sửa cuối v7 → v8",
    "Lớp chạy",
    "Match warm",
    "Match sửa",
  ],
  rows,
);
lines.push(
  "Warm CPU là chạy lại toàn graph không cache sau lần đầu. 4K chỉ có một lần warm và một lần edit mỗi cấu hình. Không suy p95. RSS đỉnh tiến trình đo bằng process.resourceUsage, gồm cả các lần đo trước trong tiến trình. Faded 4K v8 được chạy nối sau ngắt trong tiến trình khác. Đỉnh quan sát v7 / v8 / Match (MiB) " +
    [old, now, factory]
      .map((v) => f(Math.max(...v.results.map((r) => r.rssPeakKiB)) / 1024))
      .join(" / ") +
    ". Có tác vụ QA đồng thời, thời gian là quan sát cục bộ.",
  "",
  "## Kéo Stroke của Shift trên 4K",
  "",
  "Bộ kéo trước tối ưu ô Dither, Shift không chứa Dither. Mỗi dòng gộp ba lần kéo khoảng 2 giây. p50/p95 lấy trên các bản nháp đã vẽ, từ input đầu tiên đang đợi đến requestAnimationFrame sau cập nhật. FPS là số draft hiển thị / thời gian kéo. Refine và xuất là trung vị ba lượt. Bấm xuất ngay sau thả, đối chiếu PNG giải mã với full đã ổn định.",
  "",
);
const hashes = new Set();
table(
  [
    "Chế độ",
    "Số draft",
    "p50 ms",
    "p95 ms",
    "FPS",
    "Refine ms",
    "Xuất + đọc + decode ms",
  ],
  ["drag-before", "drag", "drag-warm"].map((name, i) => {
    const runs = [1, 2, 3].map((k) => read("runs/perf08-" + k + "/" + name));
    for (const r of runs) hashes.add(r.rgba);
    const d = runs.flatMap((r) => r.draft);
    return [
      ["0.7", "0.8", "0.8 warm"][i],
      d.length,
      f(quantile(d)),
      f(quantile(d, 0.95)),
      ...["paintRate", "refine", "exportAndDecodeMs"].map((k) =>
        f(quantile(runs.map((r) => r[k]))),
      ),
    ];
  }),
);
assert.equal(hashes.size, 1);
const [v7, prior, v8] = [
  "browser-before",
  "browser-precell",
  "browser-after",
].map(read);
lines.push(
  "## Chrome " + v8.browser + " · Fluxform 3840×2160",
  "",
  "Trung vị ba vòng. Cold tạo cache rỗng, warm gọi lại nguyên graph đã cache. Chỉ đo render trên main thread, không tính encode, tải file hay vẽ UI. Cột giữa trước tối ưu Dither 2×2. Kiểm hash RGBA cold và warm cùng graph.",
  "",
);
table(
  [
    "Effect hoặc preset",
    "Cold v7",
    "Cold v8 trước",
    "Cold v8 sau",
    "Warm v8",
    "RGBA so v7",
  ],
  v8.rows.map((r, i) => {
    const a = v7.rows[i],
      b = prior.rows[i];
    assert.ok(r.id === a.id && a.id === b.id);
    assert.equal(
      new Set([...b.measures, ...r.measures].map((m) => m.hash)).size,
      1,
    );
    return [
      specs[r.id]?.name ?? r.id,
      f(a.cold.median),
      f(b.cold.median),
      f(r.cold.median),
      f(r.warm.median),
      a.measures[0].hash === r.measures[0].hash ? "=" : "≠",
    ];
  }),
);
fs.writeFileSync(dir + "timings.md", lines.join("\n") + "\n");
