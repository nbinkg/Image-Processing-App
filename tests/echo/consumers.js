import fs from "node:fs";
import { createCanvas } from "@napi-rs/canvas";
import assert from "node:assert/strict";
import { catalog } from "../../app/src/recipes.js";
import { graph, pack, unpack } from "../../app/src/graph.js";
import { render } from "../../app/src/render.js";
import { catalog as baseline } from "../../.private/echo105/old/app/src/recipes.js";
import { render as old } from "../../.private/echo105/old/app/src/render.js";
import { dir, hash, read, store } from "./fixtures.js";
import originals from "../../app/src/originals.json" with { type: "json" };
import prior from "../../.private/echo105/old/app/src/originals.json" with { type: "json" };
globalThis.OffscreenCanvas = createCanvas;
const teal = "preset:teal and peach";
const rows = [];
const hold = read("samples/hold101.png"),
  lab = read("samples/lab101.png");
const slots = (l) =>
  l.layers
    ? l.layers.flatMap(slots)
    : [70, 61, 76].includes(l.id)
      ? [{ id: l.id, slot: l.slot, enabled: l.enabled }]
      : [];
for (const x of [...catalog, { ref: "original", node: originals.port[teal] }]) {
  const { ref, node } = x;
  const history =
    ref === "original"
      ? prior.port[teal]
      : baseline.find((v) => v.ref === ref).node;
  if (ref !== "preset:echo") assert.deepEqual(node, history, ref);
  const uses = slots(node);
  if (
    !uses.length &&
    ![teal, "original", "raster:bridglanddamnman"].includes(ref)
  )
    continue;
  for (const [name, src] of Object.entries({ hold, lab })) {
    const before = hash(old(src, graph([history])).data);
    const loaded = unpack(
      JSON.parse(
        JSON.stringify(pack(graph([history]), { name: name + ".png" })),
      ),
    ).g;
    const reopened = hash(render(src, loaded).data);
    assert.equal(before, reopened, ref);
    const after = hash(render(src, graph([node])).data);
    if (ref !== "preset:echo") assert.equal(before, after, ref);
    rows.push({ ref, name, uses, before, reopened, after });
  }
}
const echo = (book) => graph([book.find((x) => x.ref === "preset:echo").node]);
const extra = [];
for (const name of ["night7", "alpha"]) {
  const src = read("samples/" + name + ".png");
  const before = old(src, echo(baseline)),
    after = render(src, echo(catalog));
  const a = store("hold-" + name + "-before", before),
    b = store("hold-" + name + "-after", after);
  assert.equal(hash(render(src, unpack(pack(echo(catalog))).g).data), b);
  let alphaDiff = 0;
  for (let i = 3; i < src.data.length; i += 4)
    alphaDiff += Number(before.data[i] !== after.data[i]);
  const alternate = { ...src, data: src.data.slice() };
  for (let i = 0; i < src.data.length; i += 4)
    if (!src.data[i + 3]) alternate.data.set([255, 30, 197], i);
  assert.equal(hash(render(alternate, echo(catalog)).data), b);
  extra.push({ name, source: hash(src.data), a, b, alphaDiff });
}
fs.writeFileSync(
  dir + "consumers.json",
  JSON.stringify({ rows, extra }, null, 1),
);
console.log(
  rows.length,
  rows.filter((x) => x.before !== x.after).map((x) => x.ref),
  extra.map((x) => x.alphaDiff),
);
