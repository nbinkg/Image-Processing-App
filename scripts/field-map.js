// The old evidence stores an ordered flat panel, not a canonical field ID.
// Resolve signatures within a module. Ambiguous repeats require structural anchors.
import fs from "node:fs";
const bindings = JSON.parse(fs.readFileSync("qa/v5/bindings.json"));
const owners = new Map([
  ["Strength", "Activation"],
  ["Merge cutoff", "Merge"],
  ["Tile variation", "Transform"],
  ["Hide tiles", "Hide"],
  ["Background cutoff", "Background"],
]);
export function mapping(spec, c, panel) {
  const signature = c.label + "|" + c.widget,
    before = panel.slice(0, panel.indexOf(c)),
    prev = before.at(-1);
  let path = bindings[spec.ref]?.[signature],
    group = "";
  if (
    spec.id === 35 &&
    ["Source", "Invert", "Noise", "Noise size", "Noise speed"].includes(c.label)
  ) {
    group =
      owners.get(before.findLast((r) => owners.has(r.label))?.label) ||
      "Unknown";
    path =
      group === "Unknown" ||
      (c.label.startsWith("Noise") &&
        !(group === "Activation" && c.label === "Noise size"))
        ? null
        : c.label === "Noise size"
          ? "NoiseSize"
          : group + c.label;
  }
  if (
    c.label === "Opacity" &&
    c.widget === "slider" &&
    prev?.label === "Blend" &&
    prev.widget.includes("dropdown")
  )
    path = "@opacity";
  else if (spec.id === 43 && ["Size", "Spread", "Opacity"].includes(c.label)) {
    path = {
      "Sprite Texture": "Size",
      "Grid Angle": "Spread",
      Softness: "ShadowOpacity",
    }[prev?.label];
    group = prev?.label || "unknown";
  } else if (
    panel.filter((r) => r.label === c.label && r.widget === c.widget).length >
      1 &&
    !group
  ) {
    // Halftone plate names are absent in the archived flat panel.
    path = null;
  }
  if (path?.split("+").some((k) => !k.startsWith("@") && !spec.controls[k]))
    path = null;
  if (
    [35, 59, 62, 64].includes(spec.id) &&
    c.widget.includes("param-plane") &&
    ["Irregularity", "Direction", "Angle"].includes(path)
  )
    path = null;
  const id =
    spec.ref + "." + (path || [group, signature].filter(Boolean).join("."));
  if (!path)
    return {
      id,
      status: c.access === "BLOCKED" ? "BLOCKED" : "UNKNOWN",
      reason:
        "No unique field signature or verified group. Capture expanded group and axes.",
    };
  const controls = path
    .split("+")
    .map((k) => spec.controls[k])
    .filter(Boolean);
  let scale = "UNKNOWN",
    status = "CANDIDATE";
  if (path === "@opacity" && c.inputs[0]?.max === "100") {
    scale = "percent / 100";
    status = "WRAPPER_SCALE";
  }
  if (spec.id === 71 && path === "Strength")
    scale = "Raster strength = -blurriness (local design)";
  if (spec.id === 68 && path === "MaskX+MaskY")
    scale = "Raster x, -y (local design)";
  if (spec.id === 36 && ["Compression", "Corruption"].includes(path))
    scale = "percent / 100 (local design)";
  if (c.access === "BLOCKED") status = "BLOCKED";
  return { id, path, controls, scale, status };
}
