// Identity only. No remote fetch and no image bytes in the distributable app.
// Opt-in local builds supply just the files validated against this list.
const paper =
    "519c6051b7a440b1513af5433c2c4ae7dc74647e4d22d6704d1860e63f7cbf8a",
  dust = "8b6557e2c4897ff90a744125f91c6e9e6afd9fa2e5de9996907fc9748790c845",
  lines = "45d1343de7d0945063a1e56336fd4b96d5a181968b3132ebb06d063b2c75f91c";
const prefix = "stock:sha256:";
export const isStock = (key) =>
  typeof key === "string" && key.startsWith("stock:");
export const mixFiles = Object.freeze({
  [paper]: Object.freeze({ width: 2048, height: 2048 }),
  [dust]: Object.freeze({ width: 1920, height: 1254 }),
  [lines]: Object.freeze({ width: 1920, height: 1304 }),
});
// Bind observed instances, never a material family or a filename.
// Low is the image gate, not the texture gate. Shoulder is an approximation
// of the softened lower handle, tested separately on the RGB wedge.
export const mixSlots = Object.freeze({
  s772d96f3fae6: Object.freeze({ sha: lines, Low: 0.8964 }),
  se429cbfc28c0: Object.freeze({ sha: lines }),
  s35143f7801d4: Object.freeze({ sha: paper }),
  sea0e8c1c3f46: Object.freeze({ sha: paper, Low: 0.3063, Shoulder: 0.5 }),
  s6f967e8e472f: Object.freeze({ sha: dust }),
  s809230a0457d: Object.freeze({ sha: dust }),
});
export function factoryScan(node, files) {
  const entry = mixSlots[node.slot];
  if (
    !entry ||
    node.id !== 75 ||
    node.legacy10 ||
    node.legacy9 ||
    node.archived ||
    !files ||
    !Object.hasOwn(files, entry.sha)
  )
    return node;
  const { sha, ...gate } = entry;
  const copy = {
    ...node,
    operatorVersion: 3,
    params: { ...node.params, Source: "Scan", Scan: prefix + sha, ...gate },
  };
  delete copy.material;
  return copy;
}
export function scanKeys(g, all = false) {
  const keys = new Set();
  function visit(list) {
    for (const l of list) {
      if (!all && (!l.enabled || l.opacity === 0)) continue;
      if (l.layers) visit(l.layers);
      else if (
        (all && l.params.Scan) ||
        l.params.Source === "Scan" ||
        l.params.Map === "Scan" ||
        l.params.Shape === "Sprite"
      )
        keys.add(l.params.Scan);
    }
  }
  visit(g.layers);
  return [...keys];
}
export async function resolveStock(key, embedded, files) {
  const sha = key.slice(prefix.length);
  if (!key.startsWith(prefix) || !Object.hasOwn(mixFiles, sha))
    throw Error("Unknown stock texture · " + key);
  const asset = embedded ?? files?.[sha];
  if (!asset) throw Error("Missing local stock texture · " + key);
  if (!/^data:image\/jpeg;base64,/.test(asset.data))
    throw Error("Invalid stock texture · " + key);
  const raw = Uint8Array.from(atob(asset.data.split(",")[1]), (x) =>
    x.charCodeAt(0),
  );
  const actual = Array.from(
    new Uint8Array(await crypto.subtle.digest("SHA-256", raw)),
    (v) => v.toString(16).padStart(2, "0"),
  ).join("");
  if (actual !== sha) throw Error("Stock texture SHA mismatch · " + key);
  return asset;
}
