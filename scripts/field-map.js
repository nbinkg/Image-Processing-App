// Row numbers in the v3 evidence snapshot. No text-only fallback. Repeated
// labels (e.g. opacities, plates) have distinct addresses.
const links = {
  0: "- Exposure Saturation - BlacksEV BlacksSat - ShadowsEV ShadowsSat - MidsEV MidsSat - HighlightsEV HighlightsSat - SpecularEV SpecularSat BlackShadow ShadowLight LightHighlight HighlightSpecular Falloff ShowZones Strength",
  1: "Model HueVsHue HueVsSaturation HueVsLuminance",
  2: "- Master Red Green Blue",
  3: "Exposure Gamma GamutMapping Reinhard ShowClipping",
  4: "Hue Saturation InvertColors PreserveLightness",
  5: "Red Green Blue",
  6: "RR RG RB GR GG GB BR BG BB",
  7: "Black+White Gamma",
  8: "- - - Red Green Blue",
  11: "Stops Shift Repeat",
  12: "Reverse",
  10: "Contrast Pivot OutputMapping Gamma",
  13: "Threshold Mode Offset Distance Outline OutlineStrength OutlineType - - Ink",
  14: "Red Green Blue - Tint",
  15: "Shadows Highlights",
  19: "Threshold Knee Boost Radius GlobalDiffusion Intensity",
  20: "Format Size Crystals Amount Chroma",
  23: "Threshold Knee Intensity - Rays SampleDensity Length",
  24: "Threshold Intensity Knee - Composite",
  25: "Shape Radius Aspect Angle CenterX Softness Transparent",
  26: "Mode Raster43 Exposure Priority Dither Pattern - - - Saturation - - Scanlines",
  27: "Pattern - Threshold Contrast Grain",
  28: "- - Bleed Wobble Crease Tracking",
  29: "Glyphs - Aspect Ink Paper Invert Contrast",
  30: "Pattern Palette - Colors Distance Strength Gamma Scale",
  31: "- Curvature",
  32: "Ringing - Noise - Bleed",
  33: "Scale Gap",
  34: "Angle SortBy MaskBy Key Low High Invert CellWidth+CellSize PatchAmount Stage PatchMode PatchSize",
  35: "Density Aspect Seed - - - - - - - - MergeCutoff MergeSource MergeInvert MergeDepth UVx+UVy StretchX+StretchY Rotate Variation - - - - Stroke - Gap Color MarkerSize Marker - MarkerColor - - Hidden",
  36: "Compression Block ACGain Corruption - - - Seed - - - Mismatch QPosition QValue Target InverseDCT ToRGB Dequantize",
  38: "- Frequency Sensitivity Amplitude Angle Phase",
  39: "- Strength Angle",
  41: "- - - Angle",
  42: "- CenterX+CenterY Scale Facets Irregularity",
  43: "Shape Scan Size - - Variation - - Ink - - Paper Threshold Key - - Spread Seed",
  44: "Scan Fit Zoom MapCurve Angle",
  45: "Refraction Chroma - - Pattern",
  46: "GridX GridY CenterX+CenterY Strength Radius NoiseSize - NoiseBlend",
  47: "Scale - Strength",
  48: "Intensity Frequency Phase CenterX+CenterY",
  49: "InputX+InputY CenterX+CenterY Scale Rotation",
  50: "CenterX+CenterY Angle Radius",
  51: "Pinch Radius CenterX+CenterY",
  52: "CameraZoom FOV CameraX+CameraY RotateX RotateY RotateZ",
  53: "Angle Frequency Amplitude Phase CenterX+CenterY",
  54: "CenterX+CenterY Angle Radius",
  55: "Paper - Sheet Direction Seed FiberLength - - - Curl - - Density - - CloudSize Mottling",
  56: "From - Invert Size",
  57: "Columns Rows Missing Seed Rotation",
  58: "Paper GrainSize Grain - Contrast",
  59: "Spread Decay Intensity - GrainSize",
  60: "Shape Frequency Paper Black InkLimit Gain InkMix Ragged Seed C CInk CAngle COffsetX+COffsetY M MInk MAngle MOffsetX+MOffsetY Y YInk YAngle YOffsetX+YOffsetY K KInk KAngle KOffsetX+KOffsetY",
  61: "Mode Amount Scale Brightness Contrast",
  62: "Size Color Angle",
  63: "Scale - - Pan",
  64: "Threshold Knee SourceDim Angle",
  65: "Scan Fit Zoom Radius HighlightBoost",
  66: "CenterX+CenterY Radius Aspect Rotation Feather",
  67: "Radius",
  68: "Length Angle Box BothDirections InternalBlend BlurOpacity EnableMask MaskX+MaskY MaskRadius MaskFalloff MaskStretch MaskRotation InvertMask DebugMask",
  69: "CenterX+CenterY Angle",
  70: "CenterX+CenterY Strength Samples Box",
  71: "Strength Threshold Ringing",
  72: "Radius Aspect BlurOpacity InternalBlend",
  73: "Text - Font Weight Italic Alignment CenterX+CenterY RelativeSize Rotation LineHeight LetterSpacing Color - Stroke Outline",
  74: "Key Tolerance - DebugMask - Color - Box - Stroke - - - - - CaptionSize - Connections",
  75: "Scan Fit InternalBlend Mix Scale - MixCurve - Low+High UnderLow+UnderHigh",
  76: "Amount Size - Chroma Shadows Mids Highlights",
};
for (let id of [16, 17, 18, 21, 22]) links[id] = "Stock Amount";
for (let i = 0; i < 4; i++) {
  let k = "ABCD"[i];
  links[58] +=
    " Enable" +
    k +
    " Ink" +
    k +
    " " +
    k +
    "Red - " +
    k +
    "Green - " +
    k +
    "Blue - Shift" +
    (i === 1 ? "" : k) +
    "X+Shift" +
    (i === 1 ? "" : k) +
    "Y";
}
// Additional rows whose labels and surrounding mode identify a candidate.
// A candidate does not imply shared units, thresholds, palettes or rendering.
const extras = {
  35: { 41: "Background" },
  43: { 25: "ShadowOpacity", 26: "ShadowColor", 30: "ShadowBlur" },
  55: {
    19: "Relief",
    25: "Pattern",
    26: "PatternSize",
    33: "InkTexture",
    37: "LightAngle",
    40: "Sheen",
  },
};
export function mapping(spec, c, base) {
  const id = spec.ref + "#" + c.order;
  if (!base || c.label !== base.label || c.widget !== base.widget)
    return { id, status: "UNKNOWN", reason: "Panel variant" };
  const path =
    extras[spec.id]?.[c.order] ??
    ["@blend", "@opacity", ...(links[spec.id] || "").split(" ")][c.order];
  if (
    !path ||
    path === "-" ||
    path.split("+").some((k) => !k.startsWith("@") && !spec.controls[k])
  )
    return { id, status: "UNKNOWN", reason: "No verified binding" };
  const controls = path
    .split("+")
    .map((k) => spec.controls[k])
    .filter(Boolean);
  let scale = "UNKNOWN",
    status = "CANDIDATE";
  if (c.order === 1 && c.inputs[0]?.max === "100") {
    scale = "percent / 100";
    status = "WRAPPER_SCALE";
  }
  if (spec.id === 71 && c.order === 2)
    scale = "Raster strength = -blurriness (local design)";
  if (spec.id === 68 && c.order === 9) scale = "Raster x, -y (local design)";
  if (spec.id === 36 && [2, 5].includes(c.order))
    scale = "percent / 100 (local design)";
  if (c.access === "BLOCKED") status = "BLOCKED";
  return { id, path, controls, scale, status };
}
