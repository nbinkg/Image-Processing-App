import fs from "node:fs";
import { createCanvas } from "@napi-rs/canvas";
import { decode } from "fast-png";
import { unpack } from "../app/src/graph.js";
import { render } from "../app/src/render.js";
import assert from "node:assert/strict";
import { hash, report } from "../scripts/case.js";
globalThis.OffscreenCanvas = createCanvas;
const file = fs.readFileSync("samples/orbital.png"),
  src = decode(file);
for (const version of [4, 5, 6]) {
  const base = "../.private/base0" + version + "/app/src/";
  if (!fs.existsSync(new URL(base, import.meta.url))) continue;
  const { recipes } = await import(base + "recipes.js"),
    old = await import(base + "graph.js"),
    legacy = await import(base + "render.js");
  const rows = [];
  for (const { node, ref } of recipes) {
    const doc = old.pack(old.graph([node])),
      before = JSON.stringify(doc),
      { g } = unpack(doc);
    assert.equal(JSON.stringify(doc), before);
    const r = { ref, source: hash(before), converted: hash(JSON.stringify(g)) };
    let prior;
    try {
      prior = legacy.render(src, old.graph([node]));
    } catch (e) {
      r.blocked = e.message;
    }
    const after = render(src, g);
    r.after = hash(after.data);
    if (prior) {
      r.original = hash(prior.data);
      r.changed = 0;
      for (let i = 0; i < src.data.length; i += 4)
        if (
          prior.data.subarray(i, i + 4).some((v, j) => v !== after.data[i + j])
        )
          r.changed++;
    }
    rows.push(r);
  }
  report("migration-" + version + ".json", { input: hash(file), rows });
  console.log(
    version,
    rows.length,
    rows.filter((r) => r.blocked).length,
    rows.filter((r) => r.changed > 0).length,
  );
}
