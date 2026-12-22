import { specs, zones, visible, inactive } from "./spec.js";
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
    Gradient: "Stops Shift Repeat",
    "Three color base": "Shadows Middle Highlights Pivot Mode",
  },
  12: {
    "Heat map":
      "Gradient Strength Shadows Middle Highlights Repeat Phase Reverse",
    Edges: "Edges EdgeStrength",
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
  34: {
    Selection: "MaskBy Low High Invert Key",
    Cells: "SortBy Angle Reverse CellWidth CellSize Segment Breaks Seed",
    Patches: "Stage PatchMode PatchSize PatchAmount",
    Color: "ColorMode ColorAmount StripeMix ColorBands",
  },
  35: {
    Grid: "Density Aspect Seed MergeCutoff MergeSource MergeInvert MergeDepth",
    Irregularity:
      "Irregularity Activation ActivationSource ActivationInvert ActivationSoftness NoiseSize",
    "Tile transforms":
      "Layout Offsets TransformSource UVx UVy StretchX StretchY Scale Rotate Wrap Variation",
    "Grid guides":
      "Guide Stroke Gap Color Marker MarkerSize MarkerColor ShowHidden ShowVisible",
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
    Sprite: "Shape Scan SizeMode Size Variation Rotation",
    Placement: "Pitch Spread Seed",
    Color: "ColorKey Key Tolerance Original Threshold Ink Paper",
    Shadow: "ShadowOpacity ShadowBlur ShadowX ShadowY ShadowColor",
  },
  49: {
    "Input center": "InputX InputY",
    "Output center": "CenterX CenterY Scale Rotation Mirror Transparent",
    Symmetry: "Axes AxisAngle",
  },
  52: {
    Camera: "FOV CameraZoom CameraX CameraY RotateX RotateY RotateZ",
    Corners: "TLX TLY TRX TRY BRX BRY BLX BLY TiltX TiltY Shear",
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
    Print: "Solo Paper Grain GrainSize Contrast",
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
    Focus: "CenterX CenterY Radius Aspect Rotation Feather Focus Strength",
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
const advanced =
  /Seed|Noise|Softness|Falloff|Ringing|StrengthMix|Decay|Threshold|Curve|Knee|Variation|Distortion|Compensation|Mapping|HighlightBoost|Bleed|Crystals|Phase|StrengthLimit/;
const ranges = {
  Black: "White",
  OutputBlack: "OutputWhite",
  Low: "High",
  UnderLow: "UnderHigh",
};
export const debugKeys = new Set(["DebugMask", "ShowZones", "ShowClipping"]);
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
  const section = sections[spec.id] || {
    [spec.name]: keys.filter((k) => !advanced.test(k)).join(" "),
    Advanced: keys.filter((k) => advanced.test(k)).join(" "),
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
            (/(?:X|UVx)$/.test(key)
              ? key.slice(0, -1) + (key === "UVx" ? "y" : "Y")
              : null);
          const control = c[key],
            wheel = spec.id === 0 && control.type === "color";
          const widget = wheel
            ? "wheel"
            : control.type === "number" && control.unit === "°"
              ? "angle"
              : pair && c[pair]
                ? ranges[key]
                  ? "range"
                  : "xy"
                : control.type === "select" && control.options.length <= 4
                  ? "segment"
                  : control.type;
          return {
            id: spec.ref + "." + role + "." + key,
            key,
            axis: pair && c[pair] ? [key, pair] : [key],
            group: role,
            widget,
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
              (control.unit ? " (" + control.unit + ")" : ""),
          };
        });
      return fields.length ? [{ role, title, fields }] : [];
    },
  );
}
export const contracts = specs.map(describe);
export function randomize(l) {
  const p = l.params;
  for (const [key, c] of Object.entries(specs[l.id].controls)) {
    if (debugKeys.has(key) || !visible(c, p) || inactive(l.id, key, p))
      continue;
    if (c.type === "number")
      p[key] = Math.min(
        c.max,
        +(
          c.min +
          c.step * Math.round((Math.random() * (c.max - c.min)) / c.step)
        ).toFixed(6),
      );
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
