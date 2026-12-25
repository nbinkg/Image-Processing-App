import fs from "node:fs";
import path from "node:path";
import { encode } from "fast-png";
import { png, sha, digest } from "./paper.js";
import { initialize, write } from "./store.js";
import { expectedDownload } from "./download.js";
import { verify } from "./ui.js";

// Sample the existing analytic chart at half size. All original straight
// boundaries are even, including the 2px line at pitch 16.
export function halfChart(bytes) {
  const src = png(bytes),
    data = new Uint8ClampedArray(256 * 256 * 4);
  for (let y = 0; y < 256; y++)
    for (let x = 0; x < 256; x++) {
      const i = (2 * y * 512 + 2 * x) * 4;
      data.set(src.data.subarray(i, i + 4), (y * 256 + x) * 4);
    }
  return Buffer.from(encode({ width: 256, height: 256, data }));
}

export function assertReceipt(row, bytes, check = verify) {
  const a = row.attempts[0],
    r = a?.receipt,
    start = Date.parse(a?.started);
  if (
    row.attempts.length !== 1 ||
    !r ||
    !Number.isFinite(start) ||
    r.created < start ||
    r.modified < start ||
    !Number.isFinite(r.created) ||
    !Number.isFinite(r.modified) ||
    !r.inode ||
    r.bytes !== bytes.length ||
    !expectedDownload(a.file) ||
    a.before.includes(a.file) ||
    a.stem !== row.input.file.slice(0, -4) ||
    !a.file.startsWith(a.stem + "-effectapp") ||
    sha(bytes) !== a.fileSHA
  )
    throw Error("BLOCKED_RECEIPT");
  check(row.readback, row.target);
  if (
    a.state !== row.expectedState ||
    a.afterState !== a.state ||
    digest(row.readback) !== a.state
  )
    throw Error("BLOCKED_STATE");
}
export function accept(row, bytes, prior, check) {
  assertReceipt(row, bytes, check);
  const { width, height, excludedXYXY } = row.size;
  const im = png(bytes, width, height, row.size.allowAlpha === true),
    hash = sha(bytes),
    rgba = sha(im.data);
  const a = row.attempts[0];
  let repeat;
  for (const prev of prior) {
    const old = prev.attempts[0];
    if (
      old.file === a.file ||
      (old.receipt &&
        old.receipt.device === a.receipt.device &&
        old.receipt.inode === a.receipt.inode)
    )
      throw Error("BLOCKED_REUSED_FILE");
    const samePNG = prev.output.sha256 === hash,
      sameRGBA = prev.output.rgba === rgba;
    if (row.repeatOf === prev.key) {
      if (
        !a.before.includes(old.file) ||
        Date.parse(a.started) <= Date.parse(old.started) ||
        digest(prev.target) !== digest(row.target) ||
        prev.input.sha256 !== row.input.sha256 ||
        digest(prev.readback) !== a.state ||
        prev.output.width !== width ||
        prev.output.height !== height
      )
        throw Error("BLOCKED_REPEAT_STATE");
      repeat = { key: prev.key, samePNG, sameRGBA };
    } else if (samePNG || sameRGBA) throw Error("BLOCKED_DUPLICATE");
  }
  if (row.repeatOf && !repeat) throw Error("BLOCKED_REPEAT_PARENT");
  return {
    file: row.id + "-" + hash.slice(0, 12) + ".png",
    width,
    height,
    excludedXYXY,
    sha256: hash,
    rgba,
    bytes: bytes.length,
    ...(repeat ? { repeat } : {}),
  };
}
export const saveSeries = (root, d) =>
  write(path.join(root, "manifest.json"), d);

export function series(parent, root, kind) {
  if (!fs.existsSync(path.join(parent, "manifest.json")))
    throw Error("BLOCKED_PARENT");
  const previous = initialize(parent);
  const ids = ["repeat", "portrait", "half"];
  if (
    !ids.includes(kind) ||
    previous.cases.length !== 6 ||
    !previous.cases.every((r) => r.status === "COMPLETE")
  )
    throw Error("BLOCKED_PARENT");
  const repeat = kind === "repeat",
    portrait = kind === "portrait";
  let bytes = fs.readFileSync(path.join(parent, previous.input.file));
  if (portrait) {
    const source = JSON.parse(fs.readFileSync("qa/v101/white107/after.json"))
      .files[0];
    bytes = fs.readFileSync(path.join(".private/reference", source.name));
    if (sha(bytes) !== source.sha) throw Error("BLOCKED_HOLDOUT");
  } else if (!repeat) bytes = halfChart(bytes);
  const [w, h, width, height, cut, stem] = portrait
    ? [736, 920, 576, 720, 572, "holdout"]
    : repeat
      ? [512, 512, 512, 512, 416, "chart-512"]
      : [256, 256, 256, 256, 208, "chart-256"];
  png(bytes, w, h);
  const size = { width, height, excludedXYXY: [0, cut, width, height] },
    input = {
      file: "raster-" + stem + ".png",
      sha256: sha(bytes),
      width: w,
      height: h,
      crop: "full",
    };
  const prior = previous.cases;
  const on = structuredClone(prior[3].target.graph);
  if (on.layers[0].params.Distortion !== 1) throw Error("BLOCKED_PAIR");
  on.layers[0].params.Distortion = 0;
  if (
    prior[5].pairedWith !== prior[3].key ||
    digest(on) !== digest(prior[5].target.graph)
  )
    throw Error("BLOCKED_PAIR");
  const cases = (repeat ? [prior[3]] : [prior[5], prior[3]]).map((r, i) => {
    const id = kind + "-D" + (repeat ? 1 : i);
    return {
      id,
      input,
      size,
      key: digest([id, input, size, r.key]),
      target: r.target,
      expectedState: digest(r.readback),
      ...(repeat ? { repeatOf: r.key } : {}),
      attempts: [],
      status: "PENDING",
    };
  });
  return openSeries(root, {
    kind,
    input,
    bytes,
    cases,
    prior,
    chrome: previous.chrome,
    source: previous.source,
  });
}
export function openSeries(
  root,
  { kind, input, bytes, cases, prior = [], chrome, source, check },
) {
  const plan = digest(cases);
  const manifest = path.join(root, "manifest.json"),
    src = path.join(root, input.file);
  const data = fs.existsSync(manifest)
    ? JSON.parse(fs.readFileSync(manifest))
    : {
        schema: 3,
        kind,
        input,
        chrome,
        source,
        plan,
        cases: structuredClone(cases),
      };
  if (!fs.existsSync(manifest)) {
    fs.mkdirSync(root, { mode: 0o700 });
    fs.writeFileSync(src, bytes, { flag: "wx" });
    saveSeries(root, data);
  }
  if (
    sha(fs.readFileSync(src)) !== input.sha256 ||
    digest(data.input) !== digest(input) ||
    data.plan !== plan ||
    data.cases.length !== cases.length ||
    data.kind !== kind ||
    (chrome && data.chrome !== chrome) ||
    (data.source !== source && digest(data.source) !== digest(source))
  )
    throw Error("BLOCKED_PLAN");
  const completed = [...prior];
  const finish = (dir, d, row, bytes) => {
    const output = accept(row, bytes, completed, check),
      file = path.join(dir, output.file);
    if (row.status === "COMPLETE") {
      if (digest(row.output) !== digest(output))
        throw Error("BLOCKED_NATIVE_HASH");
    } else {
      fs.writeFileSync(file, bytes, { flag: "wx" });
      row.finished = new Date().toISOString();
      row.output = output;
      row.status = "COMPLETE";
    }
    completed.push(row);
  };
  let pending = false;
  for (const [i, row] of data.cases.entries()) {
    const { status, attempts, ...expected } = cases[i];
    if (
      Object.keys(expected).some((k) => digest(row[k]) !== digest(expected[k]))
    )
      throw Error("BLOCKED_SERIES");
    if (row.status === "COMPLETE") {
      if (
        pending ||
        row.output.file !==
          row.id + "-" + row.output.sha256.slice(0, 12) + ".png" ||
        !/^([a-f0-9]{64})$/.test(row.output.sha256)
      )
        throw Error("BLOCKED_SEQUENCE");
      finish(
        root,
        data,
        row,
        fs.readFileSync(path.join(root, row.output.file)),
      );
    } else pending = true;
  }
  return { data, finish };
}
