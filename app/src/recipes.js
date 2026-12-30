import {
  displacementPaper,
  factoryScan,
  pairedScans,
  stockRevision,
} from "./mixStock.js";
import { ditherSettings } from "./dither.js";
import contract from "./recipe-settings.json" with { type: "json" };
import {
  layer,
  group,
  graph,
  validate,
  resetOperator,
  checkFactoryRevision,
} from "./graph.js";
import {
  names,
  specs,
  defaults,
  priorNoiseDefaults, priorGridDefaults,
  spotInks,
  portra800,
} from "./spec.js";
export const factoryVersion = 11;
export const resetDefaults = (id) => defaults(id);
export function resolveFactory(ref, book = contract, action = "add") {
  if (book.version !== factoryVersion)
    throw Error("Unsupported recipe version");
  const trace = [],
    warnings = [];
  function instantiate(s, key) {
    const {
      id,
      slot,
      operator,
      instance,
      frame,
      origin = {},
      wrapper = {},
      material,
    } = s;
    if (
      key !== slot ||
      specs[id]?.ref !== operator ||
      ["id", "params", "slot", "layers"].some((k) => Object.hasOwn(wrapper, k))
    )
      throw Error("Invalid slot or operator " + key);
    // Panel measurements with no paired export can be rendered in QA
    // without changing a published look. Never consulted by unpack().
    const candidate = action === "candidate" ? s.candidate : null;
    const params = structuredClone({ ...s.params, ...candidate?.params });
    // Signed native endpoints already encode direction. Earlier imports
    // retained a second Raster-only inversion from the provisional recipe.
    const orderedLevels =
      id === 7 &&
      !wrapper.archived &&
      !origin.Invert &&
      !Object.hasOwn(candidate?.params ?? {}, "Invert") &&
      ["Black", "White", "OutputBlack", "OutputWhite"].every(
        (k) => origin[k] === "LIVE_UI_APPROX",
      ) &&
      (params.Black > params.White || params.OutputBlack > params.OutputWhite);
    if (orderedLevels) params.Invert = false;
    // One measured archive stock only. Other films keep their saved transfer.
    const portra =
      id === 20 &&
      wrapper.archived &&
      s.observed?.stock === "Type / " + portra800;
    if (portra) {
      params.GrainStock = portra800;
      params.RelativeScale = false;
    }
    // Resolve only the recorded ink IDs of a fresh factory node. A saved
    // hex value (including a user edit) never passes through this mapping.
    if (id === 58 && !wrapper.archived && s.observed?.inkIds)
      for (const [i, index] of s.observed.inkIds.entries()) {
        const key = "Ink" + "ABCD"[i];
        if (
          Object.hasOwn(spotInks, index) &&
          !Object.hasOwn(candidate?.params ?? {}, key)
        )
          params[key] = spotInks[index];
      }
    if (s.paletteId && !candidate?.params?.Swatches)
      params.Swatches = structuredClone(book.palettes[s.paletteId]);
    if (
      s.palette &&
      s.palette !== "Adaptive" &&
      params.Swatches?.length !== params.Colors
    )
      throw Error("Incomplete palette " + slot);
    if (material) {
      const m = book.materials[material];
      if (m?.version !== 2) throw Error("Missing material " + material);
      if (
        !candidate &&
        (m.role !== (params.Source ?? params.Map) ||
          m.seed !== params.Seed ||
          m.scale !== params.Scale)
      )
        throw Error("Material identity mismatch " + slot);
    }
    checkFactoryRevision(s);
    const state = structuredClone(wrapper);
    if (candidate) {
      delete state.legacy9;
      delete state.legacy10;
    }
    const resolved =
      id === 30 && instance
        ? ditherSettings(params, s.observed)
        : id === 35 && instance && params.Layout !== "Tiles"
          ? { ...priorGridDefaults, ...params }
        : id === 76 && instance
          ? { ...priorNoiseDefaults, ...params }
          : params;
    // CAP130: verified instance and map endpoints. Keep the historical
    // procedural definition in the book for snapshots and older projects.
    const displacement =
      id === 44 && slot === "se085599ffd45" && instance === "9-ui4"
        ? {
            Map: "Scan",
            Scan: displacementPaper,
            Fit: "Fill",
            Zoom: 1,
            Amount: 0.36,
            Angle: 0,
            MapCurve: [
              [0, 44.64],
              [100, 58.04],
            ],
          }
        : null;
    const node = factoryScan(
      layer(id, displacement ? { ...resolved, ...displacement } : resolved, {
        ...state,
        ...(instance ? { slot } : {}),
        ...(material && !displacement ? { material } : {}),
      }),
    );
    const stock =
      node.id === 75 && [stockRevision, 6, 7, 8, 9].includes(node.operatorVersion);
    const fields = Object.fromEntries(
      Object.entries(node.params).map(([k, value]) => [
        k,
        {
          semantic: operator + "/" + k,
          value,
          source:
            (displacement && Object.hasOwn(displacement, k)
              ? "CAP130_SCAN_XY"
              : undefined) ??
            (stock &&
            (["Source", "Scan", "Low", "Shoulder"].includes(k) ||
              (k === "UnderHigh" && pairedScans[node.slot]?.UnderHigh != null))
              ? params.Source === "Scan"
                ? origin[k]
                : pairedScans[node.slot]
                  ? "CAP135_STOCK_SCAN"
                  : "CAP129_STOCK_SCAN"
              : undefined) ??
            (orderedLevels && k === "Invert"
              ? "CAP126_ORDERED_ENDPOINTS"
              : undefined) ??
            (portra && k === "GrainStock" ? "CAP125_TYPE_14" : undefined) ??
            (portra && k === "RelativeScale"
              ? "CAP125_FIXED_PITCH"
              : undefined) ??
            candidate?.origin?.[k] ??
            (id === 58 &&
            /^Ink[A-D]$/.test(k) &&
            Object.hasOwn(
              spotInks,
              s.observed?.inkIds?.["ABCD".indexOf(k.at(-1))],
            )
              ? [0,4,13,20,30].includes(s.observed.inkIds["ABCD".indexOf(k.at(-1))])
                ? "CAP120_DRY_SPOT" : "CAP182_DRY_PLATES"
              : undefined) ??
            origin[k] ??
            (Object.hasOwn(params, k) ? "APPROXIMATION" : "INHERITED_DEFAULT"),
        },
      ]),
    );
    if (id === 30 && s.observed && node.operatorVersion >= 4) {
      for (const k of ["Pattern", "Distance", "Scale"])
        fields[k].source = "CAP115_PANEL_MAPPING_APPROX";
    }
    trace.push({
      slot,
      operator,
      instance,
      frame,
      saved: "UNKNOWN",
      revisionPolicy: s.revisionPolicy ?? "standard",
      revision: s.wrapper?.archived ? "archived" : "current",
      observed: s.observed,
      fields,
      material: node.material,
      palette: s.palette,
    });
    if (stock || displacement) return node;
    for (let warning of s.warnings ?? [])
      warnings.push({
        slot,
        warning:
          id === 30 &&
          s.observed &&
          warning === "Pattern, distance, pixel step unverified"
            ? "CAP115 solo mapping. Preset state unverified"
            : warning,
      });
    return node;
  }
  const index = names[1].findIndex((r) => r[2] === ref);
  let node;
  if (index >= 0) {
    const { order, slots } = book.presets[ref];
    if (
      new Set(order).size !== order.length ||
      Object.keys(slots).length !== order.length
    )
      throw Error("Duplicate or missing slot in " + ref);
    node = group(
      names[1][index][0],
      order.map((k) => instantiate(slots[k], k)),
    );
  } else {
    const id = specs.findIndex((s) => s.ref === ref);
    if (id < 0) throw Error("Unknown module " + ref);
    node = instantiate({ slot: ref, operator: ref, id, params: {} }, ref);
    if (action === "reset") resetOperator(node);
  }
  return {
    node,
    graph: validate(graph([node])),
    trace,
    warnings,
    uiOrder: trace.map((t) => t.slot).reverse(),
  };
}
export const recipes = names[1].map(([name, category, ref], i) => ({
  number: i + 1,
  name,
  category,
  ref,
  node: resolveFactory(ref).node,
}));

// The native-reference set remains 143. The extra local original has its
// own graph and thumbnail, and does not share an editable object with Teal.
import bridgland from "./bridgland.json" with { type: "json" };
export const rasterOriginal = {
  name: "BridglandDamnman",
  ref: "raster:bridglanddamnman",
  number: 144,
  category: "Raster Original",
  node: bridgland,
};
export const catalog = [...recipes, rasterOriginal];
