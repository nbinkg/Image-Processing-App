import { specs, zones, visible, inactive, thermalMap, spotInks, priorLensControls, priorGridControls } from "./spec.js";
// Groups declare semantic ownership. Their display order may change without
// changing the module, canonical parameter key or group-qualified field ID.
const sections = {
  0: {
    Global: "Model Tint Exposure Saturation Strength PreserveLightness",
    ...Object.fromEntries(
      zones.map((z, i) => [
        ["Black", "Shadow", "Light", "Highlight", "Specular"][i],
        z + " " + z + "EV " + z + "Sat",
      ]),
    ),
    Zones:
      "ShowZones BlackShadow ShadowLight LightHighlight HighlightSpecular Falloff Pivot ZoneMix",
  },
  1: {
    "Hue band":
      "Model Target Width Shift Saturation Light Amount HueSoftness LumaSoftness",
    Curves: "HueVsHue HueVsSaturation HueVsLight",
  },
  2: { Curve: "Master Red Green Blue Interpolation ApplyMode" },
  6: {
    "Red output": "RR RG RB OffsetR",
    "Green output": "GR GG GB OffsetG",
    "Blue output": "BR BG BB OffsetB",
  },
  7: {
    Input: "Black White Gamma",
    Output: "OutputBlack OutputWhite LumaOnly Invert",
  },
  8: {
    Master: "Gamma",
    ...Object.fromEntries(
      ["Red", "Green", "Blue"].map((k) => [
        k,
        k + " " + k + "Midpoint " + k + "Gamma",
      ]),
    ),
  },
  11: {
    Gradient: "Stops Interpolation Shift Repeat",
    "Three color base": "Shadows Middle Highlights Pivot Mode",
  },
  12: {
    "Heat map":
      "Reverse ShadowOffset MidtoneOffset HighlightOffset Gradient Shadows Middle Highlights Phase Repeat Strength",
    Edges: "Edges EdgeRange EdgeStrength",
    Range: "Range Low High",
  },
  20: {
    Grain: "Format Size RelativeScale Amount Chroma Seed Crystals",
    Response: "Peak Width Red Green Blue Midtones Shadows Mids Highlights",
  },
  23: {
    Rays: "Threshold Knee Intensity Rays SampleDensity Angle Length AlternateLength Falloff",
    Color: "Colorize Tint EndTint GradientShift Stops",
  },
  27: {
    Bitmap:
      "BitmapWidth Scale Ink Paper Contrast Pattern Threshold Grain Seed Patterns",
    Edges: "Edges EdgeThreshold EdgeWidth Blur Sharpen",
  },
  30: {
    Print: "Palette Pattern Swatches Colors Strength Gamma Scale Dark Light",
    Advanced: "Distance Invert Seed",
  },
  34: {
    Selection: "MaskBy Low High Invert Key",
    Cells: "SortBy Angle Reverse CellWidth CellSize Segment Breaks Seed",
    Patches: "PatchAmount Stage PatchMode PatchSize",
    Color: "ColorMode ColorStage ColorAmount StripeMix ColorBands",
  },
  35: {
    Grid: "Density Aspect Seed",
    Merge: "MergeCutoff MergeSource MergeInvert MergeDepth",
    Irregularity:
      "Irregularity Activation ActivationSource ActivationInvert ActivationSoftness NoiseSize",
    "Tile transforms":
      "Layout Offsets TransformSource UVx UVy StretchX StretchY Scale Rotate Wrap Variation",
    "Grid guides":
      "Guide Stroke Gap Color Marker MarkerSize MarkerStroke MarkerColor ShowHidden ShowVisible",
    "Hide tiles": "Hidden HideSource HideInvert",
    Background:
      "Background BackgroundSource BackgroundCutoff BackgroundInvert Reveal",
  },
  36: {
    Encoder: "Compression Sampling ACGain Block DetailLoss",
    Damage: "Corruption Seed DropBlocks QuantDamage QPosition QValue Target",
    Decoder: "Mismatch InverseDCT Dequantize ToRGB",
  },
  40: {
    Channels: "Distance Angle RedX RedY BlueX BlueY",
    Transform: "Stretch CenterX CenterY",
  },
  42: {
    Stone: "Stone Facets Scale Irregularity Seed",
    Pose: "CenterX CenterY TiltX TiltY Spin",
    Optics: "Chroma Roundness",
  },
  43: {
    Sprite:
      "Shape Scan SizeMode Size MinSize MaxSize Density Variation Rotation",
    Placement: "Pitch Spread Seed",
    Color: "ColorKey KeySpace Key Tolerance Original Threshold Ink Paper",
    Shadow: "ShadowOpacity ShadowBlur ShadowX ShadowY ShadowColor",
  },
  49: {
    "Input center": "InputX InputY",
    "Output center":
      "CenterX CenterY Scale Rotation Mirror Transparent Background BackgroundAlpha",
    Symmetry: "Axes AxisAngle",
  },
  52: {
    Camera: "FOV CameraZoom CameraX CameraY RotateX RotateY RotateZ",
    Corners: "TLX TLY TRX TRY BRX BRY BLX BLY",
    Skew: "TiltX TiltY Shear",
    Depth:
      "DepthKey DepthValue DepthRange DepthInvert BackgroundAlpha Background",
  },
  55: {
    Sheet: "Sheet Paper Seed Grain Opaque Backing Direction",
    Fiber: "Fiber FiberLength FiberColor FiberAmount Curl Density",
    Surface:
      "Mottling CloudSize Pattern PatternSize Relief Felt FeltSize Coating Smoothing",
    Ink: "InkTexture Feather",
    Light: "LightAngle LightHeight Sheen",
  },
  58: {
    Print: "Solo Paper Grain GrainSize GrainSoftness Contrast Seed",
    ...Object.fromEntries(
      [..."ABCD"].map((q) => [
        "Plate " + q,
        "Enable" +
          q +
          " Ink" +
          q +
          " " +
          ["Red", "Yellow", "Green", "Cyan", "Blue", "Magenta"]
            .map((x) => q + x)
            .join(" ") +
          " " +
          (q === "B" ? "ShiftX ShiftY" : "Shift" + q + "X Shift" + q + "Y"),
      ]),
    ),
  },
  60: {
    Screen:
      "Shape Frequency Black Gain InkLimit InkMix Opaque Paper Ragged Seed",
    ...Object.fromEntries(
      [..."CMYK"].map((q) => [
        "Plate " + q,
        [
          q,
          q + "Ink",
          q + "Coverage",
          q + "Angle",
          q + "OffsetX",
          q + "OffsetY",
        ].join(" "),
      ]),
    ),
  },
  66: {
    Focus: "CenterX CenterY Radius Aspect Rotation Feather Focus InvertMask Strength Samples",
    Bokeh:
      "Blades Roundness BladeRotation Anamorphic Catadioptric ApertureFeather",
  },
  68: {
    Blur: "Length Angle BothDirections Box InternalBlend BlurOpacity",
    Mask: "EnableMask MaskX MaskY MaskRadius MaskFalloff MaskStretch MaskRotation InvertMask DebugMask",
  },
  73: {
    Type: "Text Font Weight Italic Size RelativeSize LineHeight LetterSpacing",
    Placement: "Alignment Anchor CenterX CenterY Rotation",
    Stroke: "Color Stroke Outline",
  },
  74: {
    Selection: "Key Tolerance Minimum DebugMask",
    Box: "Box Color Stroke",
    Center: "Markers CenterStyle CenterSize",
    Caption: "Caption CaptionPosition CaptionSize",
    Lines: "Connections LineColor LineWidth",
  },
  75: {
    Edit: "Source Scan Fit Zoom Rotation Scale Seed Channel",
    Blend:
      "InternalBlend Mix BlendIf Low High UnderLow UnderHigh Shoulder MixCurve",
    Key: "KeyEnabled Key Tolerance Softness Despill",
    Matte: "Matte InvertMatte",
  },
};
// Additional adjustments chosen per tool. Unlisted keys stay primary.
const secondary = {
  3: "GamutMapping ShowClipping",
  4: "PreserveLightness",
  5: "KeepLuma Gamma",
  9: "Warmth Tint",
  10: "OutputMapping",
  13: "EdgeCutoff Distance Offset OutlineType OutlineStrength",
  14: "Normalize",
  15: "RedGamma GreenGamma BlueGamma",
  16: "Contrast",
  17: "Contrast",
  18: "Contrast",
  19: "Knee Boost BackgroundGain Spread Composite GlobalDiffusion Compensation",
  21: "Contrast",
  22: "Contrast",
  24: "Knee Boost BackgroundGain Spread Composite",
  25: "Aspect Angle Composite Transparency Dither",
  26: "Raster43 Priority Pattern Exposure Saturation Scanlines",
  28: "Seed Tracking Crease Red Green Blue Noise Ringing Threshold Signal",
  29: "Aspect Invert",
  31: "ShadowMask Brightness",
  32: "Seed Scanlines Warp Red Green Blue Threshold Signal",
  33: "RGB Transparent PixelBlur",
  37: "",
  38: "Phase Sensitivity Red Green Blue",
  39: "Seed Red Green Blue Noise Ringing Signal",
  41: "Offset",
  44: "Seed MapCurve",
  45: "Reflection Phase",
  46: "NoiseSize NoiseBlend Seed",
  47: "Seed",
  48: "Phase",
  50: "",
  51: "",
  53: "Phase",
  54: "",
  56: "Profile LightX LightY Fill ShadowColor",
  57: "Seed Chunk ColorVariation UVX UVY SizeX SizeY WhiteEdge Shadow BackgroundAlpha",
  59: "Seed Decay Direction NoiseSize Grain GrainSize MapCurve",
  61: "Seed Brightness Distortion",
  62: "LightX LightY Fill ShadowColor",
  63: "Seed TiltX TiltY Phase",
  64: "Decay Threshold Knee Intensity SourceDim",
  65: "Seed HighlightBoost MapCurve",
  67: "Falloff Repetitions Passes Decay",
  69: "Samples Box",
  70: "Samples Box",
  71: "Ringing",
  72: "Aspect InternalBlend",
  76: "Seed Shadows Mids Highlights",
};
const ranges = {
  Black: "White",
  OutputBlack: "OutputWhite",
  Low: "High",
  UnderLow: "UnderHigh",
};
export const debugKeys = new Set(["DebugMask", "ShowZones", "ShowClipping"]);
// Only the five dry-plate pigments measured in CAP120/124 have known RGB.
export const risographInks = {
  Black: spotInks[0],
  Blue: spotInks[4],
  Yellow: spotInks[13],
  "Bright Red": spotInks[20],
  "Fluorescent Pink": spotInks[30],
};
export function registrationControl(p, key, c) {
  if (!/^Shift[A-D]?[XY]$/.test(key)) return c;
  return p.NormalizedRegistration
    ? { ...c, min: -0.01, max: 0.01, step: 0.001, unit: "ratio" }
    : { ...c, unit: "px" };
}
export function registrationValue(control, pos, isY) {
  const { min, max, step } = control;
  const unit = isY ? 1 - pos : pos;
  return +(min + step * Math.round(unit * (max - min) / step)).toFixed(6);
}
export const namesInk = {
  Carbon: "#19191b",
  Cobalt: "#2450c3",
  Rose: "#e33469",
  Leaf: "#008758",
  Ochre: "#eaa524",
  Aubergine: "#622781",
};
export function describe(spec) {
  const c = spec.controls,
    keys = Object.keys(c),
    seen = new Set();
  const more = (secondary[spec.id] || "").split(" ");
  const section = sections[spec.id] || {
    [spec.name]: keys.filter((k) => !more.includes(k)).join(" "),
    Advanced: keys.filter((k) => more.includes(k)).join(" "),
  };
  return Object.entries({ ...section, Other: keys.join(" ") }).flatMap(
    ([title, order]) => {
      const role = title.toLowerCase().replaceAll(" ", "-");
      const fields = order
        .split(" ")
        .filter((key) => c[key] && !seen.has(key))
        .map((key) => {
          seen.add(key);
          const pair =
            ranges[key] ||
            (/^(?:Center|Input|Shift[A-D]?|[CMYK]Offset|Mask|Shadow|UV|Red|Blue|Light|Camera|Size)[Xx]$/.test(
              key,
            )
              ? key.slice(0, -1) + (key === "UVx" ? "y" : "Y")
              : null);
          const control = c[key],
            wheel = spec.id === 0 && control.type === "color";
          const widget = wheel
            ? "wheel"
            : control.type === "number" &&
                control.unit === "°" &&
                control.min === -180 &&
                control.max === 180
              ? "angle"
              : pair && c[pair]
                ? ranges[key]
                  ? "range"
                  : "xy"
                : spec.id === 30 && ["Palette", "Pattern"].includes(key)
                  ? "gallery"
                  : control.type === "select" &&
                      !["Model", "Fit", "Source"].includes(key) &&
                      control.options.length <= 4
                    ? "segment"
                    : control.type;
          return {
            id: spec.ref + "." + role + "." + key,
            key,
            axis: pair && c[pair] ? [key, pair] : [key],
            group: role,
            widget,
            collapsed: [
              "advanced",
              "other",
              "irregularity",
              "merge",
              "tile-transforms",
              "background",
              "hide-tiles",
              "surface",
              "ink",
              "light",
              "fiber",
              "shadow",
              "skew",
              "depth",
            ].includes(role),
            role: debugKeys.has(key)
              ? "preview"
              : control.type === "scan"
                ? spec.id === 43
                  ? "sprite"
                  : "texture"
                : "value",
            control,
            scale: "identity",
            hint:
              spec.name +
              " · " +
              title +
              " · " +
              control.label +
              (control.unit ? " (" + control.unit + ")" : "") +
              (control.hint ? " · " + control.hint : ""),
          };
        });
      return fields.length ? [{ role, title, fields }] : [];
    },
  );
}
export const contracts = specs.map(describe);
export function randomize(l) {
  const p = l.params;
  const controls = l.id === 66 && !Object.hasOwn(p, "Samples") ? priorLensControls
    : l.id === 35 && !Object.hasOwn(p, "MarkerStroke") ? priorGridControls
    : specs[l.id].controls;
  for (const [key, c] of Object.entries(controls)) {
    if (debugKeys.has(key) || ([12, 13].includes(l.id) && !included(l, { key, control: c })) || !visible(c, p) || inactive(l.id, key, p))
      continue;
    if (c.type === "number") {
      const {min,max,step} = l.id === 58 ? registrationControl(p, key, c) : c;
      p[key] = Math.min(
        max,
        +(min + step * Math.round((Math.random() * (max - min)) / step)).toFixed(6),
      );
    }
    if (c.type === "color")
      p[key] =
        "#" +
        Math.floor(16777216 * Math.random())
          .toString(16)
          .padStart(6, "0");
    if (c.type === "curve")
      p[key] = p[key].map(([x]) => [x, Math.round(100 * Math.random())]);
    if (c.type === "stops")
      p[key] = (
        p[key].length
          ? p[key]
          : [0, 0.5, 1].map((at) => ({ at, mode: "Linear" }))
      ).map((s) => ({
        ...s,
        mid: 0.1 + 0.8 * Math.random(),
        color:
          "#" +
          Math.floor(Math.random() * 16777216)
            .toString(16)
            .padStart(6, "0"),
      }));
  }
}
// Hue and amount are displayed in polar coordinates. Zero amount is neutral.
export function tint(h, s) {
  return (
    "#" +
    [0, 1, 2]
      .map((i) =>
        Math.round(128 + 127 * s * Math.cos(((h - i * 120) * Math.PI) / 180))
          .toString(16)
          .padStart(2, "0"),
      )
      .join("")
  );
}
export function polar(value) {
  const [r, g, b] = [1, 3, 5].map((j) => parseInt(value.slice(j, j + 2), 16));
  const x = (2 * r - g - b) / 3,
    y = (g - b) / Math.sqrt(3);
  return [
    ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360,
    Math.min(1, Math.hypot(x, y) / 127),
  ];
}
export const toolTabs = (id) =>
  ({
    0: ["Black", "Shadow", "Light", "Highlight", "Specular", "Zones"],
    2: ["Master", "Red", "Green", "Blue"],
    52: ["TL", "TR", "BR", "BL"],
    58: [..."ABCD"],
    60: [..."CMYK"],
  })[id];
export function included({ id, params: p, operatorVersion, archived }, { key, control }) {
  // The camera panel permits staging depth settings before enabling alpha.
  if (id === 52 && operatorVersion === 2 && !archived && control.when?.[0] === "DepthKey")
    return true;
  if ((id === 35 || id === 66) && !Object.hasOwn(p,key)) return false;
  if(id===35 && key==="MarkerStroke" && (p.Layout!=="Tiles" || !["Plus","Cross","Ring"].includes(p.Marker))) return false;
  // A dormant plate can be prepared before enabling it.
  if (id === 58 && p.NormalizedRegistration && /^Enable[A-D]$/.test(control.when?.[0])) return true;
  if (id === 60 && !archived && /^[CMYK](Ink|Angle|Offset[XY])$/.test(key)) return true;
  if (!visible(control, p)) return false;
  if (id === 13 && !Object.hasOwn(p, key)) return false;
  if (id === 12) {
    if (["ShadowOffset", "MidtoneOffset", "HighlightOffset", "EdgeRange"].includes(key))
      return thermalMap(p);
    if (["Shadows", "Middle", "Highlights", "EdgeStrength"].includes(key))
      return !thermalMap(p);
  }
  if (
    id === 11 &&
    ["Middle", "Shadows", "Highlights", "Pivot", "Mode"].includes(key)
  )
    return false;
  if (
    id === 34 &&
    !p.PatchAmount &&
    ["Stage", "PatchMode", "PatchSize"].includes(key)
  )
    return false;
  if (
    id === 30 &&
    p.Palette === "Custom" &&
    p.Swatches.length &&
    ["Dark", "Light", "Colors"].includes(key)
  )
    return false;
  return true;
}
