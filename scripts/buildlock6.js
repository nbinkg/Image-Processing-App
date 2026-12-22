import { execFileSync } from "node:child_process";
import fs from "node:fs";
import { sha, lock } from "./lock.js";
import { report, rendererLock } from "./case.js";
const manifest =
  (process.env.RASTER_REFERENCE_DIR || "effect-still-codex-handoff-v2-qa") +
  "/reference-manifest.json";
const paths = [
  "Raster.html",
  "app/index.html",
  "package.json",
  "package-lock.json",
  ".github/workflows/still.yml",
  ...["app/src", "scripts", "tests"].flatMap((dir) =>
    fs
      .readdirSync(dir)
      .filter((f) => /\.(css|js|json)$/.test(f))
      .map((f) => dir + "/" + f),
  ),
].sort();
const files = Object.fromEntries(
  paths.map((path) => [path, sha(fs.readFileSync(path))]),
);
let baseline = null;
try {
  baseline = execFileSync("git", ["rev-parse", "HEAD"], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "ignore"],
  }).trim();
} catch {}
report("build.json", {
  baseline,
  tree: "working files, see hashes",
  rendererLock,
  engine: lock.engine,
  bundle: files["Raster.html"],
  manifest: fs.existsSync(manifest) ? sha(fs.readFileSync(manifest)) : null,
  inputsHash: sha(JSON.stringify(files)),
  files,
});
