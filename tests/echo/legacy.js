import fs from "node:fs";
import { decode } from "fast-png";
import { dir, hash } from "./fixtures.js";
import { unpack as original } from "../../.private/echo105/old/app/src/graph.js";
import { render as baseline } from "../../.private/echo105/old/app/src/render.js";
import { unpack, pack } from "../../app/src/graph.js";
import { render } from "../../app/src/render.js";
import assert from "node:assert/strict";
const rows = [];
for (const name of [
  "Echo-v2",
  "Echo-v3",
  "Echo-v4",
  "Echo-v5",
  "Echo-v6",
  "Teal-Original-v8",
]) {
  const raw = fs.readFileSync("samples/" + name + ".project.json");
  const doc = JSON.parse(raw),
    src = decode(Buffer.from(doc.source.data.split(",")[1], "base64"));
  assert.equal(src.channels, 4);
  const prior = original(JSON.parse(raw)).g;
  const g = unpack(doc).g;
  const before = hash(baseline(src, prior).data),
    after = hash(render(src, g).data);
  assert.equal(before, after, name);
  assert.equal(hash(render(src, unpack(pack(g, doc.source)).g).data), before);
  rows.push({ name, input: hash(raw), before, after });
}
fs.writeFileSync(dir + "legacy.json", JSON.stringify(rows, null, 1));
console.log(rows.map((x) => x.name));
