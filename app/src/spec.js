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
      Object.entries(specs[id].controls).map(([k, v]) => [k, v.value]),
    ),
  );
const identity = [
  [0, 0],
  [100, 100],
];
add(2, "Map tone through master, then RGB curves.", {
  Master: [
    [0, 0],
    [28, 18],
    [75, 84],
    [100, 100],
  ],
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
    Density: int(4, 1, 40, "cells"),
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
  "Screen process inks at independent angles. Frequency counts cells along the short side.",
  {
    Frequency: int(55, 2, 600, "cells"),
    InkMix: n(1),
    Gain: n(0.05, -0.25, 0.25, 0.005),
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
add(3, "Multiply the signal by two per stop.", {
  Exposure: n(0.55, -5, 5, 0.05, "EV"),
});
add(4, "Rotate hue and scale saturation.", {
  Hue: hue,
  Saturation: n(1.25, 0, 3),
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
  Black: int(24, 0, 254),
  White: int(235, 1, 255),
  Gamma: gamma,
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
  Contrast: n(1.4, 0, 4),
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
  Rays: int(6, 2, 12),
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
  "Print two noisy plates with independent registration.",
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
add(72, "Blur premultiplied RGBA with a separable Gaussian approximation.", {
  Radius: n(2, 0, 60, 0.1, "px"),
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
