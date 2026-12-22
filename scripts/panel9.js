// Match observations by stable slot, render order, UI label and input domains.
// Retain unmatched widgets, disabled options, and per-frame observations.
import fs from "node:fs";
import { mapping } from "./field-map.js";
import { specs, visible, inactive } from "../app/src/spec.js";
import { recipes, resolveFactory } from "../app/src/recipes.js";
import panels from "../qa/v3/panels.json" with { type: "json" };
import live from "../qa/v9/live.json" with { type: "json" };
import reads from "../qa/v9/readback.json" with { type: "json" };
const root = "qa/v9/",
  cases = {},
  counts = {};
const increment = (k) => (counts[k] = (counts[k] ?? 0) + 1);
for (const entry of [...specs, ...recipes]) {
  const { ref, number } = entry,
    r = resolveFactory(ref),
    trial = resolveFactory(ref, undefined, "candidate");
  const nodes = r.node.layers ?? [r.node],
    source = panels[ref],
    current = live[ref];
  const rows = nodes.map((node, index) => {
    const { id, params } = node,
      l = specs[id],
      t = r.trace[index],
      other = trial.trace[index];
    const ui = nodes.length - index,
      old = number
        ? source?.ui?.find((v) => v.instance === t.instance)
        : source?.add,
      recent = current.panels[ui - 1];
    const match =
      !!old &&
      !!recent &&
      current.panels.length === nodes.length &&
      recent.text.split("\n")[0] ===
        (number ? old.name : entry.name.toUpperCase());
    const recents = recent?.controls.values ?? [],
      end = recents.findIndex((q) => q[0] === "radio" && q[1] === "original");
    const fields =
      end >= 2 && recents[end - 1][1] === "" && recents[end - 2][1] === ""
        ? recents.slice(0, end - 2)
        : recents;
    const types = ["number", "color", "checkbox", "radio"];
    const aligned = {};
    for (let type of types) {
      const before =
          old?.controls.flatMap((c) =>
            c.inputs.filter((x) => x.type === type),
          ) ?? [],
        after = fields.filter((q) => q[0] === type);
      if (!match || before.length !== after.length) continue;
      if (
        before.every((x, i) =>
          ["min", "max", "step"].every(
            (key, j) => (x[key] ?? "") === after[i][j + 3],
          ),
        )
      )
        aligned[type] = after.slice();
    }
    const result = [];
    for (const c of old?.controls ?? []) {
      const m = mapping(l, c, old.controls);
      const inputs = c.inputs.map((v) => {
        const now = aligned[v.type]?.shift();
        const sample = {
          type: v.type,
          old: v.value,
          live: now ? (v.type === "checkbox" ? now[6] : now[1]) : "UNKNOWN",
          disabled: now?.[2],
          checked: now?.[6],
        };
        if (now) {
          increment(v.type);
          if (v.type !== "radio" && v.value !== sample.live)
            increment("delta_" + v.type);
        }
        return sample;
      });
      const status = c.access === "BLOCKED" ? "BLOCKED" : m.status;
      increment((number ? "instances_" : "Add_") + status);
      result.push({
        label: c.label,
        order: c.order,
        status,
        inputs,
        path: m.path,
        scale: m.scale,
      });
    }
    const local = Object.fromEntries(
      Object.keys(params).map((k) => {
        const c = l.controls[k];
        return [
          k,
          {
            add: c.value,
            resolved: params[k],
            origin: t.fields[k].source,
            trial: other.fields[k].value,
            trialOrigin: other.fields[k].source,
            gate: !visible(c, params)
              ? "HIDDEN"
              : inactive(id, k, params) || "ACTIVE",
          },
        ];
      }),
    );
    const switched = fields
      .filter((q) => q[0] === "radio" && q[6])
      .map((q) => q[1]);
    if (id === 2 && number) increment("curvesMode_" + switched[0]);
    if (number && match) increment("slotMatch");
    return {
      ui,
      render: index + 1,
      slot: t.slot,
      instance: t.instance,
      id,
      operator: l.ref,
      match,
      revision: t.revision,
      switched,
      liveFrame: current.frame ?? "UNKNOWN",
      oldFrame: old?.frame ?? "UNKNOWN",
      saved: "UNKNOWN",
      result,
      local,
    };
  });
  cases[ref] = {
    status: current.done ? "LIVE_PANEL" : current.error,
    read: reads[ref]?.status,
    rows,
  };
}
console.log(counts);
fs.writeFileSync(root + "panel-audit.json", JSON.stringify({ counts, cases }));
