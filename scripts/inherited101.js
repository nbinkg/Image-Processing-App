// Provenance review only. These positions are the direct put() calls in
// settings10.js. Require the imported value AND the resolved value. No
// inference by searching for equal numbers across different controls.
const direct = {
  3: "Exposure Gamma GamutMapping Reinhard",
  4: "Hue Saturation InvertColors PreserveLightness",
  10: "Contrast Pivot OutputMapping Gamma",
  14: "Red Green Blue Normalize Tint",
  15: "Shadows Highlights RedGamma GreenGamma BlueGamma",
  16: "ColorStrength ToneStrength",
  18: "ColorStrength ToneStrength",
  23: "- Knee Intensity - Rays SampleDensity Length AlternateLength Falloff Angle",
  27: "BitmapWidth Threshold Contrast Grain Smooth Sharpen",
  28: "Resolution Distortion Fringing Wobble Crease Tracking VerticalJump Sparkle Flicker Noise Saturation ColorShift ColorBlend Softness ColorDelay Sharpening",
  35: "Density Aspect Seed",
  36: "- Block ACGain",
  43: "Size MinSize MaxSize Variation - Ink - Paper Threshold Key Density - Spread Seed",
  52: "CameraZoom FOV CameraX CameraY RotateX RotateY RotateZ Background BackgroundAlpha",
  57: "Columns Rows - Seed",
  61: "- Amount TextureScale Brightness Contrast Distortion DistortionScale",
  68: "Length - Box BothDirections BlurOpacity EnableMask MaskX - MaskRadius MaskFalloff MaskStretch MaskRotation InvertMask",
  71: "- Threshold Ringing",
  72: "Radius Aspect BlurOpacity",
  73: "- - CenterX CenterY - Rotation LineHeight LetterSpacing Color",
  75: "- Mix Zoom Rotation KeyEnabled Key Tolerance Softness Despill Matte",
  76: "Amount Size Floor Chroma Shadows Mids Highlights",
};
export function inherited(record, old, layer) {
  const seq = record.fields.slice(1);
  if (!old?.aligned || record.held) return;
  const v = seq.map((q) => q.value);
  function check(j, key, converted = v[j]) {
    const item = seq[j];
    if (
      !item ||
      item.status !== "UNVERIFIED_BINDING" ||
      key === "-" ||
      !Object.hasOwn(old.values, key) ||
      old.values[key] !== converted ||
      old.origin[key]?.startsWith("V3_")
    )
      return;
    item.binding = key;
    item.status =
      layer.params[key] === converted
        ? "INHERITED_VERIFIED_VALUE"
        : "REVIEW_TRANSFER";
  }
  function put(keys, idx = 0) {
    keys.split(" ").forEach((key, i) => check(idx + i, key));
  }
  if (direct[record.id]) put(direct[record.id]);
  switch (record.id) {
    case 0:
      if (v.length === 31) {
        for (const [i, k] of [
          "",
          "Blacks",
          "Shadows",
          "Mids",
          "Highlights",
          "Specular",
        ].entries()) {
          check(i * 4 + 2, i ? k + "EV" : "Exposure");
          check(i * 4 + 3, i ? k + "Sat" : "Saturation");
        }
        put(
          "BlackShadow ShadowLight LightHighlight HighlightSpecular Falloff ShowZones Strength",
          24,
        );
      }
      break;
    case 7:
      for (let [i, k] of [
        "Black",
        "White",
        "Gamma",
        "OutputBlack",
        "OutputWhite",
        "LumaOnly",
      ].entries())
        check(
          i,
          k,
          i === 2 || i === 5
            ? v[i]
            : Math.round((i === 1 || i === 4 ? -255 : 255) * v[i]),
        );
      break;
    case 20:
      if (old.archived) put("Amount Highlights Mids Shadows");
      else if (v.length === 10)
        put("Size - Chroma Amount - Peak Width Red Green Blue");
      break;
    case 23:
      check(0, "Threshold", Math.round(v[0] * 255));
      break;
    case 30:
      put("Colors - Strength Gamma Scale", v.length - 5);
      break;
    case 36:
      check(0, "Compression", v[0] / 100);
      break;
    case 40:
      if (v.length === 7) put("RedX RedY BlueX BlueY");
      break;
    case 58:
      if (v.length === 41) {
        put("Paper GrainScale Grain GrainSoftness GrainContrast");
        for (let [i, c] of [..."ABCD"].entries()) {
          const shift = c === "B" ? "Shift" : "Shift" + c;
          put(
            [
              "Enable" + c,
              ...["Red", "Yellow", "Green", "Cyan", "Blue", "Magenta"].map(
                (k) => c + k,
              ),
              shift + "X",
              shift + "Y",
            ].join(" "),
            5 + 9 * i,
          );
        }
      }
      break;
    case 60:
      if (old.archived)
        put("- Frequency - - - - - CAngle MAngle YAngle KAngle C M Y K");
      else if (v.length === 24) {
        put("Frequency Paper Black - Gain InkMix");
        [..."CMYK"].forEach((k, i) => put(k + " " + k + "Angle", 8 + i * 4));
      }
  }
}
