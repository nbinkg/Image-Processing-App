import { createHash, randomUUID } from "node:crypto";
import fs from "node:fs";
export const hash = (b) => createHash("sha256").update(b).digest("hex");
import { lock } from "./lock.js";
export const rendererLock = hash(
  JSON.stringify({
    engine: lock.engine,
    recipes: lock.recipes,
    controls: lock.controls,
  }),
);
export const run = process.env.RASTER_RUN || randomUUID().slice(0, 12);
if (!/^[a-zA-Z0-9_-]{1,24}$/.test(run)) throw Error("Invalid RASTER_RUN");
export const root = "qa/v101/runs/" + run + "/",
  scratch = ".private/runs/" + run + "/";
export function report(file, value) {
  fs.mkdirSync(root, { recursive: true });
  fs.writeFileSync(root + file, JSON.stringify(value, null, 2) + "\n");
}
export function identity(
  id,
  input,
  graph,
  width,
  height,
  { frame = "UNKNOWN", repeat = 1, seed, assets, runId = run } = {},
) {
  let seeds = [];
  const visit = (l) =>
    l.layers
      ? l.layers.forEach(visit)
      : l.params?.Seed != null && seeds.push(l.params.Seed);
  visit(graph);
  const fields = {
    id,
    input,
    assetDigest: assetDigest(assets),
    graph: hash(JSON.stringify(graph)),
    rendererLock,
    crop: graph.crop || [0, 0, 1, 1],
    size: width + "x" + height,
    run: runId,
    seed: seed ?? (seeds.length ? seeds.join(",") : "NA"),
    frame,
    repeat,
  };
  const key = Object.values(fields).join("|");
  const file =
    Object.values(fields)
      .map((x) =>
        String(x)
          .replace(/[^a-z0-9.-]/gi, "_")
          .slice(0, 36),
      )
      .map((x, i) => (i === 1 || i === 2 ? Object.values(fields)[i] : x))
      .join("/") +
    "-" +
    hash(key).slice(0, 16);
  return { ...fields, key, file };
}
export function artifact(meta, kind, bytes) {
  const path = scratch + meta.file + "-" + kind + ".png";
  if (bytes) {
    fs.mkdirSync(path.slice(0, path.lastIndexOf("/")), { recursive: true });
    fs.writeFileSync(path, bytes, { flag: "wx" });
  }
  return path;
}
export function assetDigest(assets = {}) {
  return hash(
    JSON.stringify(
      Object.keys(assets)
        .sort()
        .map((id) => {
          const sha256 = assets[id].sha256;
          if (!/^[0-9a-f]{64}$/.test(sha256))
            throw Error("Missing asset SHA " + id);
          return { id, sha256 };
        }),
    ),
  );
}
