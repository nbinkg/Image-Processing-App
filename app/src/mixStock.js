// Identity and revision are independent of the host and asset availability.
const paper =
    "519c6051b7a440b1513af5433c2c4ae7dc74647e4d22d6704d1860e63f7cbf8a",
  dust = "8b6557e2c4897ff90a744125f91c6e9e6afd9fa2e5de9996907fc9748790c845",
  lines = "45d1343de7d0945063a1e56336fd4b96d5a181968b3132ebb06d063b2c75f91c";
const brush =
  "2e4197884d001d847afd32346a4fe219ba6ed9efb5668c3e1b14ad4a16ca237b";
const crumpled =
  "9eb7d4f16b39938c2545dc892960419ba57463359615889e965b8f8c64929e7d";
const prefix = "stock:sha256:";
export const crumpledScan = prefix + crumpled;
export const brushScan = prefix + brush;
export const displacementPaper = prefix + paper;
export const isStock = (key) =>
  typeof key === "string" && key.startsWith("stock:");
export const mixFiles = Object.freeze({
  [paper]: Object.freeze({ width: 2048, height: 2048 }),
  [dust]: Object.freeze({ width: 1920, height: 1254 }),
  [lines]: Object.freeze({ width: 1920, height: 1304 }),
  [crumpled]: Object.freeze({ width: 4240, height: 2832 }),
  [brush]: Object.freeze({ width: 1254, height: 1254, ext: "png" }),
});
export const mixFile = (sha) => sha + "." + (mixFiles[sha].ext ?? "jpg");
export const mixMime = (sha) =>
  mixFiles[sha].ext === "png" ? "image/png" : "image/jpeg";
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
  sd21234c4be32: Object.freeze({ sha: crumpled }),
});
export const stockRevision = 4;
export const knownMix = (key) =>
  typeof key === "string" &&
  key.startsWith(prefix) &&
  Object.hasOwn(mixFiles, key.slice(prefix.length));
export function factoryScan(node) {
  const entry = mixSlots[node.slot];
  if (
    !entry ||
    node.id !== 75 ||
    node.legacy10 ||
    node.legacy9 ||
    node.archived
  )
    return node;
  const { sha, ...gate } = entry;
  const copy = {
    ...node,
    operatorVersion: stockRevision,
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
  if (!knownMix(key)) throw Error("Unknown stock texture · " + key);
  const asset = embedded ?? files?.[sha];
  if (!asset) throw Error("Missing stock texture · " + key);
  if (!asset.data?.startsWith("data:" + mixMime(sha) + ";base64,"))
    throw Error("Invalid stock texture · " + key);
  const encoded = asset.data.split(",")[1];
  const raw = Uint8Array.fromBase64
    ? Uint8Array.fromBase64(encoded)
    : Uint8Array.from(atob(encoded), (x) => x.charCodeAt(0));
  const actual = Array.from(
    new Uint8Array(await crypto.subtle.digest("SHA-256", raw)),
    (v) => v.toString(16).padStart(2, "0"),
  ).join("");
  if (actual !== sha) throw Error("Stock texture SHA mismatch · " + key);
  return asset;
}

// Synchronous CPU callers can preload decoded stock once. In the app the
// browser worker continues to own decoding, lifetime and prefix invalidation.
const prepared = new Map();
export async function prepareMix(decode) {
  for (const [sha, { width, height }] of Object.entries(mixFiles)) {
    const key = prefix + sha;
    if (prepared.has(key)) continue;
    const img = await decode(sha);
    if (img.fileSHA !== sha || img.width !== width || img.height !== height)
      throw Error("Invalid stock texture · " + key);
    prepared.set(key, img);
  }
}
export function withMixStock(g, assets) {
  if (!prepared.size) return assets;
  let out = assets;
  for (const key of scanKeys(g)) {
    if (!prepared.has(key) || Object.hasOwn(assets, key)) continue;
    if (out === assets) out = { ...assets };
    out[key] = prepared.get(key);
  }
  return out;
}
