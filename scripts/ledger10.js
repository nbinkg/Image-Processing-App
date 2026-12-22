// Run only on a versioned local export of the previous checkout. Reference
// images stay in the private QA directory, never in the fixtures or graphs.
import fs from "node:fs";
import assert from "node:assert/strict";
import { createCanvas, ImageData } from "@napi-rs/canvas";
import { decode } from "fast-png";
import { lock, sha } from "./lock.js";
import { specs } from "../app/src/spec.js";
import { resolveFactory, recipes } from "../app/src/recipes.js";
import { graph, pack, unpack } from "../app/src/graph.js";
import { render } from "../app/src/render.js";
import { zipSync, strToU8 } from "fflate";
globalThis.OffscreenCanvas = createCanvas;
const json = (p) => JSON.parse(fs.readFileSync(p));
const root = "qa/v10/";
const { frozenAt, ...freeze } = json(root + "lock.json");
assert.deepEqual(lock, freeze);
const old = {};
for (const f of ["render", "recipes", "graph"])
  Object.assign(old, await import("../.private/v10/old/app/src/" + f + ".js"));
const db = json(root + "live.json"),
  aba = json(root + "readback.json"),
  map = json(root + "mapping.json").log;
const obs = json("qa/v3/panels.json");
import { binding, atomic, requireFresh } from "./evidence10.js";
const record = json(root + "prism-reference.json");
requireFresh(record);
const handoff = json(root + "audit.json");
const refs = record.observations,
  prior = json("qa/v9/prism-reference.json").observations;
const holdout = "samples/hold10.png";
if (!fs.existsSync(holdout)) {
  const c = createCanvas(51, 69),
    x = c.getContext("2d");
  x.fillStyle = "#2d2131";
  x.fillRect(0, 0, 41, 61);
  for (let j = 0; j < 7; j++) {
    x.fillStyle = [
      "#b0523e",
      "#fcb689",
      "#8865d1",
      "#cae488",
      "#fff2ac",
      "#586382",
      "#fd5f47",
    ][j];
    x.beginPath();
    x.arc(23 + 2 * j, 28 - j, 26 - 3 * j, 0, Math.PI * 2);
    x.fill();
  }
  x.fillStyle = "#ffffffda";
  for (let i = 0; i < 10; i++) x.fillRect(i * 5, 46 + (i % 4), 1, 18);
  fs.writeFileSync(holdout, c.toBuffer("image/png"));
}
const fixtures = ["samples/ramp9.png", holdout].map((path) => {
  const bytes = fs.readFileSync(path);
  const { width, height, data, channels } = decode(bytes);
  assert.equal(channels, 4);
  return { path, width, height, source: sha(bytes), rgba: sha(data), data };
});
const examples = [
  "echo",
  "gameboy camera",
  "faded copy",
  "riso print",
  "receipt",
  "fight club",
  "photo booth",
  "teal and peach",
  "shift",
  "abstract comics",
];
const sheet = createCanvas(11 * 111, examples.length * 2 * 196),
  ctx = sheet.getContext("2d"),
  prism = decode(fs.readFileSync("samples/prism8.png"));
ctx.fillStyle = "#202025";
ctx.fillRect(0, 0, sheet.width, sheet.height);
ctx.fillStyle = "#f7f7f7";
ctx.font = "12px Arial";
const cases = {},
  candidates = {},
  rows = [
    [
      "ID",
      "UX",
      "Control",
      "Recipe",
      "Output",
      "first Raster prefix change ramp / hold",
      "Need",
      "Audit 0.9",
    ],
  ];
const counters = {};
const count = (k, n = 1) => (counters[k] = (counters[k] ?? 0) + n);
const metric = ({ runs }) =>
  runs[0].roi.mae.slice(0, 3).reduce((x, y) => x + y) / 3;
function outcome(i) {
  if (i === -1) return "BLOCKED_REFERENCE";
  const a = prior[i],
    b = refs[i];
  assert.equal(a.ref, b.ref);
  const score = metric(b);
  return [
    b.runs.every((r) => !r.roi.changed)
      ? "ROI_EXACT"
      : score === metric(a)
        ? "UNCHANGED"
        : score < metric(a)
          ? "CLOSER"
          : "WORSE",
    "PRISM RGB MAE " + metric(a).toFixed(2) + " → " + score.toFixed(2),
    "edges " +
      a.raster.edgesX +
      " → " +
      b.raster.edgesX +
      " vs " +
      b.native.edgesX,
    Math.abs(b.raster.edgesX - b.native.edgesX) >
    Math.abs(a.raster.edgesX - b.native.edgesX)
      ? "WORSE edges"
      : "",
    b.scope,
  ]
    .filter(Boolean)
    .join(" · ");
}
for (const { ref, number, id } of [...specs, ...recipes]) {
  const live = db[ref],
    native = obs[ref],
    r = resolveFactory(ref),
    proposal = resolveFactory(ref, undefined, "candidate");
  const before = old.resolveFactory(ref),
    migrated = unpack(old.pack(before.graph)).g;
  const list = (q) => q.node.layers ?? [q.node];
  const slots = list(r),
    proposed = list(proposal);
  const preset = !!number;
  const slotData = slots.map((l, n) => {
    const panel = live.panels[slots.length - 1 - n],
      v3 = preset ? native?.ui?.find((i) => i.render === n + 1) : native?.add;
    const label = panel?.text.split("\n")[0];
    const state = panel?.state;
    const fields =
      v3?.controls.flatMap((c) =>
        c.inputs
          .filter((x) => x.type === "number" || x.type === "color")
          .map((x) => ({ label: c.label, ...x })),
      ) ?? [];
    const inputs =
      panel?.controls.values.filter(
        (x) =>
          ["number", "color"].includes(x[0]) &&
          !(x[1] === "" && x[3] === "16" && x[4] === ""),
      ) ?? [];
    const aligned =
      label === (preset ? v3?.name : live.title.toUpperCase()) &&
      label != null &&
      inputs.length === fields.length &&
      fields.every(
        (f, i) =>
          inputs[i][0] === f.type &&
          inputs[i]
            .slice(3, 6)
            .every((v, j) => v === (f[["min", "max", "step"][j]] ?? "")),
      );
    const fieldDelta = [];
    if (aligned)
      fields.forEach((f, i) => {
        count(preset ? "compatibleInputs" : "compatibleAdd");
        if (inputs[i][1] !== f.value) {
          count(preset ? "changedReadback" : "changedAdd");
          fieldDelta.push([i, f.label, f.value, inputs[i][1]]);
        }
      });
    const entry = map.find((x) => x.slot === l.slot);
    const diff = Object.keys(proposed[n].params).filter(
      (k) =>
        JSON.stringify(l.params[k]) !== JSON.stringify(proposed[n].params[k]),
    );
    const wrapper = panel && {
      state,
      enabled: l.enabled,
      archived: l.archived,
      observedBlend:
        panel.controls.text.match(/(?:^|\n)Blend\n([^\n]+)/)?.[1] ?? "UNKNOWN",
      localBlend: l.blend,
      opacity: panel.controls.values.find((a) => a[0] === "number")?.[1],
      localOpacity: l.opacity,
      maskRows: panel.text.split("\n").slice(1),
      localMasks: l.masks,
    };
    if (!preset && aligned) count("alignedAdd");
    if (preset) {
      count("slots");
      if (aligned) count("alignedRows");
      if (panel && state && l.enabled !== (state === "Hide layer"))
        count("enableDelta");
      if (panel && v3?.name === label) count("orderConfirmed");
      if (diff.length) count("pendingChanges");
    }
    return {
      render: n + 1,
      slot: l.slot,
      id: l.id,
      label,
      wrapper,
      aligned,
      fieldDelta,
      diff,
      action: entry
        ? entry.held
          ? "HELD"
          : entry.changed.length
            ? "APPLIED"
            : "NO_OVERRIDE"
        : "NO_OVERRIDE",
    };
  });
  if (preset && slotData.some((x) => x.diff.length)) {
    candidates[
      String(number).padStart(3, "0") +
        "-" +
        ref.slice(7).replace(/[^a-z0-9]+/gi, "-") +
        ".preset.json"
    ] = strToU8(JSON.stringify(pack(proposal.graph)));
    count("candidatePresets");
  }
  const result = {};
  for (const src of fixtures) {
    const outputs = [];
    for (const [j, q] of [before, r, proposal].entries()) {
      const engine = j ? { graph, render } : old;
      const exec = (g) => sha(engine.render(src, g).data);
      const stack = list(q);
      const all = exec(q.graph);
      assert.equal(all, exec(q.graph), ref + " A/A");
      if (!j) {
        const re = sha(render(src, migrated).data);
        if (re !== all) throw Error("Migration delta: " + ref + " " + src.path);
        else count("migratedEqual");
      }
      const solo = [],
        prefix = [];
      for (const [n, l] of stack.entries()) {
        solo.push(
          exec(
            engine.graph([
              { ...l, enabled: true, opacity: 1, blend: "Normal", masks: [] },
            ]),
          ),
        );
        prefix.push(
          preset
            ? exec(engine.graph([{ ...q.node, layers: stack.slice(0, n + 1) }]))
            : all,
        );
      }
      assert.equal(prefix.at(-1), all);
      outputs.push({ all, solo, prefix });
    }
    const first = (key, j) =>
      outputs[j].prefix.findIndex((v, n) => v !== outputs[key].prefix[n]) + 1;
    result[src.path] = {
      first09to10: first(0, 1),
      first10toTrial: first(1, 2),
      outputs,
    };
    if (outputs[0].all !== outputs[1].all) count("changed_" + src.path);
  }
  const row = examples.indexOf(ref.slice(7));
  if (row >= 0)
    for (const [j, q] of [before, r].entries()) {
      const y = (2 * row + j) * 196;
      const engine = j ? { render, graph } : old;
      ctx.fillText(ref.slice(7) + (j ? " · 1.0" : " · 0.9"), 4, y + 14);
      const stack = list(q);
      for (let n = 0; n <= stack.length; n++) {
        const img = engine.render(prism, engine.graph(stack.slice(0, n)));
        ctx.putImageData(
          new ImageData(new Uint8ClampedArray(img.data), img.width, img.height),
          n * 111,
          y + 20,
        );
        ctx.fillText(
          n ? n + " " + specs[stack[n - 1].id].name : "Input",
          n * 111,
          y + 185,
          108,
        );
      }
    }
  const out = outcome(refs.findIndex((x) => x.ref === ref));
  const test = aba[ref]?.readback ?? [];
  const names = slotData.map((x) => specs[x.id].name).join(" → ");
  const need =
    (live.done ? "" : "Missing card. ") +
    names +
    " · " +
    (preset
      ? "saved vs paused state, masks, assets, seed, solo + 1..N"
      : "Add/Reset, hidden modes, single-field A/B") +
    " · PRISM & hold10, PNG x2";
  rows.push([
    ref,
    live.done ? "LIVE_PANEL " + live.panels.length : "CARD_NOT_FOUND",
    preset
      ? slotData.filter((x) => x.aligned).length + " rows aligned (v3 ↔ live)"
      : "A→B→A numeric " +
        test.filter((x) => x.restored && x.changed).length +
        "/" +
        test.length,
    names +
      " · " +
      slotData.filter((s) => s.action === "APPLIED").length +
      " applied / " +
      slotData.filter((s) => s.diff.length).length +
      " pending",
    out,
    Object.values(result)
      .map((q) => q.first09to10 || "—")
      .join(" / "),
    need,
    preset ? handoff[number - 1].at(-1) : "",
  ]);
  cases[ref] = {
    audit: preset ? handoff[number - 1] : undefined,
    frame: live.frame ?? "UNKNOWN",
    reference: live.done ? "PREVIEW_ONLY" : "BLOCKED_REFERENCE",
    uiOrder: r.uiOrder,
    trace: r.trace,
    layers: slotData,
    graph: r.graph,
    trial: proposal.graph,
    previous: before.graph,
    result,
    out,
    need,
  };
}
console.log(counters);
atomic(root + "ledger.json", {
  binding: binding(),
  nativeReport: sha(fs.readFileSync(root + "prism-reference.json")),
  frozenAt,
  counters,
  fixtures: fixtures.map(({ data, ...meta }) => meta),
  cases,
});
fs.writeFileSync(root + "prefix.png", sheet.toBuffer("image/png"));
fs.writeFileSync(root + "trials.zip", zipSync(candidates));
fs.writeFileSync(
  root + "matrix.csv",
  "\ufeff" +
    rows
      .map((row) =>
        row.map((v) => '"' + String(v).replaceAll('"', '""') + '"').join(","),
      )
      .join("\n") +
    "\n",
);
