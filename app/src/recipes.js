import contract from "./recipe-settings.json" with { type: "json" };
import { layer, group, graph, validate } from "./graph.js";
import { names, specs, defaults } from "./spec.js";
export const factoryVersion = 10;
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
    if (s.paletteId && !candidate?.params?.Swatches)
      params.Swatches = structuredClone(book.palettes[s.paletteId]);
    if (
      s.palette &&
      s.palette !== "Adaptive" &&
      params.Swatches?.length !== params.Colors
    )
      throw Error("Incomplete palette " + slot);
    if (material && book.materials[material]?.version !== 2)
      throw Error("Missing material " + material);
    const node = layer(id, params, {
      ...structuredClone(wrapper),
      ...(instance ? { slot } : {}),
      ...(material ? { material } : {}),
    });
    if (candidate) delete node.legacy9;
    const fields = Object.fromEntries(
      Object.entries(node.params).map(([k, value]) => [
        k,
        {
          semantic: operator + "/" + k,
          value,
          source:
            candidate?.origin?.[k] ??
            origin[k] ??
            (Object.hasOwn(params, k) ? "APPROXIMATION" : "INHERITED_DEFAULT"),
        },
      ]),
    );
    trace.push({
      slot,
      operator,
      instance,
      frame,
      saved: "UNKNOWN",
      revision: s.wrapper?.archived ? "archived" : "current",
      observed: s.observed,
      fields,
      material,
      palette: s.palette,
    });
    for (let warning of s.warnings ?? []) warnings.push({ slot, warning });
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
    if (action === "reset") node.params = resetDefaults(id);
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
