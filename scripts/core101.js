// Local evidence only. Never read a checked-in native verdict in CI.
import assert from "node:assert/strict";
import fs from "node:fs";
import { root, hash, run } from "./case.js";
import { binding, read, atomic } from "./evidence101.js";
import { catalog } from "../app/src/recipes.js";
import { specs } from "../app/src/spec.js";
import { lock } from "./lock.js";
const { frozenAt, ...contract } = read("qa/v101/lock.json");
assert.deepEqual(lock, contract);
const inputs = {};
function result(k) {
  const path = root + k + ".json";
  inputs[k] = hash(fs.readFileSync(path));
  return read(path);
}
const workers = result("workers"),
  controls = result("controls");
const cases = {},
  flat = [];
assert.equal(workers.frozenAt, frozenAt);
assert.equal(Object.keys(workers.rows).length, 3);
assert.equal(controls.length, 77);
assert.equal(catalog.length, 144);
for (const r of [...specs, ...catalog]) {
  const hashes = {};
  for (const [k, row] of Object.entries(workers.rows)) {
    const value = row.results[r.ref];
    assert.equal(value.delta, 0, r.ref);
    hashes[k] = {
      source: row.source,
      width: row.width,
      height: row.height,
      ...value,
    };
  }
  if (!r.node) {
    const c = controls.find((s) => s.id === r.id);
    assert.deepEqual(Object.keys(c.controls), Object.keys(r.controls));
    for (const [key, val] of Object.entries(c.controls))
      flat.push({
        ref: r.ref,
        key,
        fixture: val.fixture ?? c.fixture,
        delta: val.changedBytes,
        repeat: val.repeatDelta,
      });
  }
  cases[r.ref] = {
    hashes,
    CORE: "PASS_ENGINE · decoded full worker preview vs PNG",
    NATIVE: r.number === 144 ? "LOCAL_ORIGINAL" : "BLOCKED_REFERENCE",
  };
}
assert.equal(Object.keys(cases).length, 221);
let audit = "BLOCKED_REFERENCE";
if (fs.existsSync(root + "renders.json")) {
  const record = result("renders");
  assert.equal(record.rows.length, 221);
  assert.equal(record.frozenAt, frozenAt);
  assert(record.rows.every((x) => x.repeatDelta === 0));
  audit = "221 × 2 + A/B/A";
}
const report = {
  run,
  binding: binding(),
  inputs,
  frozenAt,
  audit,
  fields: flat.length,
  noResponse: flat.filter(
    (x) => !Number.isSafeInteger(x.delta) || x.delta <= 0,
  ),
  unstable: flat.filter((x) => x.repeat !== 0),
  cases,
};
atomic(root + "core.json", report);
console.log(
  "Local worker preview and PNG",
  Object.keys(cases).length,
  "IDs. Fields",
  report.fields,
  "no response",
  report.noResponse,
  "unstable",
  report.unstable.length,
);
// Every current field has a sensitized A/B fixture in probe.js. A new
// exception needs a specific fixture, field and documented reason.
assert.deepEqual(
  report.noResponse,
  [],
  "Control did not respond (see core.json)",
);
assert.deepEqual(report.unstable, []);
