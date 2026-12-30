import { mixFiles, mixFile } from "../app/src/mixStock.js";
import { createHash } from "node:crypto";
import fs from "node:fs";
import { catalog as recipes } from "../app/src/recipes.js";
import { specs } from "../app/src/spec.js";
export const sha = (v) => createHash("sha256").update(v).digest("hex");
export const lock = {
  engine: Object.fromEntries(
    [
      "film",
      "jpeg",
      "core",
      "tone",
      "spatial",
      "paperStock",
      "loadStock",
      "risoStock",
      "draw",
      "dither",
      "blur",
      "spec",
      "graph",
      "render",
      "recipes",
      "mixStock",
      "loadMix",
      "io",
      "worker",
      "proxy",
      "accelerate",
      "gpu",
      "pilot",
      "scanPass",
      "migration",
    ].map((k) => {
      const source = fs.readFileSync("app/src/" + k + ".js");
      return [
        k,
        sha(
          k === "mixStock"
            ? Buffer.concat([
                source,
                ...Object.keys(mixFiles).map((hash) => {
                  const bytes = fs.readFileSync("app/src/mix/" + mixFile(hash));
                  if (sha(bytes) !== hash)
                    throw Error("Stock texture SHA mismatch " + hash);
                  return bytes;
                }),
              ])
            : k === "risoStock"
              ? Buffer.concat([
                  source,
                  fs.readFileSync("app/src/paper/riso-pattern.webp"),
                ])
              : k === "paperStock"
                ? Buffer.concat([
                    source,
                    ...["black", "white"].map((name) =>
                      fs.readFileSync(
                        "app/src/paper/" + name + "-paper-texture.jpg",
                      ),
                    ),
                  ])
                : source,
        ),
      ];
    }),
  ),
  rust: Object.fromEntries(
    [
      "Cargo.lock",
      "Cargo.toml",
      "rust-toolchain.toml",
      "scripts/wasm.js",
      ...fs
        .readdirSync("rust", { recursive: true })
        .filter((x) => /\.(rs|glsl|toml)$/.test(x))
        .sort()
        .map((x) => "rust/" + x),
    ].map((f) => [f, sha(fs.readFileSync(f))]),
  ),
  observedKnots: sha(fs.readFileSync("app/src/observed-knots.json")),
  originals: sha(fs.readFileSync("app/src/originals.json")),
  recipes: sha(JSON.stringify(recipes)),
  controls: sha(JSON.stringify(specs)),
  measure: sha(fs.readFileSync("scripts/measure.js")),
  comparator: sha(fs.readFileSync("scripts/chart.js")),
  checks: {
    rgbaMismatch: 0,
    widthMismatch: 0,
    heightMismatch: 0,
    restorationMismatch: 0,
    reference: "BLOCKED_REFERENCE",
    holdout:
      "KITE 320x480. No retuning. Record changed pixels and decoded hashes without parity assertions. Empty response must be reviewed. Frame drop must be identical.",
  },
};
if (process.argv.includes("--freeze"))
  fs.writeFileSync(
    "qa/v101/lock.json",
    JSON.stringify({ ...lock, frozenAt: new Date().toISOString() }, null, 2),
    { flag: "wx" },
  );
