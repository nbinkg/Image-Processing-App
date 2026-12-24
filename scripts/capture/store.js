import fs from "node:fs";
import path from "node:path";
import {
  sha,
  chart,
  plan,
  png,
  digest,
  resolveCase,
  locals,
  excluded,
  scores,
  regions,
} from "./paper.js";
import { lock } from "../lock.js";
import { expectedDownload } from "./download.js";
import { verify } from "./ui.js";
export function write(file, data) {
  const tmp = file + "." + process.pid + ".tmp";
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2) + "\n", { mode: 0o600 });
  fs.renameSync(tmp, file);
}
export function initialize(root) {
  const bytes = chart(),
    input = {
      file: "raster-chart-512.png",
      sha256: sha(bytes),
      width: 512,
      height: 512,
      crop: "full",
    };
  const src = png(bytes);
  fs.mkdirSync(root, { recursive: true, mode: 0o700 });
  const manifest = path.join(root, "manifest.json");
  const planned = plan.map(resolveCase);
  if (fs.existsSync(manifest)) {
    const data = JSON.parse(fs.readFileSync(manifest));
    if (
      digest(data.input) !== digest(input) ||
      sha(fs.readFileSync(path.join(root, input.file))) !== input.sha256 ||
      data.planHash !== digest(planned)
    )
      throw Error("BLOCKED_INPUT_OR_PLAN");
    if (data.cases.length !== planned.length || data.schema !== 1)
      throw Error("BLOCKED_MANIFEST");
    let pending = false;
    for (const [j, row] of data.cases.entries()) {
      if (
        row.key !== digest([input.sha256, planned[j]]) ||
        digest(row.input) !== digest(input) ||
        digest(row.target) !== digest(planned[j])
      )
        throw Error("BLOCKED_MANIFEST");
      const rebuilt = locals(root, src, planned[j], true);
      if (rebuilt.length !== row.locals.length)
        throw Error("BLOCKED_LOCAL_COUNT");
      for (const [k, local] of rebuilt.entries()) {
        const saved = row.locals[k];
        if (
          saved.file !== local.file ||
          saved.sha256 !== local.sha256 ||
          saved.revision !== local.revision ||
          digest(saved.graph) !== local.graphSHA ||
          saved.graphSHA !== local.graphSHA
        )
          throw Error("BLOCKED_LOCAL_GRAPH");
      }
      row.locals = rebuilt;
      if (row.status === "COMPLETE") {
        if (pending || !row.finished || row.attempts.length !== 1)
          throw Error("BLOCKED_SEQUENCE");
        const { file, sha256, rgba } = row.output;
        if (
          !/^[a-f0-9]{64}$/.test(sha256) ||
          file !== row.target.id + "-" + sha256.slice(0, 12) + ".png"
        )
          throw Error("BLOCKED_FILENAME");
        const bytes = fs.readFileSync(path.join(root, file));
        if (sha(bytes) !== sha256 || sha(png(bytes).data) !== rgba)
          throw Error("BLOCKED_NATIVE_HASH");
        finalize(root, data, row, bytes);
      } else {
        if (
          row.output ||
          !["PENDING", "BLOCKED", "VERIFIED_UI", "EXPORT_REQUESTED"].includes(
            row.status,
          )
        )
          throw Error("BLOCKED_SEQUENCE");
        pending = true;
      }
    }
    return data;
  }
  fs.writeFileSync(path.join(root, input.file), bytes, { flag: "wx" });
  const cases = planned.map((target) => ({
    key: digest([input.sha256, target]),
    target,
    input,
    status: "PENDING",
    locals: locals(root, src, target),
    output: null,
    readback: null,
    attempts: [],
  }));
  return {
    schema: 1,
    created: new Date().toISOString(),
    input,
    planHash: digest(planned),
    crop: "New upload, unchanged",
    watermark: { excludedXYXY: excluded, status: "UNVERIFIED" },
    cases,
  };
}
export function save(root, data) {
  data.comparison = {
    engine: digest(lock.engine),
    measure: lock.measure,
    regions,
    modeEvidence:
      "UI textureMode 0, matches Echo s44774d1ca4ec field 2. White is Raster mapping, native label unconfirmed",
    nativeMaterial: "UNKNOWN",
    source: "https://effect.app/",
    plan: "Free",
  };
  data.updated = new Date().toISOString();
  write(path.join(root, "manifest.json"), data);
  const report = [];
  const escape = (v) =>
    String(v).replace(/[&<>"']/g, (c) => "&#" + c.charCodeAt(0) + ";");
  for (const row of data.cases) {
    const shots = row.locals.map((x) => [
      x.revision ? "Raster v" + x.revision : "Input",
      x.file,
      x.score,
    ]);
    if (row.output) shots.unshift(["Native", row.output.file]);
    const m = row.target.graph.layers[0]?.params;
    const label = m
      ? "Contrast " +
        m.Contrast +
        " · Brightness " +
        m.Brightness +
        " · Distortion " +
        m.Distortion
      : "Base";
    report.push(
      "<h2>" +
        row.target.id +
        " · " +
        label +
        "</h2><p>" +
        row.status +
        " · " +
        escape(row.reason || row.verdict || "BLOCKED_REFERENCE") +
        "</p><section>" +
        shots
          .map(
            ([tag, file, s]) =>
              "<figure>" +
              tag +
              (s ? " · MAE " + s.main.mae.toFixed(4) : "") +
              '<a href="' +
              file +
              '"><img src="' +
              file +
              '"></a></figure>',
          )
          .join("") +
        "</section>",
    );
  }
  fs.writeFileSync(
    path.join(root, "index.html"),
    '<!doctype html><html lang="vi"><meta charset="utf-8"><title>Raster QA · Paper White</title><style>body{background:#181818;color:#fff;font:15px system-ui;margin:30px}section{display:flex;gap:14px;overflow:auto}figure{margin:0;flex:1;min-width:275px}img{width:100%;display:block;margin:10px 0}h2{margin-top:32px;font-size:18px}a,p{color:#b4ea8b}</style><h1>Paper Scan White · 512 × 512</h1><a href="manifest.json">Manifest</a> · ROI [0,512) × [0,416). v1 lịch sử · v2 Echo · v3 thử nghiệm. Mỗi ảnh mở được ở kích thước gốc. MAE RGB chỉ so trong ROI. Seed, frame và texture native chưa xác minh.' +
      report.join("") +
      "</html>",
  );
}
export function finalize(root, data, row, bytes) {
  verify(row.readback, row.target);
  const attempt = row.attempts.at(-1);
  if (
    !attempt ||
    !expectedDownload(attempt.file) ||
    attempt.before.includes(attempt.file) ||
    attempt.state !== digest(row.readback) ||
    !attempt.started
  )
    throw Error("BLOCKED_ATTEMPT");
  const native = png(bytes),
    hash = sha(bytes);
  const rgba = sha(native.data);
  if (
    data.cases.some(
      (q) =>
        q !== row && (q.output?.sha256 === hash || q.output?.rgba === rgba),
    )
  )
    throw Error("BLOCKED_DUPLICATE");
  const src = png(fs.readFileSync(path.join(root, data.input.file)));
  const delta = scores(native, src, row.target.id).main;
  if (!row.target.mode) {
    if (delta.mae > 0.1 || delta.differentPixels > 1024)
      throw Error("BLOCKED_BASE_GEOMETRY");
    let x0 = 512,
      y0 = 512,
      x1 = 0,
      y1 = 0,
      support = 0;
    for (let y = 416; y < 512; y++)
      for (let x = 0; x < 512; x++) {
        const i = (y * 512 + x) * 4;
        if (Math.abs(native.data[i] - src.data[i]) > 1) {
          support++;
          x0 = Math.min(x0, x);
          y0 = Math.min(y0, y);
          x1 = Math.max(x1, x + 1);
          y1 = Math.max(y1, y + 1);
        }
      }
    if (
      y0 < 422 ||
      support < 100 ||
      x1 - x0 < 100 ||
      y1 - y0 < 5 ||
      x0 < 32 ||
      x1 > 480
    )
      throw Error("BLOCKED_WATERMARK");
    data.watermark = {
      excludedXYXY: excluded,
      baseDifferenceBounds: [x0, y0, x1, y1],
      status: "BASE_LOCALIZED",
    };
  } else {
    if (
      data.cases[0].status !== "COMPLETE" ||
      data.watermark.status !== "BASE_LOCALIZED"
    )
      throw Error("BLOCKED_BASE");
    if (delta.mae < 0.01) throw Error("BLOCKED_NO_EFFECT");
  }
  const file = row.target.id + "-" + hash.slice(0, 12) + ".png";
  for (const l of row.locals) {
    const local = fs.readFileSync(path.join(root, l.file));
    if (sha(local) !== l.sha256) throw Error("BLOCKED_LOCAL_HASH");
    l.score = scores(native, png(local), row.target.id);
  }
  const output = path.join(root, file);
  if (fs.existsSync(output)) {
    if (sha(fs.readFileSync(output)) !== hash)
      throw Error("BLOCKED_OUTPUT_COLLISION");
  } else fs.writeFileSync(output, bytes, { flag: "wx" });
  row.output = {
    file,
    sha256: hash,
    rgba,
    bytes: bytes.length,
    width: 512,
    height: 512,
    excludedXYXY: excluded,
  };
  row.status = "COMPLETE";
  row.reason = null;
  row.finished ??= new Date().toISOString();
  row.verdict = row.target.mode
    ? "APPEARANCE_ONLY"
    : delta.differentPixels
      ? "ROI_DIFFERENT"
      : "ROI_EXACT";
}
