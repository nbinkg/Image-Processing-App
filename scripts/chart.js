import { createCanvas } from "@napi-rs/canvas";
globalThis.OffscreenCanvas = createCanvas;
import fs from "node:fs";
import { decode, encode } from "fast-png";
import "./capture/preload.js";
import { render } from "../app/src/render.js";
import { recipes } from "../app/src/recipes.js";
import { specs } from "../app/src/spec.js";
import { graph, layer, validate } from "../app/src/graph.js";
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
  const g = rec.graph
    ? validate(rec.graph)
    : graph([item.node ?? layer(item.id)]);
  if (rec.graph && hash(JSON.stringify(g)) !== rec.graphHash)
    throw Error("Local graph hash mismatch " + ref);
  const width = Math.min(
      src.width - Math.min(src.width - 1, Math.round(src.width * g.crop[0])),
      Math.max(1, Math.round(src.width * g.crop[2])),
    ),
    height = Math.min(
      src.height - Math.min(src.height - 1, Math.round(src.height * g.crop[1])),
      Math.max(1, Math.round(src.height * g.crop[3])),
    ),
    meta = identity(ref, rec.input_sha256, g, width, height, {
      assets: rec.assets,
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
  const local = downloaded
      ? decode(fs.readFileSync(png))
      : render(
          src,
          g,
          null,
          Object.fromEntries(
            Object.entries(rec.assets || {}).map(([key, a]) => [
              key,
              read(a.file, a.sha256),
            ]),
          ),
        ),
    diff = new Uint8Array(width * height * 4);
  const roi = rec.watermark?.comparison_exclusion_roi_xyxy_pixels_half_open;
  if (!roi && rec.watermark !== false) {
    result.missing.push({ key, reason: "Missing explicit watermark ROI" });
    continue;
  }
  // Explicit evidence binding is required. Matching pixels alone never proves state.
  const proof = rec.state;
  const evidence = rec.nativeState;
  if (rec.graph && proof && proof.graph !== meta.graph)
    throw Error("State binding mismatch " + ref);
  if (
    evidence &&
    (rec.nativeHash !== hash(JSON.stringify(evidence)) ||
      evidence.graphHash !== meta.graph ||
      evidence.input !== meta.input ||
      evidence.output !== rec.sha256 ||
      evidence.id !== ref ||
      evidence.size !== meta.size ||
      evidence.frame !== meta.frame ||
      evidence.repeat !== meta.repeat ||
      JSON.stringify(evidence.crop) !== JSON.stringify(meta.crop))
  )
    throw Error("Native snapshot mismatch " + ref);
  const seen = new Set();
  function unique(uid) {
    if (typeof uid !== "string" || !uid.trim() || seen.has(uid)) return false;
    seen.add(uid);
    return true;
  }
  const known = (value) =>
    typeof value === "object"
      ? value !== null && Object.values(value).every(known)
      : value != null &&
        value !== "" &&
        !["UNKNOWN", "BLOCKED", "UNSUPPORTED"].includes(value);
  function completeList(layers, local) {
    return (
      Array.isArray(layers) &&
      layers.length === local.length &&
      layers.every((l, i) => {
        const bound = local[i];
        if (
          !unique(l.uid) ||
          l.enabled !== bound.enabled ||
          l.archived !== !!bound.archived ||
          l.blend !== bound.blend ||
          l.opacity !== bound.opacity ||
          !Array.isArray(l.masks) ||
          l.masks.length !== bound.masks.length ||
          !l.masks.every((m, j) => {
            const mask = bound.masks[j];
            return (
              unique(m.uid) &&
              m.owner === l.uid &&
              m.type === mask.type &&
              m.enabled === mask.enabled &&
              m.operation === mask.operation &&
              m.invert === mask.invert &&
              m.feather === mask.feather &&
              m.params &&
              Object.keys(m.params).length &&
              known(m.params)
            );
          })
        )
          return false;
        if (bound.layers) return completeList(l.layers, bound.layers);
        return (
          l.operator === specs[bound.id].ref &&
          known(l.assetRole) &&
          l.params &&
          Object.keys(l.params).length &&
          known(l.params) &&
          Array.isArray(l.panelFields) &&
          l.panelFields.length === Object.keys(l.params).length &&
          new Set(l.panelFields).size === l.panelFields.length &&
          l.panelFields.every((k) => Object.hasOwn(l.params, k))
        );
      })
    );
  }
  const verifiedState =
    (manifest.synthetic === true ||
      !!(
        rec.graph &&
        evidence?.layers?.length &&
        completeList(evidence.layers, g.layers) &&
        evidence.origin === "official-ui" &&
        known(evidence.captureId) &&
        known(evidence.profile) &&
        known(evidence.alpha) &&
        evidence.profile === rec.profile &&
        evidence.alpha === rec.alpha &&
        evidence.seed === meta.seed &&
        evidence.assetDigest === meta.assetDigest &&
        proof?.assetDigest === meta.assetDigest &&
        evidence.seed != null &&
        evidence.seed !== "UNKNOWN"
      )) &&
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
    encode({ width, height, data: diff }),
  );
  result.cases[key] = {
    ...meta,
    ...score,
    localHash: hash(local.data),
    nativeSnapshotHash: rec.nativeHash,
    measurement: downloaded ? "BROWSER_DOWNLOAD" : "NODE_ONLY",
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
