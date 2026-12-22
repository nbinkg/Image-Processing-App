import fs from "node:fs";
import assert from "node:assert/strict";
import { rendererLock } from "./case.js";
import { sha } from "./lock.js";
const root = "qa/v9/";
const read = (f) => JSON.parse(fs.readFileSync(root + f + ".json"));
const run = "runs/qa9-b0f54e2-03/";
const local = read(run + "renders").rows,
  base = read("../v8/runs/qa8-31a17e4-04/renders").rows;
const ledger = read("ledger"),
  all = Object.entries(ledger.cases),
  map = read("mapping").log;
const current = read(run + "factory").checks,
  scan = read("live"),
  responses = read("readback"),
  modes = { ...read("modes"), ...read("expanded"), ...read("detail") };
const tests = read(run + "controls").flatMap((v) => Object.values(v.controls));
const report = {
  baseline: "b0f54e2",
  rendererLock,
  html: sha(fs.readFileSync("Raster.html")),
  localFields: tests.length,
  changed: tests.filter((v) => v.changedBytes).length,
  repeatDiff: tests.filter((v) => v.repeatDelta).length,
  versionComparison: {},
  applied: map.filter((m) => !m.held).length,
  held: map.filter((m) => m.held).length,
  needs: [],
  projection: {},
  unmatchedWrappers: [],
  rows: [],
};
for (const key of ["chart", "poster"]) {
  const refs = local
    .filter(
      (r) => r[key].sha256 !== base.find((v) => v.ref === r.ref)[key].sha256,
    )
    .map((r) => r.ref)
    .sort();
  report.versionComparison[key] = refs;
  assert.deepEqual(
    refs,
    current
      .filter((o) => o.current.changed)
      .map((o) => o.id)
      .sort(),
  );
}
const stocks = [];
for (const [ref, c] of all) {
  const baseline = base.find((v) => v.ref === ref),
    now = local.find((v) => v.ref === ref);
  const row = {
    ref,
    status: c.out,
    frame: c.frame,
    local: {},
    prefix: {},
    need: c.need,
  };
  for (const key of ["chart", "poster"]) {
    const a = baseline[key],
      b = now[key];
    row.local[key] = {
      prior: a.sha256,
      now: b.sha256,
      unchanged: a.sha256 === b.sha256,
      delta: b.rgbaDelta,
    };
    assert.equal(b.rgbaDelta, 0);
  }
  for (const [name, r] of Object.entries(c.result)) {
    row.prefix[name] = r.first08to09;
    assert.equal(
      Boolean(r.first08to09),
      report.versionComparison.chart.includes(ref),
    );
  }
  const code = c.out.split(" ")[0];
  report.projection[code] = (report.projection[code] || 0) + 1;
  if (code === "BLOCKED_REFERENCE") report.needs.push(ref);
  const ab = responses[ref]?.readback ?? [],
    toggles = modes[ref]?.steps ?? [];
  row.public = {
    panel: scan[ref].done || false,
    read: [ab.filter((v) => v.changed && v.restored).length, ab.length],
    switches: [toggles.filter((v) => v.restored).length, toggles.length],
  };
  if (ref.startsWith("preset:"))
    for (const [j, q] of c.layers.entries()) {
      const w = q.wrapper;
      if (!w) continue;
      const n = c.graph.layers[0].layers[j],
        fields = [];
      if (w.enabled !== (w.state === "Hide layer")) fields.push("enabled");
      if (w.observedBlend?.toLowerCase() !== w.localBlend.toLowerCase())
        fields.push("blend");
      if (+w.opacity / 100 !== w.localOpacity) fields.push("opacity");
      if (
        w.maskRows.join() !==
        w.localMasks.map((x) => x.type.toUpperCase()).join()
      )
        fields.push("mask rows");
      if (!!w.archived !== q.label.includes("ARCHIVED"))
        fields.push("archived");
      if (fields.length)
        report.unmatchedWrappers.push({
          ref,
          slot: q.slot,
          fields,
          wrapper: w,
        });
      if ([16, 17, 18, 20, 21, 22].includes(n.id)) {
        const text = scan[ref].panels[c.layers.length - j - 1].controls.text;
        const type = text.split("Type\n")[1]?.split("\n")[0] ?? "UNKNOWN";
        stocks.push([
          ref,
          q.slot,
          n.name,
          n.archived ? "archived" : "current",
          type,
          n.params.Stock || "procedural grain",
          c.frame,
          "APPROXIMATE",
        ]);
      }
    }
  report.rows.push(row);
}
assert.equal(report.rows.length, 220);
fs.writeFileSync(
  root + "stock.csv",
  "ref,slot,operator,revision,observed,Raster,frame,status\n" +
    stocks.map((r) => r.map((v) => JSON.stringify(v)).join(",")).join("\n") +
    "\n",
);
fs.writeFileSync(root + "summary.json", JSON.stringify(report, null, 2));
console.log(
  report.projection,
  report.unmatchedWrappers.length,
  report.versionComparison.chart,
);
