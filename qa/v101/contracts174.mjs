// Local evidence inventory. No requests, no writes to the editor or reference cache.
import fs from "node:fs";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { specs, inactive } from "../../app/src/spec.js";
import {
  layer,
  graph,
  resetOperator,
  operatorFlags,
} from "../../app/src/graph.js";
import { catalog } from "../../app/src/recipes.js";
import { contracts, included } from "../../app/src/inspector.js";
import { render } from "../../app/src/render.js";
import { inputs, reopen } from "../../tests/operators/contract.js";
const hash = (x) => createHash("sha256").update(x).digest("hex");
const nativeKeys = [
  "Tint Exposure Saturation Blacks BlacksEV BlacksSat Shadows ShadowsEV ShadowsSat Mids MidsEV MidsSat Highlights HighlightsEV HighlightsSat Specular SpecularEV SpecularSat BlackShadow ShadowLight LightHighlight HighlightSpecular Falloff ShowZones Strength",
  "Model HueVsHue HueVsSaturation HueVsLight HueSoftness LumaSoftness Amount",
  "ApplyMode Master Red Green Blue",
  "Exposure Gamma GamutMapping Reinhard ShowClipping",
  "Hue Saturation InvertColors PreserveLightness",
  "Red Green Blue KeepLuma Gamma",
  "RR RG RB GR GG GB BR BG BB OffsetR OffsetG OffsetB",
  "Black/White Gamma OutputBlack/OutputWhite LumaOnly",
  "RedMidpoint GreenMidpoint BlueMidpoint Red Green Blue RedGamma GreenGamma BlueGamma",
  "DarkKelvin HighlightKelvin Gamma",
  "Contrast Pivot OutputMapping Gamma",
  "Stops Shift Repeat",
  "Reverse BLOCKED_SHADOWS BLOCKED_MIDTONES BLOCKED_HIGHLIGHTS BLOCKED_GRADIENT Phase Repeat Edges BLOCKED_EDGE_RANGE",
  "Threshold Mode Offset Distance Outline OutlineStrength OutlineType wrapper.opacity wrapper.blend/Mode Ink",
  "Red Green Blue Normalize Tint",
  "Shadows Highlights RedGamma GreenGamma BlueGamma",
];
const notes = [
  "Diagnostic expanded Shadow state only. Wheel radius/hue represented by approximate hex. Extra zone controls and model are Raster. Never infer native Add from this readback.",
  "0 HSV / 1 OKLAB. Coordinates in percent. Amount 0 bypasses changes. Softness needs nonflat curves. Geometry and model transfer unresolved.",
  "ApplyMode controls component composition. Graph coordinates not inferable from the Add panel text. Interpolation is a Raster control.",
  "Exposure EV. Gamma at zero EV is inert without another transform. Half-up only on confirmed uncompressed gamma 1 negative half/quarter.",
  "Hue in degrees. Preserve OFF with Invert ON unresolved. Signed extension is local.",
  "No zone selector in measured state. Zone All with KeepLuma off measured. Other zones follow historical math.",
  "Three row-major RGB rows and offsets. Raw offsets normalized.",
  "Each dual input uses round(abs(value)*255). Invert is local. Endpoints interact.",
  "Gain before signed reciprocal channel gamma about a fixed pivot. Midpoint inactive at gain=gamma=1. Master gamma is local.",
  "Kelvin. Warmth/Tint have no native pair. Transfer unresolved.",
  "Pivot changes side of response. Output mapping needs over-range color. Contrast=0 is identity.",
  "Stops editor replaces scalar palette fields. Repeat and shift act on the palette. Gradient geometry requires separate readback.",
  "Numeric tone offsets, gradient ID and edge range cannot be recovered by editing local colors. Edges toggle alone is not native parity.",
  "Source/Ink mode interaction. Only measured Fill/Edge + blend modes 0/5 supported as evidence. Blend strength 0–1 maps to wrapper opacity. Blend 5 = Source, 0 = paper. Types 0/1/2 = Both/Round/Diamond. Current Edge distance uses /255 steps only when Offset is nonzero. Stored offsets can be signed. V2 radius plateaus at 8 (wide native 10 matched). See CAP119.",
  "Normalize controls signed denominator. Color input is a tint. Legacy path remains unmarked.",
  "Channel-specific exponents. Master gamma is local.",
];
function read(id) {
  const fresh = [3, 8, 10, 12, 15].includes(id),
    region = id === 0;
  const file = region
    ? "capture/grade174-shadow/pink.json"
    : fresh
      ? "capture/adjust174-" + id + "-read/initial.json"
      : "cap118/preview/" + id + ".json";
  const bytes = fs.readFileSync(".private/" + file),
    raw = JSON.parse(bytes),
    panel = region ? raw.panels[0] : fresh ? raw : raw.add.state;
  const keys = nativeKeys[id].split(" "),
    rows = panel.controls.slice(2);
  assert.equal(rows.length, keys.length);
  let checkbox = 0;
  const knownAdd = {
    5: "balance153-add",
    11: "solo119-11-add",
    13: "solo119-13-add",
  }[id];
  let supplement;
  if (knownAdd) {
    const manifest = fs.readFileSync(
      ".private/capture/" + knownAdd + "/manifest.json",
    );
    const a = JSON.parse(manifest).cases[0];
    assert.equal(a.status, "COMPLETE");
    supplement = {
      batch: knownAdd,
      manifest: hash(manifest),
      state: a.expectedState,
      values: a.target.values ?? a.readback.panels[0].numbers.slice(1, 5),
      switches: a.readback.panels?.[0].toggles,
    };
  }
  const fields = rows.map(({ label, inputs, text, order }, i) => {
    const key = keys[i];
    for (const k of key.split("/"))
      assert(
        k.startsWith("wrapper.") ||
          k.startsWith("BLOCKED_") ||
          specs[id].controls[k],
        key,
      );
    const widgets = inputs
      .filter(
        (x) => x.type !== "range" || !inputs.some((v) => v.type === "number"),
      )
      .map((x) => {
        const { min, max, step, type, disabled } = x;
        const value =
          type === "checkbox"
            ? (panel.toggles?.[checkbox++] ?? "UNKNOWN")
            : type === "radio"
              ? undefined
              : x.value;
        return {
          type,
          value,
          code: type === "radio" ? x.value : undefined,
          min: min || undefined,
          max: max || undefined,
          step: step || undefined,
          disabled,
        };
      });
    return {
      order,
      key,
      unit:
        id === 0 && key.endsWith("tint")
          ? "radius / degrees"
          : /tint/i.test(label) && id === 0
            ? "radius / degrees"
            : /Kelvin/.test(key)
              ? "K"
              : /Exposure|EV$/.test(key)
                ? "EV"
                : key === "Hue"
                  ? "degrees"
                  : id === 7 && key.includes("/")
                    ? "normalized pair"
                    : "raw",
      label,
      text: text === label ? undefined : text,
      widgets,
    };
  });
  return {
    file,
    sha: hash(bytes),
    supplement,
    addGlobalOnly: region
      ? JSON.parse(fs.readFileSync(".private/cap118/preview/0.json"))
          .add.state.controls.slice(2)
          .map((x) => [
            x.label,
            x.inputs.filter((y) => y.type === "number").map((y) => y.value),
          ])
      : undefined,
    role: region ? "diagnostic, not Add" : fresh ? "CAP174 Add" : "CAP118 Add",
    fields,
    notes: notes[id],
  };
}
// Use responsive contexts. The endpoint probe is a local stability check only.
function coupled(id, key) {
  if (id === 0)
    return {
      Model: ["ZoneMix", "Pivot"].includes(key) ? "Classic" : "Oklab",
      Shadows: "#2060e0",
      Blacks: "#f05040",
      Mids: "#208050",
      Highlights: "#8f4060",
      Specular: "#456080",
      ZoneMix: 0.3,
    };
  if (id === 1)
    return {
      HueVsHue: [
        [0, 50],
        [50, 70],
        [100, 50],
      ],
      HueVsSaturation: [
        [0, 50],
        [50, 65],
        [100, 50],
      ],
      Shift: 20,
    };
  if (id === 3) return { Exposure: 1.2 };
  if (id === 8) return { Red: 1.5, Green: 0.8, Blue: 1.3 };
  if (id === 10) return { Contrast: 2, Pivot: 0.22 };
  if (id === 12) return { Gradient: "Smooth", Range: true, Edges: true };
  if (id === 13)
    return {
      Mode: key === "EdgeCutoff" ? "Contour" : "Edge",
      Distance: 4,
      Offset: key === "Distance" ? 2 : 0,
      Outline: ["Distance", "Offset"].includes(key) ? 0 : 2,
    };
  return {};
}
function renderBytes(l, x = inputs[0]) {
  return render(x, graph([l])).data;
}
function check(id, key, c) {
  const sample = layer(id, coupled(id, key)),
    p = sample.params;
  const probe = (l) =>
    Buffer.concat(inputs.map((x) => Buffer.from(renderBytes(l, x))));
  const before = probe(sample),
    initial = p[key];
  let values = [
    c.min,
    c.value,
    c.min + Math.round((0.37 * (c.max - c.min)) / c.step) * c.step,
    c.max,
  ];
  let seen = new Set();
  for (const v of new Set(values.map((x) => +x.toFixed(7)))) {
    p[key] = v;
    const after = probe(sample);
    assert.deepEqual(probe(reopen(graph([sample])).layers[0]), after, id + key);
    for (let i = 3; i < before.length; i += 4)
      assert.equal(after[i], before[i]);
    seen.add(hash(after));
    p[key] = initial;
    assert.deepEqual(probe(sample), before);
  }
  assert(seen.size > 1, id + " " + key + " no response");
  return {
    context: coupled(id, key),
    distinct: seen.size,
    values: [...new Set(values.map((x) => +x.toFixed(7)))],
  };
}
const inventory = specs.slice(0, 16).map(({ id, name, controls }) => {
  const add = layer(id),
    reset = resetOperator(structuredClone(add));
  assert.deepEqual(reset, add);
  const fields = contracts[id].flatMap((g) => g.fields);
  const inspector = fields.map((f) => {
    const { key, widget, control: c } = f,
      visible = included(add, f);
    return {
      key,
      widget,
      ...c,
      panelOverride:
        id === 13
          ? {
              Outline: "v2 max max(10,saved); radius plateau at 8",
              Offset: "v2 min min(0,saved)",
              Distance: "v2 unit /255",
            }[key]
          : undefined,
      visibleOnAdd: visible,
      reason: inactive(id, key, add.params) || undefined,
      probe: c.type === "number" ? check(id, key, c) : undefined,
    };
  });
  const factory = [];
  for (const r of catalog)
    for (const l of r.node.layers.filter((l) => l.id === id)) {
      const {
        slot,
        enabled,
        archived,
        blend,
        opacity,
        masks,
        operatorVersion,
        params,
        legacy10,
        legacy9,
      } = l;
      const edited = layer(id, {}, { blend, opacity, masks });
      const blocked = [];
      for (const f of fields) {
        if (included(l, f) && !inactive(id, f.key, params))
          edited.params[f.key] = structuredClone(params[f.key]);
        else if (
          JSON.stringify(params[f.key]) !== JSON.stringify(add.params[f.key])
        )
          blocked.push(f.key);
      }
      const current = !(legacy9 || legacy10 || archived);
      const same =
        enabled && current
          ? inputs.every((x) =>
              Buffer.from(renderBytes(l, x)).equals(
                Buffer.from(renderBytes(edited, x)),
              ),
            )
          : null;
      assert.notEqual(same, false, l.slot);
      factory.push({
        ref: r.ref,
        slot,
        enabled,
        archived,
        legacy9,
        legacy10,
        operatorVersion,
        flags: operatorFlags(l),
        blend,
        opacity,
        masks,
        overrides: Object.fromEntries(
          Object.entries(params).filter(
            ([k, v]) => JSON.stringify(v) !== JSON.stringify(add.params[k]),
          ),
        ),
        hiddenDelta: blocked,
        visibleFieldsExact: same,
      });
    }
  console.log(
    id,
    name,
    factory.filter((x) => x.enabled).length,
    "unresponsive",
    inspector
      .filter((x) => x.probe?.distinct === 1)
      .map((x) => x.key)
      .join(","),
    "hiddenMismatch",
    factory
      .filter((x) => x.visibleFieldsExact === false)
      .map((x) => x.slot + " " + x.hiddenDelta),
  );
  return {
    id,
    name,
    native: read(id),
    add,
    resetSame: true,
    inspector,
    factory,
  };
});
fs.writeFileSync(
  "qa/v101/contracts174.json",
  JSON.stringify(
    {
      format:
        "Add is the baseline for overrides. Readback bounds are raw input attributes. Empty options or widgets and missing checked state are UNKNOWN. Visible fields copied with resolved wrapper on two identical isolated inputs, no claim of full preset or pointer parity. Probe distinct is a local response count.",
      inventory,
    },
    null,
    2,
  ) + "\n",
);
