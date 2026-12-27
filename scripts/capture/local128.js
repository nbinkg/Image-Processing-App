// CAP129 removed the second asset path. The old command only checks the
// primary offline build, leaving archived private CAP128 artifacts intact.
import fs from "node:fs";
import assert from "node:assert/strict";
import { mixFiles, mixFile } from "../../app/src/mixStock.js";
import { sha } from "./paper.js";
const html = fs.readFileSync("Raster.html", "utf8");
for (const hash of Object.keys(mixFiles)) {
  const data = fs.readFileSync("app/src/mix/" + mixFile(hash));
  assert.equal(sha(data), hash);
  assert.equal(html.split(data.toString("base64")).length, 2, hash);
}
console.log("Open Raster.html. Verified one copy of each Layer Mix texture.");
