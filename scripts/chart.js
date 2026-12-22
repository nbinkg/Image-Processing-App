import { createCanvas } from "@napi-rs/canvas";
globalThis.OffscreenCanvas = createCanvas;
import fs from "node:fs";
import { decode, encode } from "fast-png";
import { render } from "../app/src/render.js";
import { recipes } from "../app/src/recipes.js";
import { specs } from "../app/src/spec.js";
import { graph, layer } from "../app/src/graph.js";
import { compare } from "./measure.js";
import { artifact, run, report, identity, hash } from "./case.js";
const dir =
    process.env.RASTER_REFERENCE_DIR || "effect-still-codex-handoff-v2-qa",
  path = dir + "/reference-manifest.json";
const downloaded = process.argv.includes("--downloads"),
  target = downloaded ? "downloads.json" : "chart.json";
const result = { run, status: "BLOCKED_REFERENCE", cases: {}, missing: [] };
report(target, result);
if (!fs.existsSync(path)) {
  console.log("BLOCKED_REFERENCE: missing private manifest", run);
  process.exit(0);
}
const manifest = JSON.parse(fs.readFileSync(path));
function read(file, sha) {
  const b = fs.readFileSync(dir + "/" + file);
  if (hash(b) !== sha) throw Error("Unexpected SHA " + file);
  const png = decode(b);
  if (png.depth !== 8 || ![3, 4].includes(png.channels))
    throw Error("Expected RGB8/RGBA8");
  if (png.channels === 3) {
    let data = new Uint8Array(png.width * png.height * 4).fill(255);
    for (let j = 0; j < data.length; j++)
      if (j % 4 < 3) data[j] = png.data[(j >> 2) * 3 + (j % 4)];
    return { ...png, data, channels: 4 };
  }
  return png;
}
for (const [file, rec] of Object.entries(manifest.records)) {
  const ref =
    rec.id ??
    "preset:" +
      new URL(rec.preset_url).searchParams.get("preset").replaceAll("-", " ");
  const item = [...recipes, ...specs].find((r) => r.ref === ref);
  if (!item) {
    result.missing.push({ file, ref, reason: "UNKNOWN ID" });
    continue;
  }
  const src = read(rec.corresponding_input, rec.input_sha256),
    native = read(file, rec.sha256);
  const g = graph([item.node ?? layer(item.id)]),
    meta = identity(ref, rec.input_sha256, g, src.width, src.height, {
      frame: rec.frame ?? rec.playhead ?? "UNKNOWN",
      repeat: rec.repeat ?? 1,
    });
  const key = meta.key + "|" + rec.sha256;
  if (result.cases[key]) throw Error("Duplicate " + key);
  const png = artifact(meta, "download");
  if (downloaded && !fs.existsSync(png)) {
    result.missing.push({ key, reason: "No current download" });
    continue;
  }
  const local = downloaded ? decode(fs.readFileSync(png)) : render(src, g),
    diff = new Uint8Array(src.width * src.height * 4);
  const roi = rec.watermark?.comparison_exclusion_roi_xyxy_pixels_half_open;
  if (!roi && rec.watermark !== false) {
    result.missing.push({ key, reason: "Missing explicit watermark ROI" });
    continue;
  }
  // Explicit evidence binding is required. Matching pixels alone never proves state.
  const proof = rec.state;
  const verifiedState =
    rec.referenceState === "VERIFIED" &&
    !!proof &&
    proof.run === meta.run &&
    proof.id === ref &&
    proof.input === meta.input &&
    proof.graph === meta.graph &&
    proof.size === meta.size &&
    JSON.stringify(proof.crop) === JSON.stringify(meta.crop) &&
    proof.seed === meta.seed &&
    proof.frame === meta.frame &&
    meta.frame !== "UNKNOWN" &&
    proof.repeat === meta.repeat &&
    proof.rendererLock === meta.rendererLock;
  const score = compare(
    native,
    local,
    ref,
    roi ?? [0, 0, 0, 0],
    rec.input_sha256 ===
      manifest.documentation?.["inputs/effect-calibration-v1.png"]?.sha256,
    { diff, verifiedState },
  );
  artifact(
    meta,
    (downloaded ? "ui" : "engine") + "-diff-" + rec.sha256,
    encode({ width: src.width, height: src.height, data: diff }),
  );
  result.cases[key] = {
    ...meta,
    ...score,
    reference: rec.sha256,
    recordHash: hash(JSON.stringify(rec)),
    referenceState: verifiedState ? "VERIFIED" : "UNKNOWN",
    synthetic: manifest.synthetic === true,
    path: downloaded ? "Chrome PNG download" : "engine PNG",
  };
  console.log(ref, score.verdict, score.pixels);
}
const statuses = [
  ...new Set(Object.values(result.cases).map((c) => c.verdict)),
];
if (statuses.length)
  result.status = statuses.length === 1 ? statuses[0] : "MIXED";
report(target, result);
