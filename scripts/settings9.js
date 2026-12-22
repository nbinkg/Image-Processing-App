// Reconcile v3 panel settings against v8 by stable instance. Regeneration is
// explicit, and never runs while opening user files or adding an effect.
import fs from "node:fs";
import assert from "node:assert/strict";
import panels from "../qa/v3/panels.json" with { type: "json" };
import knots from "../app/src/observed-knots.json" with { type: "json" };
import { specs } from "../app/src/spec.js";
import { valid } from "../app/src/graph.js";
const book = JSON.parse(
  fs.readFileSync(".private/v9/old/app/src/recipe-settings.json"),
);
book.version = 9;
const log = [],
  skipped = [];
const live = JSON.parse(fs.readFileSync("qa/v9/live.json"));
const decisions = JSON.parse(fs.readFileSync("qa/v9/decisions.json"));
const direct = {
  1: {
    "Hue softness": "HueSoftness",
    "Luma softness": "LumaSoftness",
    Amount: "Amount",
  },
  10: {
    "contrast strength": "Contrast",
    "pivot point": "Pivot",
    "output mapping": "OutputMapping",
    gamma: "Gamma",
  },
  12: {
    invert: "Reverse",
    "gradient shift": "Phase",
    "gradient repeat": "Repeat",
    "show edges": "Edges",
  },
  19: {
    Knee: "Knee",
    Boost: "Boost",
    Intensity: "Intensity",
    "Background Gain": "BackgroundGain",
    Compensation: "Compensation",
  },
  20: {
    Amount: "Amount",
    Highlights: "Highlights",
    Midtones: "Mids",
    Shadows: "Shadows",
    "Grain size": "Size",
    Chroma: "Chroma",
  },
  24: { intensity: "Intensity", knee: "Knee" },
  28: { "tracking noise": "Tracking", "tape crease": "Crease", grain: "Noise" },
  30: {
    pixelStep: "Scale",
    gamma: "Gamma",
    "dither strength": "Strength",
    "color count": "Colors",
  },
  31: { curvature: "Curvature", "brightness gain": "Brightness" },
  32: { noise: "Noise" },
  40: { "red offset": "RedX", "blue offset": "BlueX" },
  45: { reflection: "Reflection" },
  46: {
    "grid X divisions": "GridX",
    "grid Y divisions": "GridY",
    "effect radius": "Radius",
    "noise size": "NoiseSize",
    "noise blend": "NoiseBlend",
  },
  49: {
    "symmetry axes": "Axes",
    "background color": "Background",
    "background opacity": "BackgroundAlpha",
  },
  51: { strength: "Pinch", radius: "Radius" },
  61: {
    opacity: "Amount",
    brightness: "Brightness",
    contrast: "Contrast",
    distortion: "Distortion",
  },
  67: {
    repetitions: "Repetitions",
    passes: "Passes",
    decay: "Decay",
    radius: "Strength",
  },
  76: {
    amount: "Amount",
    size: "Size",
    chroma: "Chroma",
    shadow: "Shadows",
    "mid-tone": "Mids",
    highlight: "Highlights",
  },
};
for (const c of ["Red", "Green", "Blue"]) {
  (direct[6] ??= {})[c + " Offset"] = "Offset" + c[0];
  for (const from of ["Red", "Green", "Blue"])
    direct[6][c + " from " + from] = c[0] + from[0];
  (direct[8] ??= {})[c.toLowerCase() + " gain"] = c;
  direct[8][c.toLowerCase() + " gamma"] = c + "Gamma";
}
for (const [ref, recipe] of Object.entries(book.presets)) {
  const panel = panels[ref];
  if (!panel) continue;
  for (const [idx, key] of recipe.order.entries()) {
    const s = recipe.slots[key],
      id = s.id,
      l = panel.ui.find((q) => q.instance === s.instance);
    assert.equal(l.id, id);
    assert.equal(l.render, idx + 1);
    const r = live[ref]?.panels[l.ui - 1];
    const same =
      r?.text.split("\n")[0] === l.name.toUpperCase() &&
      live[ref].panels.length === recipe.order.length;
    const out = {},
      origins = {},
      obs = {};
    const controls = l.controls;
    const get = (name) => controls.find((q) => q.label === name);
    function set(k, v, status = "PANEL_VALUE_APPROX") {
      if (!valid(specs[id].controls[k], v)) {
        skipped.push([ref, s.instance, k, v]);
        return;
      }
      out[k] = v;
      origins[k] = status;
    }
    function num(name, f) {
      const q = get(name)?.inputs[0];
      if (q?.type === "number" && q.value !== "" && Number.isFinite(+q.value))
        f(+q.value);
    }
    for (const [label, k] of Object.entries(direct[id] ?? {})) {
      const c = get(label),
        q = c?.inputs[0];
      if (!q || q.disabled) continue;
      if (q.type === "color") set(k, q.value);
      else if (q.value === "true" || q.value === "false")
        set(k, q.value === "true");
      else num(label, (v) => set(k, v));
    }
    if (id === 2) {
      // Disabled radio groups still display which choice the preset uses.
      // Store the observation separately from the archived geometry.
      const modes = same
        ? r.controls.values.filter((v) => v[0] === "radio" && v[6])
        : [];
      if (modes.length === 1) {
        obs.applyMode = modes[0][1];
        obs.applyFrame = live[ref].frame;
        obs.locked = modes[0][2];
        const approx = ["Normal", "Color", "Luminosity"][+obs.applyMode];
        if (approx && obs.applyFrame === l.frame)
          set("ApplyMode", approx, "RADIO_APPROX");
      }
      for (const [k, v] of Object.entries(knots[key]))
        set(k, v, "GEOMETRY_APPROX");
    }
    if (id === 1) {
      // The panel specifies all three transfers, not the demo hue-band twist.
      for (const [label, k] of [
        ["Hue vs Hue", "HueVsHue"],
        ["Hue vs Saturation", "HueVsSaturation"],
        ["Hue vs Luminance", "HueVsLight"],
      ]) {
        const points = get(label)?.uiPointRatios;
        if (points)
          set(
            k,
            points.map(([x, y]) => [
              +(x * 100).toFixed(2),
              +((1 - y) * 100).toFixed(2),
            ]),
            "GEOMETRY_APPROX",
          );
      }
      if (out.HueVsHue) {
        set("Shift", 0, "NEUTRAL_BAND");
        set("Light", 0, "NEUTRAL_BAND");
        set("Saturation", 1, "NEUTRAL_BAND");
      }
    }
    if ([19, 24].includes(id))
      num(id === 19 ? "Threshold" : "threshold", (v) =>
        set("Threshold", Math.round(v * 255), "NORMALIZED_TO_BYTE_APPROX"),
      );
    if ([40, 46, 49, 51].includes(id)) {
      for (const [label, x, y] of [
        ["input center", "InputX", "InputY"],
        ["output center", "CenterX", "CenterY"],
        ["aberration center", "CenterX", "CenterY"],
        ["dot position", "CenterX", "CenterY"],
        ["center", "CenterX", "CenterY"],
      ]) {
        const xy = get(label)?.inputs;
        if (
          xy?.length === 2 &&
          xy.every((q) => q.type === "number" && q.min === "-1")
        ) {
          set(x, (1 + +xy[0].value) / 2, "SIGNED_CENTER_APPROX");
          set(y, (1 - +xy[1].value) / 2, "SIGNED_CENTER_APPROX");
        }
      }
    }
    if (id === 40 && out.RedX != null) {
      set("Distance", 0, "NO_DUPLICATE_OFFSET");
      num("stretch ratio", (v) => {
        obs.stretch = v;
        set("Stretch", 2 ** v, "LOG_RATIO_APPROX");
      });
    }
    if (id === 49) {
      num("scale amount", (v) => {
        obs.signedScale = v;
        set("Scale", 2 ** v, "LOG_RATIO_APPROX");
      });
      if (out.BackgroundAlpha != null)
        set("Transparent", true, "NO_EDGE_EXTENSION");
      for (const [label, k] of [
        ["rotation", "Rotation"],
        ["axis angle", "AxisAngle"],
      ])
        num(label, (v) => set(k, v > 180 ? v - 360 : v, "WRAP_DEGREES"));
    }
    if (id === 8) {
      for (const c of ["Red", "Green", "Blue"])
        num(c.toLowerCase() + " midpoint", (v) => {
          obs[c + "Midpoint"] = v;
          // Add reads zero at neutral. Direct midpoint=0 in the power law
          // would turn the entire channel white. Keep nonzero mapping open.
          if (!v) set(c + "Midpoint", 0.5, "NEUTRAL_APPROX");
        });
    }
    if (id === 58) {
      const hueFields = ["Red", "Yellow", "Green", "Cyan", "Blue", "Magenta"];
      for (const [j, c] of [..."ABCD"].entries()) {
        const prefix = "Ink " + (j + 1);
        for (const k of hueFields)
          num(prefix + " " + k.toLowerCase() + "s", (v) => set(c + k, v));
        const xy = get(prefix + " shift")?.inputs;
        if (
          xy?.length === 2 &&
          xy.every((q) => q.value !== "" && +q.value === 0)
        ) {
          for (const axis of ["X", "Y"])
            set("Shift" + (c === "B" ? "" : c) + axis, 0, "ZERO_OFFSET");
        } else if (xy) obs[c + "SignedOffset"] = xy.map((v) => v.value);
      }
      if ([..."ABCD"].every((c) => hueFields.every((k) => out[c + k] != null)))
        set("Separation", "Hue lightness", "PLATE_DIRECTION_PREVIEW");
      num("Grain opacity", (v) => (obs.grainOpacity = v));
      num("Grain softness", (v) => (obs.grainSoftness = v));
      num("Grain contrast", (v) => (obs.grainContrast = v));
      num("Grain scale", (v) => (obs.grainScale = v));
    }
    if (id === 30) {
      num("pattern type", (v) => (obs.pattern = v));
      num("distance mode", (v) => (obs.distance = v));
      const colors = get("Palette")
        ?.inputs.filter((i) => !i.disabled && i.type === "color")
        .map((i) => i.value);
      if (
        colors?.length === out.Colors &&
        s.palette === "Adaptive" &&
        decisions.fixed.includes(key)
      ) {
        assert.deepEqual(
          colors,
          r?.controls.values
            .filter((q) => q[0] === "color" && !q[2])
            .map((q) => q[1]),
        );
        set("Palette", "Custom", "SOURCE_SWAP_VERIFIED");
        set("Swatches", colors, "SOURCE_SWAP_VERIFIED");
      }
      if (decisions.distances[obs.distance])
        set(
          "Distance",
          decisions.distances[obs.distance],
          "DISTANCE_SUBSTITUTE",
        );
      const substitute = decisions.patterns[obs.pattern];
      if (substitute) set("Pattern", substitute, "PATTERN_SUBSTITUTE");
    }
    if ([16, 17, 18, 20].includes(id) && get("Type"))
      obs.stock = get("Type").display;
    if ([16, 17, 18].includes(id)) obs.stockRaster = s.params.Stock;
    if (id === 75 && decisions.specks.includes(s.material)) {
      set("Source", "Specks", "INDEPENDENT_SUBSTITUTE");
      const role = book.materials[s.material];
      role.role = "Specks";
      role.sampling = "procedural v3";
    }
    if (Object.keys(obs).length) s.observed = obs;
    if (!Object.keys(out).length) continue;
    const held = !decisions.release.includes(key);
    log.push({
      ref,
      slot: key,
      id,
      instance: s.instance,
      render: l.render,
      ui: l.ui,
      frame: l.frame,
      archived: l.archived,
      liveInstance: same,
      observed: obs,
      proposed: out,
      origins,
      held,
    });
    if (held) {
      s.candidate = { params: out, origin: origins };
      continue;
    }
    Object.assign(s.params, out);
    Object.assign((s.origin ??= {}), origins);
  }
}
console.log(
  log.length,
  "slots",
  skipped.length,
  "out of range",
  log.filter((q) => q.held).length,
  "held",
);
fs.writeFileSync(
  "qa/v9/mapping.json",
  JSON.stringify({ log, skipped }, null, 2),
);
fs.writeFileSync(
  "app/src/recipe-settings.json",
  JSON.stringify(book, null, 1) + "\n",
);
