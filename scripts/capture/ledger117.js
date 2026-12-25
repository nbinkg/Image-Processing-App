// Metadata only: count actual occurrences, never render a catalog to fill evidence gaps.
import fs from "node:fs";
import assert from "node:assert/strict";
import { catalog } from "../../app/src/recipes.js";
import { specs } from "../../app/src/spec.js";
import { operatorRevision } from "../../app/src/graph.js";
import { lock } from "../lock.js";
const origins = JSON.parse(fs.readFileSync("qa/v101/operators/assets.json"));
const slots = catalog.flatMap(({ ref, node }) =>
  node.layers.map((l) => ({ ref, l })),
);
assert.equal(slots.length, 837);
assert.equal(specs.length, 77);
const routes = {
  core: [2, 13, 35, 60],
  blur: [19, 23, 24, 64, 65, 66, 67, 68, 69, 70, 71, 72],
  draw: [29, 43, 73, 74],
  bitmap: [26, 27, 30],
  sort: [34],
  bypass: [37],
  print: [55, 56, 57, 58, 61, 62, 75],
};
const training = {
  0: "wheel từng zone và EV",
  1: "các điểm quấn 0°/360°",
  2: "Add identity khớp PRISM. Thiếu spline plateau và RGB sau Master",
  3: "EV 0, ±1 và clip",
  4: "Hue ±120°, Saturation 0/1",
  5: "neutral và ba dải",
  6: "swap R/B, bias",
  7: "gamma riêng từng kênh",
  8: "midpoint ba kênh",
  9: "trắng trung tính, nóng/lạnh",
  10: "gamma, ramp output",
  11: "3 stop, midpoint",
  12: "đổi dải nhiệt",
  13: "ngay biên ngưỡng, invert",
  14: "trọng số R/G/B",
  15: "midpoint và Luma",
  16: "stock và chuyển tông",
  17: "lá cây và da",
  18: "từng stock, ramp",
  19: "Screen, gain >1, cạnh đỏ",
  20: "stock, gauge và RMS theo tông",
  21: "độ nhạy từng kênh",
  22: "màu so với texture",
  23: "tia, Highlight Boost",
  24: "Soft gần 0, Screen gain >1",
  25: "viền, màu và tâm",
  26: "pitch, bảng màu",
  27: "pattern, bước pixel",
  28: "Fringing và Color Shift riêng",
  29: "cùng font, glyph và kích thước ô",
  30: "[CAP117](capture117.md) · 23 pattern có PNG. Adaptive ảnh lớn lệch bảng màu. 8 màu giữ v4",
  31: "scanline và warp",
  32: "độ trễ chroma",
  33: "hình dạng LED, pitch",
  34: "trục, vùng ngoài mask và ngưỡng",
  35: "stroke, UV trong ô và merge",
  36: "bảng lượng tử và phase",
  37: "cần chuỗi frame, bypass",
  38: "độ lệch pha",
  39: "khóa seed, kiểm biên dải",
  40: "đỏ/xanh độc lập, Stretch ±",
  41: "chu kỳ theo trục",
  42: "12 Stone, biên, độ lệch và alpha",
  43: "sprite và mode không ảnh phụ",
  44: "map cùng SHA, gain XY và fit",
  45: "khoảng gân và khúc xạ",
  46: "landmark sát mép",
  47: "pitch và góc",
  48: "tần số và amplitude",
  49: "signed scale và màu nền",
  50: "seam và tâm",
  51: "tâm, bán kính",
  52: "4 góc, outside",
  53: "góc và bán kính",
  54: "biên seam",
  55: "scale và độ dài sợi",
  56: "độ dày và góc sáng",
  57: "viền cắt, shadow",
  58: "solo từng mực, grain 0, overprint",
  59: "mask ngoài và spread",
  60: "pitch, diện tích, pha từng bản",
  61: "[CAP110](capture110.md) · thiếu material được phép, chưa xác nhận hai mode",
  62: "độ sâu và hướng",
  63: "cố định pha, biên",
  64: "still chỉ mô phỏng lịch sử",
  65: "texture cùng SHA, curve, fit",
  66: "blades, focus map",
  67: "bán kính, tâm",
  68: "độ dài, góc, biên",
  69: "tâm và hướng",
  70: "[Echo](echo105.md) · 3 mẫu Box off gần trên gấu áo, thiếu Samples khác",
  71: "gain, overshoot",
  72: "sigma, mép alpha",
  73: "font, kerning, rasterizer",
  74: "glyph, nhãn và shape riêng",
  75: "ảnh cùng SHA, fit và blend",
  76: "[CAP114](capture114.md) · thống kê hạt gần, Size 3 còn nhẹ, Echo giữ v2",
};
const rows = specs.map((s) => {
  const { id, name, ref, mode } = s;
  const use = slots.filter(({ l }) => l.id === id),
    all = new Set(use.map((x) => x.ref)),
    active = new Set(use.filter((x) => x.l.enabled).map((x) => x.ref));
  const assets = use.filter((x) => x.l.material);
  for (const { l, ref } of assets)
    assert(
      origins.materials.some(
        (r) =>
          r.slot === l.slot && r.preset === ref && r.material === l.material,
      ),
    );
  const route =
    Object.keys(routes).find((k) => routes[k].includes(id)) ??
    (id <= 25 || [38, 41, 76].includes(id) ? "tone" : "spatial");
  const state =
    {
      2: "Đạt ca đo",
      30: "Sai cơ chế",
      37: "Ngoài still",
      64: "Ngoài still",
      70: "Sai nhẹ",
      76: "Sai nhẹ",
    }[id] ??
    ([29, 43, 44, 59, 61, 65, 73, 74, 75].includes(id)
      ? "Thiếu asset"
      : "Thiếu PNG");
  const group = [29, 30, 26, 27, 33, 60].includes(id)
    ? "màu + ô"
    : route === "blur"
      ? "xung + biên"
      : (route === "core" && id === 35) || route === "spatial"
        ? "grid"
        : route === "print" || mode === "seed"
          ? "vân + alpha"
          : id === 37
            ? "—"
            : route === "draw"
              ? "alpha"
              : "màu";
  assert(training[id]);
  return {
    id,
    ref,
    name,
    route,
    group,
    mode,
    state,
    active: active.size,
    total: all.size,
    instances: use.length,
    assets: assets.length,
    revision: operatorRevision(id).operatorVersion ?? "–",
    note: training[id],
  };
});
const sum = (v) => rows.reduce((a, b) => a + b[v], 0);
assert.equal(sum("assets"), 95);
const counts = rows.reduce((m, r) => {
  m[r.state] = (m[r.state] ?? 0) + 1;
  return m;
}, {});
const text = `# CAP117 · Ledger 77 effect

Nguồn catalog \`${lock.recipes}\` · 144 preset, ${sum("instances")} slot. Không chạy render toàn catalog. Đếm chuẩn từ catalog hiện hành, gồm BridglandDamnman. Original profile của Teal không tính hai lần. Cột preset ghi số có ít nhất một slot bật / tổng số chứa effect. Hai instance cùng một preset tính một lần tại cột này. Cột asset chỉ đếm ${sum("assets")} material procedural được xác nhận bằng [inventory](operators/assets.json). Font và các mode ảnh ngoài tùy chọn được ghi riêng trong ghi chú.

${Object.entries(counts)
  .map(([k, v]) => k + " **" + v + "**")
  .join(" · ")}

Chỉ Dither có phép đo mới ở CAP117. Các trạng thái khác là bằng chứng lịch sử theo [matrix](matrix.csv), [operator contracts](operators/README.md) và các báo cáo được liên kết. “Đạt ca đo” chỉ áp dụng cho cấu hình đã ghi. “Sai nhẹ” chỉ áp dụng cho ca có reference nêu trong hàng. “Sai cơ chế” ở Dither chỉ phần Adaptive còn lệch thấy rõ. “Thiếu asset” chặn các mode phụ thuộc nêu trong hàng. Mode độc lập vẫn cần PNG. Motion trails có mô phỏng tĩnh. Cột đường gọi chỉ nhóm hàm dispatch CPU theo render.js, không suy ra các effect có cùng công thức. Revision là marker khi Add.

Mỗi phép đo tiếp theo cần Add/reset và một thay đổi mỗi lượt, readback trước/sau, PNG Normal 100%, ghi crop, kích thước, seed/phase hoặc trạng thái chưa biết. [Fixture](../../scripts/capture/fixtures117.js) gồm gray, colors, quant, blur, texture, distortion và alpha. Dùng thêm ảnh thật độc lập khi nghiệm thu. Xếp ưu tiên theo số preset bật, mức rủi ro và khả năng lấy reference.

| # | ID | Đường gọi | Rev | Preset bật/tổng | Slot | Asset | Trạng thái | Fixture | Phép thử hoặc khoảng trống |
|---:|---|---|---:|---:|---:|---:|---|---|---|
${rows.map((r) => "| " + [r.id, r.ref, r.route + " · " + r.mode, r.revision, r.active + "/" + r.total, r.instances, r.assets, r.state, r.group, r.note].join(" | ") + " |").join("\n")}
`;
fs.writeFileSync("qa/v101/ledger117.md", text);
console.log(
  counts,
  rows
    .toSorted((a, b) => b.active - a.active)
    .slice(0, 10)
    .map((x) => [x.id, x.active]),
);
