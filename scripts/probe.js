import "./capture/preload.js";
import {
  root as resultsRoot,
  scratch,
  identity,
  artifact,
  hash,
} from "../scripts/case.js";
fs.mkdirSync(resultsRoot, { recursive: true });
import { chartPath } from "../scripts/inputs.js";
import { createCanvas } from "@napi-rs/canvas";
import { specs } from "../app/src/spec.js";
import { graph, layer } from "../app/src/graph.js";
import { render } from "../app/src/render.js";
import { decode } from "fast-png";
import fs from "node:fs";
globalThis.OffscreenCanvas = createCanvas;
const path = chartPath();
const synthetic = path.endsWith("/raster-ramp.png");
let chart = decode(fs.readFileSync(path));
const small = {
  width: 128,
  height: 128,
  data: new Uint8ClampedArray(128 * 128 * 4).map(
    (v, i) =>
      chart.data[((i / 512) | 0) * 8192 + ((i % 512) >> 2) * 16 + (i % 4)],
  ),
};
// Keep transparency-dependent controls measurable without the private chart.
if (synthetic)
  for (let i = 3; i < small.data.length; i += 4) {
    if ((i >> 2) % 128 < 16) small.data[i] = 96;
  }
let rows = [];
let blocks = { ...small, data: small.data.slice() };
for (let y = 0; y < 128; y++)
  for (let x = 0; x < 128; x++) {
    let j = (y * 128 + x) * 4;
    let q = x % 24 < 10 && y % 24 < 10 ? 255 : (x * 71 + y * 59) % 190;
    blocks.data.set([q, q, q, 255], j);
  }
// Small independent channel ramps. Even the largest tested row sum
// stays below 255, so a saturated Add cannot hide a working coefficient.
const colors = { ...small, data: small.data.slice() };
for (let j = 0; j < colors.data.length / 4; j++)
  colors.data.set([j % 128, (j >> 7) % 128, (j * 43) % 128, 255], j * 4);
// Output mapping compresses only channels that would exceed the gamut.
// Use independent ramps rather than relying on the chart to trigger clipping.
const bright = { ...small, data: small.data.slice() };
for (let j = 0; j < bright.data.length / 4; j++)
  bright.data.set([128 + (j % 128), 2 * (j >> 7), 64, 255], j * 4);
const diff = (a, b) => a.reduce((n, x, j) => n + (x !== b[j]), 0);
const tone177 = process.argv.includes("--tone177");
const tone176 = process.argv.includes("--tone176");
const tone175 = process.argv.includes("--tone175");
for (let s of specs) {
  if (tone177 && ![0, 1, 4, 5, 13, 14].includes(s.id)) continue;
  if (tone176 && ![9, 12].includes(s.id)) continue;
  if (tone175 && ![10, 12].includes(s.id)) continue;
  if (process.argv.includes("--matrix-threshold") && ![6, 13].includes(s.id))
    continue;
  let l = layer(s.id),
    run = (node, fixture = s.id === 74 ? blocks : small) =>
      render(
        fixture,
        graph([node]),
        null,
        {
          alternative: small,
          probe: {
            ...blocks,
            width: 64,
            data: small.data.slice(-64 * 128 * 4),
          },
        },
        ["ShowZones", "DebugMask", "ShowClipping"].some((k) => node.params[k])
          ? {
              uid: node.uid,
              key: ["ShowZones", "DebugMask", "ShowClipping"].find(
                (k) => node.params[k],
              ),
            }
          : null,
      ).data;
  let base = run(l),
    again = run(l);
  let row = {
    fixture:
      s.id === 74
        ? "synthetic blocks"
        : synthetic
          ? "generated ramp + alpha"
          : "chart stride 4",
    name: s.name,
    id: s.id,
    defaultChange: diff(base, s.id === 74 ? blocks.data : small.data),
    noise: diff(base, again),
    controls: {},
  };
  for (let [key, c] of Object.entries(s.controls)) {
    if (c.options && new Set(c.options).size !== c.options.length)
      throw Error(s.name + " duplicate " + key);
    let a = structuredClone(l);
    const mapping = s.id === 10 && key === "OutputMapping";
    if (mapping)
      Object.assign(a.params, { Contrast: 2, Pivot: 0.22, Gamma: 2.24 });
    const redRow = s.id === 6 && ["RR", "RG", "RB"].includes(key);
    if (redRow)
      Object.assign(a.params, { RR: 0.2, RG: 0.2, RB: 0.2, OffsetR: 0.1 });
    const outline =
      s.id === 13 && ["OutlineType", "OutlineStrength"].includes(key);
    const distance = s.id === 13 && key === "Distance";
    if (distance) Object.assign(a.params, { Mode: "Source Edge", Offset: 2 });
    if (outline) Object.assign(a.params, { Mode: "Edge", Outline: 3 });
    // Both luma and per-channel transfer are identity at neutral Levels.
    if (s.id === 7 && key === "LumaOnly") a.params.Gamma = 1.34;
    if (s.id === 8 && key.endsWith("Midpoint"))
      a.params[key.slice(0, -8)] = 1.5;
    if (s.id === 40 && key === "Angle") a.params.Distance = 6;
    if (s.id === 49 && key === "Background") a.params.BackgroundAlpha = 1;
    if (s.id === 30 && key === "Swatches") a.params.Palette = "Custom";
    if (s.id === 4 && key === "PreserveLightness") a.params.Hue = 95;
    if (s.id === 3 && ["Gamma", "GamutMapping"].includes(key))
      a.params.Exposure = 1.6;
    if (s.id === 2 && ["ApplyMode", "Interpolation"].includes(key))
      a.params.Master = [
        [0, 0],
        [31, 62],
        [100, 100],
      ];
    if (s.id === 36 && key === "Mismatch") a.params.QuantDamage = 0.6;
    if (s.id === 34 && ["Stage", "PatchSize", "PatchMode"].includes(key))
      a.params.PatchAmount = 0.8;
    if (
      s.id === 35 &&
      ["MergeDepth", "MergeSource", "MergeInvert"].includes(key)
    )
      a.params.MergeCutoff = 0.58;
    if (c.when) a.params[c.when[0]] = c.when[1];
    // Black ink and white outside make Multiply identical to Ink.
    if (s.id === 13 && key === "InkBlend") a.params.Ink = "#1465b2";
    if (s.id === 13 && key === "Paper") a.params.Mode = "Fill";
    if (s.id === 25 && key === "Composite") a.params.Color = "#804020";
    if (s.id === 13 && key === "Outline") a.params.Mode = "Edge";
    if (s.id === 34 && key === "Key") a.params.MaskBy = "Key";
    if (s.id === 73 && key === "Outline") a.params.Stroke = 3;
    if ([44, 65].includes(s.id) && key === "Seed") a.params.Map = "Grain";
    if (s.id === 75 && key === "Scale") a.params.Source = "Lines";
    if (s.id === 55 && key === "Backing") a.params.Opaque = true;
    if (c.any) a.params[c.any[0][0]] = c.any[0][1];
    if (s.id === 25 && key === "Angle") a.params.Aspect = 1.5;
    if (s.id === 59 && key === "GrainSize") a.params.Grain = 0.5;
    if (s.id === 0 && ["Blacks", "Specular", "Falloff", "Pivot"].includes(key))
      a.params.ZoneMix = 1;
    if (s.id === 34 && key === "Seed") a.params.Breaks = 0.25;
    if (s.id === 35) {
      if (["Seed", "NoiseSize"].includes(key)) {
        a.params.Layout = "Random";
        a.params.TransformSource = "Random";
      }
      if (key === "TransformSource") a.params.TileNoise = 0.3;
      if (key === "ShowVisible") Object.assign(a.params,{Hidden: .5, Reveal: true});
      if (["Reveal", "Background"].includes(key)) a.params.Hidden = 0.4;
      if (["MarkerSize", "MarkerColor"].includes(key))
        a.params.Marker = "Circle";
    }
    if (s.id === 55 && key === "CloudSize") a.params.Mottling = 0.5;
    if (s.id === 60 && key === "Seed") a.params.Ragged = 0.5;
    if (s.id === 27 && key === "Seed") a.params.Grain = 0.5;
    if (s.id === 42 && key === "Seed") a.params.Irregularity = 0.5;
    if (s.id === 43 && key === "KeySpace")
      Object.assign(a.params, {
        ColorKey: true,
        Key: "#ff2244",
        Tolerance: 0.4,
      });
    if (s.id === 43 && key === "Rotation") a.params.Shape = "Brush";
    if (s.id === 66 && key === "Rotation") a.params.Aspect = 1.8;
    if (s.id === 73 && key === "LineHeight") a.params.Text = "A\nB";
    if ([44, 59, 65].includes(s.id)) {
      if (a.params.Map === "Scan")
        Object.assign(a.params, { Scan: "probe", Zoom: 0.6 });
      if (key === "Scan") a = structuredClone(l);
      if (s.id === 59 && key === "Map") a.params.Scan = "probe";
    }
    if (s.id === 75) {
      if (["Fit", "Zoom"].includes(key))
        Object.assign(a.params, { Scan: "probe", Zoom: 0.6 });
      if (["BlendIf", "Shoulder"].includes(key)) a.params.Low = 0.5;
      if (key === "Scan") a.params.Source = "Base";
    }
    if (c.type === "scan") {
      a.params.Scan = "alternative";
      if (s.id === 43) a.params.Shape = "Sprite";
      else a.params[s.id === 75 ? "Source" : "Map"] = "Scan";
    }
    if (c.options?.some((o) => o === "Scan" || o === "Sprite"))
      a.params.Scan = "probe";
    if (s.id === 43 && key.startsWith("Shadow") && key !== "ShadowOpacity")
      a.params.ShadowOpacity = 0.8;
    if (s.id === 36 && ["QValue", "Target", "QPosition"].includes(key))
      a.params.QuantDamage = 0.8;
    if (s.id === 53 && ["Phase", "Frequency"].includes(key))
      a.params.Amplitude = 100;
    if (s.id === 46 && ["NoiseSize", "Seed"].includes(key))
      a.params.NoiseBlend = 1;
    if (s.id === 34 && key === "ColorBands") a.params.StripeMix = 1;
    if (s.id === 68 && key === "MaskRotation") a.params.MaskStretch = 2;
    if (s.id === 26 && key === "Saturation") a.params.Priority = 1;
    if (s.id === 0 && key === "SpecularSat") a.params.HighlightSpecular = 0.75;
    if (
      s.id === 0 &&
      [
        "Falloff",
        "BlackShadow",
        "ShadowLight",
        "LightHighlight",
        "HighlightSpecular",
      ].includes(key)
    )
      Object.assign(a.params, {
        ShadowsEV: 1,
        BlacksEV: -1,
        MidsEV: -0.5,
        HighlightsEV: 0.8,
        SpecularEV: -1,
      });
    if (s.id === 0 && ["Strength", "PreserveLightness"].includes(key))
      a.params.Tint = "#ff5533";
    if (s.id === 34 && key === "ColorAmount") a.params.ColorMode = "Rainbow";
    if (s.id === 8 && key.endsWith("Midpoint"))
      a.params[key.slice(0, -8)] = 1.5;
    if (s.id === 40 && key === "Angle") a.params.Distance = 6;
    if (s.id === 49 && key === "AxisAngle") a.params.Axes = 4;
    if (
      s.id === 52 &&
      [
        "BackgroundAlpha",
        "Background",
        "DepthKey",
        "DepthValue",
        "DepthInvert",
        "DepthRange",
      ].includes(key)
    )
      Object.assign(a.params, { RotateY: 30, BackgroundAlpha: 0.5 });
    if (s.id === 52 && key === "BackgroundAlpha") a.params.BackgroundAlpha = 0;
    if (s.id === 67 && key === "Decay") a.params.Passes = 2;
    if (s.id === 74 && ["LineWidth", "LineColor"].includes(key))
      a.params.Connections = "Solid";
    if (s.id === 74 && key === "CaptionPosition") a.params.Caption = true;
    if (
      s.id === 75 &&
      [
        "Despill",
        "Key",
        "Tolerance",
        "KeyEnabled",
        "Softness",
        "Channel",
        "Rotation",
        "Matte",
        "InvertMatte",
      ].includes(key)
    )
      Object.assign(a.params, {
        Source: "Scan",
        Scan: "probe",
        Key: "#777777",
        Tolerance: 0.35,
        Softness: 0.5,
      });
    if (s.id === 12 && ["Shadows", "Middle", "Highlights", "EdgeStrength"].includes(key))
      a.params.Gradient = "Linear";
    if (s.id === 27 && ["EdgeWidth", "EdgeThreshold"].includes(key))
      a.params.Edges = "Ink";
    if (
      s.id === 35 &&
      ["ActivationInvert", "ActivationSoftness", "ActivationSource"].includes(
        key,
      )
    )
      a.params.Activation = 0.4;
    if (
      s.id === 35 &&
      [
        "ShowHidden",
        "HideSource",
        "HideInvert",
        "BackgroundSource",
        "BackgroundCutoff",
        "BackgroundInvert",
      ].includes(key)
    )
      Object.assign(a.params, { Hidden: 0.7, BackgroundCutoff: 0.45 });
    if (s.id === 55 && key === "FiberColor") a.params.FiberAmount = 0.5;
    if (s.id === 55 && key === "FeltSize") a.params.Felt = 0.5;
    if (s.id === 0 && ["ZoneMix", "Pivot", "Model"].includes(key))
      Object.assign(a.params, {
        Model: key === "Model" ? "Oklab" : "Classic",
        Blacks: "#ff6644",
        Highlights: "#4499ff",
        Shadows: "#ffee99",
        ZoneMix: key === "ZoneMix" ? 0 : 1,
      });
    if (s.id === 14 && key === "Normalize") a.params.Red = 1.2;
    if (s.id === 12 && key === "Range")
      Object.assign(a.params, { Low: 0.4, High: 0.6 });
    if (s.id === 40 && key.startsWith("Center")) a.params.Stretch = 1.2;
    if (s.id === 75 && key === "Despill")
      Object.assign(a.params, {
        KeyEnabled: true,
        Key: "#00ff00",
        Tolerance: 0.4,
        Softness: 0.7,
      });
    if (s.id === 34 && key === "ColorStage") a.params.ColorMode = "Rainbow";
    // Neutral Add is identity: expose the band with one fixed upstream shift.
    if (
      s.id === 1 &&
      [
        "Target",
        "Width",
        "Model",
        "HueSoftness",
        "LumaSoftness",
        "Amount",
      ].includes(key)
    )
      a.params.Shift = 60;
    // Softness smooths its own curve, so a flat curve is an inactive probe.
    if (s.id === 1 && ["HueSoftness", "LumaSoftness"].includes(key))
      a.params[key === "HueSoftness" ? "HueVsHue" : "HueVsLight"] =
        [[0, 35], [50, 70], [100, 35]];
    if (s.id === 58 && key === "NormalizedRegistration") a.params.ShiftX = 0.01;
    if (s.id === 75 && ["Fit", "Zoom"].includes(key))
      Object.assign(a.params, { Source: "Scan", Scan: "probe", Zoom: 0.6 });
    let b = structuredClone(a),
      v = c.value;
    b.params[key] =
      c.type === "swatches"
        ? ["#aa5500", "#00ffff", "#000000"]
        : c.type === "patterns"
          ? [0, 18, 37]
          : c.type === "stops"
            ? [
                { at: 0, color: "#fff000", mid: 0.4, mode: "Linear" },
                { at: 1, color: "#000000", mid: 0.6, mode: "Smooth" },
              ]
            : c.type === "scan"
              ? "probe"
              : c.type === "select"
                ? c.options.find((o) => o !== a.params[key])
                : c.type === "color"
                  ? "#28fc14"
                  : c.type === "curve"
                    ? [
                        [0, 90],
                        [100, 10],
                      ]
                    : c.type === "boolean"
                      ? !v
                      : c.type === "text"
                        ? key === "Offsets"
                          ? ".52,.2"
                          : "1A7"
                        : c.step === 1
                          ? Math.round(c.min + (c.max - c.min) * 0.78)
                          : c.min + (c.max - c.min) * 0.78;
    // The storage contract also admits legacy values. Exercise the
    // current Inspector within the observed travel of the new controls.
    const panelValues = {
      35: { StretchX: 2, StretchY: 0.5 },
      40: { Stretch: -1 },
      52: { RotateZ: 50.4 }, // 78% of the current −90…90° panel
      66: { Samples: 780 },
      76: { Size: 2.35, Shadows: 0.37, Mids: 0.78, Highlights: 0.42 },
      42: {
        Facets: 13,
        Scale: 2.38,
        Chroma: 0.78,
        Seed: 79,
        TiltX: 101,
        TiltY: 101,
        Refraction: 2.09,
        Proximity: 0.62,
      },
    };
    if (Object.hasOwn(panelValues[s.id] ?? {}, key))
      b.params[key] = panelValues[s.id][key];
    if (
      s.id === 58 &&
      a.params.NormalizedRegistration &&
      /^Shift[A-D]?[XY]$/.test(key)
    )
      b.params[key] = -0.007;
    if (s.id === 58 && key === "AYellow") b.params.AYellow = -1;
    if (s.id === 26 && key === "Saturation") b.params.Saturation = 0;
    if (s.id === 35 && key === "MergeDepth") b.params.MergeDepth = 0;
    if (s.id === 34 && key === "High") b.params.High = 0.3;
    if (s.id === 34 && key === "Segment") b.params.Segment = 5;
    if (s.id === 60 && key === "InkLimit") b.params.InkLimit = 0.35;
    if (
      Object.keys(b.params).some(
        (k) =>
          k !== key &&
          JSON.stringify(a.params[k]) !== JSON.stringify(b.params[k]),
      )
    )
      throw Error("Multiple fields changed: " + key);
    // The generated ramp lacks contrast across adjacent samples for
    // MacPaint's edge threshold. Keep A, B, options and repeats on one input.
    const edgeProbe =
      outline ||
      distance ||
      (s.id === 27 && ["Edges", "EdgeThreshold"].includes(key));
    const sample = (node) =>
      run(node, mapping ? bright : redRow ? colors : edgeProbe ? blocks : undefined);
    let x = sample(a),
      y = sample(b),
      changed = diff(x, y),
      noise = diff(y, sample(b)) + diff(x, sample(a));
    if ((redRow || outline || distance || mapping) && (!changed || noise))
      throw Error("Unresponsive or unstable probe: " + s.name + " / " + key);
    let options;
    if (c.options)
      options = Object.fromEntries(
        c.options.map((option) => {
          const node = structuredClone(a);

          node.params[key] = option;
          const out = sample(node);
          return [
            option,
            {
              changedBytes: diff(x, out),
              repeatDelta: diff(out, sample(node)),
            },
          ];
        }),
      );
    row.controls[key] = {
      fixture: mapping
        ? "RGB ramps R128-255 G0-254 B64"
        : redRow
        ? "RGB ramps 0-127"
        : edgeProbe
          ? "synthetic blocks"
          : row.fixture,
      options,
      A: a.params[key],
      B: b.params[key],
      context: Object.fromEntries(
        Object.entries(a.params).filter(
          ([k, v]) => JSON.stringify(v) !== JSON.stringify(l.params[k]),
        ),
      ),
      changedBytes: changed,
      repeatDelta: noise,
    };
    if (!changed || noise) console.log(s.id, s.name, key, changed, noise);
  }
  rows.push(row);
}
const filename = tone177 ? "tone177.json" : tone176 ? "tone176.json" : tone175 ? "tone175.json" : process.argv.includes("--matrix-threshold")
  ? "matrix-threshold.json"
  : "controls.json";
fs.writeFileSync(resultsRoot + filename, JSON.stringify(rows, null, 2));
console.log(
  rows.length,
  rows.filter((x) => !x.defaultChange || x.noise).map((x) => x.name),
);
