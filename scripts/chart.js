import fs from "node:fs";
import { decode, encode } from "fast-png";
import { createHash } from "node:crypto";
import { render } from "../app/src/render.js";
import { recipes } from "../app/src/recipes.js";
import { graph } from "../app/src/graph.js";
import { compare } from "./measure.js";
const dir = "effect-still-codex-handoff-v2-qa/",
  manifest =
    fs.existsSync(dir + "reference-manifest.json") &&
    JSON.parse(fs.readFileSync(dir + "reference-manifest.json"));
if (!manifest) {
  console.log("BLOCKED_REFERENCE: missing private manifest");
  process.exit(0);
}
const read = (file, hash) => {
  let b = fs.readFileSync(dir + file);
  if (createHash("sha256").update(b).digest("hex") !== hash) throw Error(file);
  return decode(b);
};
fs.mkdirSync(".private", { recursive: true });
let report = {};
for (let [file, rec] of Object.entries(manifest.records)) {
  const id = new URL(rec.preset_url).searchParams.get("preset"),
    r = recipes.find((r) => r.ref === "preset:" + id.replaceAll("-", " "));
  if (!r) throw Error("Unknown preset " + id);
  let src = read(rec.corresponding_input, rec.input_sha256),
    native = read(file, rec.sha256);
  let downloaded = process.argv.includes("--downloads");
  let bytes = downloaded
    ? fs.readFileSync(
        ".private/" +
          r.number +
          "-" +
          rec.input_sha256 +
          "-" +
          src.width +
          "x" +
          src.height +
          "-" +
          createHash("sha256")
            .update(JSON.stringify(graph([r.node])))
            .digest("hex") +
          "-1.png",
      )
    : encode(render(src, graph([r.node])));
  if (!downloaded) fs.writeFileSync(".private/" + r.number + ".png", bytes);
  let row = compare(
    native,
    decode(bytes),
    r.ref,
    rec.watermark.comparison_exclusion_roi_xyxy_pixels_half_open,
    rec.input_sha256 ===
      manifest.documentation["inputs/effect-calibration-v1.png"].sha256,
  );
  let state = createHash("sha256")
    .update(JSON.stringify(graph([r.node])))
    .digest("hex");
  let key = [
    r.ref,
    rec.input_sha256,
    state,
    rec.repeat ?? rec.sha256,
    src.width + "x" + src.height,
  ].join("|");
  if (report[key]) throw Error("Duplicate case " + key);
  report[key] = {
    state,
    referenceState: "UNKNOWN",
    verdict: "APPEARANCE_ONLY",
    ...row,
    path: downloaded ? "Chrome PNG download" : "engine PNG",
    source: rec.input_sha256,
    reference: rec.sha256,
  };
  console.log(id, row.native, row.local);
}
fs.writeFileSync(
  "qa/v3/" +
    (process.argv.includes("--downloads") ? "downloads" : "chart") +
    ".json",
  JSON.stringify(report, null, 2),
);
