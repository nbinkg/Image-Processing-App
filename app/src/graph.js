import {
  brushScan,
  measuredMap,
  heightDisc,
  wrappedDisc,
  spiralScan,
  crumpledScan,
  fibreScan,
  thinPaperScan,
  foldedScan,
  displacementPaper,
  knownMix,
  stockRevision,
  stockVersion,
} from "./mixStock.js";
import {
  defaults,
  specs,
  priorCameraDefaults,
  priorLensDefaults, priorLensControls, priorGridDefaults, tileV2Defaults, tileV2Controls, priorGridControls,
  priorBalanceDefaults,
  priorDuotoneDefaults,
  priorTemperatureDefaults,
  priorHueDefaults,
  priorMonoDefaults,
  priorThresholdControls,
  priorThresholdDefaults,
  priorThermalDefaults,
  priorThermalControls,
  thermalMap,
  priorNoiseDefaults,
  grainControl,
  portra800,
  priorVignetteDefaults,
} from "./spec.js";
export const modes = [
  "Normal",
  "Luminosity",
  "Multiply",
  "Screen",
  "Overlay",
  "Lighten",
  "Darken",
  "Difference",
  "Soft light",
  "Add",
  "Hard Light",
  "Color Dodge",
  "Color Burn",
  "Exclusion",
  "Subtract",
  "Linear Burn",
  "Linear Dodge",
  "Vivid Light",
  "Linear Light",
  "Pin Light",
  "Hard Mix",
  "Divide",
  "Hue",
  "Saturation",
  "Color",
];
const common = (name) => ({
  name,
  enabled: true,
  opacity: 1,
  blend: "Normal",
  masks: [],
});
// Graph 11: absence of a marker is a real serialized revision, never
// shorthand for "latest". A readable revision need not be the Add default.
// These policies are also used to resolve the actual CPU feature switches.
const revisions = {
  // v3 changes only the outer Strength mix. The v2 wheel trial stays opt-in.
  0: {
    standard: 5, readable: [2, 3, 4, 5],
    feature: (v, p) => p.Model === "Oklab" && (v === 2 ? "saturateGrade" : "linearStrength"),
  },
  1: {
    standard: 3, readable: [2, 3],
    feature: (_, p) => p.Model === "OKLab" && "projectHue",
  },
  2: {
    standard: 2,
    readable: [2],
    feature: (_, p) =>
      p.Interpolation === "Natural" && p.ApplyMode !== "Normal" && "curve709",
  },
  3: {
    standard: 2,
    readable: [2],
    // Half-code ties are observable between layers at negative whole stops.
    feature: (_, p) =>
      p.Gamma === 1 && p.GamutMapping === 0 && !p.Reinhard && !p.ShowClipping &&
      (p.Exposure === -1 || p.Exposure === -2) && "halfUpExposure",
  },
  4: {
    standard: 3, readable: [2, 3],
    feature: (v, p) => (v === 3 || p.PreserveLightness || !p.InvertColors) && "hueAxis",
  },
  5: {
    standard: 3, readable: [2, 3],
    feature: (v, p) =>
      p.Zone === "All" && p.Gamma >= 0.2 &&
      (!p.KeepLuma ? "balanceGain" : v === 3 && "balanceLuma"),
  },
  7: { standard: 2, readable: [2], feature: () => "levelsLuma" },
  8: { standard: 2, readable: [2], feature: () => "signedGain" },
  9: { standard: 2, readable: [2], feature: () => "coneAdaptation" },
  10: {
    standard: 3, readable: [2, 3],
    feature: (v) => v === 3 ? "normalizedContrast" : "pivotContrast",
  },
  12: { standard: 2, readable: [2], feature: (_, p) => thermalMap(p) && "thermalMap" },
  11: {
    standard: 2,
    readable: [2],
    feature: (_, p) => p.Interpolation === "OKLCH" && "gradientTable",
  },
  13: {
    standard: 3, readable: [2, 3],
    feature: (_, p) => p.Mode !== "Contour" && "thresholdInk",
  },
  14: {
    standard: 2,
    readable: [2],
    feature: (_, p) =>
      p.Normalize && p.Red + p.Green + p.Blue !== 0 && "monoTintPower",
  },
  15: { standard: 2, readable: [2], feature: () => "channelInks" },
  19: { standard: 3, readable: [3], feature: () => "nonnegativeScreen" },
  20: {
    standard: 2,
    readable: [2],
    feature: (_, p) => p.GrainStock === portra800 && "portraGrain",
  },
  23: { standard: 2, readable: [2], preMarker: true },
  24: {
    standard: 4,
    readable: [2, 3, 4],
    preMarker: true,
    feature: (v) => v === 3 && "nonnegativeScreen",
  },
  25: { standard: 2, readable: [2], feature: () => "linearVignette" },
  30: {
    standard: 8,
    readable: [2, 3, 4, 5, 6, 7, 8],
    preMarker: true,
    feature: (v, p) =>
      v >= 4
        ? "dither4"
        : v === 3 &&
          p.Palette === "Custom" &&
          !p.Swatches.length &&
          "resolveRamp",
  },
  // CAP123 registered grain for fresh layers. Saved documents retain their markers.
  58: {
    standard: 4,
    readable: [2, 3, 4],
    feature: (_, p) =>
      p.Separation === "Hue lightness" &&
      p.NormalizedRegistration &&
      "spotTransfer",
  },
  60: {
    standard: 5,
    readable: [2, 3, 4, 5],
    feature: (v, p) =>
      v === 2
        ? "areaScreen"
        : v === 3 &&
          p.K &&
          !p.C &&
          !p.M &&
          !p.Y &&
          (p.Shape === "Round" || p.Shape === "Line") &&
          "keyScreen",
  },
  // White and fine grain v2 are scoped approvals, not general defaults.
  // White v3–v5 stay experimental. CAP122 approves both stocks for new layers.
  61: {
    standard: 6,
    readable: [2, 3, 4, 5, 6],
    feature: (v, p) =>
      v === 6
        ? "stockPaper"
        : p.Mode === "White" &&
          (v === 5
            ? "paperOverDisplacement"
            : v === 4
              ? "displacedPaper"
              : v === 3
                ? "screenPaper"
                : "whiteRelief"),
  },
  70: {
    standard: 2,
    readable: [2],
    feature: (_, p) => p.Samples === 3 && !p.Box && "centeredZoom",
  },
  40: { standard: 2, readable: [2], feature: () => "axisStretch" },
  49: { readable: [2, 3] },
  35: { standard: 3, readable: [2, 3], feature: () => "tileSpace" },
  66: { standard: 2, readable: [2], feature: () => "irisBlur" },
  52: { standard: 2, readable: [2], feature: () => "cameraPlane" },
  65: { readable: [2, 3, 4, 5, 6] },
  44: {
    readable: [2, 3],
    feature: (v, p) => v === 2 && p.Map === "Scan" && "scanXY",
  },
  71: {
    standard: 2,
    readable: [2],
    feature: (_, p) => p.Strength < 0 && p.Threshold === 1 && "signedSoften",
  },
  72: { standard: 2, readable: [2], feature: () => "gaussianSigma" },
  75: {
    standard: 2,
    readable: [2, 3, stockRevision, 5, 6, 7, 8, 9],
    feature: (_, p) =>
      ["Scan", "Base"].includes(p.Source) &&
      p.Rotation % 90 === 0 &&
      "exactRotation",
  },
  76: {
    standard: 4,
    readable: [2, 3, 4],
    feature: (v) =>
      v === 4 ? "noiseTransfer" : v === 3 ? "correlatedNoise" : "fineNoise",
  },
};
export function operatorRevision(id, wrapper = {}, params = wrapper.params) {
  if (wrapper.legacy9 || wrapper.legacy10) return {};
  if (id === 20 && !(wrapper.archived && params?.GrainStock === portra800))
    return {};
  if (id === 60 && wrapper.archived) return {};
  if (id === 30 && wrapper.archived) return { operatorVersion: 5 };
  if (id === 13 && wrapper.archived) return { operatorVersion: 2 };
  if (wrapper.archived && [0, 1, 2, 3, 4, 5, 7, 8, 9, 10, 12, 14, 15, 25, 35, 40, 52, 66, 71, 72].includes(id)) return {};
  if (id === 49 && wrapper.archived && params?.Sampling === "Bilinear")
    return { operatorVersion: wrapper.operatorVersion ?? 3 };
  if (
    id === 65 &&
    params?.Map === "Scan" &&
    !wrapper.archived &&
    params.Fit === "Tile" &&
    spiralScan(params.Scan) &&
    params.RadiusBasis === "Height"
  )
    return { operatorVersion: 6 };
  if (
    id === 65 &&
    params?.Map === "Scan" &&
    heightDisc(params.Scan) &&
    params.RadiusBasis === "Height"
  )
    return {
      operatorVersion:
        !wrapper.archived && params.Fit === "Tile" && wrappedDisc(params.Scan)
          ? 5
          : 4,
    };
  const brush = params?.Scan === brushScan;
  const version =
    (brush ||
      params?.Scan === crumpledScan ||
      params?.Scan === fibreScan ||
      params?.Scan === thinPaperScan ||
      params?.Scan === foldedScan ||
      measuredMap(44, params?.Scan)) &&
    id === 44 &&
    params.Map === "Scan"
      ? 3
      : id === 65 &&
          (brush || measuredMap(65, params?.Scan)) &&
          params.Map === "Scan"
        ? 3
        : brush && id === 75 && params.Source === "Scan"
          ? 5
          : id === 44 &&
              params?.Map === "Scan" &&
              params.Scan === displacementPaper
            ? 2
            : id === 75 && params?.Source === "Scan" && knownMix(params.Scan)
              ? stockVersion(params)
              : revisions[id]?.standard;
  // A pinned revision different from the standard is supplied by the
  // wrapper. Inserting a default first changes its serialized key order
  // and invalidates existing capture manifests even after the override.
  if (
    Object.hasOwn(wrapper, "operatorVersion") &&
    wrapper.operatorVersion !== version
  )
    return {};
  return version ? { operatorVersion: version } : {};
}
// Pending licensed material replay. A new slot cannot inherit this hold.
const pendingMaterials = new Map([["sf093818192a0", "m83c8d0230212"]]);
// Check factory metadata before instantiation, not during project load.
// Archived describes the source panel, and is NOT an algorithm selector.
export function checkFactoryRevision({
  id,
  slot,
  wrapper = {},
  material,
  revisionPolicy,
}) {
  const marker = wrapper.operatorVersion;
  if (wrapper.legacy9 || wrapper.legacy10) {
    if (
      revisionPolicy === "retain-material" &&
      id === 75 &&
      material &&
      pendingMaterials.get(slot) === material &&
      wrapper.legacy9 &&
      wrapper.legacy10 &&
      marker === undefined
    )
      return;
  } else if (revisionPolicy === undefined && marker === undefined) return;
  throw Error("Unreviewed factory revision " + slot);
}
export function operatorFlags({
  id,
  archived,
  params,
  operatorVersion,
  legacy9,
  legacy10,
}) {
  // Older saved graphs may carry BOTH a wrapper and a newer marker.
  // Preserve historical precedence even for such mixed nodes.
  if (legacy9 || legacy10) return { legacy9, legacy10: true, legacy11: true };
  if (id === 20 && !archived) return null;
  if (archived && [0, 1, 3, 4, 5, 8, 9, 10, 12, 14, 15, 25, 35, 40, 52, 66, 58, 60, 71, 72].includes(id)) return null;
  const policy = revisions[id];
  if (!operatorVersion) return policy?.preMarker ? { legacy11: true } : null;
  if (id === 24 && operatorVersion === 4)
    return {
      nonnegativeScreen: true,
      // CAP132 UnresolvedTone is a serialized fallback, never an opt-in.
      ...(params.ToneIndex === 7 && { compressBloom: true }),
      linearBloom:
        params.UnresolvedTone !== 7 &&
        params.Tonemapper === "Clip" &&
        params.Composite !== "Lighten",
    };
  // Explicit opt-in for scanned maps only. Never infer a revision from a
  // file's name or from a procedural material with a similar name.
  if (id === 44 && operatorVersion === 3 && params.Map === "Scan")
    return { scanXY: true, filteredScan: true, mapBlur: params.MapBlur ?? 0 };
  if (
    id === 49 &&
    archived &&
    [2, 3].includes(operatorVersion) &&
    params.Sampling === "Bilinear"
  )
    return operatorVersion === 3
      ? { filteredArchive: true, orientedArchive: true }
      : { filteredArchive: true };
  if (id === 65 && [3, 4, 5, 6].includes(operatorVersion) && params.Map === "Scan")
    return {
      discScan: true,
      channelHighlights: true,
      ...(operatorVersion >= 4 && { heightTravel: true }),
      ...(operatorVersion >= 5 && { quadWrap: true }),
      ...(operatorVersion === 6 && { spiralDisc: true }),
      textureInfluence: params.TextureInfluence ?? 1,
    };
  if (id === 65 && operatorVersion === 2 && params.Map === "Scan")
    return { discScan: true, textureInfluence: params.TextureInfluence ?? 1 };
  if (id === 75 && operatorVersion === 9 && params.Source === "Scan")
    return {
      stockScan: true,
      exactRotation: true,
      mipUnorm: true,
      keyBeforeCurve: true,
      textureCurve: true,
    };
  if (id === 75 && operatorVersion === 8 && params.Source === "Scan")
    return {
      stockScan: true,
      exactRotation: true,
      mipUnorm: true,
      independentGates: true,
      textureCurve: params.MixCurve.some(([x, y]) => x !== y),
    };
  if (id === 75 && [6, 7].includes(operatorVersion) && params.Source === "Scan")
    return {
      stockScan: true,
      exactRotation: true,
      mipUnorm: true,
      stretchUV: true,
      ...(operatorVersion === 7 && { textureCurve: true }),
    };
  if (id === 75 && operatorVersion === 5 && params.Source === "Scan")
    return {
      stockScan: true,
      exactRotation: true,
      mipUnorm: true,
      textureCurve: true,
    };
  if (
    id === 75 &&
    operatorVersion === stockRevision &&
    params.Source === "Scan"
  )
    return { stockScan: true, exactRotation: true, mipUnorm: true };
  if (id === 75 && operatorVersion === 3 && params.Source === "Scan")
    return { stockScan: true, exactRotation: true };
  const feature = policy?.feature?.(operatorVersion, params);
  if (feature === "linearStrength" && operatorVersion === 5 && params.PreserveLightness)
    return { linearStrength: true, polarGrade: true, orderedZones: true };
  if (id === 1 && operatorVersion === 3)
    return { cyclicHue: true };
  // Keep the verified v3 Strength path for unmeasured wheel semantics.
  if (feature === "linearStrength" && operatorVersion === 4 &&
      params.PreserveLightness && params.BlackShadow <= params.ShadowLight &&
      params.ShadowLight <= params.LightHighlight &&
      params.LightHighlight <= params.HighlightSpecular)
    return { linearStrength: true, polarGrade: true, saturateGrade: true };
  if (feature === "tileSpace" && operatorVersion === 3) return {tileSpace:true,tileSignal:true};
  if (id === 60 && [4, 5].includes(operatorVersion) && params.K &&
      !params.C && !params.M && !params.Y &&
      ["Line", "Round"].includes(params.Shape))
    return { areaScreen: true, screenedKey: true, ...(operatorVersion === 5 && { projectedRank: true }) };
  if (feature === "keyScreen") return { areaScreen: true, keyScreen: true };
  if (feature === "spotTransfer" && operatorVersion === 4)
    return { spotTransfer: true, stockGrain: true, registeredGrain: true };
  if (feature === "spotTransfer" && operatorVersion === 3)
    return { spotTransfer: true, stockGrain: true };
  if (feature === "dither4" && operatorVersion >= 5) {
    // CAP181: the crossing test only isolates the P21 weighted metric.
    const bounded = operatorVersion >= 6 && !archived &&
      params.Pattern === "Clustered print" && params.Distance === "Perceptual";
    const adaptive = operatorVersion >= 7 && !archived && params.Palette === "Adaptive";
    return {
      dither4: true, dither5: true,
      ...(adaptive && { adaptiveCounts: true }),
      ...(adaptive && operatorVersion === 8 && { centeredTies: true }),
      ...(bounded && { boundedDither: true }),
    };
  }
  return feature ? { [feature]: true } : null;
}
// The scanned XY revision uses dimensionless travel. Old nodes keep px.
export const scanTravel = {
  type: "number",
  min: 0,
  max: 10,
  step: 0.01,
  unit: "",
  value: 1,
};
const scanDefaults = { Amount: scanTravel.value, Angle: 0 };
const historicalDefaults = {
  52: priorCameraDefaults,
  35: priorGridDefaults,
  66: priorLensDefaults,
  4: priorHueDefaults,
  13: priorThresholdDefaults,
  14: priorMonoDefaults,
  5: priorBalanceDefaults,
  9: priorTemperatureDefaults,
  12: priorThermalDefaults,
  15: priorDuotoneDefaults,
  25: priorVignetteDefaults,
};
export function resetOperator(node) {
  // An explicit reset on a reviewed archive keeps its stock identity.
  // Never infer a stock from a name or a slot in an unmarked saved graph.
  const prior = node.operatorVersion;
  const xy = node.id === 44 && operatorFlags(node)?.scanXY && node.params.Scan;
  const disc =
    node.id === 65 && operatorFlags(node)?.discScan && node.params.Scan;
  const scan =
    node.id === 75 &&
    [3, stockRevision, 5, 6, 7, 8, 9].includes(prior) &&
    node.params.Source === "Scan" &&
    node.params.Scan;
  const portra = node.id === 20 && node.archived && node.operatorVersion === 2;
  delete node.legacy9;
  delete node.legacy10;
  delete node.operatorVersion;
  node.params =
    node.archived && historicalDefaults[node.id]
      ? { ...historicalDefaults[node.id] }
      : defaults(node.id);
  if (node.id === 58 && node.archived) node.params.InkD = "#202020";
  if (node.id === 72 && node.archived) node.params.Radius = 2;
  if (node.id === 49 && node.archived && [2, 3].includes(prior))
    Object.assign(node.params, {
      Sampling: "Bilinear", Rotation: 0, Scale: 2 ** .39, Axes: 5, Background: "#000000",
    });
  if (portra)
    Object.assign(node.params, { GrainStock: portra800, RelativeScale: false });
  Object.assign(node, operatorRevision(node.id, node));
  if (disc) {
    node.operatorVersion = prior;
    if ([4, 5, 6].includes(prior)) node.params.RadiusBasis = "Height";
    Object.assign(node.params, { Map: "Scan", Scan: disc, Radius: 0 });
  }
  if (xy) {
    node.operatorVersion = prior;
    Object.assign(node.params, scanDefaults, { Map: "Scan", Scan: xy });
  }
  if (scan) {
    node.operatorVersion = prior;
    Object.assign(node.params, { Source: "Scan", Scan: scan });
  }
  return node;
}
export const layer = (id, params = {}, wrapper = {}) => ({
  ...common(specs[id].name),
  ...operatorRevision(id, wrapper, params),
  id,
  params: {
    ...(id === 35 && wrapper.operatorVersion === 2 ? tileV2Defaults : [4, 13].includes(id) && wrapper.operatorVersion === 2
      ? historicalDefaults[id]
      : historicalDefaults[id] &&
    (wrapper.archived ||
      wrapper.legacy9 ||
      wrapper.legacy10 ||
      (Object.hasOwn(wrapper, "operatorVersion") && !wrapper.operatorVersion))
      ? historicalDefaults[id]
      : id === 76 &&
          (wrapper.legacy9 ||
            wrapper.legacy10 ||
            (Object.hasOwn(wrapper, "operatorVersion") &&
              wrapper.operatorVersion !== 4))
        ? priorNoiseDefaults
        : defaults(id)),
    ...(id === 58 && (wrapper.archived || wrapper.legacy9 || wrapper.legacy10 ||
      (Object.hasOwn(wrapper, "operatorVersion") && wrapper.operatorVersion !== 4))
      ? { InkD: "#202020" }
      : {}),
    ...(id === 72 && !operatorRevision(id, wrapper).operatorVersion
      ? { Radius: 2 }
      : {}),
    ...(id === 44 &&
    (operatorRevision(id, wrapper, params).operatorVersion === 2 ||
      ((wrapper.operatorVersion === 3 ||
        operatorRevision(id, wrapper, params).operatorVersion === 3) &&
        params.Map === "Scan"))
      ? scanDefaults
      : {}),
    ...params,
  },
  ...wrapper,
});
export const group = (name, layers) => ({ ...common(name), layers });
export const mask = (type = "Shape", props = {}) => ({
  type,
  enabled: true,
  shape: "Ellipse",
  ramp: "Linear",
  curve: "Linear",
  channel: "Luminance",
  geometry: "Normalized",
  lightLow: 0,
  lightHigh: 1,
  lightSoft: 0,
  satLow: 0,
  satHigh: 1,
  satSoft: 0,
  hueLow: 0,
  hueHigh: 1,
  hueSoft: 0,
  operation: "Add",
  invert: false,
  opacity: 1,
  x: 0.5,
  y: 0.5,
  size: 0.35,
  aspect: 1,
  feather: 0.1,
  angle: 0,
  low: type === "Range" ? 0.5 : 0.25,
  high: type === "Range" ? 1 : 0.75,
  color: "#ff5533",
  ...props,
});
export const full = [0, 0, 1, 1];
export const graph = (layers = [], crop = full) => ({
  version: 11,
  renderer: "raster-11",
  layers,
  crop: [...crop],
});
export const pack = (g, source) =>
  source
    ? { kind: "project", ...g, source }
    : {
        kind: "preset",
        version: g.version,
        renderer: g.renderer,
        layers: g.layers,
      };
const num = (v, l = 0, h = 1) => Number.isFinite(v) && v >= l && v <= h;
const check = (ok, key) => {
  if (!ok) throw Error("Invalid or unsupported " + key);
};
export function valid(c, v) {
  switch (c.type) {
    case "number":
      return num(v, c.min, c.max) && (c.step !== 1 || Number.isInteger(v));
    case "boolean":
      return typeof v === "boolean";
    case "select":
      return c.options.includes(v);
    case "color":
      return typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v);
    case "text":
      return typeof v === "string" && v.length <= 500;
    case "scan":
      return typeof v === "string" && v.length <= 512;
    case "swatches":
      return (
        Array.isArray(v) &&
        v.length <= 18 &&
        v.every((q) => valid({ type: "color" }, q))
      );
    case "patterns":
      return (
        Array.isArray(v) &&
        v.length > 0 &&
        v.length <= 38 &&
        new Set(v).size === v.length &&
        v.every((x) => Number.isInteger(x) && num(x, 0, 37))
      );
    case "stops":
      return (
        Array.isArray(v) &&
        v.length <= 64 &&
        v.length !== 1 &&
        v.every(
          (s, i) =>
            num(s.at) &&
            valid({ type: "color" }, s.color) &&
            (!i || s.at > v[i - 1].at) &&
            ["Smooth", "Linear", "Constant"].includes(s.mode) &&
            num(s.mid, 0.01, 0.99),
        )
      );
    case "curve":
      return (
        Array.isArray(v) &&
        v.length >= 2 &&
        v.length <= 32 &&
        v.every(
          (q, j) =>
            Array.isArray(q) &&
            q.length === 2 &&
            q.every((x) => num(x, 0, 100)) &&
            (!j || q[0] > v[j - 1][0]),
        )
      );
  }
}
export function validate(g) {
  check(g.version === 11 && g.renderer === "raster-11", "graph version");
  let [x, y, w, h] = g.crop;
  check(
    g.crop.length === 4 &&
      g.crop.every((t) => num(t)) &&
      w > 0 &&
      h > 0 &&
      x + w <= 1.000001 &&
      y + h <= 1.000001,
    "crop",
  );
  let count = 0;
  function visit(layers, level) {
    check(level < 9 && Array.isArray(layers), "group");
    for (let l of layers) {
      check(
        ++count <= 250 &&
          typeof l.name === "string" &&
          l.name.length < 300 &&
          typeof l.enabled === "boolean" &&
          (l.operatorVersion === undefined ||
            revisions[l.id]?.readable.includes(l.operatorVersion)) &&
          (l.legacy10 === undefined || l.legacy10 === true) &&
          (l.legacy9 === undefined || l.legacy9 === true) &&
          (l.archived === undefined || typeof l.archived === "boolean") &&
          num(l.opacity) &&
          modes.includes(l.blend),
        "layer",
      );
      check(
        Object.keys(l).every((k) =>
          [
            "uid",
            "legacy9",
            "legacy10",
            "look",
            "originPresetId",
            "slot",
            "material",
            "originRevision",
            "archived",
            "name",
            "enabled",
            "opacity",
            "blend",
            "masks",
            ...(l.layers ? ["layers"] : ["id", "params", "operatorVersion"]),
          ].includes(k),
        ),
        "layer field or external asset in " + l.name,
      );
      check(Array.isArray(l.masks) && l.masks.length <= 32, "mask list");
      for (let m of l.masks)
        check(
          Object.keys(m).every(
            (k) =>
              k === "uid" ||
              (k === "maskVersion" && m.maskVersion === 2) ||
              Object.hasOwn(mask(), k),
          ) &&
            ["Shape", "Range", "Gradient", "Color"].includes(m.type) &&
            ["Add", "Subtract", "Intersect"].includes(m.operation) &&
            typeof m.enabled === "boolean" &&
            [
              "Ellipse",
              "Rectangle",
              "Triangle",
              "Diamond",
              "Hexagon",
              "Octagon",
            ].includes(m.shape) &&
            ["Linear", "Smooth"].includes(m.curve ?? "Linear") &&
            ["Linear", "Reflected"].includes(m.ramp) &&
            ["Combined", "Luminance", "Saturation", "Hue"].includes(
              m.channel,
            ) &&
            ["Normalized", "Circle"].includes(m.geometry ?? "Normalized") &&
            ["light", "sat", "hue"].every((k) =>
              ["Low", "High", "Soft"].every((f) => num(m[k + f] ?? 0)),
            ) &&
            typeof m.invert === "boolean" &&
            [m.x, m.y, m.opacity, m.feather, m.low, m.high].every((t) =>
              num(t),
            ) &&
            num(m.aspect, 0.1, 5) &&
            num(m.angle, -180, 180) &&
            num(m.size, 0, 2) &&
            valid({ type: "color" }, m.color),
          "mask",
        );
      if (l.layers) {
        visit(l.layers, level + 1);
        continue;
      }
      check(Number.isInteger(l.id) && specs[l.id], "effect " + l.id);
      let c = l.id === 66 && !operatorFlags(l)?.irisBlur ? priorLensControls
        : l.id === 35 && !operatorFlags(l)?.tileSpace ? priorGridControls
        : l.id === 35 && l.operatorVersion === 2 ? tileV2Controls
        : l.id === 12 && !l.operatorVersion
        ? priorThermalControls
        : l.id === 13 && l.operatorVersion !== 3 ? priorThresholdControls : specs[l.id].controls;
      if (l.id === 35)
        check(
          typeof l.params.Offsets === "string" &&
            l.params.Offsets.trim()
              .split(/ +/)
              .every(
                (q) =>
                  q.split(",").length === 2 &&
                  q.split(",").every((v) => v !== "" && num(Number(v), -5, 5)),
              ),
          "tile offsets",
        );
      const archivePlane = l.id === 49 && operatorFlags(l)?.orientedArchive;
      if (l.id === 49 && l.operatorVersion === 3) check(archivePlane, "unverified transform revision");
      for (let [k, v] of Object.entries(c))
        check(
          valid(
            archivePlane && k === "Scale"
              ? { ...v, max: 8 }
              : archivePlane && /^(Center|Input)[XY]$/.test(k)
                ? { ...v, min: -.5, max: 1.5 }
              : l.id === 44 && k === "Amount" && [2, 3].includes(l.operatorVersion)
              ? operatorFlags(l)?.scanXY
                ? scanTravel
                : { ...v, step: 0.01 }
              : l.id === 7 && k === "Gamma" && !l.operatorVersion
                ? { ...v, min: 0.1, max: 3 }
                : l.id === 20 && k === "GrainStock"
                  ? grainControl(l, v)
                  : l.legacy10 && l.id === 28 && k === "Wobble"
                    ? { ...v, max: 100 }
                    : v,
            l.params[k],
          ),
          l.name + " / " + k,
        );
      const independentWidths =
        l.id === 75 &&
        ([stockRevision, 6, 7, 8].includes(l.operatorVersion) ||
          (l.operatorVersion === 5 &&
            (l.params.SourceHighSoftness != null ||
              l.params.MixCurve.some(([x, y]) => x !== y))));
      for (let k of Object.keys(l.params))
        check(
          Object.hasOwn(c, k) ||
            (l.id === 0 && l.operatorVersion === 5 && k === "Wheels" &&
              l.params.Wheels && typeof l.params.Wheels === "object" &&
              !Array.isArray(l.params.Wheels) &&
              Object.entries(l.params.Wheels).every(([name, pair]) =>
                Object.hasOwn(c, name) && c[name].type === "color" &&
                Array.isArray(pair) && pair.length === 2 &&
                num(pair[0], 0, 360) && num(pair[1]))) ||
            (l.id === 75 &&
              [stockRevision, 5, 6, 7, 8].includes(l.operatorVersion) &&
              k === "UnderShoulder" &&
              num(l.params[k])) ||
            (independentWidths &&
              [
                "SourceLowSoftness",
                "SourceHighSoftness",
                "TextureLowSoftness",
                "TextureHighSoftness",
              ].includes(k) &&
              num(l.params[k], 0, 0.5)) ||
            (l.id === 24 &&
              l.operatorVersion === 4 &&
              (k === "UnresolvedTone" || k === "ToneIndex") &&
              !(l.params.UnresolvedTone && l.params.ToneIndex) &&
              l.params[k] === 7) ||
            (l.id === 44 &&
              l.operatorVersion === 3 &&
              k === "MapAxis" &&
              ["X", "Y"].includes(l.params[k])) ||
            (l.id === 44 &&
              l.operatorVersion === 3 &&
              k === "MapBlur" &&
              num(l.params[k], 0, 50)) ||
            (l.id === 49 &&
              l.archived &&
              [2, 3].includes(l.operatorVersion) &&
              k === "Sampling" &&
              l.params[k] === "Bilinear") ||
            (l.id === 65 &&
              [4, 5, 6].includes(l.operatorVersion) &&
              k === "RadiusBasis" &&
              l.params[k] === "Height") ||
            (l.id === 65 &&
              [2, 3, 4, 5, 6].includes(l.operatorVersion) &&
              k === "TextureInfluence" &&
              num(l.params[k])),
          "control " + k,
        );
    }
  }
  visit(g.layers, 0);
  return g;
}
export function unpack(data) {
  check(["project", "preset"].includes(data.kind), "file");
  let { version, renderer, layers, kind } = structuredClone(data);
  if (
    [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].includes(version) &&
    renderer === "raster-" + version
  ) {
    function migrate(list, level = 0) {
      check(level < 9 && Array.isArray(list), "legacy group");
      for (let l of list) {
        if ([8, 20, 23, 24, 28, 30, 40, 42, 58, 61, 75].includes(l.id))
          l.legacy10 = true;
        if (
          version < 10 &&
          ([0, 20, 28, 30, 40, 49, 58, 61, 68, 75].includes(l.id) ||
            (l.id === 2 && l.params?.ApplyMode !== "Normal") ||
            ["Color", "Hue", "Luminosity", "Saturation"].includes(l.blend))
        )
          l.legacy9 = true;
        if (l.layers) migrate(l.layers, level + 1);
        else {
          check(
            Number.isInteger(l.id) && specs[l.id] && l.params,
            "legacy module",
          );
          if (
            version < 3 &&
            l.id === 10 &&
            Number.isFinite(l.params.Contrast)
          ) {
            l.params.Contrast = l.params.Contrast - 1;
          }
          for (let [k, v] of Object.entries(specs[l.id].controls))
            if (v.since > version && !Object.hasOwn(l.params, k) &&
                (l.id !== 35 || Object.hasOwn(priorGridControls, k)) &&
                (l.id !== 66 || Object.hasOwn(priorLensControls, k)) &&
                (l.id !== 12 || Object.hasOwn(priorThermalControls, k)) &&
                (l.id !== 13 || Object.hasOwn(priorThresholdControls, k)))
              l.params[k] = structuredClone(
                {
                  0: { Model: "Classic" },
                  6: { OffsetR: 0, OffsetG: 0, OffsetB: 0 },
                  2: { Interpolation: "Legacy" },
                  30: { Distance: "Indexed" },
                  11: { Interpolation: "sRGB" },
                  20: { RelativeScale: false },
                  52: priorCameraDefaults,
                  35: priorGridDefaults,
                  66: priorLensDefaults,
                  43: { SizeMode: "Luminance", KeySpace: "RGB" },
                  58: { NormalizedRegistration: false, InkD: "#202020" },
                  68: { Box: true },
                  71: { Ringing: 0 },
                  3: { Gamma: 1 },
                  4: { PreserveLightness: false },
                  5: priorBalanceDefaults,
                  9: priorTemperatureDefaults,
                  10: { Gamma: 1, OutputMapping: 0 },
                  12: priorThermalDefaults,
                  70: { Samples: 17, Box: true },
                  25: priorVignetteDefaults,
                  76: priorNoiseDefaults,
                }[l.id]?.[k] ?? v.value,
              );
        }
        if (version < 8 && l.id === 30) {
          if (l.params.Distance === "Luma") l.params.Distance = "Indexed";
          if (l.params.Palette === "Adaptive") l.params.Palette = "Adaptive v7";
        }
        l.masks = l.masks.map((a) => mask(a.type, a));
      }
    }
    migrate(layers);
    version = 11;
    renderer = "raster-11";
  }
  const source = data.source ?? { name: "Original image (unnamed)" };
  let g = validate({
    version,
    renderer,
    layers,
    crop: kind === "preset" ? full : data.crop,
  });
  if (kind === "project")
    check(
      typeof source?.name === "string" && source.name.length <= 512,
      "source record",
    );
  return { kind, g, source };
}
export function timeline(initial) {
  let past = [],
    future = [],
    now = initial;
  return {
    get value() {
      return now;
    },
    get back() {
      return past.length > 0;
    },
    get forward() {
      return future.length > 0;
    },
    commit(next) {
      past.push(now);
      if (past.length > 50) past.shift();
      future = [];
      now = next;
    },
    undo() {
      if (past.length) {
        future.push(now);
        now = past.pop();
      }
    },
    redo() {
      if (future.length) {
        past.push(now);
        now = future.pop();
      }
    },
  };
}
