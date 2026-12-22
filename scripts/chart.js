import fs from "node:fs";
import { decode, encode } from "fast-png";
import { createHash } from "node:crypto";
import { render } from "../app/src/render.js";
import { recipes } from "../app/src/recipes.js";
import { graph } from "../app/src/graph.js";
import { compare } from "./measure.js";
const dir = "effect-still-codex-handoff-v2-qa/",
  manifest = JSON.parse(fs.readFileSync(dir + "reference-manifest.json"));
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
    ? fs.readFileSync(".private/export-" + r.number + ".png")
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
  report[id] = {
    ...row,
    path: downloaded ? "Chrome PNG download" : "engine PNG",
    source: rec.input_sha256,
    reference: rec.sha256,
  };
  console.log(id, row.native, row.local);
}
fs.writeFileSync(
  "qa/v2/" +
    (process.argv.includes("--downloads") ? "downloads" : "chart") +
    ".json",
  JSON.stringify(report, null, 2),
);
