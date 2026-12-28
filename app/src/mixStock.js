// Identity and revision are independent of the host and asset availability.
const paper =
    "519c6051b7a440b1513af5433c2c4ae7dc74647e4d22d6704d1860e63f7cbf8a",
  dust = "8b6557e2c4897ff90a744125f91c6e9e6afd9fa2e5de9996907fc9748790c845",
  lines = "45d1343de7d0945063a1e56336fd4b96d5a181968b3132ebb06d063b2c75f91c";
const flecks =
  "1775f6e2f8a8797b882c5ec35245de2cb2f878b478ebc0702d9c4ec7114ea175";
const brush =
  "2e4197884d001d847afd32346a4fe219ba6ed9efb5668c3e1b14ad4a16ca237b";
const crumpled =
  "9eb7d4f16b39938c2545dc892960419ba57463359615889e965b8f8c64929e7d";
const scratches =
  "d0328a92cba2820c79ec091e91068a8123f28020e4b3b477984dc9e1432fa4e0";
const fibres =
  "23a2c73bdf10b1d0b0cac948d925bbc5f85577f3724d1b15caf1d63bcde99562";
const creases =
    "af41349de4b49a36d0eb35dc45e65ba52c647e90ace155f769a11caa9f1025d5",
  grain = "70b4ef779ecd26794e00b8c6efc2df2b136749cb8f73034cec5ae9fbf309f976";
const prefix = "stock:sha256:";
export const crumpledScan = prefix + crumpled;
export const fibreScan = prefix + fibres;
export const brushScan = prefix + brush;
export const displacementPaper = prefix + paper;
export const scanHashes = Object.freeze({ paper, crumpled, flecks });
export const isStock = (key) =>
  typeof key === "string" && key.startsWith("stock:");
export const mixFiles = Object.freeze({
  [paper]: Object.freeze({ width: 2048, height: 2048 }),
  [flecks]: Object.freeze({ width: 1920, height: 1282 }),
  [dust]: Object.freeze({ width: 1920, height: 1254 }),
  [lines]: Object.freeze({ width: 1920, height: 1304 }),
  [creases]: Object.freeze({ width: 4240, height: 3083 }),
  [grain]: Object.freeze({ width: 4240, height: 2770 }),
  [crumpled]: Object.freeze({ width: 4240, height: 2832 }),
  [scratches]: Object.freeze({ width: 1920, height: 1420 }),
  [fibres]: Object.freeze({ width: 4240, height: 3480 }),
  [brush]: Object.freeze({ width: 1254, height: 1254, ext: "png" }),
});
export const mixFile = (sha) => sha + "." + (mixFiles[sha].ext ?? "jpg");
export const mixMime = (sha) =>
  mixFiles[sha].ext === "png" ? "image/png" : "image/jpeg";
// Bind observed instances, never a material family or a filename.
// Low is the image gate, not the texture gate. Shoulder is an approximation
// of the softened lower handle, tested separately on the RGB wedge.
const stretchOverlay = Object.freeze({
  sha: lines,
  Low: 0.5446,
  UnderHigh: 0.0982,
  Shoulder: 0.5,
});
export const pairedScans = Object.freeze({
  s3a9ff7c68b9e: stretchOverlay,
  s189308326316: stretchOverlay,
  s2501b1f700aa: Object.freeze({ sha: creases }),
  s7c7e6b51c85d: Object.freeze({ sha: creases }),
  s6d2b20465e78: Object.freeze({ sha: grain }),
  s3bdfc5d0d269: Object.freeze({ sha: grain }),
});
export const mixSlots = Object.freeze({
  s6850e65466bc: Object.freeze({ sha: scratches }),
  s7f326426295c: Object.freeze({ sha: scratches }),
  s03bc3ff741c0: Object.freeze({ sha: scratches }),
  s8355f3b1b2fd: Object.freeze({ sha: fibres }),
  sda3843f191c6: Object.freeze({ sha: fibres }),
  s4f5c52f94d06: Object.freeze({ sha: dust }),
  s97b0f3ed0421: Object.freeze({ sha: dust }),
  s85490c7f2701: Object.freeze({ sha: flecks }),
  sf3ae420ea708: Object.freeze({ sha: flecks }),
  s073191f6c9ff: Object.freeze({ sha: flecks }),
  sc9ddd3d989c0: Object.freeze({ sha: lines }),
  s9a1bf33b0ea6: Object.freeze({ sha: lines }),
  s772d96f3fae6: Object.freeze({ sha: lines, Low: 0.8964 }),
  se429cbfc28c0: Object.freeze({ sha: lines }),
  s35143f7801d4: Object.freeze({ sha: paper }),
  sea0e8c1c3f46: Object.freeze({ sha: paper, Low: 0.3063, Shoulder: 0.5 }),
  s6f967e8e472f: Object.freeze({ sha: dust }),
  s809230a0457d: Object.freeze({ sha: dust }),
  ...pairedScans,
  sd21234c4be32: Object.freeze({ sha: crumpled }),
});
export const stockRevision = 4;
export function stockVersion(p) {
  // CAP165. The two soft high gates have different texture ramps.
  if (
    p.Scan === prefix + scratches &&
    p.BlendIf === "Luminance" &&
    p.High < 1 &&
    p.Shoulder > 0 &&
    ((p.Fit === "Fill" && p.InternalBlend === "Overlay" && p.UnderShoulder === 0) ||
      (p.Fit === "Tile" && p.InternalBlend === "Hard Light" && p.UnderShoulder > 0))
  )
    return 6;
  // The softened upper source gate continues beyond its midpoint.
  // Keep the texture's independently measured low ramp on this Tile path.
  if (
    p.Scan === fibreScan &&
    p.Fit === "Tile" &&
    p.InternalBlend === "Hard Light" &&
    p.BlendIf === "Luminance" &&
    p.High < 1 &&
    p.Shoulder > 0 &&
    p.UnderShoulder > 0
  )
    return 6;
  // CAP163. The source high handle is a soft midpoint, not a cutoff.
  // v6 retains the Tile sampler and separates the hard texture gate.
  if (
    p.Scan === prefix + dust &&
    p.Fit === "Tile" &&
    p.InternalBlend === "Screen" &&
    p.BlendIf === "Luminance" &&
    p.Low === 0 &&
    p.High < 1 &&
    p.Shoulder > 0 &&
    p.UnderLow === 0 &&
    p.UnderHigh === 1 &&
    p.UnderShoulder === 0
  )
    return 6;
  if (p.Fit !== "Stretch" || (p.Zoom ?? 1) === 1) return stockRevision;
  // A non-neutral RGB curve transforms the scan before Blend If. Keep
  // saved v6 (Mix curve on opacity) and identity-curve Stretch unchanged.
  return p.InternalBlend === "Screen" && p.MixCurve?.some(([x, y]) => x !== y)
    ? 7
    : 6;
}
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
    operatorVersion: stockVersion(node.params),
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
