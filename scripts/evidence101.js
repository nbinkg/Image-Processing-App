import { execFileSync } from "node:child_process";
import fs from "node:fs";
import { hash, rendererLock } from "./case.js";
import { lock } from "./lock.js";
export const root = "qa/v101/";
export const read = (f) => JSON.parse(fs.readFileSync(f));
export function atomic(file, value) {
  const temp = file + "." + process.pid + ".tmp";
  fs.writeFileSync(temp, JSON.stringify(value));
  fs.renameSync(temp, file);
}
export function binding() {
  const digest = (f) =>
    fs.existsSync(f) ? hash(fs.readFileSync(f)) : "MISSING";
  const inputs = Object.fromEntries(
    [
      "Raster.html",
      "app/src/main.js",
      "app/src/recipe-settings.json",
      "app/src/originals.json",
      "samples/prism8.png",
      "qa/v8/prism-manifest.json",
      "qa/v10/live.json",
      "qa/v101/live.json",
      "samples/hold101.png",
      "qa/v101/panels.json",
      "app/src/bridgland.json",
      "samples/lab101.png",
      "qa/v101/preview.json",
      "qa/v101/calibration.json",
      "qa/v101/isolated.json",
      "qa/v101/mapping.json",
      "qa/v101/lock.json",
    ].map((k) => [k, digest(k)]),
  );
  return {
    revision: execFileSync("git", ["rev-parse", "HEAD"], {
      encoding: "utf8",
    }).trim(),
    rendererLock,
    build: inputs["Raster.html"],
    inputs,
    contract: hash(JSON.stringify(lock)),
  };
}
export function requireFresh(record) {
  if (
    record.status === "BLOCKED_REFERENCE" ||
    JSON.stringify(record.binding) !== JSON.stringify(binding())
  )
    throw Error(
      "Missing or stale evidence. Rebuild and rerun the reference and catalog checks.",
    );
}
