// Private inputs. Compare fixed hypotheses only, writing to a new local proof directory.
import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";
import { encode } from "fast-png";
import { graph } from "../../app/src/graph.js";
import { render } from "../../app/src/render.js";
import { catalog } from "../../app/src/recipes.js";
import * as echo from "../echo/fixtures.js";
import {
  source,
  src,
  A,
  B,
  C,
  D,
  files,
  scaled,
  op,
  run,
  resize,
  measure,
  roundtrip,
} from "./fixtures.js";
import { lock } from "../../scripts/lock.js";
import { digest } from "../../scripts/capture/paper.js";

const cap110 = process.argv.includes("--cap110");
const dir = path.join(
  cap110 ? ".private/cap110" : ".private/cap109",
  digest(lock.engine),
);
fs.mkdirSync(dir, { recursive: true });
const proof = {
  engine: digest(lock.engine),
  files,
  white: [],
  echo: [],
  base: measure(scaled, A),
};
const write = (name, img) => {
  const file = path.join(dir, name + ".png"),
    bytes = encode(img);
  if (fs.existsSync(file))
    assert.equal(echo.hash(bytes), echo.hash(fs.readFileSync(file)));
  else fs.writeFileSync(file, bytes, { flag: "wx" });
  return echo.hash(img.data);
};
const old = JSON.parse(fs.readFileSync("qa/v101/white107/after.json"));
assert.deepEqual(files, old.files);
for (const [id, params] of [
  ["B", {}],
  ["C", { Contrast: 0 }],
  ["D", {}],
  ["E", { Contrast: 2 }],
  ["F", { Contrast: 3 }],
]) {
  const filename =
    source + "holdout-" + id + "-paper-c" + params.Contrast + ".png";
  if ((id === "E" || id === "F") && !fs.existsSync(filename)) continue;
  const native = { B, C, D }[id] ?? echo.read(filename);
  const uncertain = id === "E" || id === "F";
  if (uncertain)
    proof.files.push({
      name: path.basename(filename),
      sha: echo.hash(fs.readFileSync(filename)),
    });
  assert.deepEqual([native.width, native.height], [576, 720]);
  const rows = [];
  for (const v of id === "D"
    ? [1, 2]
    : cap110
      ? [1, 2, 3, 4, 5]
      : [1, 2, 3, 4]) {
    const layer = op(id === "D" ? 76 : 61, v, params);
    for (const mode of ["full", "direct"]) {
      const full = roundtrip(run(mode === "full" ? src : scaled, layer)),
        out = mode === "full" ? resize(full) : full;
      const name = id + v + "-" + mode,
        rgba = echo.hash(out.data);
      const previous = old.rows.find((r) => r.name === name);
      if (previous) assert.equal(previous.rgba, rgba, name);
      if (v >= 3 && mode === "full") write(name, out);
      rows.push({
        name,
        layer,
        rgba,
        fullRGBA: echo.hash(full.data),
        mae: measure(out, native).mae,
      });
    }
  }
  proof.white.push({
    id,
    state: uncertain ? "FILENAME_ONLY" : "WHITE107",
    rows,
  });
  console.log(
    id,
    rows.filter((x) => x.name.endsWith("-full")).map((r) => r.mae.toFixed(4)),
  );
}
const saved = JSON.parse(fs.readFileSync(echo.dir + "after.json"));
const refs = echo.refs(),
  small = echo.resize(refs[0], false);
proof.echoFiles = saved.files;
for (const n of [0, ...echo.states])
  assert.equal(echo.hash(fs.readFileSync(echo.file(n))), saved.files[n]);
const factory = catalog.find((x) => x.ref === "preset:echo").node;
for (const n of echo.states) {
  const group = echo.graphFor(factory, n);
  for (const version of group.layers.some((l) => l.id === 61)
    ? cap110
      ? [2, 3, 4, 5]
      : [2, 3, 4]
    : [2]) {
    const g = graph([structuredClone(group)]);
    const paper = g.layers[0].layers.find((l) => l.id === 61);
    if (paper) paper.operatorVersion = version;
    for (const mode of ["large", "small"]) {
      const large = mode === "large";
      const full = roundtrip(render(large ? refs[0] : small, g));
      const out = large ? echo.resize(full, false) : full;
      const rgba = echo.hash(out.data),
        mae = echo.score(out, refs[n]).mae;
      if (version === 2)
        assert.equal(
          rgba,
          saved.rows.find((r) => r.n === n && r.mode === mode).rgba,
        );
      if (large && paper) write("echo-" + n + "-v" + version, out);
      proof.echo.push({ n, mode, version, g, rgba, mae });
      if (large && paper) console.log("Echo", n, version, mae.toFixed(4));
    }
  }
}
fs.writeFileSync(
  path.join(dir, "holdout.json"),
  JSON.stringify(proof, null, 2),
);
console.log(dir);
