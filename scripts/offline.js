import fs from "node:fs";
import assert from "node:assert/strict";
import { sha } from "./lock.js";
const read = (p) => fs.readFileSync("dist/" + p, "utf8");
let html = read("index.html");
const names = fs.readdirSync("dist/assets");
const code = (kind) =>
  read("assets/" + names.find((x) => x.startsWith(kind) && x.endsWith(".js")));
const data = (type, file) =>
  "data:image/" +
  type +
  ";base64," +
  fs.readFileSync("dist/" + file).toString("base64");
const thumbs = Object.fromEntries(
  fs
    .readdirSync("dist/thumbs")
    .map((file) => [file.split(".")[0], data("jpeg", "thumbs/" + file)]),
);
const notices = ["lucide", "fast-png", "fflate", "iobuffer"]
  .map(
    (n) => n + "\n" + fs.readFileSync("node_modules/" + n + "/LICENSE", "utf8"),
  )
  .join("\n\n");
fs.writeFileSync("THIRD_PARTY.txt", notices);
fs.copyFileSync("THIRD_PARTY.txt", "dist/THIRD_PARTY.txt");
const inject =
  "globalThis.__RASTER_OFFLINE__={thumbs:" +
  JSON.stringify(thumbs) +
  ",poster:" +
  JSON.stringify(data("png", "Fluxform.png")) +
  ",worker:URL.createObjectURL(new Blob([" +
  JSON.stringify(code("worker")) +
  '],{type:"text/javascript"}))};\n' +
  code("index");
html = html
  .replace(
    /<script type="module" crossorigin src="[^"]+"><\/script>/,
    () =>
      '<script type="module">' +
      inject.replaceAll("</script", "<\\/script") +
      "</script>",
  )
  .replace(
    /<link rel="stylesheet" crossorigin href="\/([^"]+)">/,
    (_, file) => "<style>" + read(file) + "</style>",
  )
  .replace(
    "</body>",
    () =>
      "<pre hidden>" +
      notices.replaceAll("&", "&amp;").replaceAll("<", "&lt;") +
      "</pre></body>",
  );
assert.equal(Object.keys(thumbs).length, 362);
assert.ok(thumbs.p144);
assert.match(html, /globalThis.__RASTER_OFFLINE__=/);
let hashes = fs.existsSync(
  "effect-still-codex-handoff-v2-qa/reference-manifest.json",
)
  ? Object.values(
      JSON.parse(
        fs.readFileSync(
          "effect-still-codex-handoff-v2-qa/reference-manifest.json",
        ),
      ).records,
    ).map((r) => r.sha256)
  : [];
for (let f of fs.readdirSync("dist", { recursive: true })) {
  if (fs.statSync("dist/" + f).isDirectory()) continue;
  assert.doesNotMatch(f, /private-qa|holdout|chart\.png|reference-native/);
  assert.ok(!hashes.includes(sha(fs.readFileSync("dist/" + f))));
}
assert.doesNotMatch(html, /private-qa|holdout-v1|chart\.png|reference-native/);
fs.writeFileSync("Raster.html", html);
console.log(
  "Offline HTML built. Distribution excludes both native references.",
);
