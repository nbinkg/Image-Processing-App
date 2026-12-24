import fs from "node:fs";
import path from "node:path";
import {
  sha,
  chart,
  plan,
  png,
  digest,
  resolveCase,
  excluded,
  scores,
} from "./paper.js";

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

  fs.mkdirSync(root, { recursive: true, mode: 0o700 });
  const manifest = path.join(root, "manifest.json");

  if (fs.existsSync(manifest)) {
    const data = JSON.parse(fs.readFileSync(manifest));
    const planned = data.cases.map((row) => row.target);
    if (
      digest(data.input) !== digest(input) ||
      sha(fs.readFileSync(path.join(root, input.file))) !== input.sha256 ||
      data.planHash !== digest(planned)
    )
      throw Error("BLOCKED_INPUT_OR_PLAN");
    if (![1, 2].includes(data.schema) || ![4, 6].includes(planned.length))
      throw Error("BLOCKED_MANIFEST");
    // Never resolve a saved capture against today's factory defaults.
    if (data.schema === 1) {
      data.schema = 2;
      delete data.comparison;
      for (const row of data.cases) delete row.locals;
    }
    let pending = false;
    for (const [j, row] of data.cases.entries()) {
      if (
        row.key !== digest([input.sha256, planned[j]]) ||
        digest(row.input) !== digest(input) ||
        !/^[a-zA-Z0-9_-]+$/.test(row.target.id) ||
        Boolean(row.target.mode) !== Boolean(j) ||
        digest(row.target.graph.crop) !== digest([0, 0, 1, 1])
      )
        throw Error("BLOCKED_MANIFEST");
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
  const cases = plan.map(resolveCase).map((target) => ({
    key: digest([input.sha256, target]),
    target,
    input,
    status: "PENDING",
    output: null,
    readback: null,
    attempts: [],
  }));
  return {
    schema: 2,
    created: new Date().toISOString(),
    input,
    planHash: digest(cases.map((r) => r.target)),
    crop: "New upload, unchanged",
    watermark: { excludedXYXY: excluded, status: "UNVERIFIED" },
    cases,
  };
}
export function save(root, data) {
  data.source = {
    origin: "https://effect.app/",
    tier: "Free",
    nativeMaterial: "UNKNOWN",
    modeEvidence:
      "UI textureMode 0, Echo s44774d1ca4ec field 2. White is Raster mapping, native label unconfirmed",
  };
  data.updated = new Date().toISOString();
  write(path.join(root, "manifest.json"), data);
}
export function reportHTML(root, data) {
  const report = [];
  const escape = (v) =>
    String(v).replace(/[&<>"']/g, (c) => "&#" + c.charCodeAt(0) + ";");
  for (const pair of data.distortion) {
    const headers = [
      "Nguồn",
      "Ramp",
      "Bậc xám",
      "Màu",
      "Cạnh",
      "Cạnh dọc giữ nguyên",
      "RMS dọc",
      "Cạnh ngang giữ nguyên",
      "RMS ngang",
    ];
    report.push(
      "<h2>" +
        pair.on +
        " · Distortion 1 so với 0</h2><p>MAE RGB giữa hai mức của cùng một nguồn. Hai cặp cột cuối đo kênh G sát cạnh ô caro, RMS chia cho 255 × Amount.</p><table><tr>" +
        headers.map((x) => "<th>" + x + "</th>").join("") +
        "</tr>" +
        pair.rows
          .map(
            ({ revision, mae, profile }) =>
              "<tr><td>" +
              (revision === "native" ? "Native" : "v" + revision) +
              "</td>" +
              [
                mae.gray,
                mae.steps,
                mae.patches,
                mae.edges,
                profile.vertical.unchanged,
                profile.vertical.rms,
                profile.horizontal.unchanged,
                profile.horizontal.rms,
              ]
                .map((v) => "<td>" + v.toFixed(4) + "</td>")
                .join("") +
              "</tr>",
          )
          .join("") +
        "</table>",
    );
  }
  for (const row of data.cases) {
    const shots = row.locals.map((x) => [
      x.revision ? "Raster v" + x.revision : "Input",
      x.file,
      x.score,
    ]);
    if (row.output) shots.unshift(["Native", "../../" + row.output.file]);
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
    '<!doctype html><html lang="vi"><meta charset="utf-8"><title>Raster QA · Paper White</title><style>th,td{padding:7px;text-align:right;border-bottom:1px solid #444}body{background:#181818;color:#fff;font:15px system-ui;margin:30px}section{display:flex;gap:14px;overflow:auto}figure{margin:0;flex:1;min-width:275px}img{width:100%;display:block;margin:10px 0}h2{margin-top:32px;font-size:18px}a,p{color:#b4ea8b}</style><h1>Paper Scan White · 512 × 512</h1><a href="manifest.json">Manifest</a> · ROI [0,512) × [0,416). v1 lịch sử · v2 Echo · v3/v4 thử nghiệm. Mỗi ảnh mở được ở kích thước gốc. MAE RGB chỉ so trong ROI. Seed, frame và texture native chưa xác minh.' +
      report.join("") +
      "</html>",
  );
}
export function finalize(root, data, row, bytes) {
  verify(row.readback, row.target);
  if (row.pairedWith) {
    const parent = data.cases.find(
      (r) => r.key === row.pairedWith && r.status === "COMPLETE",
    );
    if (!parent) throw Error("BLOCKED_PAIR");
    const before = structuredClone(parent.readback);
    for (const [i, input] of before.controls[7].inputs.entries())
      input.value = row.readback.controls[7].inputs[i].value;
    if (digest(before) !== digest(row.readback))
      throw Error("BLOCKED_PAIR_STATE");
  }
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
    (attempt.fileSHA && attempt.fileSHA !== hash) ||
    (attempt.afterState && attempt.afterState !== attempt.state)
  )
    throw Error("BLOCKED_RECEIPT");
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
    // A sweep can legitimately approach identity. Require the independent
    // paired capture and evidence of a new download, not a minimum signal.
    if (delta.mae < 0.01) {
      const parent = data.cases.find(
        (r) => r.key === row.pairedWith && r.status === "COMPLETE",
      );
      if (
        !parent ||
        attempt.fileSHA !== hash ||
        attempt.afterState !== attempt.state
      )
        throw Error("BLOCKED_NO_EFFECT");
      row.signal = {
        status: "NEAR_IDENTITY",
        mae: delta.mae,
        differentPixels: delta.differentPixels,
      };
    }
  }
  const file = row.target.id + "-" + hash.slice(0, 12) + ".png";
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

// New capture set, retaining exact native evidence, never rewriting its parent.
export function extend(root, destination) {
  if (!fs.existsSync(path.join(root, "manifest.json")))
    throw Error("BLOCKED_NO_MANIFEST");
  const data = initialize(root);
  if (
    data.cases.length !== 4 ||
    data.cases.some((r) => r.status !== "COMPLETE")
  )
    throw Error("BLOCKED_PARENT");
  const pairs = [1, 3].map((i) => {
    const parent = data.cases[i],
      target = structuredClone(parent.target);
    if (
      parent.target.id !== plan[i].id ||
      target.graph.layers[0].params.Distortion !== 1
    )
      throw Error("BLOCKED_PAIR");
    target.graph.layers[0].params.Distortion = 0;
    target.id += "-d0";
    return {
      key: digest([data.input.sha256, target]),
      target,
      pairedWith: parent.key,
      input: data.input,
      status: "PENDING",
      output: null,
      readback: null,
      attempts: [],
    };
  });
  fs.mkdirSync(destination, { mode: 0o700 });
  for (const file of [data.input.file, ...data.cases.map((r) => r.output.file)])
    fs.copyFileSync(
      path.join(root, file),
      path.join(destination, file),
      fs.constants.COPYFILE_EXCL,
    );
  data.cases.push(...pairs);
  data.parent = {
    id: path.basename(root),
    sha256: sha(fs.readFileSync(path.join(root, "manifest.json"))),
  };
  data.planHash = digest(data.cases.map((r) => r.target));
  data.created = new Date().toISOString();
  save(destination, data);
}
