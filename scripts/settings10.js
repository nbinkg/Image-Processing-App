// Offline authoring only. Rebuild from the pinned 0.9 archive, never from a user graph.
import fs from "node:fs";
import assert from "node:assert/strict";
import { specs, defaults } from "../app/src/spec.js";
import { valid, modes } from "../app/src/graph.js";
import { defaults as prior } from "../.private/v10/old/app/src/spec.js";
import db from "../qa/v10/live.json" with { type: "json" };
import audit from "../qa/v3/panels.json" with { type: "json" };
const book = JSON.parse(
  fs.readFileSync(".private/v10/old/app/src/recipe-settings.json"),
);
book.version = 10;
const log = [],
  skipped = [];
const holds = new Set(JSON.parse(fs.readFileSync("qa/v10/gates.json")).hold);
const degrees = (v) => (v > 180 ? v - 360 : v);
const name = (list, str) =>
  list.find((s) => s.toLowerCase() === str?.toLowerCase());
// Hue angle and wheel magnitude become a tint on a neutral 50% surround.
// The conversion to Raster's OKLab grading space is an approximation.
function tint(m, h) {
  return (
    "#" +
    [0, 4, 2]
      .map((k) =>
        Math.round(
          128 +
            127 *
              m *
              Math.max(
                -1,
                Math.min(1, 2 * Math.abs(((h / 60 + k) % 6) - 3) - 3),
              ),
        )
          .toString(16)
          .padStart(2, "0"),
      )
      .join("")
  );
}
for (const [ref, recipe] of Object.entries(book.presets)) {
  const session = db[ref];
  for (const [j, key] of recipe.order.entries()) {
    const s = recipe.slots[key],
      id = s.id,
      schema = specs[id].controls;
    const original = { ...prior(id), ...s.params };
    const panel = audit[ref]?.ui.find((q) => q.instance === s.instance);
    if (panel) {
      assert.equal(panel.id, id);
      assert.equal(panel.render, j + 1);
    }
    const row = session.panels[recipe.order.length - 1 - j],
      text = row?.controls.text ?? "";
    const aligned =
      session.done &&
      session.panels.length === recipe.order.length &&
      row?.text.split("\n")[0] === panel?.name?.toUpperCase();
    const data = row?.controls.values ?? [],
      live = [];
    for (const [type, value, , , , , checked] of data) {
      if (type === "radio" && value === "original") break;
      if (!value || type === "range" || (type === "radio" && !checked))
        continue;
      live.push(
        type === "checkbox"
          ? checked
          : type === "color"
            ? value
            : Number(value),
      );
    }
    const [opacity, ...v] = live;
    const values = {},
      origin = {};
    function set(k, value, reason = "LIVE_UI_APPROX") {
      if (!schema[k] || value == null || !valid(schema[k], value)) {
        skipped.push([ref, key, k, value]);
        return;
      }
      values[k] = value;
      origin[k] = reason;
    }
    function put(keys, arr = v) {
      keys.split(" ").forEach((k, i) => {
        if (k !== "-" && arr[i] != null) set(k, arr[i]);
      });
    }
    const previous = s.candidate?.params ?? {};
    // v3 geometry is a separate still observation. Retain frame provenance,
    // never infer synchronized state from two missing playheads.
    if (aligned) {
      for (const [k, value] of Object.entries(previous)) {
        if ([30, 75].includes(id) || k === "ApplyMode") continue;
        set(k, value, "V3_" + s.candidate.origin[k]);
      }
      switch (id) {
        case 0:
          if (v.length === 31) {
            for (const [i, zone] of [
              "Tint",
              "Blacks",
              "Shadows",
              "Mids",
              "Highlights",
              "Specular",
            ].entries()) {
              set(zone, tint(v[4 * i], v[4 * i + 1]), "WHEEL_TO_RGB_APPROX");
              set(i ? zone + "EV" : "Exposure", v[4 * i + 2]);
              set(i ? zone + "Sat" : "Saturation", v[4 * i + 3]);
            }
            put(
              "BlackShadow ShadowLight LightHighlight HighlightSpecular Falloff ShowZones Strength",
              v.slice(24),
            );
            set("Model", "Oklab");
          }
          break;
        case 2:
          if (v.length === 1 && text.includes("N\nC\nL"))
            set(
              "ApplyMode",
              ["Normal", "Color", "Luminosity"][v[0]],
              "LIVE_RADIO_LOCKED_APPROX",
            );
          break;
        case 3:
          put("Exposure Gamma GamutMapping Reinhard");
          break;
        case 4:
          put("Hue Saturation InvertColors PreserveLightness");
          break;
        case 7:
          if (v.length >= 6) {
            put("Black White Gamma OutputBlack OutputWhite LumaOnly", [
              Math.round(255 * v[0]),
              Math.round(-255 * v[1]),
              v[2],
              Math.round(255 * v[3]),
              Math.round(-255 * v[4]),
              v[5],
            ]);
          }
          break;
        case 8:
          if (v.length === 9)
            put("- - - Red Green Blue RedGamma GreenGamma BlueGamma");
          break;
        case 10:
          put("Contrast Pivot OutputMapping Gamma");
          break;
        case 14:
          put("Red Green Blue Normalize Tint");
          break;
        case 15:
          put("Shadows Highlights RedGamma GreenGamma BlueGamma");
          set("Gamma", 1);
          break;
        case 16:
        case 18: {
          const stock = text
            .match(/\nType\n([^\n]+)/)?.[1]
            ?.replace("Kodak Portra", "Raster Portrait")
            .replace("Kodak Gold", "Raster Gold")
            .replace("Polaroid ", "Raster ");
          if (schema.Stock.options.includes(stock))
            set("Stock", stock, "NAMED_STOCK_APPROX");
          put("ColorStrength ToneStrength");
          break;
        }
        case 20:
          if (text.includes("(ARCHIVED)"))
            put("Amount Highlights Mids Shadows");
          else if (v.length === 10)
            put("Size - Chroma Amount - Peak Width Red Green Blue");
          break;
        case 23:
          put(
            "- Knee Intensity - Rays SampleDensity Length AlternateLength Falloff Angle",
          );
          if (v[0] <= 1)
            set("Threshold", Math.round(255 * v[0]), "BYTE_APPROX");
          break;
        case 27:
          put("BitmapWidth Threshold Contrast Grain Smooth Sharpen");
          break;
        case 28:
          if (v.length === 16) {
            put(
              "Resolution Distortion Fringing Wobble Crease Tracking VerticalJump Sparkle Flicker Noise Saturation ColorShift ColorBlend Softness ColorDelay Sharpening",
            );
            set("Bleed", 0);
            set("Dropout", 0);
          }
          break;
        case 30: {
          if (!text.includes("distance mode")) break;
          const [count, distance, strength, gamma, step] = v.slice(-5);
          put("Strength Gamma Scale", [strength, gamma, step]);
          const sample = v.slice(1, count + 1);
          if (
            text.includes("\nAdaptive\n") &&
            count === 2 &&
            sample.every((x) => ["#ffffff", "#000000"].includes(x)) &&
            new Set(sample).size === 2
          ) {
            set("Palette", "Custom", "SWATCH_READBACK");
            set("Colors", count);
            set("Swatches", sample, "SWATCH_READBACK");
          } else if (
            text.includes("\nAdaptive\n") &&
            !s.paletteId &&
            original.Palette === "Adaptive"
          )
            set("Colors", count);
          break;
        }
        case 35:
          if (text.includes("Grid density")) put("Density Aspect Seed");
          break;
        case 36:
          if (text.includes("Block size")) {
            put("- Block ACGain");
            set("Compression", v[0] / 100, "PERCENT_APPROX");
          }
          break;
        case 40:
          if (v.length === 7) put("RedX RedY BlueX BlueY");
          break;
        case 42: {
          set("Stone", text.match(/Stone\n([^\n]+)/)?.[1]);
          put("- - Scale Facets Irregularity Seed Roundness");
          set("CenterX", (1 + v[0]) / 2);
          set("CenterY", (1 - v[1]) / 2);
          break;
        }
        case 43: {
          const shape = name(
            schema.Shape.options,
            text.match(/Shape\n([^\n]+)/)?.[1],
          );
          if (shape) set("Shape", shape);
          if (text.includes("Rotation Variance") && v.length >= 14) {
            put(
              "Size MinSize MaxSize Variation - Ink - Paper Threshold Key Density - Spread Seed",
            );
            set("SizeMode", "Range", "DARK_LIGHT_ENDPOINTS_APPROX");
          }
          break;
        }
        case 52:
          put(
            "CameraZoom FOV CameraX CameraY RotateX RotateY RotateZ Background BackgroundAlpha",
          );
          break;
        case 57:
          put("Columns Rows - Seed");
          if (v.length === 18) {
            set("Paper", v[17]);
            set("ColorVariation", v[9]);
            set("Shadow", v[15]);
            if (!v[10]) set("Tear", 0);
            if (!v[8]) set("Shift", 0);
          }
          break;
        case 58:
          if (v.length === 41) {
            put("Paper GrainScale Grain GrainSoftness GrainContrast");
            for (const [i, c] of [..."ABCD"].entries()) {
              const shift = "Shift" + (i === 1 ? "" : c);
              put(
                "Enable" +
                  c +
                  " " +
                  ["Red", "Yellow", "Green", "Cyan", "Blue", "Magenta"]
                    .map((k) => c + k)
                    .join(" ") +
                  " " +
                  shift +
                  "X " +
                  shift +
                  "Y",
                v.slice(5 + 9 * i),
              );
            }
            set("NormalizedRegistration", true);
            set("Separation", "Hue lightness");
            set("Contrast", 1, "NEUTRAL_SEPARATION");
          }
          break;
        case 60:
          if (text.includes("(ARCHIVED)") && text.includes("Frequency"))
            put("- Frequency - - - - - CAngle MAngle YAngle KAngle C M Y K");
          else if (v.length === 24) {
            put("Frequency Paper Black - Gain InkMix");
            for (const [i, c] of [..."CMYK"].entries())
              put(c + " " + c + "Angle", v.slice(8 + i * 4));
          }
          break;
        case 61:
          if (v.length === 7)
            put(
              "- Amount TextureScale Brightness Contrast Distortion DistortionScale",
            );
          break;
        case 68:
          if (v.length >= 14) {
            put(
              "Length - Box BothDirections BlurOpacity EnableMask MaskX - MaskRadius MaskFalloff MaskStretch MaskRotation InvertMask",
            );
            set("Angle", degrees(v[1]));
            set("MaskY", -v[7]);
            set("InternalBlend", text.match(/Blend mode\n([^\n]+)/)?.[1]);
          }
          break;
        case 71:
          put("- Threshold Ringing");
          if (v[0] <= 0) set("Strength", -v[0]);
          break;
        case 72:
          put("Radius Aspect BlurOpacity");
          break;
        case 73:
          if (v.length === 12) {
            set("Alignment", ["Left", "Center", "Right"][v[1]]);
            put(
              "- - CenterX CenterY - Rotation LineHeight LetterSpacing Color",
            );
          }
          break;
        case 75:
          if (v.length === 10) {
            set("Fit", ["Fill", "Stretch", "Tile"][v[0]]);
            put(
              "- Mix Zoom Rotation KeyEnabled Key Tolerance Softness Despill Matte",
            );
          }
          break;
        case 76:
          put("Amount Size Floor Chroma Shadows Mids Highlights");
          break;
      }
    }
    const held = holds.has(ref) || !aligned;
    const params = { ...s.params };
    // Retain former Add defaults when a recipe had relied on those implicitly.
    for (const [k, x] of Object.entries(original))
      if (
        JSON.stringify(x) !== JSON.stringify(defaults(id)[k]) &&
        !Object.hasOwn(params, k)
      )
        params[k] = x;
    const changed = Object.keys(values).filter(
      (k) =>
        JSON.stringify(values[k]) !==
        JSON.stringify(original[k] ?? defaults(id)[k]),
    );
    const delta = Object.fromEntries(changed.map((k) => [k, values[k]]));
    delete s.candidate;
    if (held) {
      if (id === 58) params.NormalizedRegistration = false;
      if (aligned) s.candidate = { params: delta, origin };
      if (
        [0, 20, 28, 30, 40, 49, 58, 61, 68, 75].includes(id) ||
        (id === 2 && original.ApplyMode !== "Normal")
      )
        s.wrapper.legacy9 = true;
    } else {
      Object.assign(params, values);
      Object.assign((s.origin ??= {}), origin);
      const blend = name(modes, text.match(/\nBlend\n([^\n]+)/)?.[1]);
      if (blend) s.wrapper.blend = blend;
      if (typeof opacity === "number" && opacity >= 0 && opacity <= 100)
        s.wrapper.opacity = opacity / 100;
      if (row.state && id !== 37)
        s.wrapper.enabled = row.state === "Hide layer";
    }
    s.params = params;
    log.push({
      ref,
      slot: key,
      instance: s.instance,
      id,
      aligned,
      held,
      changed,
      values,
      origin,
      render: j + 1,
      ui: recipe.order.length - j,
      panelFrame: session.frame ?? "UNKNOWN",
      geometryFrame: s.frame,
      frameRelation: "UNVERIFIED",
      material: s.material,
      nativeStock: text.match(/\nType\n([^\n]+)/)?.[1],
      archived: row?.text.includes("(ARCHIVED)"),
    });
  }
}
fs.writeFileSync(
  "app/src/recipe-settings.json",
  JSON.stringify(book, null, 1) + "\n",
);
fs.writeFileSync(
  "qa/v10/mapping.json",
  JSON.stringify({ log, skipped }, null, 1),
);
console.log({
  slots: log.length,
  aligned: log.filter((s) => s.aligned).length,
  changed: log.filter((s) => s.changed.length).length,
  skipped: skipped.length,
});
