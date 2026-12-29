// Synthetic references are never promoted to vendor evidence. Use the actual offline
// importer, re-save the graph to verify hydration and decode browser downloads.
import fs from "node:fs";
import { spawnSync } from "node:child_process";
import { capture } from "../scripts/reference6.js";
import { decode, encode } from "fast-png";
import assert from "node:assert/strict";
import {
  hash,
  run,
  identity,
  scratch,
  report,
  artifact,
  root,
} from "../scripts/case.js";
import { graph } from "../app/src/graph.js";
import { render } from "../app/src/render.js";
import { recipes } from "../app/src/recipes.js";
const dir = scratch + "synthetic/",
  manifest = { synthetic: true, records: {} },
  r = recipes[0],
  id = r.ref;
fs.mkdirSync(dir, { recursive: true });
const input = fs.readFileSync("samples/orbital.png"),
  src = decode(input);
fs.writeFileSync(dir + "in.png", input);
for (const [i, stroke] of [1, 9, null].entries()) {
  const g = graph([structuredClone(r.node)]);
  let n = 0;
  const assign = (l) => {
    l.uid = "node-" + n++;
    l.layers?.forEach(assign);
    l.masks?.forEach(assign);
  };
  assign(g.layers[0]);
  const grid = g.layers[0].layers[3];
  if (stroke == null) grid.enabled = false;
  else grid.params.Stroke = stroke;
  const expected = render(src, g);
  const name = i + ".png",
    png = encode(expected);
  fs.writeFileSync(dir + name, png);
  const state = identity(id, hash(input), g, expected.width, expected.height, {
    frame: 0,
  });
  const nativeState = {
    ...state,
    graphHash: state.graph,
    output: hash(png),
    layers: g.layers,
  };
  manifest.records[name] = {
    id,
    sha256: hash(png),
    graph: g,
    graphHash: state.graph,
    state,
    frame: 0,
    watermark: false,
    input_sha256: state.input,
    corresponding_input: "in.png",
    referenceState: "VERIFIED",
    nativeState,
    nativeHash: hash(JSON.stringify(nativeState)),
  };
}
const captured = await capture(dir, manifest);
assert.equal(captured.length, 3);
// Comparison needs the same run context as the downloads. Isolate its report
// in a temporary working directory with a link to private artifacts.
const cwd = dir + "compare";
fs.mkdirSync(cwd, { recursive: true });
// Only comparator inputs need these links. Keep them out of the artifact
// snapshot, including on a failed assertion. Never remove a preexisting path.
const links = new Map();
process.once("exit", () => {
  for (const [link, target] of links) {
    if (
      fs.lstatSync(link, { throwIfNoEntry: false })?.isSymbolicLink() &&
      fs.readlinkSync(link) === target
    )
      fs.unlinkSync(link);
  }
});
for (const target of [
  "app",
  "scripts",
  "rust",
  "Cargo.lock",
  "Cargo.toml",
  "rust-toolchain.toml",
]) {
  const link = cwd + "/" + target;
  const source = process.cwd() + "/" + target;
  if (!fs.existsSync(link)) {
    fs.symlinkSync(source, link);
    links.set(link, source);
  } else {
    assert.equal(fs.readlinkSync(link), source);
  }
}
for (const rec of Object.values(manifest.records)) {
  const file = artifact(rec.state, "download");
  fs.mkdirSync(cwd + "/" + file.slice(0, file.lastIndexOf("/")), {
    recursive: true,
  });
  fs.copyFileSync(file, cwd + "/" + file);
}
function check(m, fail) {
  fs.writeFileSync(dir + "reference-manifest.json", JSON.stringify(m));
  const r = spawnSync(
    process.execPath,
    [process.cwd() + "/scripts/chart.js", "--downloads"],
    {
      cwd,
      env: {
        ...process.env,
        RASTER_REFERENCE_DIR: process.cwd() + "/" + dir,
        RASTER_RUN: run,
      },
      encoding: "utf8",
    },
  );
  if (fail) {
    assert.notEqual(r.status, 0);
    assert.match(r.stderr, fail);
    return;
  }
  assert.equal(r.status, 0, r.stderr);
  const rows = Object.values(
    JSON.parse(fs.readFileSync(cwd + "/" + root + "downloads.json")).cases,
  );
  assert.equal(rows.length, 3);
  assert.equal(new Set(rows.map((c) => c.localHash)).size, 3);
  assert.ok(
    rows.every(
      (c) =>
        c.synthetic &&
        c.verdict === "PIXEL_EXACT" &&
        c.measurement === "BROWSER_DOWNLOAD",
    ),
  );
  return rows;
}
const rows = check(manifest);
for (const [field, re] of [
  ["graph", /graph hash/],
  ["state", /State binding/],
  ["nativeState", /snapshot mismatch/],
]) {
  const m = structuredClone(manifest);
  m.records["0.png"][field] = m.records["1.png"][field];
  check(m, re);
}
fs.writeFileSync(dir + "reference-manifest.json", JSON.stringify(manifest));
report("synthetic6.json", {
  rows,
  rejected: ["graph", "state", "nativeState"],
});
console.log("PASS 3 synthetic Shift states and 3 rejected swaps");
