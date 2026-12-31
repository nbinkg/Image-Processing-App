import { pilot } from "./pilot.js";
let requested, executor;
import { PrefixCache } from "./accelerate.js";
import { draftGPU } from "./gpu.js";
const fullCache = new PrefixCache(),
  draftCache = new PrefixCache(32 * 1024 * 1024),
  gpu = draftGPU();
import { Zip, ZipPassThrough } from "fflate";
// One writer per batch worker. Process entries in arrival order even if stream reads yield.
let queue = Promise.resolve(),
  archiveWriter,
  bytes = 0,
  parts = [];
const start = () =>
  new Zip((err, chunk, final) => {
    if (err) throw err;
    parts.push(chunk);
    if (final) {
      self.postMessage({ blob: new Blob(parts, { type: "application/zip" }) });
      parts = [];
    } else if (parts.length >= 64) parts = [new Blob(parts)];
  });
async function bundle({ entry, end, limit = 512 * 1024 * 1024 }) {
  if (end) {
    archiveWriter?.end();
    self.postMessage({ done: true });
    return;
  }
  const [name, blob] = entry;
  if (bytes && bytes + blob.size > limit) {
    archiveWriter.end();
    archiveWriter = null;
    bytes = 0;
  }
  archiveWriter ??= start();
  const stream = new ZipPassThrough(name);
  archiveWriter.add(stream);
  for await (const chunk of blob.stream()) stream.push(chunk, false);
  stream.push(new Uint8Array(), true);
  bytes += blob.size;
}
import { preparePaper } from "./paperStock.js";
import { prepareRiso } from "./risoStock.js";
import { blackPaperSHA, resolveStock, stockFormat } from "./mixStock.js";
const paperKey = "stock:sha256:" + blackPaperSHA;
let paperAsset;
import { blackPaper, loadStock } from "./loadStock.js";
import { pixels, output, stockPixels } from "./io.js";
import { render, crop, alignDraftPalettes } from "./render.js";
import { operatorFlags } from "./graph.js";
import { specs, priorLensControls, priorGridControls } from "./spec.js";
import { shrink, scaleDraftLength } from "./proxy.js";
let last, small, smallKey;
const star = (list) =>
  list.some(
    (l) =>
      l.enabled &&
      l.opacity &&
      (l.layers ? star(l.layers) : l.id === 23 && l.params.Intensity),
  );
const scans = new Map();
function proxy(src, g, assets) {
  let cropped;
  const limit = star(g.layers) ? 320 : 960;
  const key = JSON.stringify([limit, g.crop]);
  if (!small || smallKey !== key) {
    const native = g.crop.join() === "0,0,1,1" ? src : crop(src, g.crop);
    cropped = native;
    const step = Math.ceil(Math.max(native.width, native.height) / limit);
    small = {
      image: step === 1 ? native : shrink(native, step),
      ratio: 1 / step,
      palettes: new Map(),
    };
    smallKey = key;
  }
  if (small.ratio !== 1)
    alignDraftPalettes(
      src,
      g,
      assets,
      fullCache,
      cropped ?? (g.crop.join() === "0,0,1,1" ? src : undefined),
      small.palettes,
    );
  g.crop = [0, 0, 1, 1];
  const ratio = small.ratio;
  if (ratio === 1) return small.image;
  function scale(list) {
    for (let l of list)
      if (l.layers) scale(l.layers);
      else
        for (let [key, c] of Object.entries(
          l.id === 66 && !operatorFlags(l)?.irisBlur ? priorLensControls
          : l.id === 35 && !operatorFlags(l)?.tileSpace ? priorGridControls
          : specs[l.id].controls
        )) {
          if (
            // v2 repeats thresholds in tone space. Only outline width is spatial.
            !(
              l.id === 13 &&
              (key === "Distance" || key === "Offset") &&
              operatorFlags(l)?.thresholdInk
            ) &&
            !(l.id === 55 && ["PatternSize", "FiberLength"].includes(key)) &&
            !(
              l.id === 58 &&
              key === "GrainSize" &&
              operatorFlags(l)?.spotTransfer
            ) &&
            scaleDraftLength(l, key) &&
            !(l.id === 20 && l.params.RelativeScale && key === "Size") &&
            c.unit === "px" &&
            c.type === "number"
          ) {
            let v = l.params[key] * ratio;
            l.params[key] = Math.min(
              c.max,
              Math.max(c.min, c.step === 1 ? Math.round(v) : v),
            );
          }
        }
  }
  scale(g.layers);
  return small.image;
}
self.onmessage = (event) => {
  queue = queue.then(() => processJob(event));
};
const processJob = async ({
  data: {
    active,
    backend,
    archive,
    full,
    decodedSource,
    source,
    graph,
    mask,
    debug,
    options,
    token,
    interactive,
    heartbeat,
    draft,
    assets = {},
  },
}) => {
  try {
    if (archive) return await bundle(archive);
    if (full && options)
      return self.postMessage({
        blob: await output(full, options),
        token,
        reused: true,
      });
    if (decodedSource || source) {
      // A new source invalidates *both* caches before decoding. Otherwise
      // a draft-only switch can keep the previous full-size session alive.
      fullCache.release();
      draftCache.release();
      executor?.releaseSource();
      last = small = null;
      last = decodedSource ?? (await pixels(source));
    }
    if (!last) throw Error("Missing decoded source");
    await preparePaper(graph.layers, loadStock);
    await prepareRiso(graph.layers, loadStock);
    if (assets[paperKey]?.workerStock === blackPaperSHA) {
      paperAsset ??= await resolveStock(paperKey, { data: blackPaper });
      assets[paperKey] = paperAsset;
    }
    for (let [key, scan] of scans)
      if (assets[key]?.data !== scan.dataURL) scans.delete(key);
    let decoded = {};
    for (let [k, s] of Object.entries(assets)) {
      if (!scans.has(k))
        scans.set(k, {
          ...(await stockPixels(s, stockFormat(k))),
          dataURL: s.data,
        });
      decoded[k] = scans.get(k);
      scans.delete(k);
      scans.set(k, decoded[k]);
    }
    // Trim the active set only after all hits have been resolved. Two full
    // size stock scans need 94.67 MiB together. No stale graph is retained.
    let remaining = (scans.size > 1 ? 96 : 64) * 1024 * 1024;
    for (const [key, bitmap] of [...scans].reverse()) {
      if (bitmap.data.byteLength > remaining) scans.delete(key);
      else remaining -= bitmap.data.byteLength;
    }
    const progress = (options ? heartbeat : interactive)
      ? (y, h, effect) =>
          self.postMessage({
            token,
            effect,
            progress: Math.floor((100 * y) / h),
          })
      : undefined;
    const glow = interactive && !options && !draft && star(graph.layers);
    if (glow && Math.max(last.width, last.height) > 480) {
      const g = structuredClone(graph),
        tiny = proxy(last, g, decoded);
      const img = render(tiny, g, mask, decoded, debug, {
        ratio: small.ratio,
        cache: draftCache,
        progress,
      });
      self.postMessage({ token, intermediate: img });
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
    let src = draft && !options ? proxy(last, graph, decoded) : last;
    if (requested !== backend) {
      requested = backend;
      executor = pilot(backend);
    }
    const profile = [],
      palettes = Object.create(null);
    const proxyMode = !!draft && !options;
    let img = render(
      src,
      graph,
      options ? null : mask,
      decoded,
      options ? null : debug,
      options
        ? { progress, executor, profile }
        : {
            ratio: proxyMode ? small.ratio : 1,
            cache: proxyMode ? draftCache : fullCache,
            active,
            executor,
            palettes: draft ? undefined : palettes,
            profile,
            progress,
            gpu: proxyMode && !executor ? gpu : null,
          },
    );
    if (executor && (backend === "webgl2" || backend === "auto")) {
      const times = executor.timing;
      if (profile.length) profile[0].gpuTimer = times;
    }
    if (options && heartbeat) self.postMessage({ token, progress: 100 });
    if (options)
      self.postMessage({ blob: await output(img, options), token, profile });
    else {
      img.data = img.data.slice();
      self.postMessage({ img, token, draft: !!draft, profile, palettes }, [
        img.data.buffer,
      ]);
    }
  } catch (err) {
    self.postMessage({ error: err.message, token });
  } finally {
    // Prefix keys use weak buffer identities. Only scans owns retained pixels.
    fullCache.assets = draftCache.assets = null;
  }
};
