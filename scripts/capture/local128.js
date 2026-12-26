// Local preview only. Build the ordinary offline file first. Never write
// licensed-only data into dist, the tracked HTML, or a second worker copy.
import fs from "node:fs";
import assert from "node:assert/strict";
import { mixFiles } from "../../app/src/mixStock.js";
import { sha } from "./paper.js";
const dir = ".private/cap128/",
  files = {};
for (const key of Object.keys(mixFiles)) {
  const raw = fs.readFileSync(dir + "assets/" + key);
  assert.equal(sha(raw), key);
  files[key] = {
    name: "Stock " + key.slice(0, 12) + ".jpg",
    data: "data:image/jpeg;base64," + raw.toString("base64"),
  };
}
const html = fs.readFileSync("Raster.html", "utf8"),
  mark = "globalThis.__RASTER_OFFLINE__={";
assert.equal(html.split(mark).length, 2);
const out = html.replace(
  mark,
  () => mark + "mixFiles:" + JSON.stringify(files) + ",",
);
for (const { data } of Object.values(files))
  assert.equal(out.split(data).length, 2);
fs.writeFileSync(dir + "Raster.local.html", out, { mode: 0o600 });
console.log(
  "Bytes shared/local",
  Buffer.byteLength(html),
  Buffer.byteLength(out),
);
