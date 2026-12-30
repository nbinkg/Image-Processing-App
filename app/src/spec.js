import { extraScreens } from "./dither.js";
import names from "./names.json" with { type: "json" };
export { names };
export const specs = [];
const n = (value, min = 0, max = 1, step = 0.01, unit = "") => ({
    value,
    min,
    max,
    step,
    unit,
    type: "number",
  }),
  int = (v, m = 1, M = 100, u = "") => n(v, m, M, 1, u),
  px = (v, M = 100) => int(v, 0, M, "px"),
  angle = (v = 0) => int(v, -180, 180, "°"),
  seed = int(27, 0, 9999),
  opt = (s) => ({
    value: s.split("|")[0],
    options: s.split("|"),
    type: "select",
  }),
  when = (control, key, value) => ({ ...field(control), when: [key, value] }),
  field = (v) =>
    typeof v === "object"
      ? Array.isArray(v)
        ? { type: "curve", value: v }
        : v
      : {
          value: v,
          type:
            typeof v === "boolean"
              ? "boolean"
              : v.startsWith("#")
                ? "color"
                : "text",
        };
const add = (id, description, controls, mode = "direct") => {
  let [name, category, ref] = names[0][id];
  specs[id] = {
    id,
    name,
    category,
    ref,
    description,
    mode,
    controls: Object.fromEntries(
      Object.entries(controls).map(([k, v]) => [
        k,
        { ...field(v), label: k.replace(/([a-z])([A-Z])/g, "$1 $2") },
      ]),
    ),
  };
};
export const defaults = (id) =>
  structuredClone(
    Object.fromEntries(
      Object.entries(specs[id].controls).map(([k, v]) => [
        k,
        structuredClone(v.value),
      ]),
    ),
  );
const identity = [
  [0, 0],
  [100, 100],
];
add(2, "Map tone through master, then RGB curves.", {
  Master: identity,
  Red: identity,
  Green: identity,
  Blue: identity,
});
add(13, "Cut at a luminance level or outline its crossings.", {
  Mode: opt("Fill|Edge|Contour"),
  Threshold: int(128, 0, 255, "/255"),
  Outline: px(1, 12),
  Ink: "#101016",
  Paper: "#ffffff",
});
add(
  35,
  "Resample inside tiles. Guides stay fixed.",
  {
    Density: int(4, 1, 64, "cells"),
    Aspect: n(0, -1, 1),
    UVx: n(0.35, -3, 3, 0.01, "tiles"),
    UVy: n(-0.4, -3, 3, 0.01, "tiles"),
    Seed: seed,
    Scale: n(1, 0.1, 4),
    Rotate: angle(),
    Wrap: true,
    Layout: opt("Random|Mapped"),
    Offsets: when("0,0", "Layout", "Mapped"),
    Guide: opt("Lattice|Frames|Off"),
    Stroke: n(2, 0, 30, 0.1, "px"),
    Gap: when(px(4, 60), "Guide", "Frames"),
    Color: "#ffffff",
  },
  "seed",
);
let inks = {};
for (let [i, k] of [..."CMYK"].entries()) {
  inks[k] = true;
  inks[k + "Angle"] = when(angle([15, 75, 0, 45][i]), k, true);
  inks[k + "Ink"] = when(
    ["#1174bc", "#fa2784", "#ffdb18", "#171619"][i],
    k,
    true,
  );
}
add(
  60,
  "Screen process inks at independent angles. Solo K Round and Line count cells along the height. Other screens count along the short side.",
  {
    Frequency: int(55, 2, 600, "cells"),
    InkMix: n(1),
    Gain: n(0.05, -0.25, 0.4, 0.005),
    Shape: opt("Round|Square|Line|Hatch"),
    Paper: "#f0f2f5",
    Opaque: true,
    Black: n(0.84),
    ...inks,
  },
);
const strength = n(0.65),
  amount = n(1, 0, 2),
  gamma = n(1, 0.1, 3),
  center = { CenterX: n(0.5), CenterY: n(0.5) },
  grain = {
    Amount: n(0.32),
    Size: n(1, 0.5, 12, 0.5, "px"),
    Chroma: n(0.2),
    Seed: seed,
  },
  map = {
    Map: opt("Fold|Grain|Glass|Wave|Luma|Lines"),
    Scale: int(48, 1, 240, "px"),
    Seed: seed,
  },
  tone = { Shadows: "#15214a", Highlights: "#ffb760" },
  color = "#fff5e0",
  fall = n(0.4),
  radius = px(8, 60),
  direction = { Angle: angle(15), Length: px(20, 120) },
  boost = n(1, 0, 4),
  cut = int(160, 0, 255),
  bias = n(0.18, -1, 1),
  hue = angle(30);
add(
  0,
  "Tint shadows, mids and highlights independently and adjust overall exposure.",
  {
    Shadows: "#254062",
    Mids: "#fa9979",
    Highlights: "#ffeeac",
    Strength: n(0.26),
    Exposure: n(0, -4, 4, 0.05, "EV"),
    Saturation: amount,
  },
);
add(1, "Shift hue in a selected hue band with feathered edges.", {
  Target: angle(0),
  Width: int(105, 5, 180, "°"),
  Shift: angle(65),
  Saturation: amount,
  Light: bias,
});
add(
  3,
  "Adjust stops in gamma-corrected space. Gamma 1 doubles the signal per stop.",
  {
    Exposure: n(0, -5, 5, 0.05, "EV"),
  },
);
add(4, "Rotate hue and scale saturation.", {
  Hue: int(0, -180, 360, "°"),
  Saturation: n(1, 0, 5),
});
add(5, "Balance red, green and blue in a tonal range.", {
  Zone: opt("All|Shadows|Highlights|Mids"),
  Red: bias,
  Green: n(0, -1, 1),
  Blue: n(-0.12, -1, 1),
});
add(
  6,
  "Mix input RGB into each output channel.",
  Object.fromEntries(
    [..."RGB"].flatMap((a) =>
      [..."RGB"].map((b) => [
        a + b,
        n(a === b ? 0.8 : a + b === "RB" ? 0.5 : 0.12, -2, 2),
      ]),
    ),
  ),
);
add(7, "Stretch input range with midpoint gamma and optional inversion.", {
  Black: int(0, 0, 255),
  White: int(255, 0, 255),
  Gamma: n(1, 0.2, 5),
  Invert: false,
});
add(8, "Adjust per-channel gain and common gamma.", {
  Red: n(1.2, 0, 3),
  Green: amount,
  Blue: n(0.85, 0, 3),
  Gamma: gamma,
});
add(9, "Warm or cool the image and adjust tint.", {
  Warmth: n(0.4, -1, 1),
  Tint: n(0, -1, 1),
});
add(10, "Change contrast about a pivot.", {
  Contrast: n(0.2, -2, 3, 0.1),
  Pivot: n(0.5),
});
add(11, "Map luminance to three color stops.", {
  ...tone,
  Middle: "#ff4669",
  Pivot: n(0.5, 0.01, 0.99),
  Shift: n(0, -1, 1),
  Mode: opt("Linear|Smooth|Constant"),
});
add(12, "False color from brightness with adjustable phase.", {
  Strength: n(1),
  Phase: n(0),
  Reverse: false,
});
add(14, "Mix channels into a tinted grayscale.", {
  Red: n(0.3),
  Green: n(0.59),
  Blue: n(0.11),
  Tint: "#ffffff",
});
add(15, "Interpolate two inks through a gamma curve.", {
  ...tone,
  Gamma: gamma,
});
for (let i of [16, 17, 18, 21, 22])
  add(
    i,
    [
      "Lift blacks with a warm cream cast.",
      "Remap green into red and suppress blue.",
      "Apply an S curve with warm highlights.",
      "",
      "",
      "Convert to silver tones with contrast.",
      "Fade shadows into a cool tint.",
    ][i - 16],
    { Stock: opt("Soft|Warm|Cool"), Amount: n(0.9), Contrast: n(1.1, 0, 2) },
  );
add(19, "Diffuse highlights into a warm halo.", {
  Threshold: cut,
  Radius: radius,
  Intensity: boost,
  Color: "#ff4922",
});
add(
  20,
  "Add coarse emulsion grain weighted toward midtones.",
  { ...grain, Midtones: n(0.7) },
  "seed",
);
add(23, "Radiate tinted rays from bright pixels.", {
  Threshold: int(192, 0, 255),
  Rays: int(6, 1, 12),
  Angle: angle(10),
  Length: px(36, 150),
  Intensity: n(1.8, 0, 6),
  Tint: color,
});
add(24, "Bloom highlights with a soft screen blend.", {
  Threshold: cut,
  Radius: px(12, 64),
  Intensity: boost,
});
add(25, "Shade the frame perimeter or fade to transparency.", {
  ...center,
  Radius: n(0.6, 0, 1.6),
  Softness: fall,
  Strength: strength,
  Color: "#100820",
  Transparent: false,
});
add(26, "Quantize a coarse raster to a small retro palette.", {
  Mode: opt("Color|Mono"),
  Scale: int(3, 1, 16, "px"),
  Dither: strength,
});
add(27, "Black and white patterned bitmap cells.", {
  Scale: int(2, 1, 20, "px"),
  Contrast: n(1.25, 0, 3),
  Pattern: opt("Weave|Dots|Bars"),
});
add(
  28,
  "Warp tracking lines with chroma delay and tape dropouts.",
  { Wobble: px(7), Bleed: px(5), Dropout: n(0.07), Seed: seed },
  "seed",
);
add(29, "Convert tiles to characters by local brightness.", {
  Size: int(11, 4, 80, "px"),
  Glyphs: " .:-=+*#%@",
  Original: true,
  Ink: when("#91ff81", "Original", false),
  Paper: "#131418",
  Contrast: n(1.2, 0, 3),
});
add(
  30,
  "Ordered or seeded palette quantization.",
  {
    Colors: int(4, 2, 18),
    Palette: opt("Ocean|Mono|Forest|Sunset|Game|Custom"),
    Dark: when("#152348", "Palette", "Custom"),
    Light: when("#faf6a2", "Palette", "Custom"),
    Strength: strength,
    Gamma: gamma,
    Scale: int(2, 1, 20, "px"),
    Pattern: opt("Bayer|Random|Cross"),
    Seed: when(seed, "Pattern", "Random"),
  },
  "seed",
);
add(31, "Curve the raster and modulate RGB phosphor lines.", {
  Curvature: n(0.22),
  Scanlines: n(0.48),
  Pitch: int(3, 1, 14, "px"),
  Phosphor: n(0.3),
});
add(
  32,
  "Simulate analog color delay and luma ringing.",
  { Bleed: px(5, 40), Ringing: n(0.5), Noise: n(0.2), Seed: seed },
  "seed",
);
add(33, "Sample a matrix of luminous cells.", {
  Scale: int(9, 2, 60, "px"),
  Gap: n(0.15, 0, 0.95),
  Round: true,
});
const by = opt("Brightness|Hue|Saturation|Key");
add(34, "Sort only contiguous eligible pixels along the selected direction.", {
  Angle: int(180, 0, 360, "°"),
  MaskBy: by,
  Low: n(0.18),
  High: n(0.86),
  Invert: false,
  SortBy: by,
  Key: "#ff0033",
});
add(
  36,
  "Simulate damaged compression blocks and quantized channel levels.",
  { Compression: n(0.6), Corruption: n(0.2), Mismatch: px(12), Seed: seed },
  "seed",
);
add(
  37,
  "Holding one frame leaves it unchanged. No still equivalent.",
  {},
  "motion",
);
add(
  38,
  "Modulate a carrier wave with local signal levels.",
  {
    Frequency: int(45, 1, 300),
    Amplitude: n(0.7),
    Phase: angle(),
    Angle: angle(),
    Sensitivity: n(2, 0, 10),
  },
  "seed",
);
add(
  39,
  "Displace random strips with a channel offset.",
  {
    Angle: angle(0),
    Strength: px(45, 200),
    Threshold: n(0.62),
    Height: int(9, 1, 90, "px"),
    Seed: seed,
  },
  "seed",
);
add(40, "Separate red and blue along an angle.", {
  Distance: px(6),
  Angle: angle(0),
});
add(41, "Draw straight bands or concentric rings.", {
  Mode: opt("Straight|Circle"),
  Pitch: int(10, 2, 120, "px"),
  Width: n(0.4),
  Angle: when(angle(45), "Mode", "Straight"),
  Color: "#181521",
});
add(42, "Mirror sectors and offset the refracted channels.", {
  Facets: int(7, 2, 24),
  Spin: angle(),
  Scale: n(1, 0.2, 3),
  Chroma: px(4, 40),
  ...center,
});
add(
  43,
  "Scatter shapes whose size follows image brightness.",
  {
    Pitch: int(12, 3, 100, "px"),
    Spread: n(0.45, 0, 2),
    Size: n(1, 0, 3),
    Shape: opt("Circle|Square|Star|Brush"),
    Original: false,
    Ink: when("#12131c", "Original", false),
    Paper: "#fff9ec",
    Seed: seed,
  },
  "seed",
);
add(
  44,
  "Offset texture coordinates with a procedural map.",
  { ...map, Amount: px(11), Angle: angle(28) },
  "seed",
);
add(45, "Refract through parallel ridges.", {
  Pitch: int(19, 2, 160, "px"),
  Refraction: px(10),
  Angle: angle(0),
  Chroma: px(2),
});
add(46, "Bend a grid within a soft radius.", {
  GridX: int(4, 1, 24),
  GridY: int(3, 1, 24),
  Strength: px(24),
  ...center,
  Radius: n(0.6, 0.01, 1),
});
add(
  47,
  "Shift square blocks by seeded offsets.",
  { Scale: int(18, 2, 150, "px"), Strength: px(21), Seed: seed },
  "seed",
);
add(
  48,
  "Distort with radial waves at a fixed phase.",
  { ...center, Frequency: int(8, 1, 80), Phase: angle(), Intensity: px(9) },
  "seed",
);
add(49, "Place, rotate and mirror the source.", {
  Scale: n(0.87, 0.05, 6),
  Rotation: angle(-8),
  Mirror: false,
  ...center,
  InputX: n(0.5),
  InputY: n(0.5),
  Transparent: true,
});
for (let i of [50, 51, 53, 54])
  add(
    i,
    {
      50: "Unwrap a circular image.",
      51: "Compress the image near a point.",
      53: "Twist near a point.",
      54: "Wrap the image into a disk.",
    }[i],
    {
      ...center,
      Radius: n(0.58, 0.05, 1.5),
      ...(i === 51
        ? { Pinch: n(0.65, -1, 1) }
        : { Angle: angle(i === 53 ? 130 : 10) }),
    },
  );
add(52, "Adjust vanishing perspective and shear.", {
  TiltX: n(0.35, -0.8, 0.8),
  TiltY: n(0.15, -0.8, 0.8),
  Shear: n(0.12, -0.75, 0.75),
});
add(
  55,
  "Tint the sheet with fibrous texture. Solid paper fills alpha.",
  {
    Paper: "#f2eded",
    Sheet: int(209, 32, 900),
    Grain: n(0.34),
    Fiber: n(0.4),
    Opaque: true,
    Backing: "#ffffff",
    Seed: seed,
  },
  "seed",
);
add(56, "Light a raised ridge from a luma or alpha contour.", {
  From: opt("Luma|Alpha"),
  Size: int(3, 1, 40, "px"),
  Depth: n(2, 0, 8),
  Angle: angle(40),
});
add(
  57,
  "Cut shifted fragments with ragged edges.",
  {
    Columns: int(3, 1, 32),
    Rows: int(4, 1, 32),
    Missing: n(0.13),
    Tear: px(5, 30),
    Shift: px(8),
    Paper: "#fff7ed",
    Seed: seed,
  },
  "seed",
);
add(
  58,
  "Separate up to four spot inks with independent registration.",
  {
    InkA: "#ff305c",
    InkB: "#1441c9",
    Paper: "#fff7df",
    ShiftX: int(3, -30, 30, "px"),
    ShiftY: int(1, -30, 30, "px"),
    Grain: n(0.17),
    Seed: seed,
  },
  "seed",
);
add(
  59,
  "Spread darker ink through a seeded absorption field.",
  {
    Spread: int(4, 1, 36, "px"),
    Intensity: n(0.8),
    Roughness: n(0.6),
    Seed: seed,
  },
  "seed",
);
add(
  61,
  "Blend scanned paper grain and low frequency shading.",
  {
    Mode: opt("White|Black"),
    Amount: n(0.4),
    Scale: int(35, 1, 180, "px"),
    Contrast: amount,
    Seed: seed,
  },
  "seed",
);
add(62, "Shade relief with a directional derivative.", {
  Angle: angle(45),
  Depth: n(1.7, 0, 8),
  Size: int(2, 1, 32, "px"),
  Color: n(0.16),
});
add(
  63,
  "Freeze a random pan and rotation.",
  { Pan: px(14), Rotation: angle(4), Seed: seed },
  "seed",
);
add(
  64,
  "Accumulate shifted copies of this frame. Actual history is unavailable.",
  {
    ...direction,
    Copies: int(6, 1, 20),
    Decay: n(0.82),
    Threshold: int(72, 0, 255),
    Mode: opt("Screen|Lighten|Mix"),
  },
  "history",
);
add(
  65,
  "Vary blur with a procedural depth field.",
  { ...map, Radius: radius, Strength: n(1) },
  "seed",
);
add(66, "Keep a focus ellipse sharp against a blurred field.", {
  ...center,
  Radius: n(0.22),
  Feather: n(0.2),
  Aspect: n(1, 0.1, 4),
  Strength: radius,
});
add(67, "Blend towards a circularly sampled soft edge.", {
  ...center,
  Radius: n(0.24),
  Strength: px(14),
});
add(68, "Average samples along a line.", direction);
add(69, "Average rotated samples around a point.", {
  ...center,
  Angle: angle(16),
});
add(70, "Average samples towards a vanishing point.", {
  ...center,
  Strength: n(0.21),
});
add(71, "Soften or accentuate local contrast.", {
  Radius: px(2, 18),
  Strength: n(1, -1, 4),
});
add(72, "Blur RGB with a separable Gaussian and preserve coverage.", {
  Radius: n(14, 0, 60, 0.01, "px"),
});
add(73, "Typeset a caption with system fonts.", {
  Text: "STILL",
  Size: int(72, 6, 650, "px"),
  Font: opt("sans-serif|serif|monospace"),
  Color: "#ffffff",
  Stroke: px(0, 20),
  Outline: "#121212",
  Rotation: angle(),
  ...center,
});
add(74, "Outline connected regions near a key color.", {
  Key: "#ffffff",
  Tolerance: n(0.28),
  Minimum: int(5, 1, 150, "cells"),
  Color: "#c9ff36",
  Stroke: int(2, 1, 15, "px"),
  Markers: true,
});
add(
  75,
  "Mix a procedural surface or the cropped input by luminance.",
  {
    Source: opt("Grain|Base|Fold|Wave|Glass|Lines|Frame"),
    Scale: int(35, 1, 200, "px"),
    Mix: n(0.35),
    Low: n(0),
    High: n(1),
    Seed: seed,
  },
  "seed",
);
add(
  76,
  "Add seeded monochrome or chromatic noise.",
  { ...grain, Amount: n(0.35, 0, 2) },
  "seed",
);

// Declarative extra conditions, any alternative may reveal the control.
for (let [id, key, rule] of [
  [13, "Outline", [["Mode", "Edge", "Contour"]]],
  [35, "Seed", [["Layout", "Random"]]],
  [35, "Color", [["Guide", "Lattice", "Frames"]]],
  [35, "Stroke", [["Guide", "Lattice", "Frames"]]],
  [
    34,
    "Key",
    [
      ["SortBy", "Key"],
      ["MaskBy", "Key"],
    ],
  ],
  [44, "Seed", [["Map", "Glass", "Grain"]]],
  [65, "Seed", [["Map", "Glass", "Grain"]]],
  [44, "Scale", [["Map", "Glass", "Grain", "Fold", "Wave", "Lines"]]],
  [65, "Scale", [["Map", "Glass", "Grain", "Fold", "Wave", "Lines"]]],
  [55, "Backing", [["Opaque", true]]],
  [75, "Seed", [["Source", "Grain", "Glass"]]],
  [
    75,
    "Scale",
    [["Source", "Grain", "Glass", "Fold", "Wave", "Lines", "Frame"]],
  ],
])
  specs[id].controls[key].any = rule;
export function visible(c, p) {
  return (
    (!c.when || p[c.when[0]] === c.when[1]) &&
    (!c.any || c.any.some(([k, ...values]) => values.includes(p[k])))
  );
}

// Raster 2 controls. Neutral extension values are also used when opening v1.
function extend(id, params, since = 2) {
  for (const [key, definition] of Object.entries(params))
    specs[id].controls[key] = {
      ...field(definition),
      label: key.replace(/([a-z])([A-Z])/g, "$1 $2"),
      since,
    };
}
const choices = (id, key, values) =>
  (specs[id].controls[key].options = [
    ...specs[id].controls[key].options,
    ...values.split("|"),
  ]);
specs[3].controls.Exposure.step = 0.01;
extend(13, {
  EdgeCutoff: n(0.31),
  Distance: px(0, 10),
  Offset: int(0, -10, 10, "px"),
  OutlineType: opt("Both|Inside|Outside"),
  OutlineStrength: n(1),
});
for (let k of ["Distance", "Offset", "OutlineType", "OutlineStrength"])
  specs[13].controls[k].any = [["Mode", "Edge", "Contour"]];
extend(35, {
  StretchX: n(1, 0.1, 4),
  StretchY: n(1, 0.1, 4),
  Irregularity: n(0, 0, 0.85),
  Variation: n(0),
  Hidden: n(0),
  Background: "#181818",
  Reveal: false,
  Marker: opt("Off|Circle|Square|Cross|Diamond|Triangle|Ring"),
  MarkerColor: "#ff3654",
  MarkerSize: int(4, 1, 42, "px"),
});
delete specs[35].controls.Seed.any;
choices(60, "Shape", "Diamond|Elliptical|Euclidean");
extend(60, {
  InkLimit: n(4, 0.1, 4, 0.01, "plates"),
  Ragged: n(0),
  Seed: seed,
});
for (let key of "CMYK")
  extend(60, {
    [key + "OffsetX"]: when(n(0, -40, 40, 0.1, "px"), key, true),
    [key + "OffsetY"]: when(n(0, -40, 40, 0.1, "px"), key, true),
    [key + "Coverage"]: when(n(1, 0, 2), key, true),
  });
extend(55, {
  Direction: angle(),
  FiberLength: int(4, 1, 64, "px"),
  Curl: n(0),
  Density: n(1),
  Mottling: n(0),
  CloudSize: int(24, 2, 160, "px"),
  Pattern: opt("Off|Wire|Laid|Linen|Canvas|Hammered"),
  PatternSize: int(8, 2, 64, "px"),
  Relief: n(0.4),
  LightAngle: angle(45),
  Sheen: n(0),
  InkTexture: n(0),
});
for (let key of ["PatternSize", "Relief", "LightAngle"])
  specs[55].controls[key].any = [
    ["Pattern", "Wire", "Laid", "Linen", "Canvas", "Hammered"],
  ];

specs[13].controls.EdgeCutoff.when = ["Mode", "Contour"];
export const zones = ["Blacks", "Shadows", "Mids", "Highlights", "Specular"];
extend(0, {
  Blacks: "#808080",
  Specular: "#808080",
  ZoneMix: n(0),
  Falloff: n(0.24, 0.05, 0.6),
  ShowZones: false,
});
for (let name of zones)
  extend(0, {
    [name + "EV"]: n(0, -4, 4, 0.01, "EV"),
    [name + "Sat"]: n(1, 0, 3),
  });
extend(11, { Stops: { type: "stops", value: [] }, Repeat: int(1, 1, 12) });
for (let name of ["TL", "TR", "BR", "BL"])
  extend(52, {
    [name + "X"]: n(name.endsWith("R") ? 1 : 0, -0.5, 1.5, 0.001),
    [name + "Y"]: n(name.startsWith("B") ? 1 : 0, -0.5, 1.5, 0.001),
  });
choices(75, "Source", "Scan");
extend(75, {
  Scan: { type: "scan", value: "", when: ["Source", "Scan"] },
  Fit: when(opt("Fill|Stretch|Tile"), "Source", "Scan"),
  Zoom: when(n(1, 0.05, 5), "Source", "Scan"),
  BlendIf: opt("Luminance|Red|Green|Blue|Alpha"),
  UnderLow: n(0),
  UnderHigh: n(1),
  Shoulder: n(0),
  InternalBlend: opt("Normal|Hard Light|Screen|Multiply|Overlay"),
});
export function inactive(id, key, p) {
  if (id === 13 && key === "Paper" && p.Mode.startsWith("Source "))
    return "Source modes preserve the input outside the ink. Choose Fill or Edge for a paper background.";
  if (id === 43 && p.SizeMode === "Range" && key === "Pitch")
    return "Range uses density in cells per short side.";

  if (
    id === 12 &&
    p.Gradient === "Heat" &&
    ["Shadows", "Middle", "Highlights"].includes(key)
  )
    return "Choose Smooth or Linear to customize the palette.";
  if (id === 35 && p.Layout === "Mapped" && key === "TransformSource")
    return "Mapped uses tile offsets.";
  if (id === 26 && key === "Saturation" && !p.Priority)
    return "Increase color priority.";
  if (id === 67 && key === "Decay" && p.Passes === 1) return "Increase Passes.";
  if (
    id === 27 &&
    p.Edges === "Off" &&
    ["EdgeWidth", "EdgeThreshold"].includes(key)
  )
    return "Select Ink or Shade.";
  if (id === 49 && key === "Background" && !p.BackgroundAlpha)
    return "Increase background opacity.";
  if (id === 49 && key === "AxisAngle" && !p.Axes) return "Enable axes.";
  if (
    id === 40 &&
    !p.RedX &&
    !p.BlueX &&
    !p.RedY &&
    !p.BlueY &&
    ["CenterX", "CenterY", "Stretch"].includes(key)
  )
    return "Set a channel offset first.";
  if (
    id === 55 &&
    ((key === "FiberColor" && !p.FiberAmount) ||
      (key === "FeltSize" && !p.Felt))
  )
    return "Increase Fiber Amount or Felt.";

  if (id === 42 && key === "Seed" && !p.Irregularity)
    return "Increase irregularity first.";
  if (
    id === 34 &&
    ["ColorAmount", "ColorStage"].includes(key) &&
    p.ColorMode === "Original"
  )
    return "Select Random or Rainbow.";
  if (id === 58 && key === "GrainSoftness" && !p.Grain)
    return "Increase grain first.";
  if (
    id === 30 &&
    key === "Colors" &&
    p.Palette === "Custom" &&
    p.Swatches?.length > 0
  )
    return "Add or remove a custom swatch.";

  if (
    id === 36 &&
    ["QPosition", "QValue", "Mismatch"].includes(key) &&
    !p.QuantDamage
  )
    return "Increase Quant Damage first.";
  if (id === 36 && key === "Mismatch" && !p.Dequantize)
    return "Enable Dequantize first.";
  if (id === 53 && ["Frequency", "Phase"].includes(key) && !p.Amplitude)
    return "Increase amplitude first.";
  if (id === 46 && ["Seed", "NoiseSize"].includes(key) && !p.NoiseBlend)
    return "Increase noise blend first.";
  if (id === 73 && key === "Size" && p.RelativeSize)
    return "Set relative size to zero for pixels.";
  if (
    id === 34 &&
    key === "ColorBands" &&
    !p.StripeMix &&
    p.ColorMode !== "Rainbow"
  )
    return "Increase stripe mix first.";
  if (
    id === 26 &&
    p.Mode === "Mono" &&
    ["Saturation", "Priority"].includes(key)
  )
    return "Choose a color mode.";

  if (id === 25 && key === "Angle" && p.Shape === "Ellipse" && p.Aspect === 1)
    return "Change Aspect or Shape to rotate an asymmetric vignette.";
  if (
    id === 66 &&
    key === "Rotation" &&
    p.Focus === "Ellipse" &&
    p.Aspect === (p.Samples ? 0 : 1)
  )
    return "Change Aspect or Focus first.";
  if (
    (id === 27 && key === "Seed" && !p.Grain) ||
    (id === 59 && key === "GrainSize" && !p.Grain)
  )
    return "Increase Grain first.";
  if (
    id === 34 &&
    key === "Seed" &&
    !p.Breaks &&
    !p.PatchAmount &&
    p.ColorMode !== "Random"
  )
    return "Increase Breaks first.";
  if (id === 42 && key === "Seed" && !p.Irregularity)
    return "Increase Irregularity first.";
  if (id === 43 && key === "Rotation" && !["Brush", "Sprite"].includes(p.Shape))
    return "Choose Brush to rotate the marks.";
  if (
    id === 0 &&
    p.Model === "Classic" &&
    ["Falloff", "Pivot"].includes(key) &&
    !p.ShowZones &&
    !p.ZoneMix &&
    zones.every((k) => p[k + "EV"] === 0 && p[k + "Sat"] === 1)
  )
    return "Set a zone adjustment or enable Show Zones first.";
  if (
    id === 75 &&
    ["BlendIf", "Shoulder"].includes(key) &&
    !p.Low &&
    !p.UnderLow &&
    p.High === 1 &&
    p.UnderHigh === 1 &&
    !p.Shoulder
  )
    return "Narrow the current or underlying range first.";
  if (id === 25 && p.Transparent && ["Composite", "Color"].includes(key))
    return "Turn off Transparent to tint.";
  if (
    id === 58 && !p.NormalizedRegistration &&
    ((!p.EnableA && ["InkA", "ShiftAX", "ShiftAY"].includes(key)) ||
      (!p.EnableB && ["InkB", "ShiftX", "ShiftY"].includes(key)))
  )
    return "Enable this ink to adjust it.";
  if (
    id === 34 &&
    ["Stage", "PatchSize", "PatchMode"].includes(key) &&
    !p.PatchAmount
  )
    return "Increase Patch Amount first.";
  if (
    id === 35 &&
    ["MergeDepth", "MergeSource", "MergeInvert"].includes(key) &&
    !p.MergeCutoff
  )
    return "Increase Merge Cutoff first.";
  if (id === 35) {
    if (key === "TileNoise" || key === "TileNoiseSize") {
      if (!["Lightness", "Saturation", "Edges"].includes(p.TransformSource))
        return "Choose Lightness, Saturation or Edges.";
      if (!p.Variation) return "Increase Variation.";
      if (key === "TileNoiseSize" && !p.TileNoise) return "Increase Tile Noise.";
    }
    if (p.Layout === "Mapped" && key === "Seed")
      return "Mapped uses the saved offsets. Choose Random to use Seed.";
    const hidden = p.HideInvert ? p.Hidden < 1 : p.Hidden > 0;
    if (key === "Background" && (!hidden || p.Reveal))
      return "Enable hidden tiles and turn off Reveal.";
    if (key === "Reveal" && !hidden) return "Enable hidden tiles.";
    if (key.startsWith("Marker") && key !== "Marker" && p.Marker === "Off")
      return "Choose a marker shape.";
  }
  if (id === 60 && key === "Seed" && !p.Ragged)
    return "Seed varies ragged edges. Increase Edge roughness first.";
  if (id === 55 && key === "CloudSize" && !p.Mottling)
    return "Increase Mottling first.";
  if (
    id === 0 &&
    p.Model === "Classic" &&
    ["Blacks", "Specular"].includes(key) &&
    !p.ZoneMix
  )
    return "Increase Zone Mix to use the outer tint swatches.";
  if (
    id === 11 &&
    p.Stops.length &&
    ["Shadows", "Highlights", "Middle", "Pivot", "Mode"].includes(key)
  )
    return "Edit the stops below, or reset the gradient.";
  if (id === 73 && key === "Outline" && !p.Stroke)
    return "Increase Stroke first.";
}

extend(0, { Pivot: n(0.5, 0.15, 0.85), Tint: "#808080" });
for (let id of [19, 24])
  extend(id, {
    Knee: n(0),
    Boost: n(1, 0, 5),
    BackgroundGain: n(1, 0, 2),
    Spread: n(0, 0, 4),
    Composite: opt("Screen|Add|Lighten"),
  });
extend(19, { GlobalDiffusion: px(0), Compensation: n(0) });
for (let id of [20, 76])
  extend(id, { Shadows: n(1, 0, 3), Mids: n(1, 0, 3), Highlights: n(1, 0, 3) });
extend(20, { Format: opt("Digital|8 mm|16 mm|35 mm"), Crystals: n(0) });
extend(23, {
  Knee: n(0),
  SampleDensity: int(8, 2, 60),
  AlternateLength: n(1, 0, 2),
  Falloff: n(1, 0.1, 5),
  EndTint: "#ffffff",
  GradientShift: n(0, -1, 1),
});
extend(25, {
  Shape: opt("Ellipse|Rectangle|Diamond"),
  Aspect: n(1, 0.1, 5),
  Angle: angle(),
  Composite: opt("Normal|Multiply|Screen"),
});
extend(26, {
  Raster43: false,
  Priority: n(0),
  Pattern: opt("Bayer|Lines|Checker"),
});
choices(26, "Mode", "Double Hi-Res");
extend(27, { Threshold: n(0.5), Grain: n(0), Seed: seed });
extend(28, { Tracking: n(0), Crease: n(0) });
extend(29, { Aspect: n(0.6, 0.2, 2), Threshold: n(0.5), Invert: false });
extend(30, { Distance: opt("Perceptual|RGB|Luma|Indexed"), Invert: false });
choices(30, "Pattern", "Dots|Lines|Checker");
extend(31, { ShadowMask: opt("Stripe|Slot|Triad"), Brightness: n(1, 0, 2) });
extend(32, { Scanlines: n(0), Warp: px(0, 20) });
extend(33, { Brightness: n(1, 0, 2), GridColor: "#0a0a0a" });
extend(34, { Reverse: false, Segment: px(0, 1000), Breaks: n(0), Seed: seed });
extend(36, { QuantDamage: n(0), Block: int(8, 2, 64, "px") });
extend(38, {
  Wave: opt("Sine|Square|Triangle|Saw"),
  Red: true,
  Green: true,
  Blue: true,
});
extend(41, { CenterX: n(0.5), CenterY: n(0.5), Offset: n(0) });
for (let k of ["CenterX", "CenterY"])
  specs[41].controls[k].when = ["Mode", "Circle"];
specs[41].controls.Angle.when = ["Mode", "Straight"];
extend(42, {
  Irregularity: n(0),
  Seed: seed,
  TiltX: n(0, -1, 1),
  TiltY: n(0, -1, 1),
  Roundness: n(0),
});
extend(43, { Threshold: n(1), Rotation: angle(-34), Variation: n(0) });
extend(45, {
  Pattern: opt("Sine|Triangle|Saw"),
  Reflection: n(0),
  Phase: angle(),
});
extend(56, {
  Invert: false,
  Direction: opt("Both|Inner|Outer"),
  Profile: opt("Linear|Round|Cove|Ridge|Cone"),
});
extend(57, { Chunk: int(2, 1, 48, "px"), ColorVariation: n(0) });
extend(58, {
  GrainSize: int(1, 1, 24, "px"),
  Contrast: n(1, 0.1, 4),
  EnableA: true,
  EnableB: true,
  EnableC: false,
  InkC: when("#f7c739", "EnableC", true),
  ShiftCX: when(int(0, -32, 32, "px"), "EnableC", true),
  ShiftCY: when(int(0, -32, 32, "px"), "EnableC", true),
  ShiftAX: int(0, -32, 32, "px"),
  ShiftAY: int(0, -32, 32, "px"),
});
for (let k of ["A", "B", "C"])
  for (let channel of ["Red", "Green", "Blue"])
    extend(58, {
      [k + channel]: when(
        n({ A: "Green", B: "Red", C: "Blue" }[k] === channel ? 1 : 0, -1, 2),
        "Enable" + k,
        true,
      ),
    });
extend(59, {
  Decay: n(0),
  Direction: angle(),
  NoiseSize: int(1, 1, 50, "px"),
  Grain: n(0),
  GrainSize: int(1, 1, 20, "px"),
});
extend(61, { Brightness: n(0, -1, 1), Distortion: px(0, 20) });
extend(62, { Highlight: n(1, 0, 3), Shadow: n(1, 0, 3) });
extend(63, { Scale: n(1, 0.25, 4), TiltX: n(0, -1, 1), TiltY: n(0, -1, 1) });
extend(64, { Knee: n(0), Intensity: n(1, 0, 3), SourceDim: n(1) });
extend(65, { HighlightBoost: n(0, 0, 3) });
extend(66, { Rotation: angle(), Focus: opt("Ellipse|Band|Rectangle") });
extend(67, { Falloff: n(3, 0.1, 10) });
extend(73, {
  Alignment: opt("Center|Left|Right"),
  LineHeight: n(1.15, 0.25, 4),
  LetterSpacing: n(0, -10, 60, 0.1, "px"),
});
extend(74, { DebugMask: false, Box: opt("Rectangle|Circle|Corners") });

for (let id of [44, 65, 59]) {
  if (id === 59) extend(id, { Map: opt("None|Scan") });
  else choices(id, "Map", "Scan");
  extend(id, {
    Scan: { type: "scan", value: "", when: ["Map", "Scan"] },
    Fit: when(opt("Fill|Stretch|Tile"), "Map", "Scan"),
    Zoom: when(n(1, 0.05, 5), "Map", "Scan"),
    MapCurve: id === 59 ? when(identity, "Map", "Scan") : identity,
  });
}
extend(75, { MixCurve: identity });
extend(1, {
  Model: opt("HSV|OKLab"),
  HueVsHue: [
    [0, 50],
    [100, 50],
  ],
  HueVsSaturation: [
    [0, 50],
    [100, 50],
  ],
  HueVsLight: [
    [0, 50],
    [100, 50],
  ],
});

extend(
  3,
  {
    Gamma: n(2.2, 0.5, 10),
    GamutMapping: n(0),
    Reinhard: false,
    ShowClipping: false,
  },
  3,
);
extend(10, { Gamma: n(2.2, 0.2, 5), OutputMapping: n(1) }, 3);
extend(70, { Samples: int(45, 1, 100), Box: false }, 3);

extend(
  35,
  {
    MergeCutoff: n(0),
    MergeSource: opt("Lightness|Saturation|Edges"),
    MergeInvert: false,
    MergeDepth: int(5, 0, 8),
  },
  3,
);
extend(
  34,
  {
    CellSize: int(1, 1, 32, "px"),
    PatchAmount: n(0),
    Stage: opt("Before sort|After sort|Both"),
    PatchMode: opt("Mix|Swap"),
    PatchSize: int(48, 1, 512, "px"),
  },
  3,
);
choices(30, "Palette", "Adaptive|Adaptive v7");
Object.assign(specs[30].controls.Palette, { value: "Adaptive" });
for (const [k, v] of Object.entries({ Colors: 18, Strength: 2, Gamma: 1.6 }))
  specs[30].controls[k].value = v;
extend(2, { Interpolation: opt("Natural|Legacy") }, 8);
extend(2, { ApplyMode: opt("Normal|Color|Luminosity") }, 9);
choices(
  30,
  "Pattern",
  "Bayer 2|Bayer 8|Columns|Diagonal|Zigzag|Grid|Brick|Basket|Rings|Sine|Spiral|Diamond|Wave|Woven|Hatch|Steps|Cluster",
);
choices(75, "InternalBlend", "Color Dodge|Darken|Lighten|Soft light");
choices(16, "Stock", "Faded amber");
choices(18, "Stock", "Warm portrait");

extend(72, { BlurOpacity: n(1) }, 3);
extend(
  68,
  {
    BlurOpacity: n(1),
    BothDirections: true,
    InternalBlend: opt("Normal|Lighten|Darken|Screen|Multiply"),
  },
  3,
);

extend(4, { InvertColors: false, PreserveLightness: true }, 3);
specs[10].controls.Contrast.label = "Contrast strength";
specs[10].controls.Pivot.label = "Pivot point";
specs[30].controls.Strength.max = 2;

// Still renderer 4. Only explicit measured units are converted in the recipe data.
const add4 = (id, fields) => extend(id, fields, 4);
add4(72, {
  Aspect: n(0, -2, 2),
  InternalBlend: opt(
    "Normal|Multiply|Screen|Subtract|Lighten|Darken|Overlay|Soft light|Color Dodge|Color Burn|Hard Light",
  ),
});
specs[72].controls.Aspect.label = "Aspect · X / Y";
specs[71].controls.Strength.max = 5;
specs[71].controls.Strength.label = "Sharpen (+) / blur (−)";
add4(71, { Threshold: n(1, 0, 1, 0.001), Ringing: n(0.2) });
add4(68, {
  Box: false,
  EnableMask: false,
  ...Object.fromEntries(
    Object.entries({
      MaskX: n(0.5),
      MaskY: n(0.5),
      MaskRadius: n(0.35, 0.01, 4),
      MaskFalloff: n(2, 0.5, 6, 0.1),
      MaskStretch: n(0, 0, 5),
      MaskRotation: angle(),
      InvertMask: false,
      DebugMask: false,
    }).map(([k, v]) => [k, when(v, "EnableMask", true)]),
  ),
});
add4(0, {
  Model: opt("Oklab|Classic"),
  PreserveLightness: true,
  BlackShadow: n(-4, -8, -1, 0.01, "EV"),
  ShadowLight: n(0, -3, 1.5, 0.01, "EV"),
  LightHighlight: n(1.2, 0, 2.4, 0.01, "EV"),
  HighlightSpecular: n(2, 0.5, 2.5, 0.01, "EV"),
});
for (let k of [
  "BlackShadow",
  "ShadowLight",
  "LightHighlight",
  "HighlightSpecular",
  "PreserveLightness",
])
  specs[0].controls[k].when = ["Model", "Oklab"];
for (let k of ["Pivot", "ZoneMix"])
  specs[0].controls[k].when = ["Model", "Classic"];
specs[0].controls.Falloff.max = 2.5;
add4(20, { RelativeScale: true });
specs[34].controls.CellSize.label = "Cell length";
add4(34, {
  CellWidth: int(1, 1, 32, "px"),
  StripeMix: n(0),
  ColorBands: int(8, 2, 64),
});
add4(36, {
  ACGain: n(1, -2, 2),
  QPosition: int(-1, -1, 63),
  QValue: int(16, 1, 255),
  Target: opt("Both|Luma|Chroma"),
  InverseDCT: true,
  Dequantize: true,
  ToRGB: true,
});
specs[36].controls.Mismatch.unit = "%";
specs[36].controls.Block.label = "Corruption region";
add4(46, { NoiseSize: n(4, 0.1, 32), NoiseBlend: n(0), Seed: seed });
add4(53, {
  Amplitude: n(0, -360, 360, 0.1, "°"),
  Frequency: n(4, 0, 100, 0.1),
  Phase: angle(),
});
add4(52, {
  CameraZoom: n(0, -5, 5),
  FOV: n(60, 10, 170, 1, "°"),
  CameraX: n(0, -2, 2),
  CameraY: n(0, -2, 2),
  RotateX: n(0, -90, 90, 1, "°"),
  RotateY: n(0, -90, 90, 1, "°"),
  RotateZ: angle(),
});
add4(58, {
  Solo: opt("All|A|B|C|D"),
  EnableD: false,
  InkD: when("#182932", "EnableD", true),
  ShiftDX: when(int(1, -100, 100, "px"), "EnableD", true),
  ShiftDY: when(int(0, -100, 100, "px"), "EnableD", true),
  DRed: when(n(0.4, -2, 3), "EnableD", true),
  DGreen: when(n(0.4, -2, 3), "EnableD", true),
  DBlue: when(n(0.2, -2, 3), "EnableD", true),
});
add4(73, {
  Weight: opt("Bold|Regular"),
  Italic: false,
  RelativeSize: n(0, 0, 0.6, 0.001),
  Anchor: opt("Middle|Top"),
});
add4(74, {
  Caption: false,
  CaptionSize: when(int(14, 6, 48, "px"), "Caption", true),
  Connections: opt("None|Solid|Dashed"),
});
choices(43, "Shape", "Sprite");
add4(43, {
  Scan: { type: "scan", value: "", when: ["Shape", "Sprite"] },
  ColorKey: false,
  Key: when("#ffffff", "ColorKey", true),
  Tolerance: when(n(0.1), "ColorKey", true),
  ShadowOpacity: n(0),
  ShadowBlur: px(4, 40),
  ShadowX: int(3, -100, 100, "px"),
  ShadowY: int(3, -100, 100, "px"),
  ShadowColor: "#000000",
});
add4(26, {
  Exposure: n(0, -2, 2, 0.01, "EV"),
  Saturation: n(1, 0, 2),
  Scanlines: n(0),
});

// Raster 5. These are local controls. Observed panel values live outside the runtime.
const v5 = (id, c) => extend(id, c, 5),
  channel = n(1, 0, 2),
  frac = n(0, -0.2, 0.2, 0.001),
  offset = n(0, -1, 1, 0.001);
for (const k of zones) specs[0].controls[k].value = "#808080";
for (const k of ["TiltX", "TiltY", "Shear"]) specs[52].controls[k].value = 0;
v5(1, { HueSoftness: n(0), LumaSoftness: n(0), Amount: n(1) });
v5(5, { KeepLuma: false, Gamma: n(1, 0.1, 5) });
v5(6, { OffsetR: offset, OffsetG: offset, OffsetB: offset });
v5(7, {
  OutputBlack: int(0, 0, 255),
  OutputWhite: int(255, 0, 255),
  LumaOnly: false,
});
for (const k of ["Red", "Green", "Blue"]) {
  v5(8, { [k + "Midpoint"]: n(0.5, 0.01, 0.99), [k + "Gamma"]: gamma });
  v5(15, { [k + "Gamma"]: gamma });
  const c = specs[14].controls[k];
  c.min = -2;
  c.max = 2;
}
v5(9, {
  DarkKelvin: int(6500, 1000, 20000, "K"),
  HighlightKelvin: int(6500, 1000, 20000, "K"),
  Gamma: gamma,
});
v5(12, {
  Gradient: opt("Heat|Smooth|Linear"),
  Shadows: "#14095d",
  Middle: "#f7274e",
  Highlights: "#ffe765",
  Repeat: int(1, 1, 16),
  Edges: false,
  EdgeStrength: when(n(0.7), "Edges", true),
  Range: false,
  Low: when(n(0), "Range", true),
  High: when(n(1), "Range", true),
});
v5(14, { Normalize: false });
choices(20, "Format", "120");
v5(20, {
  Peak: n(0.5),
  Width: n(0.5, 0.01, 1),
  Red: channel,
  Green: channel,
  Blue: channel,
});
v5(23, {
  Colorize: true,
  Stops: { type: "stops", value: [], when: ["Colorize", true] },
});
choices(25, "Shape", "Horizontal|Vertical|Superellipse");
choices(
  25,
  "Composite",
  "Overlay|Hard Light|Soft light|Lighten|Darken|Color Burn|Color Dodge",
);
v5(25, { Transparency: n(0), Dither: n(0) });
v5(27, {
  Patterns: {
    type: "patterns",
    value: Array.from({ length: 38 }, (_, i) => i),
  },
  BitmapWidth: int(0, 0, 4096, "px"),
  Ink: "#000000",
  Paper: "#ffffff",
  Edges: opt("Off|Ink|Shade"),
  EdgeWidth: px(1, 12),
  EdgeThreshold: n(0.2),
  Blur: px(0, 12),
  Sharpen: n(0, 0, 3),
});
for (const id of [28, 32, 39])
  v5(id, {
    Red: channel,
    Green: channel,
    Blue: channel,
    ...(id === 32 ? {} : { Noise: n(0), Ringing: n(0) }),
    ...(id === 39 ? {} : { Threshold: n(0) }),
    Signal: opt("RGB|Luma|Chroma"),
  });
v5(33, { RGB: false, Transparent: false, PixelBlur: px(0, 12) });
choices(34, "Stage", "Before mask");
v5(34, { ColorMode: opt("Original|Random|Rainbow"), ColorAmount: n(1) });
const source = opt("Random|Luminance|Horizontal|Vertical");
v5(35, {
  Activation: n(1),
  ActivationSource: source,
  ActivationInvert: false,
  ActivationSoftness: n(0),
  TransformSource: source,
  HideSource: source,
  HideInvert: false,
  ShowHidden: true,
  ShowVisible: true,
  BackgroundSource: source,
  BackgroundCutoff: n(1),
  BackgroundInvert: false,
  NoiseSize: int(1, 1, 16),
});
v5(36, { Sampling: opt("4:4:4|4:2:0"), DetailLoss: n(0), DropBlocks: n(0) });
v5(40, {
  RedX: frac,
  RedY: frac,
  BlueX: frac,
  BlueY: frac,
  Stretch: n(1, 0.1, 5),
  ...center,
});
v5(42, { Stone: opt("Prism|Wedge|Kaleidoscope|Strips") });
v5(43, { SizeMode: opt("Luminance|Fixed") });
v5(49, { Axes: int(0, 0, 16), AxisAngle: angle() });
v5(52, {
  BackgroundAlpha: n(0),
  Background: "#000000",
  DepthKey: false,
  DepthValue: when(n(0.5), "DepthKey", true),
  DepthRange: when(n(0.2, 0.001, 1, 0.001), "DepthKey", true),
  DepthInvert: when(false, "DepthKey", true),
});
v5(55, {
  FiberColor: "#c79b66",
  FiberAmount: n(0),
  Felt: n(0),
  FeltSize: px(8, 64),
  Coating: n(0),
  Smoothing: n(0),
  Feather: n(0),
  LightHeight: int(45, 0, 90, "°"),
});
specs[55].controls.Sheet.unit = "mm";
for (const id of [56, 62])
  v5(id, {
    LightX: offset,
    LightY: offset,
    Fill: n(1),
    ShadowColor: "#000000",
  });
v5(57, {
  UVX: offset,
  UVY: offset,
  SizeX: n(1, 0.1, 2),
  SizeY: n(1, 0.1, 2),
  WhiteEdge: px(0, 30),
  Shadow: n(0),
  BackgroundAlpha: n(1),
});
for (const q of "ABCD")
  for (const name of ["Yellow", "Cyan", "Magenta"])
    v5(58, { [q + name]: when(n(0, -1, 1), "Enable" + q, true) });
v5(63, { Phase: angle() });
v5(66, {
  Blades: int(6, 3, 12),
  Roundness: n(0.2),
  BladeRotation: angle(),
  Anamorphic: n(1, 0.25, 4),
  Catadioptric: n(0, 0, 0.95),
  ApertureFeather: n(0.1),
});
v5(67, { Repetitions: int(17, 3, 64), Passes: int(1, 1, 5), Decay: n(1) });
v5(69, { Samples: int(17, 2, 128), Box: true });
v5(74, {
  LineWidth: int(2, 1, 16, "px"),
  LineColor: "#c9ff36",
  CaptionPosition: opt("Top|Bottom|Center"),
  CenterStyle: opt("Square|Cross|Dot"),
  CenterSize: int(5, 1, 40, "px"),
});
choices(75, "InternalBlend", "Hard Mix");
v5(75, {
  Rotation: angle(),
  Channel: opt("RGB|Red|Green|Blue|Luma|Alpha"),
  KeyEnabled: false,
  Key: when("#00ff00", "KeyEnabled", true),
  Tolerance: when(n(0.15), "KeyEnabled", true),
  Softness: when(n(0.08), "KeyEnabled", true),
  Despill: when(n(0), "KeyEnabled", true),
  Matte: false,
  InvertMatte: when(false, "Matte", true),
});

// Raster 6, local domains. Retain supported older values.
extend(11, { Interpolation: opt("OKLCH|sRGB") }, 6);
extend(30, { Swatches: { type: "swatches", value: [] } }, 6);
specs[30].controls.Gamma.max = 5;
specs[27].controls.Pattern.label = "Weave style";
specs[27].controls.Patterns.label = "Density tones";
specs[75].controls.InternalBlend.label = "Texture blend";
specs[75].controls.Mix.label = "Texture opacity";
specs[75].controls.Low.label = "Image low";
specs[75].controls.High.label = "Image high";
specs[75].controls.UnderLow.label = "Texture low";
specs[75].controls.UnderHigh.label = "Texture high";
choices(30, "Pattern", "Bayer 16|XOR|Fishnet");
choices(30, "Palette", "Elevate|Primaries|Neon|Glacier|Ochre|Carbon");
extend(34, { ColorStage: opt("After sort|Before sort") }, 6);
choices(42, "Stone", "Crystal|Diamond|Drop|Quartz|Ball|Rod|Lens|Melted glass");
choices(43, "Shape", "Crescent|Mix");
specs[43].controls.SizeMode.value = "Fixed";
extend(58, { GrainSoftness: n(0) }, 6);

import { stocks } from "./film.js";
choices(16, "Stock", Object.keys(stocks).join("|"));
specs[16].controls.Stock.value = "Raster 600";
for (const id of [16, 17, 18, 21, 22])
  extend(id, { ColorStrength: n(1), ToneStrength: n(1) }, 7);
for (const id of [44, 65])
  choices(id, "Map", "Relief|Dust|Scratches|Cotton|Fibres|Deckle");
const papers = "Relief|Dust|Scratches|Cotton|Fibres|Deckle";
choices(75, "Source", papers);
for (const id of [44, 65, 75])
  for (const key of ["Scale", "Seed"])
    specs[id].controls[key].any[0].push(...papers.split("|"));
choices(34, "ColorStage", "Before mask");
choices(74, "Connections", "Arched|Smooth");
extend(58, { Separation: opt("Legacy|Six hues"), Opaque: true }, 7);
for (const key of ["FOV", "RotateX", "RotateY", "RotateZ"])
  specs[52].controls[key].step = 0.01;
specs[27].controls.Threshold.step = 0.001;
extend(43, { KeySpace: when(opt("Hue + lightness|RGB"), "ColorKey", true) }, 7);
// CAP181. Keep the stored unit and all historically valid values. The
// plate shift direction was measured on a 512² reference only.
const screen = specs[60].controls;
screen.Gain.hint = "Native 0–0.4 · negative values are a Raster extension";
screen.Frequency.hint = "Native 10–300 · Raster extends to 2–600";
screen.InkLimit.hint = "Native 200–400% · Raster extends down to 10%";
screen.Seed.hint = "Native 0–100 · Raster extends to 9999.";
screen.Black.label = "Undercolor removal";
screen.Gain.label = "Dot gain";
screen.Ragged.label = "Edge roughness";
screen.Ragged.hint = "For current K-only Round and Line screens, edge roughness acts at pitches of about 6.7 px and wider.";
screen.InkMix.label = "Ink density";
screen.Shape.label = "Pattern";
for (const plate of "CMYK") {
  const angle = screen[plate + "Angle"];
  angle.step = 0.5;
  angle.hint = "Native −90° to 90° · Raster extends to ±180°";
  for (const axis of "XY") {
    const control = screen[plate + "Offset" + axis];
    control.label = plate + " shift " + axis + (axis === "Y" ? " ↑" : "");
    control.step = 0.01;
  }
}
export function screenPanelControl(key, control) {
  if (key === "InkLimit")
    return { ...control, min: 10, max: 400, step: 1, label: "Total ink", unit: "%",
      show: v => +(100 * v).toFixed(6), store: v => v / 100 };
  if (/^[CMYK]OffsetY$/.test(key)) {
    const flip = v => v === 0 ? 0 : -v;
    return { ...control, show: flip, store: flip };
  }
  if (key === "Shape")
    return { ...control, options: ["Round","Euclidean","Elliptical","Square","Diamond","Line","Hatch"] };
  return control;
}

// Since v9, a transform may fill the area outside its input instead of
// extending the edge. Legacy files have zero background alpha.
extend(49, { Background: "#ffffff", BackgroundAlpha: n(0) }, 9);
for (const c of ["Red", "Green", "Blue"]) {
  specs[8].controls[c].max = 5;
  specs[8].controls[c + "Gamma"].max = 5;
  specs[6].controls["Offset" + c[0]].min = -2;
  specs[6].controls["Offset" + c[0]].max = 2;
}
for (const k of ["GridX", "GridY"]) specs[46].controls[k].max = 64;
specs[46].controls.Strength.min = -100;
specs[51].controls.Radius.max = 2;
specs[61].controls.Contrast.max = 3;
specs[76].controls.Amount.max = 3;
specs[31].controls.Brightness.max = 10;
// Native Add and Reset. The byte threshold and existing Boost control
// represent the normalized threshold and the post-diffusion bloom factor.
specs[24].controls.Threshold.value = 204;
specs[24].controls.Intensity.value = 1.5;
specs[24].controls.Knee.value = 0.4;
specs[24].controls.Boost.value = 0.6;
specs[24].controls.Intensity.max = 5;
specs[24].controls.Knee.max = 2;
specs[20].controls.Size.max = 25;
specs[61].controls.Distortion.step = 0.1;
specs[67].controls.Strength.step = 0.01;
Object.assign(specs[12].controls.Repeat, { step: 0.1, min: 0.1 });
for (const k of ["Noise", "Tracking", "Crease"]) specs[28].controls[k].max = 2;

choices(75, "Source", "Specks");
for (const key of ["Scale", "Seed"])
  specs[75].controls[key].any[0].push("Specks");
choices(58, "Separation", "Hue lightness");
for (const plate of "ABCD")
  for (const field of ["Red", "Yellow", "Green", "Cyan", "Blue", "Magenta"])
    Object.assign(specs[58].controls[plate + field], { min: -2, max: 3 });
choices(30, "Pattern", "Staggered dots|Cross grid");

// Renderer 10. These values seed Add/Reset only. A saved layer carries
// its own values and the migration selects prior sampling where required.
function initial(id, values) {
  for (const [key, value] of Object.entries(values))
    specs[id].controls[key].value = value;
}
export const priorTemperatureDefaults = Object.freeze(defaults(9));
initial(9, {
  DarkKelvin: 9249,
  HighlightKelvin: 8026,
  Gamma: 2.2,
  Warmth: 0,
  Tint: 0,
});
specs[9].controls.DarkKelvin.label = "Shadow temperature";
specs[9].controls.HighlightKelvin.label = "Highlight temperature";
specs[9].controls.Warmth.label = "Warmth · Raster";
specs[9].controls.Tint.label = "Tint · Raster";
// v1 projects store HEX inks. Their schema and defaults must not acquire
// tonal offsets when opened, randomized, or rendered as an archived layer.
export const priorThermalDefaults = Object.freeze(defaults(12));
export const priorThermalControls = structuredClone(specs[12].controls);
extend(12, {
  ShadowOffset: { ...n(-0.5, -0.5, 0.5), label: "Shadows" },
  MidtoneOffset: { ...n(-0.22, -0.5, 0.5), label: "Midtones" },
  HighlightOffset: { ...n(-0.05, -0.5, 0.5), label: "Highlights" },
  EdgeRange: when(n(0.5, 0.15, 2), "Edges", true),
}, 11);
const thermal = specs[12].controls;
const thermalTypes = Array.from({ length: 10 }, (_, i) => String(i));
thermal.Gradient.options = [...thermalTypes, ...thermal.Gradient.options];
thermal.Gradient.label = "Gradient type";
thermal.Gradient.hint = "Types 0–9 · Raster palettes Heat, Smooth, Linear";
thermal.Phase.label = "Gradient shift";
thermal.Repeat.label = "Gradient repeat";
thermal.Reverse.label = "Invert";
thermal.Edges.label = "Show edges";
initial(12, { Gradient: "3", Reverse: true, Repeat: 0.7, Edges: true });
export const thermalMap = (p) => thermalTypes.includes(p.Gradient);
// CAP174. These colors seed new layers only. Saved colors are literal inks.
export const priorDuotoneDefaults = Object.freeze(defaults(15));
initial(15, { Shadows: "#e63217", Highlights: "#f4b642" });
for (const id of [8, 15]) {
  specs[id].controls.Gamma.label = "Master gamma · Raster";
  for (const channel of ["Red", "Green", "Blue"]) {
    const c = specs[id].controls;
    c[channel + "Gamma"].hint = "Native " + (id === 8 ? "0.2–5" : "0.3–3") +
      " · Raster extends to 0.1";
    if (id === 8) {
      c[channel].label = channel + " gain";
      c[channel + "Midpoint"].hint = "Pivot for this channel. Neutral gain and channel gamma leave it inactive.";
    }
  }
}
specs[10].controls.Contrast.hint = "Native −2 to 2 · Raster extends to 3";
specs[15].controls.Shadows.label = "Start color";
specs[15].controls.Highlights.label = "End color";
// CAP153. Preserve the previous defaults for unmarked and archived layers.
export const priorBalanceDefaults = Object.freeze(defaults(5));
initial(5, { Red: 0.4, Green: -0.7, Blue: -1, Gamma: 2 });
// CAP124. Omitted fields in a pre-v5 document still use the historical defaults.
export const priorVignetteDefaults = Object.freeze(defaults(25));
initial(25, {
  Radius: 0.65,
  Softness: 1,
  Strength: 1,
  Transparency: 1,
  Dither: 1,
  Color: "#000000",
});
initial(0, { Strength: 1, Falloff: 1 });
initial(1, { Shift: 0, Light: 0, HueSoftness: 0.025, LumaSoftness: 0.08 });
specs[1].controls.HueSoftness.step = 0.001;
initial(14, { Normalize: true, Tint: "#ffffff" });
export const priorHueDefaults = Object.freeze(defaults(4));
export const priorMonoDefaults = Object.freeze(defaults(14));
initial(4, { Hue: 262 });
initial(14, { Red: 0.683, Green: 1.155, Blue: 0.199 });
for (const k of ["Red", "Green", "Blue"]) specs[14].controls[k].step = 0.001;
extend(24, { Tonemapper: opt("Clip|Soft shoulder") }, 10);
extend(
  28,
  {
    Resolution: int(320, 128, 1024),
    Distortion: n(0.23, 0, 2.5),
    Fringing: n(2, 0, 2),
    VerticalJump: n(0.05, 0, 2),
    Sparkle: n(1, 0, 2),
    Flicker: n(0.06, 0, 2),
    Saturation: n(2, 0, 2.5),
    ColorShift: n(0.1, 0, 2),
    ColorBlend: n(1),
    Softness: n(0.5, 0.4, 2),
    ColorDelay: n(5.8, 0, 8, 0.1),
    Sharpening: n(0.25, 0, 2),
  },
  10,
);
Object.assign(specs[28].controls.Wobble, { step: 0.01, unit: "" });
initial(28, {
  Wobble: 2,
  Tracking: 2,
  Crease: 0.5,
  Noise: 0.75,
  Bleed: 0,
  Dropout: 0,
});
extend(
  61,
  { TextureScale: n(1, 1, 3), DistortionScale: int(500, 300, 1000) },
  10,
);
initial(61, { Amount: 1, Distortion: 1 });
extend(
  58,
  {
    GrainContrast: n(1, 0.5, 3),
    GrainScale: n(0.18, 0.1, 3),
    NormalizedRegistration: true,
  },
  10,
);
// CAP182 dry plate IDs. Independent RGB ramps on white paper, verified
// through the four-plate model before using the colours for fresh recipes.
export const spotNames = [
  "Black",
  "Black Simulated",
  "Risofederal Blue",
  "Medium Blue",
  "Blue",
  "Cornflower",
  "Aqua",
  "Mint",
  "Teal",
  "Hunter Green",
  "Green",
  "Kelly Green",
  "Moss",
  "Yellow",
  "Sunflower",
  "Melon",
  "Apricot",
  "Orange",
  "Red",
  "Coral",
  "Bright Red",
  "Marine Red",
  "Burgundy",
  "Violet",
  "Grape",
  "Purple",
  "Brown",
  "Light Grey",
  "Flat Gold",
  "Metallic Gold",
  "Fluorescent Pink",
  "Fluorescent Orange",
  "Fluorescent Red",
  "Fluorescent Yellow",
  "Fluorescent Green"
];
export const spotInks = Object.freeze({
  0: "#000000",
  1: "#231f20",
  2: "#3255a4",
  3: "#3d5588",
  4: "#0078bf",
  5: "#62a8e5",
  6: "#5ec8e5",
  7: "#82d8d5",
  8: "#00838a",
  9: "#407060",
  10: "#00a95c",
  11: "#67b346",
  12: "#516e5a",
  13: "#ffe800",
  14: "#ffb511",
  15: "#ffae3b",
  16: "#f6a04d",
  17: "#ff6c2f",
  18: "#ff665e",
  19: "#ff8e91",
  20: "#f15060",
  21: "#d2515e",
  22: "#914e72",
  23: "#9d7ad2",
  24: "#775d7a",
  25: "#765ba7",
  26: "#925f52",
  27: "#88898a",
  28: "#bb8b41",
  29: "#ac936e",
  30: "#ff48b0",
  31: "#ff7477",
  32: "#f65058",
  33: "#ffec00",
  34: "#e3ed55",
});
initial(58, {
  Paper: "#f5f1e8",
  EnableC: true,
  Grain: 0.85,
  GrainSoftness: 0.5,
  Separation: "Hue lightness",
  ShiftX: 0,
  ShiftY: 0.002,
  ShiftCX: 0.003,
  ShiftCY: 0.001,
  ShiftDX: 0,
  InkA: spotInks[20],
  InkB: spotInks[4],
  InkC: spotInks[13],
  InkD: spotInks[0],
});
for (const [i, plate] of [..."ABCD"].entries()) {
  const values = [
    [-0.78, 1.9, 3, 3, 3, 3],
    [2.08, 1.5, -2, -0.5, 0.96, -2],
    [0.44, -2, 3, 3, 3, 3],
    [0.4, 0.6, 0.4, 0.6, 0.2, 0.8],
  ][i];
  for (const [j, key] of [
    "Red",
    "Yellow",
    "Green",
    "Cyan",
    "Blue",
    "Magenta",
  ].entries())
    specs[58].controls[plate + key].value = values[j];
  for (const axis of "XY")
    Object.assign(
      specs[58].controls["Shift" + (plate === "B" ? "" : plate) + axis],
      { step: 0.001, unit: "" },
    );
}
specs[58].controls.Grain.label = "Grain opacity";
specs[58].controls.GrainSoftness.hint = "Native 0–0.5 · Raster extends to 1";
specs[68].controls.Length.step = 0.01;
specs[23].controls.Length.step = 0.1;
specs[23].controls.Length.max = 200;
specs[23].controls.Knee.max = 2;
specs[20].controls.Width.max = 3;
extend(76, { Floor: n(0, 0, 0.3) }, 10);
// CAP114. Sparse v11 slots and migration of older files must keep their
// own parameter defaults even after the standard Add/Reset changes.
export const priorNoiseDefaults = Object.freeze(defaults(76));
for (const [k, value] of Object.entries({
  Amount: 0.9,
  Floor: 0.02,
  Chroma: 0.8,
  Mids: 0.5,
  Highlights: 0.8,
}))
  specs[76].controls[k].value = value;
for (const k of ["Fit", "Zoom"]) delete specs[75].controls[k].when;
choices(
  18,
  "Stock",
  "Raster Portrait 160|Raster Portrait 400|Raster Portrait 800|Raster Gold 200|Raster Gold 800",
);
for (const id of [16, 18])
  for (const k of ["ToneStrength", "ColorStrength"])
    specs[id].controls[k].max = 2;
specs[43].controls.Size.max = 10;
choices(43, "SizeMode", "Range");
extend(
  43,
  {
    MinSize: when(n(1, 0, 3), "SizeMode", "Range"),
    MaxSize: when(n(0, 0, 3), "SizeMode", "Range"),
    Density: when(int(64, 2, 300), "SizeMode", "Range"),
  },
  10,
);

// Raster 1.01. Screen space on new layers is independent of the original
// fold/warp model. Older saved settings are read by the migration path.
extend(
  42,
  {
    Refraction: n(1.16, 1, 2.4),
    Clarity: n(0.66),
    Reflection: n(0),
    Proximity: n(0.04, 0, 0.8),
    Quality: int(12, 4, 32),
  },
  11,
);
const glass = specs[42].controls;
for (const k of ["CenterX", "CenterY"])
  Object.assign(glass[k], {
    min: -2,
    max: 2,
    label: k.replace("Center", "Position "),
  });
for (const k of ["TiltX", "TiltY"])
  Object.assign(glass[k], { min: -180, max: 180, step: 0.01, unit: "°" });
Object.assign(glass.Chroma, { step: 0.01, unit: "" });
glass.Stone.options =
  "Crystal|Prism|Diamond|Drop|Quartz|Kaleidoscope|Strips|Wedge|Ball|Rod|Lens|Melted glass".split(
    "|",
  );
initial(42, {
  Stone: "Crystal",
  CenterX: -0.41,
  CenterY: -0.02,
  Scale: 2.52,
  Facets: 11,
  Irregularity: 0.76,
  Seed: 22,
  Roundness: 0.5,
  TiltX: -85,
  TiltY: -15,
  Chroma: 0.33,
});
initial(40, {
  Distance: 0,
  RedX: 0.2,
  BlueX: 0.2,
  Stretch: 1.3,
  CenterX: 0,
  CenterY: 0.5,
});
Object.assign(specs[40].controls.Stretch, { min: -2, max: 5 });
for (const key of ["RedX", "RedY", "BlueX", "BlueY"])
  specs[40].controls[key].step = 0.001;
for (const k of ["Red", "Green", "Blue"]) {
  Object.assign(specs[8].controls[k + "Midpoint"], {
    min: 0,
    max: 1,
    value: 0,
  });
  specs[8].controls[k].value = 1;
}
choices(30, "Distance", "OKLab");
choices(
  30,
  "Palette",
  "Imperial|Galaxy|Sepia|Monochrome|Wildberry|Crystals|Faded|Sunny",
);
choices(30, "Pattern", "Oblique");
choices(30, "Pattern", Object.values(extraScreens).join("|"));
initial(30, { Distance: "OKLab", Pattern: "Random" });
extend(23, { HighlightBoost: n(0), ColorAmount: n(1) }, 11);
extend(
  20,
  { GrainStock: opt("Raster|Fuji Pro 160S|Agfa APX 400|Agfa HDC 100") },
  11,
);
export const portra800 = "Kodak Portra 800";
// Neither Add nor an old snapshot should offer a stock it cannot render.
export function grainControl(l, c) {
  if (l.archived && l.operatorVersion === 2 && !l.legacy9 && !l.legacy10)
    return { ...c, options: [...c.options, portra800] };
  return c;
}
extend(58, { InkScatter: n(0.125, 0, 0.4, 0.005) }, 11);
specs[25].controls.Radius.max = 2;
Object.assign(specs[28].controls.Wobble, { max: 2 });
for (const k of ["RedX", "BlueX"])
  specs[40].controls[k].label = k.slice(0, -1) + " offset";
for (const k of ["RedY", "BlueY", "Distance", "Angle"])
  specs[40].controls[k].label += " · Raster";
specs[42].description =
  "Refract a bounded glass surface with dispersion, reflection and lens sampling.";
specs[40].description =
  "Radial red and blue offsets around an optical center. Directional controls are Raster extras.";

// CAP119. Explicit Add/Reset state. Serialized parameters remain authoritative.
for (const [key, value] of Object.entries({
  RR: -0.5,
  RG: 1.6,
  RB: 0.33,
  GR: -0.75,
  GG: -1.4,
  GB: 1.8,
  BR: 0.8,
  BG: -1,
  BB: 1,
  OffsetR: 1.35,
  OffsetG: 1.3,
  OffsetB: -0.2,
}))
  specs[6].controls[key].value = value;
for (const [key, value] of Object.entries({
  Shadows: "#ff0000",
  Middle: "#000000",
  Highlights: "#0080ff",
}))
  specs[11].controls[key].value = value;
const thresholdControls = specs[13].controls;
choices(13, "Mode", "Source Fill|Source Edge");
choices(13, "OutlineType", "Round|Diamond");
thresholdControls.Mode.value = "Source Fill";
thresholdControls.Ink.value = "#000000";
thresholdControls.Outline.value = 0;
thresholdControls.Distance.max = 50;
for (const k of ["Distance", "Offset"])
  thresholdControls[k].any = [["Mode", "Edge", "Contour", "Source Edge"]];
for (const k of ["Outline", "OutlineType", "OutlineStrength"])
  delete thresholdControls[k].any;
export const priorThresholdDefaults = Object.freeze(defaults(13));
export const priorThresholdControls = { ...thresholdControls };
extend(13, {
  InkBlend: opt("5 · Ink|1 · Multiply|2 · Screen|3 · Overlay|4 · Soft light|6 · Divide"),
  BlendStrength: n(1),
}, 11);
thresholdControls.Mode.hint = "Fill and Edge use paper (0). Source Fill and Source Edge enable ink blend modes 1–6.";
thresholdControls.InkBlend.label = "Blend mode";
thresholdControls.InkBlend.any = [["Mode", "Source Fill", "Source Edge"]];
thresholdControls.BlendStrength.any = [["Mode", "Source Fill", "Source Edge", "Fill", "Edge"]];

// Range inputs quantize relative to min. Both steps must reach the signed
// EV and half-percent softness values stored in factory graphs.
specs[0].controls.Exposure.step = 0.01;
specs[1].controls.LumaSoftness.step = 0.005;
specs[9].controls.Gamma.max = 10;
for (const [id, keys, hint] of [
  [0, ["Falloff"], "Native 0.25–2.5 · Raster extends to 0.05"],
  [1, ["HueSoftness"], "Native 0–0.25 · Raster extends to 1"],
  [1, ["LumaSoftness"], "Native 0–0.35 · Raster extends to 1"],
  [4, ["Hue"], "Native 0–360° · Raster extends to −180°"],
  [5, ["Gamma"], "Native 0.2–5 · Raster extends to 0.1"],
  [9, ["DarkKelvin","HighlightKelvin"], "Native 2000–10000 K · Raster 1000–20000 K"],
  [9, ["Gamma"], "Native 0.5–10 · Raster extends to 0.1"],
  [11, ["Repeat"], "Native 1–8 · Raster extends to 12"],
  [12, ["Repeat"], "Native 0.1–10 · Raster extends to 16"],
  [12, ["Shadows", "Middle", "Highlights"], "Raster palette colors. Select type 0–9 for numeric tonal offsets."],
  [13, ["Offset"], "Native 0–10 · Raster extends to −10"],
  [13, ["Outline"], "Native 0–10 · Raster extends to 12"],
  [14, ["Red","Green","Blue"], "Native −1 to 2 · Raster extends to −2"],
]) {
  for(const key of keys)specs[id].controls[key].hint = hint;
}

// CAP180. The former camera defaults still belong to unmarked projects.
export const priorCameraDefaults = Object.freeze(defaults(52));
initial(52, { CameraZoom: .17, RotateX: -25, DepthValue: -.79, DepthRange: 1.89, DepthInvert: true });
specs[52].controls.RotateZ.step = .01;
Object.assign(specs[52].controls.DepthValue,{min:-3,max:3});
Object.assign(specs[52].controls.DepthRange,{min:0,max:3,step:.01});

// CAP181: stored pixel-radius pupils and legacy grid ratios are read verbatim.
export const priorLensControls = structuredClone(specs[66].controls);
export const priorLensDefaults = Object.freeze(defaults(66));
export const priorGridControls = structuredClone(specs[35].controls);
export const priorGridDefaults = Object.freeze(defaults(35));
extend(66, {
  Radius:n(.35,.01,4), Aspect:n(0,0,5,.05), Feather:n(2,.5,6,.1),
  Strength:n(.01,0,.1,.001), Samples:n(150,10,1000,10), InvertMask:false,
  Blades:int(6,3,10), Roundness:n(0), BladeRotation:angle(),
  ApertureFeather:n(0,0,.9), Catadioptric:n(0,0,.7), Anamorphic:n(1,1,3),
},11);
for (const [key,label] of Object.entries({Radius:"Focus radius", Feather:"Falloff", Aspect:"Aspect stretch", Rotation:"Mask rotation",Strength:"Blur strength", BladeRotation:"Aperture rotation",Anamorphic:"Anamorphic stretch"}))
  specs[66].controls[key].label=label;
extend(35,{
  Layout:opt("Tiles|Random|Mapped"), Marker:opt("Plus|Circle|Ring|Cross|Square|Diamond|Triangle|Off"),
  MarkerSize:n(5.1,0,42,.1,"px"), MarkerStroke:n(1.5,.5,6,.1,"px"),
  StretchX:n(2**1.49,.1,8,.001),StretchY:n(2**.76,.1,8,.001),
  Rotate:int(0,-360,360,"°"), Gap:when(n(6,0,60,.5,"px"),"Guide","Frames"),
},11);
initial(35,{Density:8,Seed:1,UVx:.47,UVy:0,Variation:1,Wrap:false,Stroke:1.5,
  Color:"#0f0f12",MarkerColor:"#75ff38",ShowVisible:false,Background:"#09090b"});

export const tileV2Controls = structuredClone(specs[35].controls);
export const tileV2Defaults = Object.freeze(defaults(35));
extend(35, {
  TransformSource: opt("Lightness|Saturation|Random|Luminance|Horizontal|Vertical|Edges"),
  TileNoise: when(n(1), "Layout", "Tiles"),
  TileNoiseSize: when(n(.25,.02,2,.01), "Layout", "Tiles"),
}, 11);
specs[35].controls.TileNoise.hint = "Blend tile signal with a seeded Raster noise field";
specs[35].controls.TileNoiseSize.hint = "Noise wavelength relative to frame height";
