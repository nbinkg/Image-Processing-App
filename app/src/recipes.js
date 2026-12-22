import { layer, group, mask } from "./graph.js";
import { names } from "./spec.js";
const library = [];
function recipe(number, ...nodes) {
  const [name, category, ref] = names[1][number - 1];
  library.push({
    number,
    name,
    category,
    ref,
    node: structuredClone(
      group(
        name,
        nodes.map((n) =>
          typeof n === "number" ? layer(n) : structuredClone(n),
        ),
      ),
    ),
  });
}
const L = (id, p = {}, opacity = 1, blend = "Normal", masks = []) =>
  layer(id, p, { opacity, blend, masks });
const off = (id) => layer(id, {}, { enabled: false });
const curve = (a = 18, b = 85) =>
  L(2, {
    Master: [
      [0, 0],
      [30, a],
      [75, b],
      [100, 100],
    ],
  });
const mono = (Tint = "#ffffff") => L(14, { Tint }),
  duo = (Shadows, Highlights) => L(15, { Shadows, Highlights }),
  palette = (Shadows, Middle, Highlights) =>
    L(11, { Shadows, Middle, Highlights });
const grade = (Shadows, Mids, Highlights, Strength = 0.45) =>
  L(0, { Shadows, Mids, Highlights, Strength });
const blur = (Radius, opacity = 1, blend = "Normal") =>
    L(72, { Radius }, opacity, blend),
  motion = (Length, Angle, opacity = 1, blend = "Normal", masks = []) =>
    L(68, { Length, Angle }, opacity, blend, masks);
const grain = (Amount = 0.26, Chroma = 0.2) => L(20, { Amount, Chroma }),
  noise = (Amount, Seed = 17) => L(76, { Amount, Seed });
const texture = (Source = "Grain", Mix = 0.18, Scale = 48, blend = "Overlay") =>
  L(75, { Source, Mix, Scale }, 0.65, blend);
const displace = (Map, Amount, Scale = 60) => L(44, { Map, Amount, Scale }),
  dither = (Palette = "Mono", Colors = 2, Scale = 2) =>
    L(30, { Palette, Colors, Scale });
const inverted = L(7, { Black: 0, White: 255, Invert: true }),
  soft = curve(38, 70),
  scan = L(61, { Amount: 0.22 }),
  sharp = L(71, { Strength: 0.85 }),
  riso = L(58, { Grain: 0.24 }),
  bw = { C: false, M: false, Y: false, Black: 1 },
  cool = grade("#19194f", "#69aaff", "#f7ffff"),
  warm = grade("#602227", "#ffa263", "#fff2c4"),
  pink = palette("#190c35", "#fe4282", "#fff3ce"),
  blue = palette("#101239", "#2555af", "#cceaff"),
  acid = palette("#41167d", "#ff5d48", "#e9ff39"),
  frame = L(49, { Scale: 0.9, Rotation: 0, Transparent: false }),
  glow = L(24, { Intensity: 1.6, Threshold: 125 });
// Instance reconstructions. Different historical observations are documented separately.
recipe(
  1,
  L(76, { Amount: 1.25, Size: 0.5, Seed: 0 }, 0.095),
  L(2, {
    Master: [
      [0, 10.56],
      [28.97, 21.77],
      [61.68, 64.76],
      [80.37, 83.46],
      [100, 99.34],
    ],
    Red: [
      [5.61, 0],
      [53.27, 55.42],
      [100, 100],
    ],
    Green: [
      [3.27, 0],
      [55.61, 53.55],
      [100, 100],
    ],
    Blue: [
      [4.21, 0],
      [24.77, 23.64],
      [67.76, 75.98],
      [100, 100],
    ],
  }),
  L(60, {
    Frequency: 178,
    Gain: 0.05,
    Black: 0.97,
    InkMix: 0.24,
    Ragged: 0.045,
    CInk: "#345577",
    MInk: "#d43871",
    YInk: "#f6b33c",
    CCoverage: 0.71,
    MCoverage: 0.84,
    YCoverage: 0.76,
    KInk: "#29282e",
  }),
  L(35, {
    UVx: 2,
    UVy: -2,
    Seed: 155,
    Stroke: 2.9,
    Wrap: false,
    Layout: "Mapped",
    Offsets:
      "0.02,-0.82 0.38,-0.18 -0.88,0 -0.06,0 0,0.5 0.023,-0.461 -0.58,0.14 -0.46,0 0.59,-0.652 0.35,-0.242 0.023,0.074 -0.027,-0.117 0.598,0.11 0.81,0.203 0.336,-0.113 -0.65,-0.18",
  }),
);
recipe(
  2,
  blur(1),
  L(13, { Mode: "Edge", Ink: "#093bbb" }),
  L(35, { Color: "#fe322b", Stroke: 3, Density: 5 }),
  55,
);
recipe(
  3,
  L(64, { Threshold: 160, Angle: -22 }),
  motion(60, -22, 0.85, "Lighten"),
  L(40, { Distance: 12, Angle: -26 }),
  glow,
);
recipe(
  4,
  16,
  warm,
  displace("Grain", 2),
  L(57, { Columns: 1, Rows: 1, Missing: 0, Tear: 19 }),
  L(55, { Paper: "#ffe7c4" }),
);
recipe(
  5,
  blur(0.47),
  L(2, {
    Master: [
      [21.5, 0],
      [71.96, 100],
    ],
  }),
  L(13, {
    Threshold: 119,
    Ink: "#000000",
    Mode: "Contour",
    Outline: 1,
    EdgeCutoff: 0.53,
  }),
  L(35, {
    Seed: 352,
    Stroke: 4,
    Wrap: false,
    Color: "#000000",
    UVx: 1.4,
    UVy: -1.85,
    Layout: "Mapped",
    Offsets:
      "0,0 0,0 0.111,-0.946 -0.65,-0.44 -0.012,-0.405 0,0 -0.228,-0.565 -0.25,-0.72 0.09,-0.47 0.69,0.45 -1.143,0.017 -0.52,-0.442 0,-0.27 0.59,0.51 0,-0.27 -0.09,-0.17",
  }),
  blur(0.11),
  off(75),
  off(56),
  L(55, {
    Paper: "#f2eded",
    Sheet: 209,
    Backing: "#08080c",
    Grain: 0.15,
    Fiber: 0.27,
    Direction: 28,
    Curl: 0.15,
  }),
);
recipe(
  6,
  L(70, { Strength: 0.38 }, 0.9, "Normal", [
    mask("Shape", { size: 0.48, aspect: 0.78, feather: 0.23 }),
    mask("Range", {
      low: 0.34,
      high: 1,
      feather: 0.27,
      operation: "Intersect",
    }),
  ]),
  noise(0.21),
  L(2, {
    Red: [
      [0, 10],
      [50, 72],
      [100, 100],
    ],
    Green: [
      [0, 0],
      [50, 39],
      [100, 97],
    ],
    Blue: [
      [0, 12],
      [50, 62],
      [100, 100],
    ],
  }),
  scan,
);
recipe(
  7,
  blur(1.1),
  curve(25, 92),
  duo("#29102a", "#ffaf50"),
  grain(0.69),
  blur(0.38),
);
recipe(
  8,
  14,
  L(2, {
    Master: [
      [0, 0],
      [34, 99],
      [65, 4],
      [100, 95],
    ],
  }),
  acid,
  blur(0.6),
  grain(0.18),
  sharp,
  scan,
);
recipe(
  9,
  blur(1.8),
  displace("Grain", 4),
  texture(),
  texture("Fold", 0.12, 9),
  curve(14, 94),
);
recipe(
  10,
  18,
  1,
  frame,
  10,
  scan,
  L(57, { Columns: 3, Rows: 1, Missing: 0, Tear: 8 }),
  37,
);
recipe(
  11,
  blur(1.3),
  texture(),
  texture("Fold", 0.3),
  L(30, { Palette: "Mono", Colors: 2, Scale: 1 }, 0.8),
);
recipe(
  12,
  7,
  motion(4, 88),
  texture(),
  dither(),
  L(57, { Columns: 1, Rows: 2, Missing: 0 }),
  63,
  37,
);
recipe(
  13,
  motion(5, 5),
  L(73, { Text: "NO. 034", Font: "monospace", Size: 36, CenterY: 0.85 }),
  texture(),
  texture("Lines"),
  dither(),
  61,
  sharp,
  L(57, { Columns: 1, Rows: 1, Missing: 0 }),
  soft,
);
recipe(
  14,
  noise(0.3),
  61,
  displace("Wave", 2),
  texture("Grain"),
  texture("Fold", 0.13),
);
recipe(
  15,
  frame,
  1,
  curve(),
  displace("Grain", 2),
  58,
  texture("Lines", 0.1),
  scan,
);
recipe(
  16,
  25,
  L(58, {
    Grain: 0.56,
    EnableC: true,
    InkC: "#24c4ac",
    ShiftCX: -2,
    ShiftCY: 3,
    CRed: 0.2,
    CBlue: 0.8,
    InkA: "#fc6d26",
    InkB: "#592083",
  }),
);
recipe(17, L(66, { Aspect: 1.6 }), texture("Fold"), grain(0.36, 0.8), blue);
recipe(
  18,
  texture("Glass"),
  curve(5, 94),
  grain(0.4, 0.8),
  dither("Sunset", 4),
  L(12, {}, 0.5),
  L(13, { Threshold: 45 }, 0.8, "Multiply"),
);
recipe(
  19,
  7,
  curve(34, 78),
  noise(0.14),
  L(13, { Threshold: 65 }, 0.2, "Multiply"),
  frame,
  scan,
  soft,
  L(61, { Mode: "Black", Amount: 0.15, Brightness: 0.05 }),
  sharp,
);
recipe(20, 60, 7, blur(0.6), 13, 61);
recipe(21, noise(0.68, 23), 13, noise(0.41, 54), noise(0.24, 2));
recipe(
  22,
  L(34, { Angle: 90 }),
  motion(19, 85),
  palette("#17111b", "#ac5e45", "#e0ccb6"),
  55,
  grain(0.29),
);
recipe(23, displace("Wave", 9), 65, 24, pink, texture("Wave"), 61);
recipe(
  24,
  curve(),
  L(60, { ...bw, Shape: "Hatch", Frequency: 71 }),
  noise(0.16),
);
recipe(
  25,
  curve(41, 93),
  texture(),
  texture("Lines", 0.2, 17),
  L(58, { InkA: "#6e645c", InkB: "#202944", ShiftX: 0 }),
);
recipe(26, curve(), 47, L(60, { Shape: "Hatch", Frequency: 87 }));
recipe(
  27,
  curve(),
  L(43, { Original: true, Pitch: 7, Spread: 0.8, Size: 1.35 }),
  blur(0.6),
  61,
  sharp,
);
recipe(28, curve(32, 90), L(43, { Pitch: 5, Spread: 0.8 }), scan, sharp);
recipe(
  29,
  65,
  dither("Mono", 3),
  displace("Wave", 6),
  displace("Grain", 3),
  texture("Lines"),
);
recipe(
  30,
  L(65, { Map: "Grain" }),
  texture("Fold"),
  texture("Grain", 0.36),
  sharp,
);
recipe(
  31,
  blur(2.4),
  texture("Grain", 0.36),
  palette("#180b44", "#ff5541", "#ffe86b"),
);
recipe(
  32,
  66,
  texture("Fold"),
  noise(0.3),
  blue,
  1,
  curve(),
  59,
  L(7, { Invert: true }, 0.24),
  24,
  3,
);
recipe(
  33,
  L(0, { Saturation: 1.6 }),
  glow,
  19,
  L(25, { Color: "#511737" }),
  grain(),
);
recipe(
  34,
  L(43, { Pitch: 23, Size: 2, Original: true, Shape: "Brush" }),
  curve(),
  61,
  37,
);
recipe(
  35,
  warm,
  blur(4, 0.45, "Screen"),
  motion(29, 50, 0.45),
  40,
  L(25, { Color: "#eb87b2" }),
  noise(0.24),
);
recipe(36, blur(1.6), 28, mono("#ffe9d2"), curve(), 61);
recipe(37, curve(), 7, 8, L(9, { Warmth: -0.52 }), 23, 10, scan, cool);
recipe(
  38,
  8,
  warm,
  L(1, { Target: 132 }),
  L(23, { Tint: "#ffe0a3", Rays: 4 }),
  scan,
);
recipe(39, L(43, { Shape: "Star", Pitch: 17, Size: 1.4 }), riso, 37);
recipe(40, curve(), dither("Game", 4, 5));
recipe(41, L(23, { Rays: 8, Angle: 35, Intensity: 4 }), 28);
recipe(
  42,
  mono("#a8c8ff"),
  blur(6, 0.5, "Screen"),
  L(76, { Chroma: 0.76 }),
  soft,
);
recipe(43, inverted, glow, inverted, soft);
recipe(
  44,
  grade("#412062", "#ff7c9c", "#ffdacc"),
  grain(),
  L(71, { Strength: -0.4 }),
  19,
);
recipe(
  45,
  grain(0.47),
  L(0, {
    Shadows: "#14392b",
    Mids: "#746442",
    Highlights: "#ebffc4",
    Strength: 0.6,
    MidsEV: -0.24,
    ShadowsEV: -0.3,
  }),
  curve(10, 67),
);
recipe(
  46,
  6,
  duo("#170808", "#ffcb18"),
  8,
  warm,
  scan,
  noise(0.2),
  motion(10, 0, 0.38),
);
recipe(47, grain(0.3), 24, grade("#34111a", "#bd3928", "#f8c591"), curve());
recipe(48, blur(1.2), grade("#403512", "#ced547", "#fff2ab", 0.7), 28);
recipe(
  49,
  L(18, { Stock: "Warm" }),
  grade("#033934", "#3fa793", "#ffe76e", 0.56),
  blur(1),
  19,
);
recipe(50, mono("#78ff71"), 7, 31, noise(0.48), 25);
recipe(51, L(60, { Frequency: 99, Shape: "Square" }), 59, 55);
recipe(52, curve(), L(60, { Shape: "Line", Frequency: 87 }), grain(), 55);
recipe(
  53,
  12,
  L(35, {
    UVx: 0,
    UVy: 0,
    Marker: "Cross",
    MarkerSize: 6,
    MarkerColor: "#ffffff",
    Irregularity: 0.29,
  }),
  64,
  28,
);
recipe(
  54,
  blur(4, 0.25),
  L(71, { Strength: -0.3 }),
  grade("#321142", "#9057cd", "#ffceb7"),
  soft,
  grain(0.13),
);
recipe(55, 16, displace("Grain", 5), texture("Fold"), texture("Grain"), 55);
recipe(
  56,
  14,
  curve(),
  L(60, { ...bw, Frequency: 47 }),
  L(55, { Grain: 0.61, Fiber: 0.81 }),
);
recipe(57, riso, L(11, {}, 0.47), 61, L(55, { Grain: 0.84 }));
recipe(58, L(55, { Fiber: 0.84, Grain: 0.55, Paper: "#fdf4db" }), 37);
recipe(
  59,
  curve(),
  L(43, { Pitch: 9, Spread: 0, Paper: "#ffeff6" }),
  palette("#ff1b92", "#5a1456", "#130415"),
  glow,
  noise(0.17),
);
recipe(60, L(42, { Facets: 9, Spin: 32, Scale: 0.76 }), 63);
recipe(
  61,
  motion(56, 0, 1, "Normal", [
    mask("Gradient", { angle: 90, y: 0.74, feather: 0.3 }),
  ]),
  motion(38, 5, 1, "Normal", [
    mask("Gradient", { angle: -90, y: 0.22, feather: 0.25 }),
  ]),
  texture(),
);
recipe(
  62,
  L(11, {
    Shadows: "#fc17e7",
    Middle: "#92ff28",
    Highlights: "#3824ed",
    Shift: 0.17,
  }),
  sharp,
  19,
);
recipe(63, L(42, { Facets: 3, Spin: 67, Chroma: 20 }), 63);
recipe(
  64,
  L(7, {}, 1, "Normal", [mask("Gradient", { angle: -28, feather: 0.3 })]),
  24,
  grain(),
  pink,
  texture("Lines"),
  texture("Wave"),
);
recipe(
  65,
  L(2, {
    Red: [
      [0, 0],
      [55, 61],
      [100, 99],
    ],
    Blue: [
      [0, 15],
      [100, 88],
    ],
    Green: [
      [0, 10],
      [100, 95],
    ],
  }),
  blur(3, 0.18),
  grain(0.19),
  scan,
);
recipe(66, 59, blue, 7, L(58, { InkA: "#5e90ff", InkB: "#0a1d54" }), grain());
recipe(67, 24, blur(3, 0.3), soft, 6, grain(0.22), scan);
recipe(68, warm, curve(), L(28, { Wobble: 13, Dropout: 0.13 }));
recipe(69, L(12, {}, 0.55), curve(), 19, cool, 36, 74, 32, 31, 40, sharp);
recipe(70, duo("#31042a", "#ff97c6"), motion(6, 18), 4, 23, L(17, {}, 0.45));
recipe(71, 12, L(0, { Saturation: 1.5 }), 65, 64);
recipe(
  72,
  65,
  L(5, { Zone: "Shadows", Blue: 0.44 }),
  riso,
  soft,
  grade("#3623a1", "#85ca74", "#dfffc8"),
  19,
);
recipe(
  73,
  5,
  warm,
  L(58, { InkA: "#ff9700", InkB: "#6e223a" }),
  soft,
  3,
  motion(5, 10),
);
recipe(
  74,
  35,
  noise(0.14),
  L(29, {}, 1, "Normal", [mask("Range", { low: 0.3, high: 1 })]),
);
recipe(75, 16, motion(5, 73), frame, L(75, { Source: "Frame", Mix: 1 }));
recipe(76, 59, riso, blur(1), noise(0.3), 14, 7, duo("#0e30b2", "#ffffff"));
recipe(
  77,
  L(73, { Text: "BUBBLE", Size: 84, Color: "#ff69b8", Stroke: 8 }),
  L(56, { Size: 5 }),
  24,
);
recipe(78, L(18, { Stock: "Warm" }), grain(0.31), 63, 24, 19);
recipe(
  79,
  curve(),
  blur(1),
  1,
  9,
  L(4, { Saturation: 2.6 }),
  3,
  18,
  noise(0.36),
  61,
  L(65, { Radius: 3 }),
  off(31),
  off(32),
);
recipe(
  80,
  blur(6),
  13,
  pink,
  L(56, { Profile: "Cone", Depth: 1.3 }),
  texture("Wave"),
);
recipe(
  81,
  39,
  displace("Glass", 12),
  curve(),
  L(36, { Corruption: 0.52 }),
  sharp,
);
recipe(
  82,
  L(35, { Density: 6, Guide: "Off", UVx: 0.45, UVy: -0.52, Scale: 1.2 }),
);
recipe(
  83,
  46,
  blur(2),
  L(13, { Mode: "Edge" }),
  L(29, {}, 0.25),
  L(27, {}, 0.31),
  texture(),
  texture("Wave"),
  63,
  37,
);
recipe(84, L(36, { Compression: 0.94, Corruption: 0, Mismatch: 0 }));
recipe(85, grain(0.4), 18, warm, L(1, { Shift: -15 }));
recipe(86, curve(), dither("Sunset", 5), 61, 23, off(72), off(75));
recipe(87, displace("Wave", 17), texture("Wave"), 65, 63, 37);
recipe(88, 40, curve(), soft, inverted, L(59, { Spread: 8 }), glow);
recipe(
  89,
  blur(2),
  noise(0.15),
  acid,
  riso,
  dither("Sunset", 7),
  texture("Fold"),
  56,
);
recipe(
  90,
  L(43, { Shape: "Square", Original: true, Pitch: 43, Spread: 1.7 }),
  32,
  28,
);
recipe(91, texture(), L(43, { Spread: 0, Pitch: 8 }), texture("Fold"), 61);
recipe(92, soft, texture("Wave", 0.12, 112, "Soft light"));
recipe(
  93,
  L(39, { Angle: 31, Threshold: 0.34 }),
  L(39, { Angle: 46, Threshold: 0.53, Seed: 79 }),
);
recipe(
  94,
  blur(1),
  curve(),
  14,
  L(30, { Colors: 7, Palette: "Mono" }, 0.4),
  grain(),
  cool,
);
recipe(95, 14, 38, motion(8, 90), dither(), sharp);
recipe(
  96,
  L(45, { Pitch: 36 }),
  L(45, { Angle: 90, Pitch: 15, Refraction: 5 }),
  blur(1),
  grain(0.2),
  sharp,
);
recipe(97, 28, 14, curve(), 63, grain(), noise(0.32), sharp, 37, cool);
recipe(98, 47, 38, blur(2), L(23, { Rays: 10, Threshold: 85, Intensity: 3.7 }));
recipe(
  99,
  blur(1),
  curve(),
  L(33, { Scale: 4 }),
  L(33, { Scale: 7, Gap: 0.08 }, 0.5),
  dither("Forest", 8),
);
recipe(100, 14, curve(), noise(0.5), 59, texture(), soft, sharp, riso);
recipe(101, curve(), blur(1.6), texture(), dither("Mono", 2, 3), 61);
recipe(102, 18, curve(), 60, L(57, { Columns: 1, Rows: 7 }), 37, 61);
recipe(103, L(63, { Pan: 24, Rotation: 7 }), 37);
recipe(
  104,
  L(49, { InputX: 0.98, Rotation: 0, Scale: 0.5, Transparent: false }),
  L(49, { InputY: 0.02, Scale: 0.62, Rotation: 3, Transparent: false }),
);
recipe(
  105,
  curve(),
  L(64, { Mode: "Lighten", Threshold: 70 }),
  motion(48, 10),
  motion(36, 16, 1, "Lighten"),
  curve(20, 90),
  cool,
);
recipe(106, duo("#39251d", "#fce3b6"));
recipe(107, grade("#08204b", "#669acc", "#cfeaff", 0.7));
recipe(
  108,
  L(65, { Map: "Glass" }),
  displace("Glass", 26),
  texture("Glass", 0.33),
);
recipe(
  109,
  14,
  duo("#250005", "#ff291c"),
  noise(0.18),
  L(20, { Amount: 0.23, Crystals: 0.4, Shadows: 0.68 }),
  L(18, { Stock: "Warm", Amount: 0.56 }),
);
recipe(110, blur(3), noise(0.36), palette("#081120", "#33e5d9", "#fb3671"));
recipe(111, motion(30, -34, 0.8));
recipe(
  112,
  soft,
  frame,
  L(25, { Color: "#d1d4bb" }),
  blur(3),
  noise(0.22),
  texture("Fold"),
  texture("Grain"),
);
recipe(
  113,
  14,
  L(30, {
    Palette: "Custom",
    Dark: "#1c332c",
    Light: "#b7cd80",
    Colors: 2,
    Scale: 6,
  }),
);
recipe(
  114,
  L(18, { Stock: "Warm", Contrast: 1.23 }),
  grain(0.23),
  25,
  texture("Grain"),
);
recipe(
  115,
  L(2, {
    Master: [
      [0, 12],
      [35, 38],
      [72, 63],
      [100, 90],
    ],
    Red: [
      [0, 3],
      [100, 98],
    ],
    Green: [
      [0, 4],
      [100, 99],
    ],
    Blue: [
      [0, 7],
      [100, 95],
    ],
  }),
);
recipe(116, 12, noise(0.35), blur(1.6), 24, 32, 28);
recipe(117, 14, inverted, blur(3), blur(5, 0.42, "Screen"), curve(31, 97));
recipe(118, curve(), 66, noise(0.22), duo("#e02435", "#4958f4"), curve(6, 87));
recipe(119, acid, blur(1.5), L(60, { Frequency: 74 }), blur(0.65));
recipe(120, 33, 52, curve(), 66, blur(0.6));
recipe(121, L(49, { Rotation: 37, Scale: 1.4 }), 46, 74);
recipe(
  122,
  59,
  texture("Grain"),
  texture("Fold"),
  curve(),
  66,
  palette("#311516", "#9a582a", "#ffd9b2"),
  L(4, { Hue: 9 }),
  24,
  3,
);
recipe(123, displace("Lines", 9, 10), sharp);
recipe(124, L(7, { Black: 88, White: 162, Gamma: 0.7 }));
recipe(125, displace("Fold", 7, 26), texture("Fold", 0.48, 26));
recipe(126, displace("Fold", 12, 155), 61, texture("Fold", 0.53, 155));
recipe(127, texture("Grain", 0.23), soft, 65, texture("Lines", 0.26));
recipe(
  128,
  31,
  40,
  noise(0.42),
  L(33, { Scale: 3 }, 0.24),
  motion(5, 0),
  cool,
  displace("Wave", 3),
);
recipe(
  129,
  38,
  blur(1),
  noise(0.3),
  mono("#60eeff"),
  31,
  scan,
  L(29, { Size: 10 }),
  65,
  L(29, { Size: 6 }, 0.64),
);
recipe(
  130,
  L(29, { Size: 16 }),
  L(65, { Radius: 3 }),
  blur(1),
  L(29, { Size: 6 }),
  curve(),
);
recipe(
  131,
  38,
  L(2, {
    Master: [
      [0, 100],
      [100, 0],
    ],
  }),
  cool,
  mono("#79aaff"),
  blur(3, 0.56, "Screen"),
  grain(),
  31,
  scan,
);
recipe(132, 13, blur(1.6), texture(), texture("Fold"), inverted, curve(), 14);
recipe(133, 13, blur(1), L(65, { Radius: 4 }), curve(), texture("Grain"), 14);
recipe(
  134,
  noise(0.24),
  L(59, { Spread: 7 }, 1, "Normal", [
    mask("Range", { low: 0.14, high: 0.92, feather: 0.3 }),
  ]),
  curve(),
);
recipe(
  135,
  47,
  noise(0.2),
  blur(1),
  curve(),
  L(29, { Original: false, Size: 9 }),
  24,
  7,
  31,
);
recipe(
  136,
  7,
  blur(1),
  62,
  noise(0.4),
  sharp,
  10,
  L(60, { Frequency: 94 }, 0.32),
  3,
);
recipe(137, 40, 47, 41, 3, blur(0.7), noise(0.32), sharp, 7, 4);
recipe(
  138,
  32,
  67,
  3,
  L(30, { Colors: 6, Pattern: "Cross", Palette: "Sunset" }),
);
recipe(
  139,
  54,
  48,
  L(48, { Frequency: 22, Intensity: 4 }),
  51,
  blur(1),
  40,
  25,
  3,
);
recipe(
  140,
  mono("#ffdfe9"),
  noise(0.63, 27),
  noise(0.37, 8),
  L(30, {
    Palette: "Custom",
    Dark: "#151411",
    Light: "#ffdfe9",
    Gamma: 1.28,
    Colors: 2,
  }),
);
recipe(
  141,
  blur(1),
  noise(0.56),
  40,
  sharp,
  32,
  frame,
  31,
  cool,
  sharp,
  14,
  duo("#211057", "#ecf7c6"),
);
recipe(142, L(14, { Red: 0.34, Green: 0.46, Blue: 0.2, Tint: "#ffeced" }));
export const recipes = library;
