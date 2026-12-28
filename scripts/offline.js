import fs from "node:fs";
import assert from "node:assert/strict";
import { mixFiles, mixFile } from "../app/src/mixStock.js";
import { sha } from "./lock.js";
// Only the approved stock files belong in the inline bundle.
assert.deepEqual(
  fs
    .readdirSync("app/src/mix")
    .filter((f) => /\.(jpg|png|webp)$/.test(f))
    .sort(),
  Object.keys(mixFiles)
    .filter((h) => !mixFiles[h].paper)
    .map((h) => mixFile(h))
    .sort(),
);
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
const notices =
  ["lucide", "fast-png", "fflate", "iobuffer"]
    .map(
      (n) =>
        n + "\n" + fs.readFileSync("node_modules/" + n + "/LICENSE", "utf8"),
    )
    .join("\n\n") +
  "\n\nwasm-bindgen, js-sys, web-sys (MIT)\n" +
  fs.readFileSync("rust/LICENSE-wasm-bindgen", "utf8");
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
for (const hash of Object.keys(mixFiles)) {
  const raw = fs.readFileSync("app/src/mix/" + mixFile(hash));
  assert.equal(sha(raw), hash);
  const bytes = raw.toString("base64");
  assert.equal(code(mixFiles[hash].paper ? "worker" : "index").split(bytes).length, 2, hash);
  assert.equal(html.split(bytes).length, 2, hash);
}
const wasm = fs.readFileSync("app/src/generated/raster_web_bg.wasm");
assert.equal(code("worker").split(wasm.toString("base64")).length, 2);
assert.equal(html.split(wasm.toString("base64")).length, 2);
assert.ok(!names.some((x) => x.endsWith(".wasm")));
fs.writeFileSync("Raster.html", html);
console.log(
  "Offline HTML built. Distribution excludes both native references.",
);
