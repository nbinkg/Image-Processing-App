// Disk evidence is machine-specific. Use decoded pixels even when an encoded
// file hash is identical. Do not rewrite or scan pre-156 receipts.
import fs from "node:fs";
import os from "node:os";
import { createCanvas, GlobalFonts } from "@napi-rs/canvas";
import { sha, digest } from "./paper.js";
const hashFile = (name) =>
  sha(fs.readFileSync(new URL("../../" + name, import.meta.url)));
const host = {
  node: process.version,
  v8: process.versions.v8,
  os: process.platform,
  release: os.release(),
  arch: process.arch,
  packages: hashFile("package-lock.json"),
  rust: hashFile("Cargo.lock"),
  toolchain: hashFile("rust-toolchain.toml"),
  decoder: hashFile("app/src/io.js"),
  sourceLock: hashFile("qa/v101/lock.json"),
};
let fonts;
function fontFingerprint() {
  if (!fonts) {
    const c = createCanvas(256, 64).getContext("2d");
    for (const [i, f] of ["sans-serif", "serif", "monospace"].entries()) {
      c.font = "16px " + f;
      c.fillText("Raster AV ạ 0123 •", 0, 18 + 20 * i);
    }
    fonts = digest([
      sha(GlobalFonts.families),
      sha(c.getImageData(0, 0, 256, 64).data),
    ]);
  }
  return fonts;
}
export function runtimeKey(graph, backend, runtime) {
  const text = (ls) =>
    ls.some((l) =>
      l.layers ? text(l.layers) : [29, 43, 73, 74].includes(l.id),
    );
  if (/webgl|wasm/i.test(backend) && !runtime.wasm)
    throw Error("Missing WASM identity");
  if (/webgl/i.test(backend) && (!runtime.browser || !runtime.renderer))
    throw Error("Missing WebGL device identity");
  return {
    host,
    fonts: text(graph.layers) ? fontFingerprint() : null,
    runtime,
  };
}
