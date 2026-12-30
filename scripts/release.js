// Hash the same files before and after testing, including the exact path set.
import assert from "node:assert/strict";
import fs from "node:fs";
import { snapshot } from "./stage4.js";

const [, , action, path] = process.argv;
assert.ok(path && ["seal", "verify"].includes(action));
const files = snapshot(["Raster.html", "dist", "app/src/generated"]);
for (const required of [
  "Raster.html",
  "dist/index.html",
  "app/src/generated/raster_web_bg.wasm",
  "app/src/generated/bytes.js",
  "app/src/generated/raster_web.js",
]) {
  assert.ok(files[required] && fs.statSync(required).size > 0, required);
}
const text = Object.entries(files)
  .map(([name, hash]) => hash + "  " + name + "\n")
  .join("");
if (action === "seal") fs.writeFileSync(path, text, { flag: "wx" });
else
  assert.ok(
    text === fs.readFileSync(path, "utf8"),
    "Artifact bytes or file list changed after build",
  );
console.log(action, Object.keys(files).length, files["Raster.html"]);
