import settings from "./recipe-settings.json" with { type: "json" };
import { layer, group } from "./graph.js";
import { names } from "./spec.js";
// Bottom to top. Each tuple holds [module ID, parameter overrides, wrapper].
// Never rehydrate saved groups from factory data. See qa/v3 for provenance.
const stacks = [
  // 1 · Shift
  [
    [76, { Amount: 1.25, Size: 0.5, Seed: 0 }, { opacity: 0.095 }],
    [
      2,
      {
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
      },
    ],
    [
      60,
      {
        Frequency: 145,
        InkMix: 0.18,
        Black: 0.97,
        CInk: "#345577",
        MInk: "#d43871",
        YInk: "#f6b33c",
        KInk: "#29282e",
        Ragged: 0.045,
        CCoverage: 0.71,
        MCoverage: 0.84,
        YCoverage: 0.76,
      },
    ],
    [
      35,
      {
        UVx: 2,
        UVy: -2,
        Seed: 155,
        Wrap: false,
        Layout: "Mapped",
        Offsets:
          "0.02,-0.82 0.38,-0.18 -0.88,0 -0.06,0 0,0.5 0.023,-0.461 -0.58,0.14 -0.46,0 0.59,-0.652 0.35,-0.242 0.023,0.074 -0.027,-0.117 0.598,0.11 0.81,0.203 0.336,-0.113 -0.65,-0.18",
        Stroke: 2.9,
      },
    ],
  ],
  // 2 · Abstract frames
  [
    [72, { Radius: 1.88 }],
    [
      13,
      { Mode: "Edge", Threshold: 80, Outline: 6, Ink: "#0054ff", Distance: 1 },
    ],
    [
      35,
      { Density: 5, Aspect: -0.62, Seed: 302, Stroke: 2.4, Color: "#ff0000" },
    ],
    [55, { Paper: "#ffffff", Sheet: 185, Direction: 90 }],
    [63, { Pan: 2, Rotation: 1, Seed: 8 }],
    [37, {}, { enabled: false }],
  ],
  // 3 · Chromatic light streaks
  [
    [40, { Distance: 11 }],
    [
      23,
      {
        Threshold: 0,
        Rays: 1,
        Angle: 90,
        Length: 57,
        Intensity: 0.13,
        Tint: "#f4f8ff",
        Knee: 0.32,
        SampleDensity: 60,
        AlternateLength: 0.1,
        Falloff: 1.5,
        EndTint: "#feb4ea",
      },
    ],
    [
      68,
      {
        Angle: 90,
        Length: 14,
        BlurOpacity: 0.19,
        BothDirections: false,
        InternalBlend: "Lighten",
      },
      { blend: "Lighten" },
    ],
    [20, { Amount: 0.5 }, { archived: true }],
    [18, { Stock: "Warm portrait" }],
  ],
  // 4 · Polaroid transfer
  [
    [16, { Stock: "Faded amber" }],
    [0, { Strength: 1, Exposure: 0.45, Saturation: 0.7 }],
    [72, { Radius: 0.75 }],
    [49, { Scale: 1, Rotation: 0, Transparent: false }],
    [75, { Mix: 0.22, InternalBlend: "Hard Light" }],
    [75, { Source: "Frame", Scale: 12, Mix: 1 }],
    [55, { Paper: "#faf7f5", Sheet: 150, Seed: 0, Direction: 95 }],
  ],
  // 5 · Abstract comics
  [
    [72, { Radius: 0.53 }],
    [
      2,
      {
        Master: [
          [21.5, 0],
          [71.96, 100],
        ],
      },
    ],
    [13, { Mode: "Contour", Threshold: 119, Ink: "#000000", EdgeCutoff: 0.53 }],
    [
      35,
      {
        UVx: 1.4,
        UVy: -1.85,
        Seed: 352,
        Wrap: false,
        Layout: "Mapped",
        Offsets:
          "0,0 0,0 0.111,-0.946 -0.65,-0.44 -0.012,-0.405 0,0 -0.228,-0.565 -0.25,-0.72 0.09,-0.47 0.69,0.45 -1.143,0.017 -0.52,-0.442 0,-0.27 0.59,0.51 0,-0.27 -0.09,-0.17",
        Stroke: 4,
        Color: "#000000",
      },
    ],
    [
      72,
      { Radius: 5.67, BlurOpacity: 0.38 },
      { opacity: 0.42, blend: "Multiply" },
    ],
    [75, {}, { enabled: false }],
    [56, {}, { enabled: false }],
    [
      55,
      {
        Grain: 0.15,
        Fiber: 0.27,
        Backing: "#08080c",
        Direction: 28,
        Curl: 0.15,
      },
    ],
  ],
  // 6 · Echo
  [
    [
      70,
      { Strength: 0.41, Samples: 3 },
      {
        masks: [
          {
            type: "Shape",
            enabled: true,
            shape: "Ellipse",
            ramp: "Linear",
            channel: "Luminance",
            operation: "Add",
            invert: false,
            opacity: 1,
            x: 0.5,
            y: 0.5,
            size: 0.72,
            aspect: 0.7569444444444445,
            feather: 0.28,
            angle: 0,
            low: 0.25,
            high: 0.75,
            color: "#ff5533",
          },
          {
            type: "Range",
            enabled: true,
            shape: "Ellipse",
            ramp: "Linear",
            channel: "Luminance",
            operation: "Intersect",
            invert: false,
            opacity: 1,
            x: 0.5,
            y: 0.5,
            size: 0.35,
            aspect: 1,
            feather: 0.25,
            angle: 0,
            low: 0.53,
            high: 1,
            color: "#ff5533",
          },
        ],
      },
    ],
    [76, { Amount: 1.25, Size: 0.5, Chroma: 0.46, Mids: 0.5, Highlights: 0.8 }],
    [
      2,
      {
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
      },
    ],
    [61, { Amount: 0.77, Contrast: 1.56, Brightness: 0.09, Distortion: 1 }],
  ],
  // 7 · Amber print
  [
    [72, { Radius: 6.09, BlurOpacity: 0.4 }],
    [
      2,
      {
        Master: [
          [0, 0],
          [30, 25],
          [75, 92],
          [100, 100],
        ],
      },
    ],
    [2],
    [72, { Radius: 14, BlurOpacity: 0.37 }],
    [20, { Amount: 1 }, { archived: true }],
  ],
  // 8 · Solarized print
  [
    [14],
    [72, { Radius: 3.42, BlurOpacity: 0.89 }],
    [
      2,
      {
        Master: [
          [0, 0],
          [34, 99],
          [65, 4],
          [100, 95],
        ],
      },
    ],
    [
      11,
      {
        Shadows: "#41167d",
        Highlights: "#e9ff39",
        Middle: "#ff5d48",
        Stops: [
          { at: 0, mid: 0.5, color: "#1b1e2a", mode: "Linear" },
          {
            at: 0.16666666666666666,
            mid: 0.5,
            color: "#31313d",
            mode: "Linear",
          },
          {
            at: 0.3333333333333333,
            mid: 0.5,
            color: "#564c52",
            mode: "Linear",
          },
          { at: 0.5, mid: 0.5, color: "#757782", mode: "Linear" },
          {
            at: 0.6666666666666666,
            mid: 0.5,
            color: "#a6a8b1",
            mode: "Linear",
          },
          {
            at: 0.8333333333333334,
            mid: 0.5,
            color: "#cfcecf",
            mode: "Linear",
          },
          { at: 1, mid: 0.5, color: "#f0eae1", mode: "Linear" },
        ],
      },
    ],
    [61, { Amount: 0.26, Contrast: 1.1 }],
    [20, { Amount: 0.24 }, { archived: true }],
    [71, { Strength: 0.85 }],
  ],
  // 9 · Paper towel print
  [
    [72, { Radius: 6.99 }],
    [44, { Map: "Grain", Scale: 60, Amount: 4 }],
    [75, { Scale: 48, Mix: 0.18, InternalBlend: "Overlay" }],
    [75, { Source: "Fold", Scale: 9, Mix: 0.12, InternalBlend: "Multiply" }],
    [
      2,
      {
        Master: [
          [0, 0],
          [30, 14],
          [75, 94],
          [100, 100],
        ],
      },
    ],
  ],
  // 10 · Torn photo
  [
    [18],
    [1],
    [49, { Scale: 0.9, Rotation: 0, Transparent: false }, { archived: true }],
    [2],
    [61, { Amount: 0.7, Contrast: 1.48, Brightness: 0.05 }],
    [57, { Rows: 1, Missing: 0, Tear: 8 }],
    [37, {}, { enabled: false }],
  ],
  // 11 · Faded copy
  [
    [72, { Radius: 4.31 }],
    [75, { Scale: 48, Mix: 0.18, InternalBlend: "Screen" }],
    [30, { Colors: 2, Palette: "Mono", Scale: 1 }],
    [75, { Source: "Fold", Scale: 48, Mix: 0.3, InternalBlend: "Screen" }],
  ],
  // 12 · Receipt scans
  [
    [2],
    [7],
    [
      68,
      { Angle: 88, Length: 4, BothDirections: false, InternalBlend: "Screen" },
    ],
    [75, { Scale: 48, Mix: 0.18, InternalBlend: "Overlay" }],
    [75, { InternalBlend: "Screen" }],
    [76, { Amount: 1.37, Size: 1.49, Chroma: 0.8, Mids: 0.5, Highlights: 0.8 }],
    [30, { Colors: 2, Palette: "Mono" }],
    [61, { Amount: 0.68, Contrast: 1.74, Brightness: 0.22 }],
    [71],
    [57, { Columns: 1, Rows: 2, Missing: 0 }],
    [49, {}, { archived: true }],
    [2],
    [63],
    [37, {}, { enabled: false }],
  ],
  // 13 · Receipt
  [
    [
      68,
      { Angle: 5, Length: 5, BothDirections: false, InternalBlend: "Screen" },
    ],
    [73, { Text: "NO. 034", Size: 36, Font: "monospace", CenterY: 0.85 }],
    [75, { Scale: 48, Mix: 0.18, InternalBlend: "Overlay" }],
    [75, { Source: "Lines", Scale: 48, Mix: 0.18, InternalBlend: "Screen" }],
    [30, { Colors: 2, Palette: "Mono" }],
    [61, { Amount: 0.68, Contrast: 1.74, Brightness: 0.22 }],
    [71, { Strength: 0.85 }],
    [57, { Columns: 1, Rows: 1, Missing: 0 }],
    [
      2,
      {
        Master: [
          [0, 0],
          [30, 38],
          [75, 70],
          [100, 100],
        ],
      },
    ],
  ],
  // 14 · Thin paper print
  [
    [
      76,
      {
        Amount: 0.44,
        Size: 0.5,
        Chroma: 0,
        Seed: 17,
        Mids: 0.5,
        Highlights: 0.8,
      },
    ],
    [61, { Amount: 1, Contrast: 1.22, Brightness: 0.19 }],
    [44, { Map: "Wave", Scale: 60, Amount: 2 }],
    [75, { Scale: 48, Mix: 0.18, InternalBlend: "Multiply" }],
    [75, { Source: "Fold", Scale: 48, Mix: 0.13, InternalBlend: "Overlay" }],
  ],
  // 15 · Riso print
  [
    [
      2,
      {
        Master: [
          [0, 0],
          [30, 18],
          [75, 85],
          [100, 100],
        ],
      },
    ],
    [58],
    [75, { Source: "Lines", Scale: 48, Mix: 0.1, InternalBlend: "Screen" }],
    [49, { Scale: 0.9, Rotation: 0, Transparent: false }, { archived: true }],
    [75, { InternalBlend: "Multiply" }],
    [75, { InternalBlend: "Screen" }],
    [1],
    [44, { Map: "Grain", Scale: 60, Amount: 2 }],
    [75, { InternalBlend: "Hard Light" }],
    [2],
  ],
  // 16 · Grainy Riso
  [
    [25],
    [
      58,
      {
        InkA: "#fc6d26",
        InkB: "#592083",
        Grain: 0.56,
        EnableC: true,
        InkC: "#24c4ac",
        ShiftCX: -2,
        ShiftCY: 3,
        CRed: 0.2,
        CBlue: 0.8,
      },
    ],
  ],
  // 17 · Cyanotype
  [
    [66, { Aspect: 1.6 }],
    [75, { Source: "Fold", Scale: 48, Mix: 0.18, InternalBlend: "Overlay" }],
    [76, { Amount: 0.69, Chroma: 0.8, Mids: 0.5, Highlights: 0.8 }],
    [
      11,
      {
        Shadows: "#101239",
        Highlights: "#cceaff",
        Middle: "#2555af",
        Stops: [
          { at: 0, mid: 0.5, color: "#001f7a", mode: "Linear" },
          { at: 1, mid: 0.5, color: "#e1e5fe", mode: "Linear" },
        ],
      },
    ],
  ],
  // 18 · Vintage Poster
  [
    [75, { Source: "Glass", Scale: 48, Mix: 0.18, InternalBlend: "Screen" }],
    [
      2,
      {
        Master: [
          [0, 0],
          [30, 5],
          [75, 94],
          [100, 100],
        ],
      },
    ],
    [76, { Size: 1.44, Chroma: 0.8, Mids: 0.5, Highlights: 0.8 }],
    [30, { Palette: "Sunset" }, { archived: true }],
    [12],
    [13, { Threshold: 43, Outline: 0, Ink: "#000000" }],
  ],
  // 19 · Vintage print
  [
    [7],
    [
      2,
      {
        Master: [
          [0, 0],
          [30, 34],
          [75, 78],
          [100, 100],
        ],
      },
    ],
    [
      2,
      {
        Master: [
          [0, 0],
          [30, 38],
          [75, 70],
          [100, 100],
        ],
      },
    ],
    [
      76,
      {
        Amount: 1.65,
        Size: 0.5,
        Chroma: 0.36,
        Seed: 17,
        Mids: 0.27,
        Highlights: 0.8,
      },
    ],
    [13, { Threshold: 101, Outline: 0, Ink: "#000000", Distance: 1 }],
    [61, { Amount: 1, Contrast: 1.03, Brightness: -0.03 }],
    [61, { Mode: "Black", Amount: 1, Contrast: 0.95, Brightness: 0.14 }],
    [49, { Scale: 0.9, Rotation: 0, Transparent: false }, { archived: true }],
    [61, { Amount: 1, Brightness: 0.22 }],
    [71, { Strength: 0.85 }],
  ],
  // 20 · Print stamp
  [
    [72, { Radius: 1.42 }],
    [40, {}, { archived: true }],
    [
      76,
      { Amount: 0.03, Size: 0.56, Chroma: 0.72, Mids: 0.47, Highlights: 0.6 },
    ],
    [13, { Threshold: 3, Outline: 0, Ink: "#000000" }],
    [7],
    [60, {}, { enabled: false, archived: true }],
    [49, {}, { archived: true }],
    [72, { Radius: 6.34 }],
    [7],
    [61, { Amount: 1, Brightness: 0.27 }],
    [71],
  ],
  // 21 · Xerox
  [
    [
      76,
      {
        Amount: 2,
        Size: 0.5,
        Chroma: 0.53,
        Seed: 23,
        Mids: 0,
        Highlights: 0.8,
      },
    ],
    [
      76,
      {
        Amount: 1.42,
        Size: 1.66,
        Chroma: 0,
        Seed: 54,
        Mids: 0.67,
        Highlights: 0.47,
      },
    ],
    [13, { Threshold: 90, Outline: 0, Ink: "#171717", Distance: 1 }],
  ],
  // 22 · Richter glitch
  [
    [2],
    [34, { Angle: 0, Low: 0.09, High: 0.97 }],
    [
      11,
      {
        Shadows: "#17111b",
        Highlights: "#e0ccb6",
        Middle: "#ac5e45",
        Stops: [
          { at: 0, mid: 0.5, color: "#1b1e2a", mode: "Linear" },
          {
            at: 0.16666666666666666,
            mid: 0.5,
            color: "#31313d",
            mode: "Linear",
          },
          {
            at: 0.3333333333333333,
            mid: 0.5,
            color: "#564c52",
            mode: "Linear",
          },
          { at: 0.5, mid: 0.5, color: "#757782", mode: "Linear" },
          {
            at: 0.6666666666666666,
            mid: 0.5,
            color: "#a6a8b1",
            mode: "Linear",
          },
          {
            at: 0.8333333333333334,
            mid: 0.5,
            color: "#cfcecf",
            mode: "Linear",
          },
          { at: 1, mid: 0.5, color: "#f0eae1", mode: "Linear" },
        ],
      },
    ],
    [61, { Amount: 0.26, Contrast: 1.1 }],
    [20, { Amount: 0.24 }, { archived: true }],
    [71],
    [68, { Angle: 0, Length: 19, InternalBlend: "Lighten" }],
  ],
  // 23 · Pink paint brush
  [
    [44, { Map: "Wave", Scale: 60, Amount: 9 }],
    [65],
    [24],
    [
      11,
      {
        Shadows: "#190c35",
        Highlights: "#fff3ce",
        Middle: "#fe4282",
        Stops: [
          { at: 0, mid: 0.5, color: "#0c1724", mode: "Linear" },
          {
            at: 0.16666666666666666,
            mid: 0.5,
            color: "#192335",
            mode: "Linear",
          },
          {
            at: 0.3333333333333333,
            mid: 0.5,
            color: "#7f4c81",
            mode: "Linear",
          },
          { at: 0.5, mid: 0.5, color: "#be77b8", mode: "Linear" },
          {
            at: 0.6666666666666666,
            mid: 0.5,
            color: "#cdadd6",
            mode: "Linear",
          },
          {
            at: 0.8333333333333334,
            mid: 0.5,
            color: "#c7d4e3",
            mode: "Linear",
          },
          { at: 1, mid: 0.5, color: "#d9e7ed", mode: "Linear" },
        ],
      },
    ],
    [75, { Source: "Wave", Scale: 48, Mix: 0.18, InternalBlend: "Soft light" }],
    [61, { Amount: 1, Contrast: 1.18, Brightness: 0.01 }],
  ],
  // 24 · Cross Hatch
  [
    [
      2,
      {
        Master: [
          [0, 0],
          [30, 18],
          [75, 85],
          [100, 100],
        ],
      },
    ],
    [
      60,
      { Frequency: 71, Shape: "Hatch", Black: 1, C: false, M: false, Y: false },
      { archived: true },
    ],
  ],
  // 25 · Pencil drawing
  [
    [
      2,
      {
        Master: [
          [0, 0],
          [30, 41],
          [75, 93],
          [100, 100],
        ],
      },
    ],
    [75, { Scale: 48, Mix: 0.18, InternalBlend: "Hard Light" }],
    [75, { Source: "Lines", Scale: 17, Mix: 0.2, InternalBlend: "Screen" }],
    [58, { InkA: "#6e645c", InkB: "#202944", ShiftX: 0 }],
  ],
  // 26 · Cube hatch
  [
    [
      2,
      {
        Master: [
          [0, 0],
          [30, 18],
          [75, 85],
          [100, 100],
        ],
      },
    ],
    [47],
    [60, { Frequency: 87, Shape: "Hatch" }, { archived: true }],
  ],
  // 27 · Pointillism
  [
    [
      2,
      {
        Master: [
          [0, 0],
          [30, 18],
          [75, 85],
          [100, 100],
        ],
      },
    ],
    [43, { Pitch: 7, Spread: 0.8, Size: 1.35, Original: true }],
    [72, { Radius: 1.64, BlurOpacity: 0.5 }],
    [61, { Amount: 0, Contrast: 1.52, Brightness: -0.09 }],
    [71, { Strength: 0.85 }],
  ],
  // 28 · Stippling
  [
    [
      2,
      {
        Master: [
          [0, 0],
          [30, 32],
          [75, 90],
          [100, 100],
        ],
      },
    ],
    [43, { Pitch: 5, Spread: 0.8 }],
    [61, { Amount: 1, Brightness: 0.22 }],
    [71, { Strength: 0.85 }],
  ],
  // 29 · Scribble
  [
    [65],
    [30, { Colors: 3, Palette: "Mono" }],
    [44, { Map: "Wave", Scale: 60, Amount: 6 }],
    [44, { Map: "Grain", Scale: 60, Amount: 3 }],
    [
      75,
      { Source: "Lines", Scale: 48, Mix: 0.18, InternalBlend: "Hard Light" },
    ],
  ],
  // 30 · Pastel
  [
    [65, { Map: "Grain" }],
    [75, { Source: "Fold", Scale: 48, Mix: 0.18, InternalBlend: "Overlay" }],
    [75, { Scale: 48, Mix: 0.36, InternalBlend: "Hard Light" }],
    [71, { Strength: 0.85 }],
  ],
  // 31 · Spray paint
  [
    [72, { Radius: 6.09, BlurOpacity: 0.61 }],
    [75, { Scale: 48, Mix: 0.36, InternalBlend: "Hard Light" }],
    [
      11,
      {
        Shadows: "#180b44",
        Highlights: "#ffe86b",
        Middle: "#ff5541",
        Stops: [
          { at: 0, mid: 0.5, color: "#000000", mode: "Linear" },
          {
            at: 0.3333333333333333,
            mid: 0.5,
            color: "#ff1f1f",
            mode: "Linear",
          },
          {
            at: 0.6666666666666666,
            mid: 0.5,
            color: "#feb434",
            mode: "Linear",
          },
          { at: 1, mid: 0.5, color: "#ffffff", mode: "Linear" },
        ],
      },
    ],
  ],
  // 32 · OLD PAINTING
  [
    [66],
    [75, { Source: "Fold", Scale: 48, Mix: 0.18, InternalBlend: "Multiply" }],
    [76, { Amount: 0.69, Chroma: 0.8, Seed: 17, Mids: 0.5, Highlights: 0.8 }],
    [
      11,
      {
        Shadows: "#101239",
        Highlights: "#cceaff",
        Middle: "#2555af",
        Stops: [
          { at: 0, mid: 0.5, color: "#001f7a", mode: "Linear" },
          { at: 1, mid: 0.5, color: "#e1e5fe", mode: "Linear" },
        ],
      },
    ],
    [
      2,
      {
        Master: [
          [0, 0],
          [30, 18],
          [75, 85],
          [100, 100],
        ],
      },
    ],
    [4],
    [59],
    [7, { Invert: true }],
    [24],
    [7],
    [2, {}, { enabled: false }],
    [2, {}, { enabled: false }],
    [3, { Exposure: 1.47 }],
  ],
  // 33 · Y2K Flash
  [
    [0, { Exposure: 0.17, Saturation: 1.7 }],
    [19],
    [24, { Threshold: 125, Intensity: 1.6 }],
    [25, { Color: "#511737" }],
    [1],
    [20, { Amount: 1 }, { archived: true }],
    [72, { Radius: 44.41, BlurOpacity: 0.07 }],
  ],
  // 34 · Y2K brush
  [
    [
      43,
      { Pitch: 23, Size: 2, Shape: "Brush", Original: true },
      { opacity: 0.87, blend: "Luminosity" },
    ],
    [
      2,
      {
        Master: [
          [0, 0],
          [30, 18],
          [75, 85],
          [100, 100],
        ],
      },
    ],
    [61, { Amount: 0.54, Contrast: 1.15 }],
    [37, {}, { enabled: false }],
  ],
  // 35 · Y2K Ghost Glow
  [
    [3, { Exposure: 0.11 }],
    [10, { Pivot: 0.45 }],
    [72, { Radius: 28, BlurOpacity: 0.6 }],
    [
      68,
      { Angle: 50, Length: 29, BlurOpacity: 0.16, InternalBlend: "Lighten" },
    ],
    [
      0,
      {
        Shadows: "#602227",
        Mids: "#ffa263",
        Highlights: "#fff2c4",
        Strength: 0.45,
        Saturation: 1.7,
      },
    ],
    [40],
    [25, { Color: "#eb87b2" }],
    [
      76,
      {
        Amount: 0.54,
        Size: 0.5,
        Chroma: 0.8,
        Seed: 17,
        Mids: 0.5,
        Highlights: 0.8,
      },
    ],
  ],
  // 36 · Photo booth
  [
    [72, { Radius: 15.23, BlurOpacity: 0.24 }],
    [28],
    [14, { Tint: "#ffe9d2" }],
    [
      2,
      {
        Master: [
          [0, 0],
          [30, 18],
          [75, 85],
          [100, 100],
        ],
      },
    ],
    [61, { Amount: 0.59, Brightness: 0.16 }],
  ],
  // 37 · Y2K Street
  [
    [
      2,
      {
        Master: [
          [0, 0],
          [30, 18],
          [75, 85],
          [100, 100],
        ],
      },
    ],
    [7],
    [8],
    [9, { Warmth: -0.52 }],
    [23, { Rays: 3, Angle: 0, Knee: 0.24, SampleDensity: 30 }],
    [10, { Pivot: 0.52, Gamma: 1.43 }],
    [61, { Amount: 0.83, Brightness: 0.17 }],
    [
      0,
      {
        Shadows: "#19194f",
        Mids: "#69aaff",
        Highlights: "#f7ffff",
        Strength: 0.45,
        Saturation: 0.9,
      },
    ],
  ],
  // 38 · Y2K Summer
  [
    [8],
    [
      0,
      {
        Shadows: "#602227",
        Mids: "#ffa263",
        Highlights: "#fff2c4",
        Strength: 0.45,
        Exposure: -1.22,
        Saturation: 0.5,
      },
    ],
    [1, { Target: 132 }],
    [23, { Rays: 3, Angle: 0, Tint: "#ffe0a3", Knee: 0.2, SampleDensity: 30 }],
    [61, { Amount: 0.74, Brightness: 0.13 }],
  ],
  // 39 · Star Confetti
  [
    [43, { Pitch: 17, Size: 1.4, Shape: "Star" }],
    [37, {}, { enabled: false }],
    [58, { Grain: 0.24 }],
  ],
  // 40 · Gameboy camera
  [
    [
      2,
      {
        Master: [
          [0, 0],
          [30, 18],
          [75, 85],
          [100, 100],
        ],
      },
    ],
    [30, { Palette: "Game", Scale: 5 }],
  ],
  // 41 · Teleshopping
  [
    [23, { Rays: 3, Angle: -115, Intensity: 4, Knee: 0.29, SampleDensity: 44 }],
    [28],
  ],
  // 42 · Y2K blue
  [
    [
      2,
      {
        Master: [
          [0, 0],
          [30, 38],
          [75, 70],
          [100, 100],
        ],
      },
    ],
    [72, { Radius: 7.43, BlurOpacity: 0.59 }],
    [76, { Amount: 0.75, Size: 0.5, Chroma: 1, Shadows: 0.2, Mids: 0.48 }],
    [14, { Tint: "#a8c8ff" }],
    [2],
    [2],
  ],
  // 43 · Soft editorial
  [
    [7, { Black: 0, White: 255, Invert: true }],
    [24, { Threshold: 125, Intensity: 1.6 }],
    [7, { Black: 0, White: 255, Invert: true }],
    [
      2,
      {
        Master: [
          [0, 0],
          [30, 38],
          [75, 70],
          [100, 100],
        ],
      },
    ],
    [2],
  ],
  // 44 · Euphoria
  [
    [20, { Amount: 0.17 }, { archived: true }],
    [
      0,
      {
        Shadows: "#412062",
        Mids: "#ff7c9c",
        Highlights: "#ffdacc",
        Strength: 0.45,
        Exposure: 0.05,
      },
    ],
    [71, { Strength: -0.4 }],
    [19],
  ],
  // 45 · Fight Club
  [
    [20, { Amount: 0.33 }, { archived: true }],
    [
      0,
      {
        Shadows: "#14392b",
        Mids: "#746442",
        Highlights: "#ebffc4",
        Strength: 0.6,
        ShadowsEV: -0.3,
        MidsEV: -0.24,
      },
    ],
    [
      2,
      {
        Master: [
          [0, 0],
          [30, 10],
          [75, 67],
          [100, 100],
        ],
      },
    ],
  ],
  // 46 · Kill Bill
  [
    [6],
    [15, { Shadows: "#170808", Highlights: "#ffcb18" }],
    [
      68,
      { Angle: 0, Length: 10, BlurOpacity: 0.42, InternalBlend: "Multiply" },
    ],
    [8],
    [
      0,
      {
        Shadows: "#602227",
        Mids: "#ffa263",
        Highlights: "#fff2c4",
        Strength: 0.45,
        Exposure: 0.16,
        Saturation: 0.8,
      },
    ],
    [61, { Amount: 0.8, Contrast: 1.79, Brightness: 0.15 }],
  ],
  // 47 · Twin Peaks
  [
    [20, { Amount: 0.59 }, { archived: true }],
    [24],
    [
      0,
      {
        Shadows: "#34111a",
        Mids: "#bd3928",
        Highlights: "#f8c591",
        Strength: 0.45,
        Exposure: -0.19,
      },
    ],
    [
      2,
      {
        Master: [
          [0, 0],
          [30, 18],
          [75, 85],
          [100, 100],
        ],
      },
    ],
  ],
  // 48 · Backrooms
  [
    [72, { Radius: 3.87, BlurOpacity: 0.05 }],
    [
      0,
      {
        Shadows: "#403512",
        Mids: "#ced547",
        Highlights: "#fff2ab",
        Strength: 0.7,
      },
    ],
    [28],
  ],
  // 49 · Fallen angels
  [
    [72, { Radius: 2.62, BlurOpacity: 0.26 }],
    [18, { Stock: "Warm" }],
    [
      0,
      {
        Shadows: "#033934",
        Mids: "#3fa793",
        Highlights: "#ffe76e",
        Strength: 0.56,
        Exposure: 0.07,
      },
    ],
    [19],
  ],
  // 50 · Night vision
  [
    [14, { Tint: "#78ff71" }],
    [24],
    [28],
    [
      11,
      {
        Stops: [
          { at: 0, mid: 0.5, color: "#000502", mode: "Linear" },
          { at: 0.5, mid: 0.5, color: "#50dc8d", mode: "Linear" },
          { at: 1, mid: 0.5, color: "#a9fece", mode: "Linear" },
        ],
      },
      { opacity: 0.78 },
    ],
    [23, { Rays: 3, Angle: -180, SampleDensity: 48 }, { opacity: 0.52 }],
    [
      76,
      { Amount: 0.48, Size: 0.5, Chroma: 0.66, Seed: 17, Highlights: 0.8 },
      { opacity: 0.19 },
    ],
  ],
  // 51 · Printed Ink
  [
    [76, { Size: 0.5, Chroma: 0, Mids: 0.38, Highlights: 0.8 }],
    [72, { Radius: 50, BlurOpacity: 0.5 }, { opacity: 0.77 }],
    [
      13,
      { Threshold: 134, Outline: 0, Ink: "#000000", Distance: 1 },
      { opacity: 0.7 },
    ],
  ],
  // 52 · Line halftone
  [
    [
      2,
      {
        Master: [
          [0, 0],
          [30, 18],
          [75, 85],
          [100, 100],
        ],
      },
    ],
    [76, { Amount: 1.7, Size: 1.02, Chroma: 0.11, Mids: 0.5 }],
    [60, { Frequency: 87, Shape: "Line" }],
    [55, { Paper: "#f7f5f2", Sheet: 222, Seed: 0, Direction: -82 }],
  ],
  // 53 · Thermal scan
  [
    [20, { Amount: 1 }, { archived: true }],
    [12],
    [
      35,
      {
        Density: 5,
        UVx: 0,
        UVy: 0,
        Seed: 0,
        Irregularity: 0.29,
        Marker: "Cross",
        MarkerColor: "#ffffff",
        MarkerSize: 6,
        MergeDepth: 3,
      },
    ],
    [64],
    [28],
  ],
  // 54 · Twilight
  [
    [72, { Radius: 8.3, BlurOpacity: 0.37 }],
    [72, { Radius: 38.63, BlurOpacity: 0.33 }],
    [
      0,
      {
        Shadows: "#321142",
        Mids: "#9057cd",
        Highlights: "#ffceb7",
        Strength: 0.45,
        Exposure: -0.2,
        Saturation: 0.9,
      },
    ],
    [20, { Amount: 0.19 }, { archived: true }],
    [
      2,
      {
        Master: [
          [0, 0],
          [30, 38],
          [75, 70],
          [100, 100],
        ],
      },
      { opacity: 0.32 },
    ],
  ],
  // 55 · Emulsion lift
  [
    [16],
    [0, { Exposure: 0.45, Saturation: 0.9 }],
    [72, { Radius: 1.5 }],
    [49],
    [44, { Map: "Grain", Scale: 60, Amount: 5 }],
    [
      75,
      { Source: "Fold", Scale: 48, Mix: 0.18, InternalBlend: "Overlay" },
      { opacity: 0.79 },
    ],
    [75, { Scale: 48, Mix: 0.18 }],
    [55, { Paper: "#faf7f5", Sheet: 150, Seed: 0, Direction: 95 }],
  ],
  // 56 · Cotton halftone
  [
    [14],
    [
      2,
      {
        Master: [
          [0, 0],
          [30, 18],
          [75, 85],
          [100, 100],
        ],
      },
    ],
    [60, { Frequency: 47, Black: 1, C: false, M: false, Y: false }],
    [
      55,
      {
        Paper: "#f7f2eb",
        Sheet: 127,
        Grain: 0.61,
        Fiber: 0.81,
        Seed: 0,
        Direction: 95,
      },
    ],
  ],
  // 57 · Gritty risograph
  [
    [75],
    [
      11,
      {
        Stops: [
          { at: 0, mid: 0.5, color: "#94cb99", mode: "Linear" },
          { at: 0.5, mid: 0.5, color: "#9a53a4", mode: "Linear" },
          { at: 1, mid: 0.5, color: "#af662b", mode: "Linear" },
        ],
      },
    ],
    [61, { Amount: 1, Brightness: 0.19 }],
    [58, { Grain: 0.24 }],
    [55, { Sheet: 90, Grain: 0.84, Seed: 80, Direction: 90 }],
  ],
  // 58 · Watercolor paper texture
  [
    [55, { Sheet: 90, Grain: 0.55, Fiber: 0.84, Seed: 29, Direction: 90 }],
    [37, {}, { enabled: false }],
  ],
  // 59 · Pink LED
  [
    [
      2,
      {
        Master: [
          [0, 0],
          [30, 18],
          [75, 85],
          [100, 100],
        ],
      },
    ],
    [76, { Amount: 1.49, Size: 0.57, Chroma: 0, Seed: 17, Shadows: 0 }],
    [43, { Pitch: 9, Spread: 0, Paper: "#ffeff6" }],
    [24, { Threshold: 125, Intensity: 1.6 }],
    [
      11,
      {
        Shadows: "#ff1b92",
        Highlights: "#130415",
        Middle: "#5a1456",
        Stops: [
          { at: 0, mid: 0.5, color: "#000000", mode: "Linear" },
          { at: 0.5, mid: 0.5, color: "#ff00c8", mode: "Linear" },
          { at: 1, mid: 0.5, color: "#ff99e9", mode: "Linear" },
        ],
      },
    ],
    [2],
  ],
  // 60 · Kaleidoscope
  [[42, { Facets: 9, Spin: 32, Scale: 0.76 }]],
  // 61 · Smudged scan
  [
    [
      68,
      { Angle: 0, Length: 56 },
      {
        masks: [
          {
            type: "Gradient",
            enabled: true,
            shape: "Ellipse",
            ramp: "Linear",
            channel: "Luminance",
            operation: "Add",
            invert: false,
            opacity: 1,
            x: 0.5,
            y: 0.74,
            size: 0.35,
            aspect: 1,
            feather: 0.3,
            angle: 90,
            low: 0.25,
            high: 0.75,
            color: "#ff5533",
          },
        ],
      },
    ],
    [
      68,
      { Angle: 0, Length: 38 },
      {
        masks: [
          {
            type: "Gradient",
            enabled: true,
            shape: "Ellipse",
            ramp: "Linear",
            channel: "Luminance",
            operation: "Add",
            invert: false,
            opacity: 1,
            x: 0.5,
            y: 0.22,
            size: 0.35,
            aspect: 1,
            feather: 0.25,
            angle: -90,
            low: 0.25,
            high: 0.75,
            color: "#ff5533",
          },
        ],
      },
    ],
    [75, { Scale: 48, Mix: 0.18, InternalBlend: "Screen" }],
  ],
  // 62 · Acid gradient
  [
    [76, { Amount: 0.62, Size: 0.8, Mids: 0.5, Highlights: 0.8 }],
    [
      11,
      {
        Shadows: "#fc17e7",
        Highlights: "#3824ed",
        Middle: "#92ff28",
        Shift: 0.17,
        Stops: [
          { at: 0, mid: 0.5, color: "#000000", mode: "Linear" },
          {
            at: 0.1111111111111111,
            mid: 0.5,
            color: "#000000",
            mode: "Linear",
          },
          {
            at: 0.2222222222222222,
            mid: 0.5,
            color: "#231496",
            mode: "Linear",
          },
          {
            at: 0.3333333333333333,
            mid: 0.5,
            color: "#1e28aa",
            mode: "Linear",
          },
          {
            at: 0.4444444444444444,
            mid: 0.5,
            color: "#146e96",
            mode: "Linear",
          },
          {
            at: 0.5555555555555556,
            mid: 0.5,
            color: "#1e967d",
            mode: "Linear",
          },
          {
            at: 0.6666666666666666,
            mid: 0.5,
            color: "#96d232",
            mode: "Linear",
          },
          {
            at: 0.7777777777777778,
            mid: 0.5,
            color: "#ebf03c",
            mode: "Linear",
          },
          {
            at: 0.8888888888888888,
            mid: 0.5,
            color: "#be78ff",
            mode: "Linear",
          },
          { at: 1, mid: 0.5, color: "#964beb", mode: "Linear" },
        ],
      },
    ],
    [71, { Strength: 0.85 }],
    [19],
  ],
  // 63 · Prism streak
  [[42, { Facets: 3, Spin: 67, Chroma: 20 }]],
  // 64 · Neon split
  [
    [
      7,
      {},
      {
        masks: [
          {
            type: "Gradient",
            enabled: true,
            shape: "Ellipse",
            ramp: "Linear",
            channel: "Luminance",
            operation: "Add",
            invert: false,
            opacity: 1,
            x: 0.5,
            y: 0.5,
            size: 0.35,
            aspect: 1,
            feather: 0.3,
            angle: -28,
            low: 0.25,
            high: 0.75,
            color: "#ff5533",
          },
        ],
      },
    ],
    [24],
    [
      76,
      {
        Amount: 1.78,
        Size: 0.5,
        Chroma: 0.69,
        Shadows: 0.25,
        Mids: 0.4,
        Highlights: 0.53,
      },
    ],
    [
      11,
      {
        Shadows: "#190c35",
        Highlights: "#fff3ce",
        Middle: "#fe4282",
        Stops: [
          { at: 0, mid: 0.5, color: "#000000", mode: "Linear" },
          {
            at: 0.3333333333333333,
            mid: 0.5,
            color: "#002266",
            mode: "Linear",
          },
          {
            at: 0.6666666666666666,
            mid: 0.5,
            color: "#d55fec",
            mode: "Linear",
          },
          { at: 1, mid: 0.5, color: "#ffd6fa", mode: "Linear" },
        ],
      },
    ],
    [2, {}, { opacity: 0.54 }],
    [75, { Source: "Lines", Scale: 48, Mix: 0.18, InternalBlend: "Screen" }],
    [75, { Source: "Wave", Scale: 48, Mix: 0.18, InternalBlend: "Hard Light" }],
  ],
  // 65 · Teal and peach
  [
    [
      2,
      {
        Red: [
          [0, 0],
          [55, 61],
          [100, 99],
        ],
        Green: [
          [0, 10],
          [100, 95],
        ],
        Blue: [
          [0, 15],
          [100, 88],
        ],
      },
    ],
    [72, { Radius: 2.97, BlurOpacity: 0.23 }],
    [2],
    [20, { Amount: 0.48 }, { archived: true }],
    [61, { Amount: 0.12 }],
  ],
  // 66 · Figure in Blue
  [
    [2],
    [
      76,
      {
        Amount: 1.37,
        Size: 0.5,
        Chroma: 0.8,
        Shadows: 0,
        Mids: 0.04,
        Highlights: 0.31,
      },
    ],
    [59],
    [
      11,
      {
        Shadows: "#101239",
        Highlights: "#cceaff",
        Middle: "#2555af",
        Stops: [
          { at: 0, mid: 0.5, color: "#ff0000", mode: "Linear" },
          { at: 0.5, mid: 0.5, color: "#000000", mode: "Linear" },
          { at: 1, mid: 0.5, color: "#0080ff", mode: "Linear" },
        ],
      },
    ],
    [7],
    [58, { InkA: "#5e90ff", InkB: "#0a1d54" }],
    [20, { Amount: 0.5 }, { archived: true }],
  ],
  // 67 · Vintage soft focus film
  [
    [24],
    [72, { BlurOpacity: 0.75 }],
    [
      2,
      {
        Master: [
          [0, 0],
          [30, 38],
          [75, 70],
          [100, 100],
        ],
      },
    ],
    [20, { Amount: 0.28 }, { archived: true }],
    [6],
    [61, { Amount: 0.16 }],
  ],
  // 68 · Old tape
  [
    [
      0,
      {
        Shadows: "#602227",
        Mids: "#ffa263",
        Highlights: "#fff2c4",
        Strength: 0.45,
        Exposure: 0.02,
      },
    ],
    [
      2,
      {
        Master: [
          [0, 0],
          [30, 18],
          [75, 85],
          [100, 100],
        ],
      },
    ],
    [28, { Wobble: 13, Dropout: 0.13 }],
  ],
  // 69 · Cyberpunk
  [
    [12],
    [
      2,
      {
        Master: [
          [0, 0],
          [30, 18],
          [75, 85],
          [100, 100],
        ],
      },
    ],
    [19],
    [
      0,
      {
        Shadows: "#19194f",
        Mids: "#69aaff",
        Highlights: "#f7ffff",
        Strength: 0.45,
        Exposure: 0.07,
        Saturation: 1.5,
      },
    ],
    [36],
    [74],
    [32],
    [31],
    [40],
    [71, { Strength: 0.85 }],
  ],
  // 70 · Infrared pink
  [
    [15, { Shadows: "#31042a", Highlights: "#ff97c6" }],
    [68, { Angle: 0, Length: 6, BlurOpacity: 0.59, InternalBlend: "Multiply" }],
    [4],
    [23, { Rays: 3, Angle: 0, Knee: 0.17, SampleDensity: 33 }],
    [17],
  ],
  // 71 · Acid dream
  [[65], [12], [0, { Saturation: 1.4 }], [64]],
  // 72 · Washed green
  [
    [65],
    [5, { Zone: "Shadows", Blue: 0.44 }],
    [58, { Grain: 0.24 }],
    [
      2,
      {
        Master: [
          [0, 0],
          [30, 38],
          [75, 70],
          [100, 100],
        ],
      },
    ],
    [
      0,
      {
        Shadows: "#3623a1",
        Mids: "#85ca74",
        Highlights: "#dfffc8",
        Strength: 0.45,
        Exposure: 1.31,
        Saturation: 1.8,
      },
    ],
    [19],
  ],
  // 73 · Heatwave
  [
    [65, {}, { enabled: false }],
    [5],
    [
      0,
      {
        Shadows: "#602227",
        Mids: "#ffa263",
        Highlights: "#fff2c4",
        Strength: 0.45,
        Exposure: 0.57,
        Saturation: 1.1,
      },
    ],
    [58, { InkA: "#ff9700", InkB: "#6e223a" }],
    [
      2,
      {
        Master: [
          [0, 0],
          [30, 38],
          [75, 70],
          [100, 100],
        ],
      },
    ],
    [3, { Exposure: 3.62, Gamma: 1.84 }],
    [68, { Angle: 0, Length: 5, BlurOpacity: 0.3, InternalBlend: "Multiply" }],
  ],
  // 74 · Ascii cut
  [
    [35, { Density: 29, Seed: 0, MergeCutoff: 0.08, MergeDepth: 8 }],
    [
      76,
      { Amount: 0.14, Size: 0.5, Chroma: 0.48, Seed: 17, Shadows: 0, Mids: 0 },
    ],
    [
      29,
      {},
      {
        masks: [
          {
            type: "Range",
            enabled: true,
            shape: "Ellipse",
            ramp: "Linear",
            channel: "Luminance",
            operation: "Add",
            invert: false,
            opacity: 1,
            x: 0.5,
            y: 0.5,
            size: 0.35,
            aspect: 1,
            feather: 0.1,
            angle: 0,
            low: 0.3,
            high: 1,
            color: "#ff5533",
          },
        ],
      },
    ],
  ],
  // 75 · Polaroid 600
  [
    [68, { Angle: 0, Length: 5, BlurOpacity: 0.39 }],
    [16],
    [49, { Scale: 0.9, Rotation: 0, Transparent: false }],
    [75, { Source: "Frame", Mix: 1 }],
  ],
  // 76 · A Kind of Blue
  [
    [40, {}, { archived: true }],
    [2],
    [7],
    [24],
    [7],
    [2],
    [2],
    [4],
    [59],
    [58, { Grain: 0.24 }],
    [2],
    [72, { Radius: 7.43, BlurOpacity: 0.59 }],
    [
      76,
      {
        Amount: 0.75,
        Size: 0.5,
        Chroma: 1,
        Seed: 17,
        Shadows: 0.2,
        Mids: 0.48,
      },
    ],
    [14],
    [2],
    [2],
  ],
  // 77 · Bubble type
  [
    [
      11,
      {
        Stops: [
          { at: 0, mid: 0.5, color: "#363636", mode: "Linear" },
          { at: 1, mid: 0.5, color: "#363636", mode: "Linear" },
        ],
      },
    ],
    [73, { Text: "BUBBLE", Size: 84, Color: "#ff69b8", Stroke: 8 }],
    [43],
    [
      11,
      {
        Stops: [
          { at: 0, mid: 0.5, color: "#ffffff", mode: "Linear" },
          { at: 0.5, mid: 0.5, color: "#0058e6", mode: "Linear" },
          { at: 1, mid: 0.5, color: "#70aeff", mode: "Linear" },
        ],
      },
    ],
    [2],
    [75, { InternalBlend: "Hard Light" }],
    [75, { InternalBlend: "Screen" }],
    [58],
    [37, {}, { enabled: false }],
  ],
  // 78 · Handheld Portra
  [
    [63],
    [20, { Amount: 1 }, { archived: true }],
    [19],
    [24],
    [25],
    [18, { Stock: "Warm" }],
    [0, { Exposure: 0.16 }],
    [1],
  ],
  // 79 · KITSCH
  [
    [
      2,
      {
        Master: [
          [0, 0],
          [30, 18],
          [75, 85],
          [100, 100],
        ],
      },
    ],
    [18, {}, { enabled: false }],
    [
      76,
      {
        Amount: 1.84,
        Size: 0.56,
        Chroma: 0.76,
        Seed: 17,
        Mids: 0.4,
        Highlights: 0.23,
      },
      { enabled: false },
    ],
    [71],
    [31, {}, { enabled: false }],
    [32, {}, { enabled: false }],
    [72, { Radius: 1.64, BlurOpacity: 0.5 }],
    [1],
    [9],
    [2, {}, { enabled: false }],
    [4, { Saturation: 2.6 }],
    [4, {}, { enabled: false }],
    [71],
    [3, { Exposure: 5, Gamma: 6.22 }],
    [2, {}, { enabled: false }],
    [1],
    [4],
    [18],
    [
      76,
      { Amount: 1.84, Size: 0.88, Chroma: 0.76, Mids: 0.4, Highlights: 0.23 },
    ],
    [71, {}, { enabled: false }],
    [61, { Amount: 0.38, Contrast: 1.15, Brightness: 0.34 }],
    [2],
    [65, { Radius: 3 }],
    [72, { Radius: 2.51, BlurOpacity: 0.86 }, { enabled: false }],
  ],
  // 80 · Liquid lines
  [
    [72, { Radius: 0.97 }],
    [13, { Mode: "Edge", Threshold: 156, Outline: 10, Ink: "#000000" }],
    [
      11,
      {
        Shadows: "#190c35",
        Highlights: "#fff3ce",
        Middle: "#fe4282",
        Stops: [
          { at: 0, mid: 0.5, color: "#000000", mode: "Linear" },
          { at: 1, mid: 0.5, color: "#a4abd0", mode: "Linear" },
        ],
      },
    ],
    [56, { Depth: 1.3, Profile: "Cone" }],
    [75, { Source: "Wave", Scale: 48, Mix: 0.18, InternalBlend: "Overlay" }],
  ],
  // 81 · Damaged JPEG
  [
    [39],
    [44, { Map: "Glass", Scale: 60, Amount: 12 }],
    [
      2,
      {
        Master: [
          [0, 0],
          [30, 18],
          [75, 85],
          [100, 100],
        ],
      },
    ],
    [36, { Corruption: 0.52 }],
    [71, { Strength: 0.85 }],
  ],
  // 82 · Tile shift
  [
    [
      35,
      {
        Density: 7,
        UVx: 0.45,
        UVy: -0.52,
        Seed: 0,
        Scale: 1.2,
        Guide: "Off",
        MergeDepth: 4,
      },
    ],
  ],
  // 83 · Contour lines
  [
    [46],
    [72, { Radius: 2.53 }],
    [13, { Mode: "Edge", Ink: "#000000" }],
    [72, { Radius: 4.31, BlurOpacity: 0.27 }],
    [29],
    [27],
    [75, { Scale: 48, Mix: 0.18 }],
    [63],
    [37, {}, { enabled: false }],
    [75, { Source: "Wave", Scale: 48, Mix: 0.18, InternalBlend: "Screen" }],
    [
      11,
      {
        Stops: [
          { at: 0, mid: 0.5, color: "#fe90f5", mode: "Linear" },
          { at: 0.5, mid: 0.5, color: "#301913", mode: "Linear" },
          { at: 1, mid: 0.5, color: "#ffffff", mode: "Linear" },
        ],
      },
      { enabled: false },
    ],
    [71],
  ],
  // 84 · JPEG compression
  [[36, { Compression: 0.94, Corruption: 0, Mismatch: 0 }]],
  // 85 · Old editorial
  [
    [20, { Amount: 0.53 }, { archived: true }],
    [18],
    [
      0,
      {
        Shadows: "#602227",
        Mids: "#ffa263",
        Highlights: "#fff2c4",
        Strength: 0.45,
        Exposure: 0.02,
        Saturation: 0.9,
      },
    ],
    [1, { Shift: -15 }],
  ],
  // 86 · hrungy light glow
  [
    [
      2,
      {
        Master: [
          [0, 0],
          [30, 18],
          [75, 85],
          [100, 100],
        ],
      },
    ],
    [72, { Radius: 20.58, BlurOpacity: 0.17 }, { enabled: false }],
    [75, { InternalBlend: "Screen" }, { enabled: false }],
    [30, { Colors: 5, Palette: "Sunset" }],
    [61, { Amount: 1, Contrast: 1.26, Brightness: 0.03 }],
    [23, { Rays: 3, Angle: 0, Knee: 0.05, SampleDensity: 30 }],
  ],
  // 87 · Scribble frames
  [
    [49, {}, { archived: true }],
    [63],
    [44, { Map: "Wave", Scale: 60, Amount: 17 }],
    [65],
    [75, { Source: "Wave", Scale: 48, Mix: 0.18, InternalBlend: "Hard Light" }],
    [30],
    [37, {}, { enabled: false }],
  ],
  // 88 · CUTE FUNGUS
  [
    [40, {}, { archived: true }],
    [
      2,
      {
        Master: [
          [0, 0],
          [30, 18],
          [75, 85],
          [100, 100],
        ],
      },
    ],
    [7, { Black: 0, White: 255, Invert: true }],
    [24, { Threshold: 125, Intensity: 1.6 }],
    [7],
    [
      2,
      {
        Master: [
          [0, 0],
          [30, 38],
          [75, 70],
          [100, 100],
        ],
      },
    ],
    [2],
    [4],
    [59, { Spread: 8 }],
  ],
  // 89 · BVEL WAVE
  [
    [72, { Radius: 3.42 }, { enabled: false }],
    [2, {}, { enabled: false }],
    [14, {}, { enabled: false }],
    [30, { Colors: 7, Palette: "Sunset" }, { enabled: false }],
    [20, { Amount: 1 }, { enabled: false, archived: true }],
    [0, { Exposure: -0.41 }, { enabled: false }],
    [2, {}, { enabled: false }],
    [66, {}, { enabled: false }],
    [
      76,
      {
        Amount: 0.27,
        Size: 0.5,
        Chroma: 1,
        Seed: 17,
        Shadows: 0.26,
        Mids: 0.24,
      },
      { enabled: false },
    ],
    [2, {}, { enabled: false }],
    [15, {}, { enabled: false }],
    [2, {}, { enabled: false }],
    [72, { Radius: 6.63 }],
    [
      76,
      {
        Amount: 1.82,
        Size: 0.68,
        Chroma: 0,
        Shadows: 0.36,
        Mids: 0.56,
        Highlights: 0.73,
      },
    ],
    [
      11,
      {
        Shadows: "#41167d",
        Highlights: "#e9ff39",
        Middle: "#ff5d48",
        Stops: [
          { at: 0, mid: 0.5, color: "#c00356", mode: "Linear" },
          {
            at: 0.3333333333333333,
            mid: 0.5,
            color: "#11ab6f",
            mode: "Linear",
          },
          {
            at: 0.6666666666666666,
            mid: 0.5,
            color: "#95ce1f",
            mode: "Linear",
          },
          { at: 1, mid: 0.5, color: "#c00356", mode: "Linear" },
        ],
      },
    ],
    [56, {}, { enabled: false }],
    [58, { Grain: 0.24 }],
    [72, { Radius: 4.31 }],
    [
      75,
      { Source: "Fold", Scale: 48, Mix: 0.18, InternalBlend: "Screen" },
      { enabled: false },
    ],
    [30],
    [75, { InternalBlend: "Screen" }],
    [56],
  ],
  // 90 · Messy Desktop
  [
    [43, { Pitch: 43, Spread: 1.7, Shape: "Square", Original: true }],
    [43, {}, { enabled: false }],
    [32],
    [28],
  ],
  // 91 · Dot matrix
  [
    [75, { Scale: 48, Mix: 0.18, InternalBlend: "Screen" }],
    [49, {}, { enabled: false, archived: true }],
    [43, { Pitch: 8, Spread: 0 }],
    [75, { Source: "Fold", Scale: 48, Mix: 0.18 }],
    [61, { Amount: 1, Brightness: 0.21 }],
  ],
  // 92 · Tranquil
  [
    [
      2,
      {
        Master: [
          [0, 0],
          [30, 38],
          [75, 70],
          [100, 100],
        ],
      },
    ],
    [75, { Source: "Wave", Scale: 112, Mix: 0.12 }],
  ],
  // 93 · Glitch blur
  [
    [39, { Angle: 31, Threshold: 0.34 }],
    [39, { Angle: 46, Threshold: 0.53, Seed: 79 }],
  ],
  // 94 · Blue steel
  [
    [72, { Radius: 3.42 }],
    [
      2,
      {
        Master: [
          [0, 0],
          [30, 18],
          [75, 85],
          [100, 100],
        ],
      },
    ],
    [14],
    [30, { Colors: 7, Palette: "Mono" }],
    [20, { Amount: 1 }, { archived: true }],
    [
      0,
      {
        Shadows: "#19194f",
        Mids: "#69aaff",
        Highlights: "#f7ffff",
        Strength: 0.45,
        Exposure: -0.41,
      },
    ],
  ],
  // 95 · Bad signal
  [
    [14],
    [38],
    [68, { Angle: 166, Length: 8, BlurOpacity: 0.78, InternalBlend: "Screen" }],
    [30, { Colors: 2, Palette: "Mono" }],
    [71, { Strength: 0.85 }],
  ],
  // 96 · Glass panes
  [
    [72, { Radius: 4.98, BlurOpacity: 0.89 }],
    [45, { Pitch: 36 }],
    [45, { Pitch: 15, Refraction: 5, Angle: 90 }],
    [72, { Radius: 13.9, BlurOpacity: 0.55 }],
    [20, { Amount: 0.6 }, { archived: true }],
    [71, { Strength: 0.85 }],
  ],
  // 97 · Slow Shutter
  [
    [28],
    [14],
    [
      2,
      {
        Master: [
          [0, 0],
          [30, 18],
          [75, 85],
          [100, 100],
        ],
      },
    ],
    [63],
    [20, { Amount: 0.51 }, { archived: true }],
    [
      76,
      {
        Amount: 0.9,
        Size: 0.87,
        Chroma: 0,
        Seed: 17,
        Shadows: 0.01,
        Mids: 0.31,
      },
    ],
    [71, { Strength: 0.85 }],
    [37, {}, { enabled: false }],
    [
      0,
      {
        Shadows: "#19194f",
        Mids: "#69aaff",
        Highlights: "#f7ffff",
        Strength: 0.45,
      },
    ],
  ],
  // 98 · Star burst
  [
    [47],
    [38],
    [
      23,
      {
        Threshold: 85,
        Rays: 2,
        Angle: -90,
        Intensity: 3.7,
        Knee: 0.26,
        SampleDensity: 39,
      },
    ],
    [72, { Radius: 7.3 }],
  ],
  // 99 · PS1
  [
    [72, { Radius: 1.6 }],
    [
      2,
      {
        Master: [
          [0, 0],
          [30, 18],
          [75, 85],
          [100, 100],
        ],
      },
    ],
    [33, { Scale: 4 }],
    [33, { Scale: 7, Gap: 0.08 }],
    [30, { Colors: 8, Palette: "Forest" }],
  ],
  // 100 · Wet paper
  [
    [14],
    [
      2,
      {
        Master: [
          [0, 0],
          [30, 18],
          [75, 85],
          [100, 100],
        ],
      },
    ],
    [
      76,
      {
        Amount: 0.51,
        Size: 0.65,
        Chroma: 0,
        Seed: 17,
        Mids: 0.5,
        Highlights: 0.8,
      },
    ],
    [59],
    [75, { Scale: 48, Mix: 0.18, InternalBlend: "Overlay" }],
    [
      2,
      {
        Master: [
          [0, 0],
          [30, 38],
          [75, 70],
          [100, 100],
        ],
      },
    ],
    [71, { Strength: 0.85 }],
    [58, { Grain: 0.24 }],
  ],
  // 101 · Grunge dither
  [
    [
      2,
      {
        Master: [
          [0, 0],
          [30, 18],
          [75, 85],
          [100, 100],
        ],
      },
    ],
    [72, { Radius: 20.58, BlurOpacity: 0.17 }],
    [75, { Scale: 48, Mix: 0.18, InternalBlend: "Screen" }],
    [30, { Colors: 2, Palette: "Mono", Scale: 3 }],
    [61, { Amount: 1, Contrast: 1.26, Brightness: 0.03 }],
  ],
  // 102 · Mixed media
  [
    [18],
    [
      2,
      {
        Master: [
          [0, 0],
          [30, 18],
          [75, 85],
          [100, 100],
        ],
      },
    ],
    [60, {}, { archived: true }],
    [57, { Columns: 1, Rows: 7 }],
    [37, {}, { enabled: false }],
    [61, { Amount: 0.38, Brightness: -0.05 }],
  ],
  // 103 · Motion freeze
  [
    [63, { Pan: 24, Rotation: 7 }],
    [37, {}, { enabled: false }],
  ],
  // 104 · 1D
  [
    [
      49,
      { Scale: 0.5, Rotation: 0, InputX: 0.98, Transparent: false },
      { archived: true },
    ],
    [
      49,
      { Scale: 0.62, Rotation: 3, InputY: 0.02, Transparent: false },
      { archived: true },
    ],
  ],
  // 105 · Light streaks
  [
    [1, {}, { enabled: false }],
    [
      2,
      {
        Master: [
          [0, 0],
          [30, 18],
          [75, 85],
          [100, 100],
        ],
      },
    ],
    [64, { Threshold: 70, Mode: "Lighten" }],
    [68, { Angle: 178, Length: 48, BlurOpacity: 0.32, BothDirections: false }],
    [68, { Angle: 16, Length: 36, InternalBlend: "Lighten" }],
    [
      2,
      {
        Master: [
          [0, 0],
          [30, 20],
          [75, 90],
          [100, 100],
        ],
      },
    ],
    [
      0,
      {
        Shadows: "#19194f",
        Mids: "#69aaff",
        Highlights: "#f7ffff",
        Strength: 0.45,
        Exposure: -0.36,
      },
    ],
  ],
  // 106 · Sepia
  [[21], [0, { Saturation: 0.9 }]],
  // 107 · Icy tones
  [
    [
      0,
      {
        Shadows: "#08204b",
        Mids: "#669acc",
        Highlights: "#cfeaff",
        Strength: 0.7,
        Exposure: 0.06,
      },
    ],
  ],
  // 108 · Broken glass
  [
    [65, { Map: "Glass" }],
    [44, { Map: "Glass", Scale: 60, Amount: 26 }],
    [75, { Source: "Glass", Scale: 48, Mix: 0.33, InternalBlend: "Screen" }],
  ],
  // 109 · Red lights
  [
    [14],
    [
      76,
      {
        Amount: 1.9,
        Size: 0.5,
        Chroma: 0.22,
        Seed: 17,
        Shadows: 0.31,
        Mids: 0.5,
      },
    ],
    [15, { Shadows: "#250005", Highlights: "#ff291c" }],
    [20, { Amount: 1, Shadows: 0.68, Crystals: 0.4 }, { archived: true }],
    [18, { Stock: "Warm", Amount: 0.56 }],
  ],
  // 110 · Luma pulse
  [
    [72, { Radius: 6.63 }],
    [
      76,
      {
        Amount: 1.82,
        Size: 0.68,
        Chroma: 0,
        Seed: 17,
        Shadows: 0.36,
        Mids: 0.56,
        Highlights: 0.73,
      },
    ],
    [
      11,
      {
        Shadows: "#081120",
        Highlights: "#fb3671",
        Middle: "#33e5d9",
        Stops: [
          { at: 0, mid: 0.5, color: "#c00356", mode: "Linear" },
          {
            at: 0.3333333333333333,
            mid: 0.5,
            color: "#11ab6f",
            mode: "Linear",
          },
          {
            at: 0.6666666666666666,
            mid: 0.5,
            color: "#95ce1f",
            mode: "Linear",
          },
          { at: 1, mid: 0.5, color: "#c00356", mode: "Linear" },
        ],
      },
    ],
  ],
  // 111 · Motion blur shake
  [[68, { Angle: 85, Length: 30, BlurOpacity: 0.9, BothDirections: false }]],
  // 112 · Ghosts
  [
    [
      2,
      {
        Master: [
          [0, 0],
          [30, 38],
          [75, 70],
          [100, 100],
        ],
      },
    ],
    [49, { Scale: 0.9, Rotation: 0, Transparent: false }, { archived: true }],
    [25, { Color: "#d1d4bb" }],
    [72, { Radius: 9.66, BlurOpacity: 0.2 }],
    [
      76,
      {
        Amount: 1.84,
        Size: 0.75,
        Chroma: 0.1,
        Seed: 17,
        Shadows: 0.85,
        Mids: 0.28,
      },
    ],
    [75, { Source: "Fold", Scale: 48, Mix: 0.18, InternalBlend: "Screen" }],
    [75, { Scale: 48, Mix: 0.18, InternalBlend: "Screen" }],
    [75, { InternalBlend: "Screen" }],
    [75, { InternalBlend: "Screen" }],
    [75, { InternalBlend: "Screen" }],
    [2],
    [72, { Radius: 1.19, BlurOpacity: 0.45 }],
  ],
  // 113 · Nokia 3310
  [
    [14],
    [
      30,
      {
        Colors: 2,
        Palette: "Custom",
        Dark: "#1c332c",
        Light: "#b7cd80",
        Scale: 6,
      },
    ],
  ],
  // 114 · Kodak Gold 200
  [
    [25],
    [18, { Stock: "Warm", Contrast: 1.23 }],
    [2],
    [20, { Amount: 1 }],
    [75, { Scale: 48, Mix: 0.18, InternalBlend: "Screen" }],
  ],
  // 115 · Tonal compression
  [
    [
      2,
      {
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
      },
    ],
  ],
  // 116 · Thermal camera
  [
    [
      76,
      {
        Amount: 1.91,
        Size: 0.5,
        Chroma: 0.8,
        Seed: 17,
        Mids: 0.5,
        Highlights: 0.8,
      },
    ],
    [72, { Radius: 0.52 }],
    [24],
    [32],
    [12],
    [28],
  ],
  // 117 · Angelic
  [
    [14],
    [7, { Black: 0, White: 255, Invert: true }],
    [72, { Radius: 24.59, BlurOpacity: 0.48 }],
    [
      2,
      {
        Master: [
          [0, 0],
          [30, 31],
          [75, 97],
          [100, 100],
        ],
      },
    ],
    [72, { Radius: 14, BlurOpacity: 0.43 }],
    [2],
  ],
  // 118 · Radiant
  [
    [
      2,
      {
        Master: [
          [0, 0],
          [30, 18],
          [75, 85],
          [100, 100],
        ],
      },
    ],
    [66],
    [
      76,
      {
        Amount: 0.27,
        Size: 0.5,
        Chroma: 1,
        Seed: 17,
        Shadows: 0.26,
        Mids: 0.24,
      },
    ],
    [
      2,
      {
        Master: [
          [0, 0],
          [30, 6],
          [75, 87],
          [100, 100],
        ],
      },
      { enabled: false },
    ],
    [15, { Shadows: "#e02435", Highlights: "#4958f4" }],
    [2],
  ],
  // 119 · Broken halftone
  [
    [
      11,
      {
        Shadows: "#41167d",
        Highlights: "#e9ff39",
        Middle: "#ff5d48",
        Stops: [
          { at: 0, mid: 0.5, color: "#ffffff", mode: "Linear" },
          {
            at: 0.3333333333333333,
            mid: 0.5,
            color: "#000000",
            mode: "Linear",
          },
          {
            at: 0.6666666666666666,
            mid: 0.5,
            color: "#000000",
            mode: "Linear",
          },
          { at: 1, mid: 0.5, color: "#ffffff", mode: "Linear" },
        ],
      },
    ],
    [72, { Radius: 1.5 }],
    [60, { Frequency: 74 }, { archived: true }],
    [72, { Radius: 1.5, BlurOpacity: 0.56 }],
  ],
  // 120 · Screen DOF
  [
    [33],
    [
      2,
      {
        Master: [
          [0, 0],
          [30, 18],
          [75, 85],
          [100, 100],
        ],
      },
    ],
    [52],
    [66],
    [2],
    [72, { Radius: 36.85 }],
  ],
  // 121 · Face spin
  [[49, { Scale: 1.4, Rotation: 37 }, { archived: true }], [46], [74]],
  // 122 · Bronze Vessel
  [
    [50, {}, { enabled: false, archived: true }],
    [67, {}, { enabled: false }],
    [44, {}, { enabled: false }],
    [61, { Amount: 1 }, { enabled: false }],
    [59],
    [13, { Outline: 0, Ink: "#000000", Distance: 1 }, { enabled: false }],
    [65, {}, { enabled: false }],
    [75, { Scale: 48, Mix: 0.18, InternalBlend: "Screen" }],
    [
      2,
      {
        Master: [
          [0, 0],
          [30, 18],
          [75, 85],
          [100, 100],
        ],
      },
    ],
    [75, { Source: "Fold", Scale: 48, Mix: 0.18, InternalBlend: "Screen" }],
    [66],
    [75, { InternalBlend: "Multiply" }],
    [
      11,
      {
        Shadows: "#311516",
        Highlights: "#ffd9b2",
        Middle: "#9a582a",
        Stops: [
          { at: 0, mid: 0.5, color: "#005580", mode: "Linear" },
          { at: 1, mid: 0.5, color: "#ccccff", mode: "Linear" },
        ],
      },
    ],
    [2],
    [4, { Hue: 9 }],
    [7],
    [24],
    [7],
    [2],
    [2],
    [3, { Exposure: 1.6, Gamma: 2 }],
    [
      11,
      {
        Stops: [
          { at: 0, mid: 0.5, color: "#000c3d", mode: "Linear" },
          { at: 0.5, mid: 0.5, color: "#fec3c3", mode: "Linear" },
          { at: 1, mid: 0.5, color: "#eef3d2", mode: "Linear" },
        ],
      },
      { enabled: false },
    ],
  ],
  // 123 · Interlacing
  [
    [44, { Map: "Lines", Scale: 10, Amount: 9 }],
    [71, { Strength: 0.85 }],
  ],
  // 124 · Strobe
  [[7, { Black: 88, White: 162, Gamma: 0.7 }]],
  // 125 · Crumpled paper
  [
    [44, { Scale: 26, Amount: 7 }],
    [75, { Source: "Fold", Scale: 26, Mix: 0.48, InternalBlend: "Overlay" }],
  ],
  // 126 · Folded paper
  [
    [44, { Scale: 155, Amount: 12 }],
    [61, { Amount: 0 }],
    [
      75,
      { Source: "Fold", Scale: 155, Mix: 0.53, InternalBlend: "Hard Light" },
    ],
  ],
  // 127 · Tracing paper
  [
    [65],
    [75, { Scale: 48, Mix: 0.23, InternalBlend: "Screen" }],
    [
      2,
      {
        Master: [
          [0, 0],
          [30, 38],
          [75, 70],
          [100, 100],
        ],
      },
    ],
    [75, { Source: "Lines", Scale: 48, Mix: 0.26, InternalBlend: "Screen" }],
  ],
  // 128 · TV
  [
    [44, { Map: "Wave", Scale: 60, Amount: 3 }],
    [39],
    [68, { Angle: 0, Length: 5, BlurOpacity: 0.35, InternalBlend: "Lighten" }],
    [
      76,
      {
        Amount: 0.31,
        Size: 0.5,
        Chroma: 0.26,
        Seed: 17,
        Shadows: 0.22,
        Mids: 0.14,
      },
    ],
    [31],
    [32],
    [2],
    [71],
  ],
  // 129 · Marathon
  [
    [25, {}, { archived: true }],
    [2],
    [38],
    [72, { Radius: 0.97 }],
    [2],
    [72, { Radius: 7.43, BlurOpacity: 0.59 }],
    [
      76,
      {
        Amount: 0.75,
        Size: 0.5,
        Chroma: 1,
        Seed: 17,
        Shadows: 0.2,
        Mids: 0.48,
      },
    ],
    [14, { Tint: "#60eeff" }],
    [31],
    [61, { Amount: 0.37, Brightness: -0.09 }],
    [2],
    [29, { Size: 10 }],
    [65],
    [29, { Size: 6 }],
    [2],
  ],
  // 130 · High-tech low-Life
  [
    [29, { Size: 16 }],
    [65, { Radius: 3 }],
    [72, { Radius: 6.99, BlurOpacity: 0.39 }],
    [29, { Size: 6 }],
    [
      2,
      {
        Master: [
          [0, 0],
          [30, 18],
          [75, 85],
          [100, 100],
        ],
      },
    ],
  ],
  // 131 · Modulation Dither
  [
    [25, {}, { archived: true }],
    [
      2,
      {
        Master: [
          [0, 100],
          [100, 0],
        ],
      },
    ],
    [38],
    [72, { Radius: 0.97 }],
    [2],
    [72, { Radius: 7.43, BlurOpacity: 0.59 }],
    [76, { Amount: 0.75, Size: 0.5, Chroma: 1, Shadows: 0.2, Mids: 0.48 }],
    [14, { Tint: "#79aaff" }],
    [31],
    [61, { Amount: 0.37, Brightness: -0.09 }],
    [2],
  ],
  // 132 · Type Distreess II
  [
    [13, { Threshold: 142, Outline: 0, Ink: "#000000" }],
    [72, { Radius: 4.09, BlurOpacity: 0.09 }],
    [75, { Scale: 48, Mix: 0.18 }],
    [7, { Black: 0, White: 255, Invert: true }],
    [72, { Radius: 10.77, BlurOpacity: 0.46 }],
    [
      2,
      {
        Master: [
          [0, 0],
          [30, 18],
          [75, 85],
          [100, 100],
        ],
      },
    ],
    [75, { Source: "Fold", Scale: 48, Mix: 0.18 }],
    [7],
    [14],
  ],
  // 133 · Type Distress I
  [
    [13, { Threshold: 85, Outline: 0, Ink: "#000000" }],
    [7, {}, { enabled: false }],
    [72, { Radius: 10.33, BlurOpacity: 0.46 }],
    [65, { Radius: 4 }],
    [
      2,
      {
        Master: [
          [0, 0],
          [30, 18],
          [75, 85],
          [100, 100],
        ],
      },
    ],
    [75, { Scale: 48, Mix: 0.18 }],
    [14],
    [7, {}, { enabled: false }],
  ],
  // 134 · Soft bleed cracks
  [
    [
      76,
      {
        Amount: 1.37,
        Size: 0.5,
        Chroma: 0.8,
        Seed: 17,
        Shadows: 0,
        Mids: 0.04,
        Highlights: 0.31,
      },
    ],
    [
      59,
      { Spread: 7 },
      {
        masks: [
          {
            type: "Range",
            enabled: true,
            shape: "Ellipse",
            ramp: "Linear",
            channel: "Luminance",
            operation: "Add",
            invert: false,
            opacity: 1,
            x: 0.5,
            y: 0.5,
            size: 0.35,
            aspect: 1,
            feather: 0.3,
            angle: 0,
            low: 0.14,
            high: 0.92,
            color: "#ff5533",
          },
        ],
      },
    ],
    [
      2,
      {
        Master: [
          [0, 0],
          [30, 18],
          [75, 85],
          [100, 100],
        ],
      },
    ],
  ],
  // 135 · MSX ASCII
  [
    [47],
    [76, { Amount: 1.06, Size: 0.5, Chroma: 1, Seed: 17, Mids: 0 }],
    [72, { Radius: 5.23, BlurOpacity: 0.52 }],
    [
      2,
      {
        Master: [
          [0, 0],
          [30, 18],
          [75, 85],
          [100, 100],
        ],
      },
    ],
    [29, { Size: 9, Original: false }],
    [24],
    [7],
    [31],
  ],
  // 136 · Emboss dirt
  [
    [7],
    [72, { Radius: 1.19 }],
    [62],
    [
      76,
      {
        Amount: 0.9,
        Size: 0.5,
        Chroma: 0.31,
        Seed: 17,
        Shadows: 0.65,
        Mids: 0.35,
        Highlights: 0.73,
      },
    ],
    [71, { Strength: 0.85 }],
    [10, { Pivot: 0.22, Gamma: 2.24, OutputMapping: 0.48 }],
    [60, { Frequency: 94 }, { archived: true }],
    [3, { Exposure: 0.56 }],
  ],
  // 137 · RGB hatch
  [
    [3, { Exposure: -4.31, Gamma: 3.28, Reinhard: true }],
    [72, { Radius: 5.44 }],
    [76, { Amount: 0.32, Size: 3, Chroma: 1, Seed: 17, Shadows: 0, Mids: 0 }],
    [40, {}, { archived: true }],
    [47],
    [41],
    [67],
    [71, { Strength: 0.85 }],
    [7],
    [4],
    [68, { Angle: 0 }],
  ],
  // 138 · Digital Gobelen
  [
    [32],
    [41, {}, { enabled: false }],
    [67],
    [3, { Exposure: 2.35, Gamma: 2.28 }],
    [
      30,
      { Colors: 6, Palette: "Sunset", Pattern: "Cross" },
      { archived: true },
    ],
  ],
  // 139 · ORB
  [
    [54, {}, { archived: true }],
    [72, { Radius: 43.79 }],
    [40, {}, { archived: true }],
    [48, {}, { archived: true }],
    [51, {}, { archived: true }],
    [48, { Frequency: 22, Intensity: 4 }, { archived: true }],
    [40, {}, { archived: true }],
    [72, { Radius: 10.28 }],
    [25, {}, { archived: true }],
    [3, { Exposure: 0.47, Gamma: 2.22, Reinhard: true }],
  ],
  // 140 · Grunge
  [
    [14, { Tint: "#ffdfe9" }],
    [76, { Amount: 0.63, Size: 1.34, Chroma: 0 }],
    [
      30,
      {
        Colors: 2,
        Palette: "Custom",
        Dark: "#151411",
        Light: "#ffdfe9",
        Gamma: 1.28,
      },
      { archived: true },
    ],
  ],
  // 141 · Static grain
  [
    [67],
    [
      76,
      {
        Amount: 1.68,
        Size: 1.86,
        Chroma: 0.82,
        Seed: 17,
        Shadows: 0.26,
        Mids: 0.03,
        Highlights: 0.22,
      },
    ],
    [40, {}, { archived: true }],
    [67],
    [71, { Strength: 0.85 }],
    [71, { Strength: 0.85 }],
    [71],
    [32],
    [71],
    [49, { Scale: 0.9, Rotation: 0, Transparent: false }, { archived: true }],
    [31],
    [8],
    [14],
    [71],
    [15, { Shadows: "#211057", Highlights: "#ecf7c6" }],
  ],
  // 142 · Pinkish Off-White
  [[14, { Red: 0.34, Green: 0.46, Blue: 0.2, Tint: "#ffeced" }]],
  // 143 · Dry brush
  [
    [
      2,
      {
        Master: [
          [0, 0],
          [30, 12],
          [75, 88],
          [100, 100],
        ],
      },
    ],
    [72, { Radius: 3.01 }],
    [39, { Angle: 90, Seed: 365 }, { blend: "Darken" }],
    [72, { Radius: 0.3 }],
    [39, { Angle: 93, Seed: 214 }, { blend: "Add" }],
    [59, { Intensity: 0.04, Grain: 1 }],
    [
      11,
      {
        Stops: [
          { at: 0, color: "#cc0052", mid: 0.5, mode: "Linear" },
          { at: 0.25, color: "#e86da3", mid: 0.5, mode: "Linear" },
          { at: 0.5, color: "#fbc1cb", mid: 0.5, mode: "Linear" },
          { at: 0.75, color: "#f5cac6", mid: 0.5, mode: "Linear" },
          { at: 1, color: "#ffffff", mid: 0.5, mode: "Linear" },
        ],
      },
    ],
    [68, { Angle: 90, Length: 2 }],
    [75, { Mix: 0.47, InternalBlend: "Color Dodge" }],
    [
      2,
      {
        Master: [
          [0, 0],
          [30, 11],
          [75, 90],
          [100, 100],
        ],
      },
      { opacity: 0.84 },
    ],
    [55, { Paper: "#edded4", Sheet: 401, Seed: 11, Direction: 90 }],
  ],
];
export const recipes = stacks.map((stack, i) => {
  const [name, category, ref] = names[1][i];
  // Explicit settings by preset ID and render index. These never run on user projects.
  const layers = stack.map(([id, params, wrapper], index) => {
    let child = layer(id, { ...(id===0?{Shadows:"#254062", Mids:"#fa9979", Highlights:"#ffeeac"}:{}),...params, ...settings[ref]?.[index] }, wrapper);
    if(id===75 && ({"preset:gritty risograph":[0],"preset:dot matrix":[3],"preset:type distreess ii":[2,6],"preset:type distress i":[5]})[ref]?.includes(index))child.params.InternalBlend="Hard Mix";
    for (const m of child.masks)
      if (m.type === "Gradient") {
        if (ref === "preset:smudged scan")
          Object.assign(m, {
            curve: "Smooth",
            x: 0.5315,
            y: 0.486,
            angle: 0,
            feather: index === 0 ? 0.12 : 0.4,
          });
        if (ref === "preset:neon split")
          Object.assign(m, {
            curve: "Smooth",
            x: 0.537,
            y: 0.453,
            angle: 90,
            feather: 0.3,
          });
      }
    return child;
  });
  return { number: i + 1, name, category, ref, node: group(name, layers) };
});
