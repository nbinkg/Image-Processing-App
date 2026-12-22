import fs from "node:fs";
import { capture } from "../scripts/reference6.js";
import { scratch, identity, hash, report } from "../scripts/case.js";
import { graph, layer } from "../app/src/graph.js";
import { render } from "../app/src/render.js";
import { encode, decode } from "fast-png";
import assert from "node:assert/strict";
const dir = scratch + "asset-proof/",
  input = fs.readFileSync("samples/orbital.png");
fs.mkdirSync(dir, { recursive: true });
fs.writeFileSync(dir + "source.png", input);
const g = graph([
    layer(75, { Source: "Scan", Scan: "relief", Mix: 1 }, { uid: "mix-07" }),
  ]),
  id = "effect:layer mix";
const records = {};
for (const file of ["offset.png", "atlas3.png"]) {
  const bytes = fs.readFileSync("samples/" + file),
    out = render(decode(input), g, null, { relief: decode(bytes) });
  const name = "out-" + file,
    assets = { relief: { sha256: hash(bytes), file } };
  fs.writeFileSync(dir + file, bytes);
  fs.writeFileSync(dir + name, encode(out));
  const state = identity(id, hash(input), g, out.width, out.height, { assets });
  records[name] = {
    assets,
    id,
    graph: g,
    graphHash: state.graph,
    corresponding_input: "source.png",
    input_sha256: state.input,
    sha256: hash(encode(out)),
    state,
  };
}
const rows = await capture(dir, { records, synthetic: true });
assert.notEqual(rows[0].key, rows[1].key);
assert.notEqual(rows[0].rgba, rows[1].rgba);
for (const [j, n] of Object.keys(records).entries())
  assert.equal(rows[j].rgba, hash(decode(fs.readFileSync(dir + n)).data));
report("assets7.json", rows);
console.log("PASS two relinked bitmaps, same ID, distinct assets and exports");
