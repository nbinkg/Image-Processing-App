import fs from "node:fs";
import assert from "node:assert/strict";
import { commands, shortcut } from "../app/src/commands.js";
import { graph, layer } from "../app/src/graph.js";
import { recipes } from "../app/src/recipes.js";
import { specs } from "../app/src/spec.js";
import { sha } from "./lock.js";
const root = "qa/v3/";
const read = (k, fallback) =>
  fs.existsSync(root + k + ".json")
    ? JSON.parse(fs.readFileSync(root + k + ".json"))
    : fallback;
const panels = read("panels"),
  workers = read("workers").rows,
  catalog = read("catalog", {}),
  reset = read("reset", {}),
  downloads = Object.values(read("downloads", {})),
  ab = read("controls"),
  renders = read("renders", { rows: [] }).rows;
const baseline = JSON.parse(fs.readFileSync("qa/v2/inventory.json"));
const safe = (x) =>
  String(x)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
const csv = (file, data) =>
  fs.writeFileSync(
    root + file + ".csv",
    "\ufeff" +
      data
        .map((row) =>
          row
            .map(
              (v) =>
                '"' +
                (typeof v === "object"
                  ? JSON.stringify(v)
                  : String(v ?? "UNKNOWN")
                ).replaceAll('"', '""') +
                '"',
            )
            .join(","),
        )
        .join("\n") +
      "\n",
  );
const equal = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const fields = [
  [
    "ID",
    "0-based order",
    "Label",
    "Widget",
    "Add inputs incl limits and step",
    "Reset inputs",
    "Visible selection",
    "Access",
    "Unit",
    "Options",
    "Mode transitions",
    "A→B→A",
  ],
];
const stack = [
  [
    "ID",
    "Instance",
    "UI",
    "Render",
    "Effect",
    "Archived",
    "Eye on",
    "Blend",
    "Opacity",
    "Playhead",
    "Panel at frame",
    "Raster layer",
    "Flags",
  ],
];
const rows = [],
  cases = [];
let summary = {
  catalog: 0,
  referencePanel: 0,
  addReset: 0,
  probeEffects: 0,
  restored: 0,
  changedStable: 0,
  ordered: 0,
  orderSame: 0,
  wrappersSame: 0,
  nativeAppearance: 0,
  matchedStatePNG: 0,
  referenceExact: 0,
  engine: 0,
  uiFiles: 0,
};
for (let r of [...specs, ...recipes]) {
  const id = r.ref,
    obs = panels[id],
    old = baseline.find((b) => b.id === id),
    preset = !!r.node,
    node = r.node || layer(r.id);
  const receipt = catalog.checks?.[id],
    out = renders.find((t) => t.ref === id);
  let png = downloads.find((d) => d.id === id);
  let flags = [],
    asks = [],
    control = "",
    recipe = "—";
  summary.catalog++;
  if (obs) summary.referencePanel++;
  if (png) summary.nativeAppearance++;
  const local = Object.entries(workers).map(([fixture, w]) => {
    let result = w.results[id];
    assert.equal(result.delta, 0);
    let state = sha(JSON.stringify(graph([node]))),
      key = [id, w.source, state, 1, w.width + "x" + w.height].join("|");
    cases.push({ key, fixture, state, ...result });
    return fixture + " Δ" + result.delta + " · " + result.change + " B";
  });
  summary.engine++;
  if (catalog.downloads && receipt?.rgba) summary.uiFiles++;
  let ux = receipt?.rgba
    ? (catalog.downloads ? "Project + PNG tải thật" : "Project + PNG Blob") +
      " · orbital · " +
      receipt.instances +
      " UID"
    : r.id === 37
      ? "Frame drop · khóa Add"
      : "UNKNOWN";
  const offlineReset =
    reset.source === workers.orbital.source ? reset.rows?.[id] : undefined;
  if (offlineReset)
    ux +=
      " · Add → " +
      offlineReset.edit.key +
      " → Reset · " +
      (offlineReset.edit.visibleResponse
        ? "canvas đổi và hồi"
        : "chỉ hồi trường");
  if (!preset) {
    const probes = obs.probes || [],
      valid = probes.filter(
        (t) => t.restored !== undefined && t.a !== t.b && t.restored === t.a,
      );
    const stable = valid.filter(
      (t) => t.changed.some(Boolean) && !t.residual.some(Boolean),
    );
    summary.restored += valid.length;
    summary.changedStable += stable.length;
    if (valid.length) summary.probeEffects++;
    if (obs.add && obs.reset) summary.addReset++;
    for (let c of obs.add.controls) {
      let transitions = probes.filter((p) => p.order === c.order);
      let options = c.inputs.find(
        (x) => x.type === "range" && x.max && x.min,
      )?.max;
      fields.push([
        id,
        c.order,
        c.label,
        c.widget,
        c.inputs,
        obs.reset?.controls[c.order]?.inputs,
        c.display,
        c.access,
        "UNKNOWN",
        options ? "Index 0…" + options + " · label set UNKNOWN" : "UNKNOWN",
        transitions
          .map((t) => t.mode?.controls.map((x) => x.label))
          .filter(Boolean),
        transitions.map(({ mode, ...t }) => t),
      ]);
      if (c.order < 2) continue;
      if (
        !valid.some((v) => v.order === c.order) ||
        c.access === "BLOCKED" ||
        options
      )
        asks.push(
          "#" +
            c.order +
            " " +
            c.label +
            (options ? " · option 0…" + options : "") +
            (c.access === "BLOCKED" ? " · Upgrade" : ""),
        );
    }
    if (obs.issue) {
      flags.push(obs.issue);
      asks.push(
        "Chạy lại phần panel bị ngắt ở debug mask, kiểm cả chuyển mode.",
      );
    }
    let review = probes.filter(
      (t) =>
        t.restored === undefined ||
        t.a === t.b ||
        t.a !== t.restored ||
        t.residual.some(Boolean) ||
        !t.changed.some(Boolean),
    );
    if (review.length)
      asks.push(
        "Cần kiểm lại B và ROI ở readback.csv · " +
          [...new Set(review.map((t) => t.label))].join(", "),
      );
    control =
      "Add/Reset · " +
      obs.add.controls.length +
      " hàng thấy · " +
      valid.length +
      " A→B→A · " +
      stable.length +
      " đổi và hồi preview";
    if (!valid.length) flags.push("Chưa đo A/B/A riêng control");
    asks.unshift(
      "Add trống + Reset, từng mode, đơn vị, disabled/ẩn và ROI đích/bảo toàn. Xác minh " +
        r.name,
    );
  } else if (obs) {
    summary.ordered++;
    let orderOK = true;
    let native = obs.ui.toReversed();
    for (let [i, l] of native.entries()) {
      const actual = node.layers[i],
        diff = [];
      if (actual?.id !== l.id) {
        diff.push("ID");
        orderOK = false;
      }
      if (l.enabled !== actual?.enabled)
        diff.push(l.id === 37 ? "Frame drop bypass" : "eye");
      if (l.archived !== !!actual?.archived) diff.push("archive");
      if (l.blend !== actual?.blend) diff.push("blend");
      if (l.opacity !== actual?.opacity) diff.push("opacity");
      flags.push(...diff.map((k) => l.instance + " " + k));
      stack.push([
        id,
        l.instance,
        l.ui,
        l.render,
        l.name,
        l.archived,
        l.enabled,
        l.blend,
        l.opacity,
        l.frame,
        l.controls,
        actual,
        diff,
      ]);
      const missing = l.controls
        .filter(
          (c) =>
            c.access === "BLOCKED" ||
            c.label.startsWith("UNKNOWN") ||
            c.widget.includes("dropdown") ||
            c.uiPointRatios,
        )
        .map((c) => c.display || c.label);
      if (missing.length)
        asks.push(
          l.instance + " " + l.name + " · " + [...new Set(missing)].join(", "),
        );
    }
    if (native.length !== node.layers.length) {
      flags.push("count");
      orderOK = false;
    }
    if (obs.masks?.length)
      asks.push(
        "Panel mask cần kiểm " +
          obs.masks
            .map((m) => m.ownerTitle + " / " + m.name + " #" + m.ui)
            .join(", "),
      );
    if (orderOK) summary.orderSame++;
    if (!flags.length) summary.wrappersSame++;
    recipe =
      (orderOK ? "Trùng thứ tự ID" : "Lệch thứ tự") +
      " · " +
      native.length +
      " instance · " +
      (flags.join(", ") || "khớp mắt/archived/blend/opacity ngoài");
    const n = obs.ui.reduce(
      (sum, x) =>
        sum +
        x.controls.filter(
          (c) => !c.label.startsWith("UNKNOWN") && c.inputs.length,
        ).length,
      0,
    );
    control =
      n +
      " hàng có nhãn và input · frame " +
      obs.frame +
      " · giá trị lưu UNKNOWN";
    asks.unshift(
      "Stack trống → " +
        r.name +
        " · playhead " +
        obs.frame +
        " · đọc lại seed, keyframe, group, mask theo UID, operation/invert/softness, blend trong và asset. Tách trạng thái lưu.",
    );
  } else {
    recipe = "BLOCKED · footer · thứ tự cũ";
    control = "UNKNOWN";
    asks.push(
      "Pinkish Off-White · mở URL footer trên stack trống, panel Monochrome và nhóm, mọi instance và giá trị lưu",
    );
  }
  asks.push(
    "PNG Effect.app chưa sửa và PNG từng tầng từ đáy hoặc bypass đơn, cùng SHA chart 512×512, atlas3 360×560, orbital 240×96. Full crop, seed và playhead ghi đúng lúc xuất, hai lần mỗi ca. Ghi ROI watermark từng file.",
  );
  let output =
    (r.id === 37 ? "BYPASS · " : "") +
    "PASS_ENGINE · " +
    local.join(" / ") +
    " · " +
    (png ? "Ngoại hình chart · khác, chưa cô lập" : "BLOCKED_REFERENCE");
  const modes = new Set(
    (node.layers || [node])
      .filter((l) => l.enabled)
      .map((l) => specs[l.id].mode),
  );
  const still = preset
    ? (modes.has("history")
        ? "Giả lập lịch sử"
        : modes.has("seed")
          ? "Trạng thái cố định"
          : "Trực tiếp") +
      (node.layers.some((l) => l.id === 37) ? " · bỏ Frame Drop" : "")
    : r.mode;
  rows.push({
    id,
    ux,
    control,
    recipe,
    output,
    source: old?.source || "https://effect.app/explore",
    baseline: old?.evidence || "NEW",
    still,
    implementation:
      r.id === 37 ? "Không có đối ứng still" : "Xấp xỉ, chưa xác minh",
    asks,
    flags,
    local: node,
    rasterControls: preset ? undefined : ab[r.id],
    engine: out,
    reference: png,
    receipt,
    offlineReset,
  });
}
assert.equal(new Set(cases.map((x) => x.key)).size, cases.length);
assert.equal(rows.length, 220);
const cols = ["ID", "UX", "Control", "Recipe", "Output"];
csv("matrix", [
  cols.concat("Thiếu", "Nguồn", "Still Raster"),
  ...rows.map((r) => [
    r.id,
    r.ux,
    r.control,
    r.recipe,
    r.output,
    r.asks.join(" / "),
    r.source,
    r.still,
  ]),
]);
csv("settings", fields);
csv("stacks", stack);
// Report vendor observations separately from Raster specs and recipe values.
// A matching label does not establish a mapping of units or behavior.
const norm = (x) =>
  String(x)
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
const settingPairs = [
  [
    "ID",
    "State",
    "Observed frame",
    "Instance",
    "Effect ID",
    "Order",
    "Label",
    "Vendor widget",
    "Displayed",
    "Inputs",
    "Access",
    "Raster key by label only",
    "Raster control (Add)",
    "Raster value",
    "Raw scalar comparison (units UNKNOWN)",
  ],
];
const masks = [
  [
    "ID",
    "UI",
    "Owner title",
    "Name",
    "Eye on",
    "Operation",
    "Frame",
    "Observed controls",
    "Raster masks grouped by render order",
  ],
];
const probes = [
  [
    "ID",
    "Order",
    "Input",
    "Label",
    "A",
    "B",
    "A again",
    "Changed quadrants",
    "Residual quadrants",
    "Verdict",
    "Next capture",
  ],
];

for (let row of rows) {
  const obs = panels[row.id];
  if (!obs) continue;
  const layers = obs.ui
    ? obs.ui.map((l) => [l, row.local.layers[l.render - 1]])
    : [[obs.add, row.local]];
  for (const [l, local] of layers) {
    const spec = specs[local.id];
    for (const c of l.controls) {
      const candidates = Object.entries(spec.controls).filter(([k, s]) =>
        [k, s.label].some((x) => x && norm(x) === norm(c.label)),
      );
      const [key, def] = candidates.length === 1 ? candidates[0] : [];
      const value = local.params[key],
        input = c.inputs.length === 1 ? c.inputs[0] : null;
      let status = "UNKNOWN";
      if (
        key &&
        input?.type === "number" &&
        input.value !== "" &&
        typeof value === "number" &&
        def.type === "number"
      )
        status =
          Number(input.value) === value ? "SAME NUMBER" : "DIFFERENT NUMBER";
      else if (key && input?.type === "checkbox" && typeof value === "boolean")
        status = input.value === value ? "SAME BOOL" : "DIFFERENT BOOL";
      settingPairs.push([
        row.id,
        obs.ui ? "panel at observation, saved value UNKNOWN" : "Add",
        l.frame,
        l.instance || "Add",
        spec.ref,
        c.order,
        c.label,
        c.widget,
        c.display,
        c.inputs,
        c.access,
        key,
        def,
        value,
        status,
      ]);
    }
  }
  for (let m of obs.masks || [])
    masks.push([
      row.id,
      m.ui,
      m.ownerTitle,
      m.name,
      m.enabled,
      m.operation,
      m.frame,
      m.controls,
      row.local.layers.flatMap((l, i) =>
        l.masks.length ? [{ render: i + 1, name: l.name, masks: l.masks }] : [],
      ),
    ]);
  for (let t of obs.probes || []) {
    const status =
      t.restored === undefined || t.a === t.b || t.a !== t.restored
        ? "INCOMPLETE"
        : t.residual.some(Boolean)
          ? "RESIDUAL"
          : t.changed.some(Boolean)
            ? "CHANGED_RESTORED"
            : "NO_RESPONSE";
    probes.push([
      row.id,
      t.order,
      t.j,
      t.label,
      t.a,
      t.b,
      t.restored,
      t.changed,
      t.residual,
      status,
      status === "INCOMPLETE"
        ? "Repeat with distinct B and check readback"
        : status === "RESIDUAL"
          ? "Repeat with paused playhead and locked seed. Check baseline twice."
          : status === "NO_RESPONSE"
            ? "Verify mode and dependent fields. Repeat on ramp, impulse and alpha logo."
            : "Verify target and protected ROI on decoded PNG",
    ]);
  }
}
csv("readback", probes);
csv("settings-side-by-side", settingPairs);
csv("masks", masks);
const effectObs = Object.values(panels).filter((x) => x.add),
  presetObs = Object.values(panels).filter((x) => x.ui);
Object.assign(summary, {
  newIDs: rows
    .filter((r) => !baseline.some((b) => b.id === r.id))
    .map((r) => r.id),
  missingIDs: baseline
    .filter((b) => !rows.some((r) => r.id === b.id))
    .map((b) => b.id),
  addRows: fields.length - 1,
  sameReset: effectObs.filter((e) => equal(e.add.controls, e.reset.controls))
    .length,
  probeAttempts: probes.length - 1,
  previewEffects: new Set(
    probes
      .slice(1)
      .filter((r) => r[9] === "CHANGED_RESTORED")
      .map((r) => r[0]),
  ).size,
  probeVerdicts: Object.fromEntries(
    ["CHANGED_RESTORED", "RESIDUAL", "NO_RESPONSE", "INCOMPLETE"].map((k) => [
      k,
      probes.slice(1).filter((p) => p[9] === k).length,
    ]),
  ),
  transitions: effectObs.flatMap((e) => e.probes).filter((t) => t.mode).length,
  presetInstances: stack.length - 1,
  unknownPlayheads: presetObs.filter((o) => o.frame === "UNKNOWN").length,
  maskPanels: masks.length - 1,
  caseCount: cases.length,
  offlineResetEffects: rows.filter((r) => r.offlineReset?.edit.visibleResponse)
    .length,
});

for (let [name, value] of Object.entries({
  summary,
  cases,
  inventory: rows,
  specs,
}))
  fs.writeFileSync(root + name + ".json", JSON.stringify(value, null, 2));
fs.writeFileSync(
  root + "shortcuts.md",
  [
    "# Raster · Phím tắt",
    "",
    "Bảng lấy từ registry. Cột Ctrl là cách gán của Raster, chưa kiểm trên Windows. Cmd trên Chrome macOS được kiểm bằng Playwright. Các phím riêng Raster có dấu Raster hoặc được ghi dưới bảng.",
    "",
    "|Ngữ cảnh|Lệnh|macOS|Ctrl (chưa kiểm Windows)|",
    "|---|---|---|---|",
    ...commands.map(
      (c) =>
        "|" +
        [c.scope, c.label, shortcut(c, true), shortcut(c, false)].join("|") +
        "|",
    ),
    "",
    "Chrome macOS · Đã thử tổ hợp ⌘ với PNG/JPEG, lưu project, di chuyển trong nhóm và undo, zoom, H, Delete, Esc, Shift và Alt khi kéo crop. Paste dùng ClipboardEvent với tệp PNG mô phỏng, chưa thử clipboard hệ điều hành. isComposing và phím lặp được mô phỏng, chưa thử bộ gõ thật.",
    "",
    "Save project ⇧⌘S, Space Compare và ? thuộc Raster. Mod+S mở Export, chọn PNG hoặc JPEG rồi xác nhận. Esc trong batch hoàn tất ảnh hiện hành và giữ ZIP. Esc trong menu trả focus cho nút ⋮ theo UID. Khi nhập chữ, IME và modal, trình soạn thảo giữ bàn phím. Chỉ dán ảnh khi clipboard có tệp ảnh. [Changelog](https://effect.app/changelog) ghi Mod+Alt+L/O cho URL và ảnh ngẫu nhiên. Offline không tải nguồn mạng.",
  ].join("\n"),
);
fs.writeFileSync(
  root + "index.html",
  `<!doctype html><html lang=vi><meta charset=utf-8><title>Raster · Audit 03</title><style>body{background:#18181a;color:#ececeb;font:14px/1.55 system-ui;margin:3vw}table{border-collapse:collapse;width:100%}th,td{padding:12px 14px;text-align:left;vertical-align:top;border-bottom:1px solid #414144}th{position:sticky;top:0;background:#29292b}td:first-child{color:#efaf86;font-weight:600;width:18%}td:nth-child(5){width:25%}summary,a{cursor:pointer;color:#a9ccff}input{padding:10px;width:270px}details{font-size:12px;font-weight:400}pre{white-space:pre-wrap;max-height:440px;overflow:auto;max-width:32vw}</style><h1>Raster · Audit 03</h1><p>220 ID · Xấp xỉ, chưa xác minh. Δ là số byte RGBA khác giữa worker và PNG Raster đã giải mã. B là số byte thay đổi so với nguồn. Không có MATCH_REFERENCE. Mở từng ID để xem capture còn thiếu.</p><p><a href="settings.csv">Panel hãng</a>　<a href="readback.csv">A → B → A</a>　<a href="reset.json">Reset Raster</a>　<a href="settings-side-by-side.csv">Giá trị hai bên</a>　<a href="stacks.csv">Instance</a>　<a href="masks.csv">Mask</a>　<a href="shortcuts.md">Phím tắt</a>　<a href="matrix.csv">CSV</a>　<a href="panels.json">Snapshot và probe</a></p><input placeholder="Lọc ID, tên, trạng thái…" oninput="for(let row of document.querySelectorAll('tbody tr'))row.hidden=!row.textContent.toLowerCase().includes(this.value.toLowerCase())"><table><thead><tr>${cols.map((x) => "<th>" + x + "</th>").join("")}</tr></thead><tbody>${rows.map((r) => "<tr><td>" + safe(r.id) + "<br><small>" + safe(r.still) + "</small><details><summary>Thiếu và nguồn</summary><a href='" + safe(r.source) + "'>Nguồn</a><pre>" + safe(r.asks.join("\n")) + "</pre></details></td>" + [r.ux, r.control, r.recipe, r.output].map((x) => "<td>" + safe(x) + "</td>").join("") + "</tr>").join("")}</tbody></table></html>`,
);
console.log(summary);
