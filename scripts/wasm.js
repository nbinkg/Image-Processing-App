import fs from "node:fs";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import assert from "node:assert/strict";
import os from "node:os";
import path from "node:path";
const cli = "0.2.100",
  dir = "app/src/generated",
  target = "wasm32-unknown-unknown";
const cmd = (name, args) =>
  execFileSync(name, args, { encoding: "utf8" }).trim();
assert.equal(cmd("wasm-bindgen", ["--version"]), "wasm-bindgen " + cli);
assert.match(cmd("rustc", ["--version"]), /^rustc 1\.88\.0 /);
// Keep absolute build and registry paths out of panic strings in shipped bytes.
const cargoHome = path.resolve(
  process.env.CARGO_HOME || path.join(os.homedir(), ".cargo"),
);
process.env.CARGO_ENCODED_RUSTFLAGS = [
  "--remap-path-prefix=" + process.cwd() + "=/raster",
  "--remap-path-prefix=" + cargoHome + "=/cargo",
].join("\x1f");
cmd("cargo", [
  "build",
  "-p",
  "raster-web",
  "--release",
  "--locked",
  "--target",
  target,
]);
const wasm = path.join(
  process.env.CARGO_TARGET_DIR ?? "target",
  target,
  "release/raster_web.wasm",
);
cmd("wasm-bindgen", [
  "--target",
  "web",
  "--no-typescript",
  "--omit-default-module-path",
  "--out-dir",
  dir,
  wasm,
]);
const read = (name) => fs.readFileSync(dir + "/raster_web" + name);
const bytes = read("_bg.wasm"),
  glue = read(".js");
assert.ok(!bytes.includes(Buffer.from(os.homedir())));
assert.ok(!glue.includes("import.meta.url"));
const hash = (b) => createHash("sha256").update(b).digest("hex");
fs.writeFileSync(
  dir + "/bytes.js",
  "export const binary='" +
    bytes.toString("base64") +
    "';\nexport const build='" +
    hash(bytes) +
    "';\n",
);
console.log({ wasm: hash(bytes), glue: hash(glue), bytes: bytes.length });
