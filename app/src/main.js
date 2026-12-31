import { mediaPixels } from "./media.js";
import {
  createIcons,
  ImagePlus,
  FolderOpen,
  Save,
  Undo2,
  Redo2,
  Files,
  Download,
  Search,
  FolderInput,
  BookmarkPlus,
  ChevronDown,
  ChevronRight,
  Crop,
  Columns2,
  Minus,
  Plus,
  Blend,
  ListRestart,
  Eye,
  EyeOff,
  Copy,
  Trash2,
  ArrowUp,
  ArrowDown,
  RotateCcw,
  Folder,
  Layers,
  SlidersHorizontal,
  LayoutGrid,
  Settings2,
  X,
  GripVertical,
  Scan,
  Check,
  Info,
  Star,
  Ellipsis,
  Shuffle,
} from "lucide";
import { commands, shortcut, binding } from "./commands.js";

import { specs, defaults, visible, inactive, grainControl, priorThermalControls } from "./spec.js";
import {
  graph,
  layer,
  group,
  pack,
  unpack,
  timeline,
  resetOperator,
  operatorFlags,
  scanTravel,
  mask,
  modes,
  validate,
  valid,
  full,
} from "./graph.js";
import { catalog as recipes, resolveFactory } from "./recipes.js";
import { bundledMix } from "./loadMix.js";
import { isStock, scanKeys, resolveStock } from "./mixStock.js";
import { sourceFile, pixels } from "./io.js";
import {
  contracts,
  randomize,
  polar,
  tint,
  namesInk,
  risographInks,
  registrationControl,
  registrationValue,
  debugKeys,
} from "./inspector.js";
import { gradient, wheelHex, wheelPolar, hueCurve } from "./tone.js";
import { crop } from "./render.js";
import { clamp, transfer } from "./core.js";
const $ = (id) => document.getElementById(id),
  icons = () =>
    createIcons({
      icons: {
        ImagePlus,
        FolderOpen,
        Save,
        Undo2,
        Redo2,
        Files,
        Download,
        Search,
        FolderInput,
        BookmarkPlus,
        ChevronDown,
        ChevronRight,
        Crop,
        Columns2,
        Minus,
        Plus,
        Blend,
        ListRestart,
        Eye,
        EyeOff,
        Copy,
        Trash2,
        ArrowUp,
        ArrowDown,
        RotateCcw,
        Folder,
        Layers,
        SlidersHorizontal,
        LayoutGrid,
        Settings2,
        X,
        GripVertical,
        Scan,
        Check,
        Info,
        Star,
        Ellipsis,
        Shuffle,
      },
    });
const esc = (s) =>
  String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const opts = (arr, v) =>
  arr
    .map(
      (k) =>
        "<option " + (k === v ? "selected" : "") + ">" + esc(k) + "</option>",
    )
    .join("");
const icon = (name) => '<i data-lucide="' + name + '"></i>';
const btn = (op, label, symbol, caption = "") =>
  '<button title="' +
  esc(label) +
  '" aria-label="' +
  esc(label) +
  '" data-op="' +
  op +
  '">' +
  icon(symbol) +
  caption +
  "</button>";
let notice;
function toast(s) {
  $("toast").textContent = s;
  $("toast").hidden = false;
  clearTimeout(notice);
  notice = setTimeout(() => ($("toast").hidden = true), 4700);
}
function fail(e) {
  $("toast").setAttribute("role", "alert");
  toast(e.message || String(e));
  console.error(e);
}
const catchIt =
  (f) =>
  async (...args) => {
    try {
      await f(...args);
    } catch (e) {
      fail(e);
    }
  };
const offline = globalThis.__RASTER_OFFLINE__;
// Select the verified route per segment. The explicit js URL remains the
// reference path and the project format never contains a backend choice.
const backend = new URLSearchParams(location.search).get("rasterBackend") || "auto";
const worker = () =>
  offline
    ? new Worker(offline.worker)
    : new Worker(new URL("./worker.js", import.meta.url), { type: "module" });
import { cropEditor } from "./crop-editor.js";
const mobile = () => innerWidth < 980;
let anchor = null;
let generation = 0,
  gesture = null,
  debug = null;
import { bitmap, staticPalette } from "./draw.js";
function restoreViews() {
  try {
    return new Map(JSON.parse(sessionStorage.rasterViews || "[]"));
  } catch {
    return new Map();
  }
}
const folded = restoreViews(),
  tabMemory = new Map();
function view(k, def) {
  return folded.get(get().uid + ":" + k) ?? def;
}
function remember(k, value) {
  folded.set(get().uid + ":" + k, value);
  persistViews();
}
function persistViews() {
  try {
    sessionStorage.rasterViews = JSON.stringify([...folded].slice(-600));
  } catch {}
}
const requests = new Map();
function invalidateRequests() {
  for (const [uid, a] of requests) {
    const path = locate(state().g, uid),
      p = path != null && get(path)?.params;
    if (
      !p ||
      p[a.role] !== a.mode ||
      p.Scan !== a.prev ||
      generation !== a.start
    )
      requests.delete(uid);
  }
}
let lastTab, lastTray, lastPicked, lastSource;
function rememberMask() {
  const m = get()?.masks?.[maskIndex];
  state().maskUID = m?.uid;
  state().overlay = !!m && previewMask;
}
function restoreMask() {
  maskIndex = get()?.masks?.findIndex((m) => m.uid === state().maskUID) ?? -1;
  if (maskIndex < 0) maskIndex = null;
  previewMask = maskIndex != null && !!state().overlay;
}
let tool = "explore",
  tray = [],
  picked = new Set(),
  maskIndex = null,
  trial = null,
  activeLook = null;
const readLocal = (key) => {
  try {
    return JSON.parse(localStorage.getItem("raster-" + key)) || [];
  } catch {
    return [];
  }
};
let saved = readLocal("saved"),
  stars = readLocal("stars");
function persist(key, list) {
  try {
    localStorage.setItem("raster-" + key, JSON.stringify(list));
  } catch {
    toast("Storage unavailable. Save JSON to keep the recipe.");
  }
}
function identify(list, force = false, seen = new Set()) {
  for (let l of list) {
    if (
      force ||
      typeof l.uid !== "string" ||
      seen.has(l.uid) ||
      !/^[a-z0-9-]{5,80}$/i.test(l.uid)
    )
      l.uid = crypto.randomUUID();
    seen.add(l.uid);
    for (const m of l.masks) {
      if (force || typeof m.uid !== "string" || seen.has(m.uid))
        m.uid = crypto.randomUUID();
      seen.add(m.uid);
    }
    if (l.layers) identify(l.layers, force, seen);
  }
}
function locate(g, id, path = "") {
  for (let [i, l] of g.layers.entries()) {
    let k = path ? path + "." + i : String(i);
    if (l.uid === id) return k;
    let child = l.layers && locate(l, id, k);
    if (child) return child;
  }
}
const initial = structuredClone(recipes[64].node);
identify([initial]);
let history = timeline({ g: graph([initial]), source: null, demo: true }),
  selected = "0.2",
  folds = new Set(),
  previewMask = false,
  zoom = 0,
  compare = false;
let transient = null,
  optionPreview = null;
const state = () => transient || trial?.draft || history.value,
  get = (path = selected, g = state().g) =>
    path === "" ? g : path.split(".").reduce((l, k) => l?.layers?.[k], g);
const parts = () => {
  let a = selected.split("."),
    index = +a.pop();
  return [a.join("."), index];
};
const join = (parent, i) => (parent ? parent + "." + i : String(i));
let job,
  currentSource,
  timer,
  rev = 0,
  busy = false;
const media = mediaPixels(pixels, () => state().source);
function paint(el, img) {
  // putImageData overwrites the entire canvas. Only resize dimensions
  // that changed, to avoid allocating an intermediate backing store.
  if (el.width !== img.width && el.height !== img.height) el.width = 0;
  if (el.height !== img.height) el.height = img.height;
  if (el.width !== img.width) el.width = img.width;
  let ctx = el.getContext("2d");
  if (!ctx) throw Error("Canvas unavailable. Try a smaller source.");
  ctx.putImageData(new ImageData(img.data, img.width, img.height), 0, 0);
}
function fit() {
  let c =
      $("before").width && $("frame").dataset.resolution === "draft"
        ? $("before")
        : $("result"),
    s = $("stage"),
    ratio =
      zoom ||
      Math.min(
        (s.clientWidth - 68) / c.width,
        (s.clientHeight - 56) / c.height,
      );
  $("frame").style.width = Math.max(1, ratio * c.width) + "px";
  $("frame").style.height = Math.max(1, ratio * c.height) + "px";
  $("fit").textContent = Math.round(ratio * 100) + "%";
}
new ResizeObserver(fit).observe($("stage"));
$("plus").onclick = () => {
  zoom = Math.min(
    8,
    ($("frame").getBoundingClientRect().width / $("before").width) * 1.25,
  );
  fit();
};
$("minus").onclick = () => {
  zoom = Math.max(
    0.02,
    $("frame").getBoundingClientRect().width / $("before").width / 1.25,
  );
  fit();
};
$("one").onclick = () => {
  zoom = 1;
  fit();
};
$("fit").onclick = () => {
  zoom = 0;
  fit();
};
let bg = 0;
$("backdrop").onclick = () => {
  $("frame").style.background = ["", "#000", "#fff"][++bg % 3];
};
function wipe() {
  let v = $("wipe").value;
  $("result").style.clipPath = compare ? "inset(0 0 0 " + v + "%)" : "none";
  $("before").style.clipPath = "inset(0 " + (100 - v) + "% 0 0)";
  $("frame").style.setProperty("--wipe", v + "%");
}
$("wipe").oninput = wipe;
function comparison(on) {
  compare = on;
  $("before").hidden = $("wipe").hidden = !on;
  $("compare").classList.toggle("active", on);
  $("frame").classList.toggle("comparing", on);
  wipe();
  handles();
}
$("compare").onclick = () => comparison(!compare);
// Keep a single draft in flight and coalesce pointer events until it returns.
// A committed edit always preempts it and renders the original dimensions.
let draftPending = false,
  draftAgain = false;
let lastImage,
  lastFull,
  pendingDraft = false,
  hoverTimer;
function signatureOf(doc, debug = null, mask = null) {
  return JSON.stringify([doc, debug, mask], (key, v) =>
    ["name", "look", "originPresetId", "originRevision"].includes(key)
      ? undefined
      : v,
  );
}
async function reusableFull(snapshot, item, assets) {
  const sig = signatureOf(snapshot),
    start = performance.now();
  const matches = (a) =>
    a?.sig === sig &&
    a.source === item &&
    Object.keys({ ...assets, ...a.assets }).every(
      (k) => assets[k] === a.assets[k],
    );
  // Wait only for this exact in-flight preview. A newer edit, source
  // replacement or worker error ends the wait and exports the snapshot.
  while (
    !matches(lastFull) &&
    matches(lastImage) &&
    (lastImage.queued || (busy && !pendingDraft && currentSource === item))
  ) {
    const now = performance.now();
    if (now - start > 180000 || now - (lastImage.beat ?? start) > 30000) {
      stopRender();
      $("activity").hidden = true;
      break; // Export retries once from the immutable snapshot.
    }
    await new Promise((r) => setTimeout(r, 16));
  }
  if (matches(lastFull)) return lastFull.img;
}
// The deadline is absolute even for a worker that emits progress forever.
function watchJob(fail) {
  let rolling,
    limit,
    closed = false;
  const stop = () => {
    closed = true;
    clearTimeout(rolling);
    clearTimeout(limit);
  };
  const timeout = () => {
    if (!closed) {
      stop();
      fail(Error("Renderer timed out. Retry."));
    }
  };
  const beat = () => {
    if (!closed) {
      clearTimeout(rolling);
      rolling = setTimeout(timeout, 30000);
    }
  };
  limit = setTimeout(timeout, 180000);
  beat();
  return { beat, stop };
}
let previewWatch;
function stopRender() {
  previewWatch?.stop();
  ++rev;
  clearTimeout(timer);
  if (job) {
    job.onmessage = job.onerror = null;
    job.terminate();
  }
  job = currentSource = lastImage = null;
  busy = pendingDraft = draftAgain = draftPending = false;
}
function preview(delay = 0) {
  const { source: input, g: doc } = state();
  if (lastFull && lastFull.source !== input) lastFull = null;
  const signature = () =>
    JSON.stringify(
      [doc, debug, previewMask ? [selected, maskIndex] : null],
      (key, v) =>
        ["name", "look", "originPresetId", "originRevision"].includes(key)
          ? undefined
          : v,
    );
  if (!delay && input) {
    const sig = signature(),
      assets = usedAssets(doc);
    const same = (a) =>
      a &&
      a.source === input &&
      a.sig === sig &&
      Object.keys({ ...assets, ...a.assets }).every(
        (k) => a.assets[k] === assets[k],
      );
    if (same(lastImage) && currentSource === input) {
      refreshPalette();
      return;
    }
    lastImage = { sig, source: input, assets };
    if (
      same(lastFull) &&
      currentSource === input &&
      $("before").dataset.crop === String(doc.crop)
    ) {
      if (busy) stopRender();
      ++rev;
      clearTimeout(timer);
      draftPending = draftAgain = false;
      paint($("result"), lastFull.img);
      refreshPalette();
      $("frame").dataset.resolution = "full";
      $("activity").hidden = true;
      fit();
      return;
    }
  } else {
    lastImage = null;
    if (!input) lastFull = null;
  }

  if (delay && draftPending) {
    draftAgain = true;
    return;
  }
  draftPending = !!delay;
  draftAgain = false;
  if (!state().source) {
    stopRender();
    media.remember();
    for (const id of ["before", "result"]) $(id).width = $(id).height = 0;
    $("activity").hidden = true;
    return;
  }
  previewWatch?.stop();
  let token = ++rev;
  const queued = lastImage;
  if (queued) queued.queued = true;
  clearTimeout(timer);
  $("activity").hidden = false;
  $("activity").textContent = "Rendering…";
  timer = setTimeout(
    catchIt(async () => {
      try {
        previewWatch = watchJob((err) => {
          if (token !== rev) return;
          stopRender();
          $("activity").hidden = true;
          toast(err.message);
        });
        let { source, g } = state();
        // With no layers the cropped source is already the final RGBA.
        // Keep the immutable decoded buffer on the main thread. The first
        // actual edit creates a worker and seeds its source as usual.
        if (!delay && !doc.layers.length && !debug && !previewMask && !optionPreview) {
          validate(doc);
          if (job) {
            job.onmessage = job.onerror = null;
            job.terminate();
            job = null;
          }
          busy = pendingDraft = false;
          currentSource = null;
          const decoded = await media.current(source);
          if (!decoded || token !== rev || state().source !== source) return;
          const img = full.every((v, i) => doc.crop[i] === v)
            ? decoded
            : crop(decoded, doc.crop);
          paint($("before"), img);
          paint($("result"), img);
          $("before").dataset.crop = String(doc.crop);
          $("size").textContent = img.width + " × " + img.height;
          currentSource = source;
          lastFull = { ...lastImage, img, palettes: {} };
          $("frame").dataset.passes = "[]";
          $("frame").dataset.resolution = "full";
          $("activity").hidden = true;
          previewWatch.stop();
          refreshPalette();
          handles();
          fit();
          return;
        }
        if ((busy && !pendingDraft) || !job || source !== currentSource) {
          job?.terminate();
          job = worker();
          currentSource = null;
          const owner = job;
          job.onerror = (e) => {
            if (job !== owner) return;
            previewWatch?.stop();
            busy = false;
            draftPending = false;
            currentSource = null;
            $("activity").hidden = true;
            toast(e.message);
          };
          job.onmessage = ({ data }) => {
            if (job !== owner || data.token !== rev) return;
            previewWatch?.beat();
            if (lastImage) lastImage.beat = performance.now();
            if (data.progress != null) {
              const name = specs[data.effect]?.name ?? "Rendering";
              $("activity").textContent = name + " " + data.progress + "%";
              return;
            }
            if (data.intermediate) {
              paint($("result"), data.intermediate);
              $("frame").dataset.resolution = "draft";
              fit();
              handles();
              return;
            }
            previewWatch?.stop();
            busy = false;
            draftPending = false;
            if (data.error) {
              currentSource = null;
              $("activity").hidden = true;
              toast(data.error);
              return;
            }
            if (!data.draft && !optionPreview) {
              lastFull = {
                ...lastImage,
                img: data.img,
                palettes: data.palettes,
              };
              refreshPalette();
            }
            $("frame").dataset.passes = JSON.stringify(data.profile);
            paint($("result"), data.img);
            $("frame").dataset.resolution = data.draft ? "draft" : "full";
            if (data.draft) $("activity").textContent = "Draft";
            handles();
            $("activity").hidden = !data.draft;
            fit();
            if (draftAgain) preview(1);
          };
        }
        let changed = currentSource !== source;
        const decoded = await media.current(source);
        if (!decoded || token !== rev || state().source !== source) return;
        if (changed || $("before").dataset.crop !== String(g.crop)) {
          paint(
            $("before"),
            full.every((v, i) => g.crop[i] === v)
              ? decoded
              : crop(decoded, g.crop),
          );
          $("before").dataset.crop = String(g.crop);
          $("size").textContent =
            $("before").width + " × " + $("before").height;
        }
        busy = true;
        pendingDraft = !!delay;
        // Give the worker its own buffer once per source. Crop and Before
        // keep the original; subsequent edits send only graph and assets.
        const frame = changed
          ? { width: decoded.width, height: decoded.height, data: decoded.data.slice() }
          : null;
        job.postMessage(
          {
            backend,
            decodedSource: frame,
            graph: g,
            active: get()?.uid,
            debug: debug?.uid === get()?.uid ? debug : null,
            assets: usedAssets(g),
            mask: previewMask ? { path: selected, index: maskIndex } : null,
            interactive: true,
            draft: !!delay,
            token,
          },
          frame ? [frame.data.buffer] : [],
        );
        currentSource = source;
      } catch (e) {
        if (token === rev) {
          busy = false;
          previewWatch?.stop();
          $("activity").hidden = true;
          lastImage = null;
          currentSource = null;
        }
        throw e;
      } finally {
        if (queued) queued.queued = false;
      }
    }),
    delay,
  );
}
function sync() {
  const src = state().source;
  $("empty").hidden = !!src;
  $("frame").hidden = !src;
  if (!src) $("size").textContent = "";
  if (src && !tray.includes(src)) tray.push(src);
  state().media = { tray: tray.slice(), picked: new Set(picked) };
  $("sourceRow").textContent = src ? "↳  " + src.name : "Add media";
  drawTray();
  $("batch").textContent = picked.size
    ? "Batch (" + picked.size + ")"
    : "Batch";

  $("undo").disabled = !!trial || !history.back;
  $("redo").disabled = !!trial || !history.forward;
  $("filename").textContent = state().source?.name || "Open image";
  for (let id of ["save", "export", "crop", "batch"])
    $(id).disabled = !!trial || !state().source;
}
function refresh() {
  invalidateRequests();
  activeLook = state().g.layers.findLast((l) => l.look)?.look ?? null;
  document
    .querySelectorAll(".card")
    .forEach((c) =>
      c.classList.toggle(
        "applied",
        c.querySelector(".tile")?.dataset.key === activeLook,
      ),
    );

  debug = null;
  if (!get() || !selected)
    selected = state().g.layers.length
      ? String(state().g.layers.length - 1)
      : "";
  restoreMask();
  sync();
  tree();
  inspect();
  preview();
}
function change(fn, sel = selected, additions) {
  const prev = state(),
    before = get()?.uid;
  rememberMask();
  prev.selection = before;
  let g = structuredClone(prev.g);
  fn(g);
  identify(g.layers);
  if (before && sel === selected) sel = locate(g, before) ?? sel;
  try {
    validate(g);
  } catch (err) {
    toast(err.message);
    return;
  }
  if (JSON.stringify(g) === JSON.stringify(prev.g)) return;
  history.commit({
    ...state(),
    ...(additions ? { assets: { ...prev.assets, ...additions } } : {}),
    g,
    selection: get(sel, g)?.uid,
  });
  selected = sel;
  refresh();
}
$("undo").onclick = () => {
  history.undo();
  restoreTray();
  selected = locate(state().g, state().selection) ?? "";
  refresh();
};
$("redo").onclick = () => {
  history.redo();
  restoreTray();
  selected = locate(state().g, state().selection) ?? "";
  refresh();
};
$("clear").onclick = () => change((g) => (g.layers = []), "");
let tab = 1;
const preferred = [1, 5, 15, 6, 17, 40, 2, 3, 65, 60, 50, 105, 103, 24];
matchMedia("(max-width: 979px)").addEventListener("change", () => {
  if (trial) endTrial(false);
  document.body.classList.remove("inspecting");
  $("library").classList.remove("pickerOpen");
});
function switchTool(id) {
  if (trial) endTrial(false);
  tool = id;
  panel();
  document
    .querySelectorAll("[data-tool]")
    .forEach((b) => b.classList.toggle("active", b.dataset.tool === id));
  $("media").hidden = id !== "media";
  drawTray();
  $("explore").hidden = id === "media";
  $("library").classList.toggle("pickerOpen", mobile());
  if (id !== "media") {
    if (mobile()) {
      trial = { base: state(), path: selected };
      sync();
      $("picker").hidden = false;
      $("commit").disabled = true;
    }
    library(id === "mine" ? 1 : tab);
  }
}
function endTrial(ok) {
  if (!trial) return;
  let t = trial;
  trial = null;
  if (ok && t.draft) {
    history.commit(t.draft);

    panel();
  } else selected = t.path;
  $("picker").hidden = true;
  $("library").classList.remove("pickerOpen");
  refresh();
}
$("discard").onclick = () => endTrial(false);
$("commit").onclick = () => endTrial(true);
document
  .querySelectorAll("[data-tool]")
  .forEach((b) => (b.onclick = () => switchTool(b.dataset.tool)));
function drawTray() {
  if (
    lastTray &&
    lastSource === state().source &&
    lastTray.length === tray.length &&
    tray.every((s, i) => lastTray[i] === s) &&
    lastPicked.size === picked.size &&
    [...picked].every((s, i) => [...lastPicked][i] === s)
  )
    return;
  $("mediaCount").textContent = tray.length;
  $("runSelected").disabled = !picked.size;
  $("runSelected").textContent = "Export (" + picked.size + ")";
  $("selectAll").textContent =
    tray.length && picked.size === tray.length ? "Clear" : "Select all";
  if ($("media").hidden) {
    lastTray = lastSource = lastPicked = null;
    $("tray").replaceChildren();
    return;
  }
  lastSource = state().source;
  lastTray = tray.slice();
  lastPicked = new Set(picked);
  $("saveScope").hidden = tray.length < 2;
  $("save").title =
    tray.length < 2
      ? "Save project"
      : "Save only this image, crop, layers and linked scans";
  $("tray").innerHTML =
    tray
      .map(
        (s, i) =>
          '<div class="mediaCard ' +
          (s === state().source ? "current " : "") +
          (picked.has(s) ? "picked" : "") +
          '" data-i="' +
          i +
          '"><button data-media="show"><img alt="" src="' +
          (media.thumbnail(s) ?? s.data) +
          '"><b>' +
          (picked.has(s) ? "#" + ([...picked].indexOf(s) + 1) + " · " : "") +
          esc(s.name) +
          '</b></button><input aria-label="Select for batch" data-media="pick" type="checkbox" ' +
          (picked.has(s) ? "checked" : "") +
          '><button data-media="remove" aria-label="Remove image">×</button></div>',
      )
      .join("") || "<p>Drop PNG or JPEG files here, or paste an image.</p>";
}
function restoreTray() {
  let media = state().media;
  tray = media?.tray.slice() || (state().source ? [state().source] : []);
  picked = new Set(media?.picked);
}
function useMedia(s) {
  let prev = state();
  if (s !== prev.source) {
    prev.selection = get()?.uid;
    let crops = new Map(prev.crops);
    if (prev.source && tray.includes(prev.source))
      crops.set(prev.source, prev.g.crop);
    for (const src of crops.keys()) if (!tray.includes(src)) crops.delete(src);
    let g = { ...prev.g, crop: crops.get(s) || [...full] };
    history.commit({ ...prev, g, crops, source: s });
    zoom = 0;
    comparison(false);
    refresh();
  }
  $("library").classList.remove("pickerOpen");
}
$("selectAll").onclick = () => {
  picked = new Set(picked.size === tray.length ? [] : tray);
  sync();
};
$("tray").onclick = (e) => {
  let el = e.target.closest("[data-i]");
  if (!el) {
    picked.clear();
    anchor = null;
    sync();
    return;
  }
  let i = +el.dataset.i,
    s = tray[i],
    op = e.target.closest("[data-media]")?.dataset.media;
  if (op === "remove") {
    if (state().source !== s) history.commit({ ...state() });
    tray.splice(i, 1);
    if (anchor === s) anchor = null;
    if (state().source !== s) {
      state().crops = new Map(state().crops);
      state().crops.delete(s);
    }
    picked.delete(s);
    if (state().source === s) useMedia(tray[i] || tray.at(-1) || null);
  } else if (e.shiftKey && tray.includes(anchor)) {
    const a = tray.indexOf(anchor);
    picked = new Set(tray.slice(Math.min(a, i), Math.max(a, i) + 1));
  } else if (op === "pick" || e.metaKey || e.ctrlKey) {
    if (
      op !== "pick" &&
      !picked.size &&
      tray.includes(state().source) &&
      state().source !== s
    )
      picked.add(state().source);
    anchor = s;
    if (picked.has(s)) picked.delete(s);
    else picked.add(s);
  } else {
    picked.clear();
    anchor = s;
    useMedia(s);
  }
  sync();
};
$("runSelected").onclick = () => exportWindow(true);
$("sourceRow").onclick = () => switchTool("media");
async function ingest(files) {
  if (trial) endTrial(false);
  let token = ++loadVersion,
    first,
    added = [],
    errors = [];
  for (let f of files) {
    try {
      let src = await sourceFile(f);
      const decoded = await media.load(src, () => token === loadVersion);
      if (!decoded) return;
      first ??= decoded;
      added.push(src);
    } catch (e) {
      errors.push(f.name + " · " + e.message);
    }
  }
  if (token !== loadVersion) return;
  if (added.length) {
    const demo = state().demo && !history.back;
    if (demo) tray = [];
    media.remember(added[0], first);
    tray.push(...added);
    if (demo) restore(added[0], graph());
    else useMedia(added[0]);
    switchTool("media");
    drawTray();
    if (mobile()) $("library").classList.remove("pickerOpen");
  }
  if (errors.length) toast(errors.join(" / "));
}
$("import").onclick =
  $("empty").onclick =
  $("importMore").onclick =
    () => pick(images, ingest, true);
$("new").onclick = () => {
  modal(
    "New project",
    '<p>Start with an empty stack and media tray. Download the current project first to keep your edits.</p><div class="row"><button id="newCancel">Cancel</button><button class="accent" id="startNew">New project</button></div>',
  );
  $("newCancel").onclick = () => dialog.close();
  $("startNew").onclick = () => {
    if (trial) endTrial(false);
    generation++;
    loadVersion++;
    tray = [];
    anchor = null;
    picked.clear();
    history = timeline({ g: graph(), source: null });
    selected = "";
    refresh();
    switchTool("media");
    drawTray();
    dialog.close();
  };
};
document.onpaste = (e) => {
  if (dialog.open || editable(e)) return;
  let images = [...e.clipboardData.files].filter((f) =>
    f.type.startsWith("image/"),
  );
  if (images.length) {
    e.preventDefault();
    ingest(images);
  }
};
function saveLocal(index = -1) {
  const current = saved[index];
  let target = selected;
  while (current && target && get(target)?.originPresetId !== current.id)
    target = target.split(".").slice(0, -1).join(".");
  if (current && !target) {
    const paths = [];
    function collect(g) {
      for (const l of g.layers) {
        if (l.originPresetId === current.id)
          paths.push(locate(state().g, l.uid));
        if (l.layers) collect(l);
      }
    }
    collect(state().g);
    if (paths.length === 1) target = paths[0];
    else if (paths.length > 1)
      return toast("Select the preset instance to update.");
  }
  if (current && !target)
    return toast("Apply this preset first to update its layers.");
  modal(
    current ? "Update applied preset" : "Save whole stack as new",
    '<p>Layers, settings and masks only. Custom scans need to be relinked.</p><input id="lookName" maxlength="80" value="' +
      esc(current?.name || get()?.name || "My look") +
      '"><button id="storeLook" class="accent">' +
      (current ? "Update" : "Save preset") +
      "</button>",
  );
  $("storeLook").onclick = () => {
    let data = pack(current ? graph(get(target).layers) : state().g),
      name = $("lookName").value.trim();
    if (!name) return;
    let item = {
      name,
      data: structuredClone(data),
      ...(current
        ? {
            wrapper: structuredClone(
              Object.fromEntries(
                ["opacity", "blend", "enabled", "masks", "archived"]
                  .filter((k) => Object.hasOwn(get(target), k))
                  .map((k) => [k, get(target)[k]]),
              ),
            ),
          }
        : {}),
      id: current?.id || crypto.randomUUID(),
      revision: (current?.revision || 0) + 1,
    };
    if (current) get(target).originRevision = item.revision;
    if (current) saved[index] = item;
    else saved.push(item);
    persist("saved", saved);
    dialog.close();
    if (!mobile()) switchTool("mine");
  };
}
$("bookmark").onclick = () => saveLocal();
import { ditherStep, screens } from "./dither.js";
import observedDither from "./observed-dither.json" with { type: "json" };
import observedKnots from "./observed-knots.json" with { type: "json" };
import originalBook from "./originals.json" with { type: "json" };
const originalProfile = () => $("profile").value === "original";
$("profile").onchange = tiles;
function tiles() {
  $("profile").hidden = !((tool === "explore" && tab) || tool === "favorites");
  const category = $("category").value,
    query = $("query").value.toLowerCase().trim();
  let items = [
    ...preferred.map((i) => recipes[i - 1]),
    ...recipes.filter((r) => !preferred.includes(r.number)),
  ]
    .map((r) =>
      originalProfile()
        ? { ...r, key: "o" + r.number, node: originalBook.port[r.ref] }
        : { ...r, key: "p" + r.number },
    )
    .filter((r) => r.node);
  const effects = specs.map((s) => ({ ...s, key: "e" + s.id }));
  const mine = saved.map((r, i) => ({
    ...r,
    key: "u" + r.id,
    index: i,
    category: "My presets",
  }));
  items =
    tool === "mine"
      ? mine
      : tool === "favorites"
        ? [...items, ...effects, ...mine].filter((r) => stars.includes(r.key))
        : tab
          ? items
          : effects;
  items = items.filter(
    (r) =>
      (tool !== "explore" ||
        category.startsWith("All ") ||
        category === r.category) &&
      (query.startsWith("fx:")
        ? r.node?.layers.some((l) =>
            l.name.toLowerCase().includes(query.slice(3).trim()),
          )
        : r.name.toLowerCase().includes(query)),
  );
  $("count").textContent = items.length;
  $("tiles").innerHTML =
    items
      .map((r) => {
        let k = r.key,
          own = k[0] === "u",
          skip = k === "e37",
          title = own
            ? r.name
            : r.node
              ? r.node.layers.map((l) => l.name).join(" → ")
              : r.description;
        return (
          '<div class="card ' +
          (k === activeLook ? "applied" : "") +
          '"><button class="tile" data-key="' +
          k +
          '" ' +
          (skip ? "disabled" : "") +
          ' title="' +
          esc(title) +
          '">' +
          (skip || own
            ? '<span class="motion">' +
              (skip
                ? "Motion only"
                : icon("layers") + " " + r.data.layers.length + " layers") +
              "</span>"
            : '<img loading="lazy" src="' +
              (offline?.thumbs[k] || "/thumbs/" + k + ".jpg") +
              '" alt="">') +
          "<span>" +
          esc(r.name) +
          "</span></button>" +
          (skip
            ? ""
            : '<button class="star ' +
              (stars.includes(k) ? "active" : "") +
              '" aria-label="Favorite ' +
              esc(r.name) +
              '" data-star="' +
              k +
              '">' +
              icon("star") +
              "</button>") +
          (own
            ? '<button data-save="' +
              r.index +
              '">Update</button><button data-copy="' +
              r.index +
              '">Duplicate</button><button data-forget="' +
              r.index +
              '">Delete</button>'
            : "") +
          "</div>"
        );
      })
      .join("") ||
    "<p>" +
      (tool === "mine"
        ? "Save a stack with the bookmark in Layers."
        : tool === "favorites"
          ? "Star a preset or effect to find it here."
          : "No matches.") +
      "</p>";
  const list = [...$("tiles").querySelectorAll(".tile:not(:disabled)")];
  list.forEach((b, i) => {
    b.tabIndex = i ? -1 : 0;
    const star = b.parentElement.querySelector("[data-star]");
    if (star) {
      star.tabIndex = i ? -1 : 0;
      star.setAttribute("aria-pressed", stars.includes(b.dataset.key));
    }
  });
  icons();
}
$("tiles").onkeydown = (e) => {
  const card = e.target.closest(".card");
  if (!card || !e.key.startsWith("Arrow")) return;
  const tiles = [...$("tiles").querySelectorAll(".tile:not(:disabled)")],
    i = tiles.indexOf(card.querySelector(".tile")),
    n = getComputedStyle($("tiles")).gridTemplateColumns.split(" ").length;
  const next =
    tiles[
      i + { ArrowDown: n, ArrowUp: -n, ArrowLeft: -1, ArrowRight: 1 }[e.key]
    ];
  if (!next) return;
  e.preventDefault();
  for (const t of tiles) {
    t.tabIndex = t === next ? 0 : -1;
    const star = t.parentElement.querySelector("[data-star]");
    if (star) star.tabIndex = t.tabIndex;
  }
  next.focus();
};
function library(t) {
  if (lastTab)
    tabMemory.set(lastTab, [
      $("query").value,
      $("tiles").scrollTop,
      $("category").value,
    ]);
  lastTab = tool + "-" + t;
  tab = t;
  $("presets").classList.toggle("on", !!t);
  $("effects").classList.toggle("on", !t);
  $("query").value = tabMemory.get(lastTab)?.[0] || "";
  $("query").placeholder =
    tool === "explore" ? (t ? "Search presets" : "Search effects") : "Search";
  $("category").hidden = tool !== "explore";
  $("category").innerHTML = opts([
    t ? "All collections" : "All categories",
    ...new Set((t ? recipes : specs).map((r) => r.category)),
  ]);
  $("collection").textContent =
    tool === "mine" ? "My presets" : tool === "favorites" ? "Favorites" : "";
  document.querySelector(".tabs").hidden = tool !== "explore";
  if (tabMemory.get(lastTab)?.[2])
    $("category").value = tabMemory.get(lastTab)[2];
  if (t && tool === "explore")
    $("query").placeholder = "Search presets or fx:blur";
  tiles();
  $("tiles").scrollTop = tabMemory.get(lastTab)?.[1] || 0;
}
$("presets").onclick = () => library(1);
$("effects").onclick = () => library(0);
$("query").oninput = $("category").onchange = tiles;
function append(node, key, additions) {
  const copy = structuredClone(node);
  identify([copy], true);
  if (key) copy.look = key;
  if (key?.startsWith("u")) {
    copy.originPresetId = key.slice(1);
    copy.originRevision =
      saved.find((s) => s.id === copy.originPresetId)?.revision || 1;
  }
  if (trial && trial.key === key && key?.startsWith("e")) {
    const old = trial.draft.g.layers.at(-1);
    Object.assign(copy.params, old.params);
    randomize(copy);
  }
  if (trial) {
    let g = structuredClone(trial.base.g);
    g.layers.push(copy);
    validate(g);
    selected = String(g.layers.length - 1);
    trial.draft = {
      ...trial.base,
      assets: { ...trial.base.assets, ...additions },
      g,
      selection: copy.uid,
    };
    trial.key = key;
    $("commit").disabled = false;
    refresh();
  } else {
    change(
      (g) => g.layers.push(copy),
      String(state().g.layers.length),
      additions,
    );
  }
  $("layers").scrollTop = 0;
}
$("tiles").onclick = catchIt(async (e) => {
  let b = e.target.closest("button");
  if (!b) return;
  let { key: k, star, save, forget } = b.dataset;
  if (star) {
    stars = stars.includes(star)
      ? stars.filter((x) => x !== star)
      : [...stars, star];
    persist("stars", stars);
    const top = $("tiles").scrollTop;
    tiles();
    $("tiles").scrollTop = top;
    (
      $("tiles").querySelector('[data-star="' + CSS.escape(star) + '"]') ||
      $("tiles").querySelector(".tile") ||
      $("query")
    ).focus({ preventScroll: true });
    return;
  }
  if (b.dataset.copy != null) {
    const original = saved[+b.dataset.copy];
    saved.push({
      ...structuredClone(original),
      name: original.name + " copy",
      id: crypto.randomUUID(),
    });
    persist("saved", saved);
    tiles();
    return;
  }
  if (save != null) {
    saveLocal(+save);
    return;
  }
  if (forget != null) {
    if (confirm("Delete this local preset?")) {
      saved.splice(+forget, 1);
      persist("saved", saved);
      tiles();
    }
    return;
  }
  if (!k) return;
  if (k[0] === "u") {
    let r = saved.find((x) => "u" + x.id === k);
    let { g } = unpack(r.data);
    if (r.data.version < g.version && !legacyCopy(r.data)) return;
    return attachPreset(r.name, g, k, r.wrapper);
  }
  const node =
    k[0] === "o"
      ? originalBook.port[recipes[+k.slice(1) - 1].ref]
      : k[0] === "p"
        ? recipes[+k.slice(1) - 1].node
        : resolveFactory(specs[+k.slice(1)].ref).node;
  if (!node.layers || !scanKeys(graph([node]), true).length)
    return append(node, k);
  const before = state(),
    pending = trial,
    token = ++assetRequest;
  const additions = await resolveAssets(graph([node]), before.assets || {});
  if (before === state() && pending === trial && token === assetRequest)
    append(node, k, additions);
});
function panel(id) {
  if (!mobile()) return;
  document.body.classList.toggle("inspecting", id === "right");
  if (!id) {
    $("library").classList.remove("pickerOpen");
  }
}
$("add").onclick = () => {
  switchTool("explore");
  library(0);
  if (!mobile()) $("query").focus();
};
$("browse").onclick = () => switchTool("explore");
$("edit").onclick = $("backLayers").onclick = () => panel();
$("stage").onclick = (e) => {
  if (mobile() && tool === "media") $("library").classList.remove("pickerOpen");
};

function tree() {
  let count = 0;
  function rows(list, path = "", depth = 0) {
    return list
      .map((l, j) => {
        let k = join(path, j),
          fold = folds.has(l.uid);
        if (!l.layers) count++;
        return (
          '<div class="layer ' +
          (k === selected && maskIndex == null ? "chosen " : "") +
          (l.enabled ? "" : "muted") +
          '" style="--depth:' +
          depth +
          '" data-path="' +
          k +
          '" data-uid="' +
          l.uid +
          '" draggable="true">' +
          (l.layers
            ? btn(
                "fold",
                "Expand group",
                fold ? "chevron-right" : "chevron-down",
              )
            : icon("grip-vertical")) +
          '<button data-op="select" title="' +
          esc(l.name) +
          '">' +
          (l.layers ? icon("folder") : "") +
          "<b>" +
          esc(l.name) +
          (l.archived ? " · archived" : "") +
          "</b>" +
          (l.masks.length ? icon("scan") : "") +
          "</button><small>" +
          (l.id === 37 ? "Motion only" : Math.round(100 * l.opacity) + "%") +
          "</small>" +
          (l.id === 37
            ? ""
            : btn(
                "eye",
                (l.enabled ? "Disable" : "Enable") +
                  " (" +
                  shortcut(command("eye"), mac) +
                  ")",
                l.enabled ? "eye" : "eye-off",
              )) +
          btn("more", "Layer menu", "ellipsis") +
          "</div>" +
          maskRows(l, k, depth) +
          (l.layers && !fold ? rows(l.layers, k, depth + 1) : "")
        );
      })
      .reverse()
      .join("");
  }
  $("layers").innerHTML =
    rows(state().g.layers) || "<p>Select a preset or add an effect.</p>";
  const total = (list) =>
    list.reduce((n, l) => n + (l.layers ? total(l.layers) : 1), 0);
  $("nLayers").textContent = total(state().g.layers);
  $("layers")
    .querySelectorAll("[data-path]")
    .forEach((el) => {
      const l = get(el.dataset.path);
      el.querySelector("[data-op=fold]")?.setAttribute(
        "aria-expanded",
        !folds.has(l.uid),
      );
      el.querySelector("[data-op=eye]")?.setAttribute(
        "aria-pressed",
        l.enabled,
      );
      el.querySelector("[data-op=select]")?.setAttribute(
        "aria-current",
        el.dataset.path === selected,
      );
    });
  icons();
}
let assetRequest = 0;
function usedAssets(g, all = false, project = false) {
  return Object.fromEntries(
    scanKeys(g, all)
      .filter((k) => {
        // Bundled factory files travel by ID. Preserve user-supplied embeds.
        if (!project || !isStock(k)) return true;
        const local = bundledMix[k.split(":")[2]];
        return !local || local !== state().assets?.[k];
      })
      .map((k) => [k, state().assets?.[k]]),
  );
}
async function resolveAssets(g, existing) {
  let assets = {};
  for (let key of scanKeys(g, true)) {
    if (isStock(key)) {
      assets[key] = await resolveStock(key, existing[key], bundledMix);
      continue;
    }
    try {
      await pixels(existing[key]);
      assets[key] = existing[key];
    } catch {
      assets[key] = await new Promise((resolve, reject) => {
        modal(
          "Relink scan",
          "<p>Texture · " +
            esc(existing[key]?.name || key || "Missing scan") +
            '</p><button id="chooseScan" class="accent">Choose scan</button>',
        );
        const dismiss = () =>
          reject(Error("Scan not attached. Current project retained."));
        dialog.addEventListener("cancel", dismiss, { once: true });
        $("close").onclick = () => {
          dialog.close();
          dismiss();
        };
        $("chooseScan").onclick = () =>
          pick(images, async ([file]) => {
            let s = await sourceFile(file);
            await pixels(s);
            dialog.removeEventListener("cancel", dismiss);
            dialog.close();
            resolve(s);
          });
      });
    }
  }
  return assets;
}
async function attachPreset(name, g, key, wrapper = {}) {
  const before = state(),
    pending = trial,
    token = ++assetRequest;
  const assets = await resolveAssets(g, state().assets || {});
  if (before !== state() || trial !== pending || token !== assetRequest) return;
  const wrapped = { ...group(name, g.layers), ...wrapper };
  const candidate = graph([...state().g.layers, wrapped]);
  try {
    validate(candidate);
    append(wrapped, key, assets);
  } catch (e) {
    if (
      wrapper.masks?.length ||
      wrapper.opacity < 1 ||
      wrapper.enabled === false ||
      (wrapper.blend && wrapper.blend !== "Normal")
    )
      return toast("Cannot flatten a styled preset. Free a layer first.");
    const copy = structuredClone(g.layers);
    identify(copy, true);
    validate(graph([...state().g.layers, ...copy]));
    if (
      key?.startsWith("u") &&
      !confirm(
        "At this limit the preset must be added ungrouped. Update will not be available for this copy. Continue?",
      )
    )
      return;
    if (key && copy.length) copy.at(-1).look = key;
    if (trial) {
      const next = structuredClone(trial.base.g);
      next.layers.push(...copy);
      validate(next);
      trial.draft = {
        ...trial.base,
        assets: { ...trial.base.assets, ...assets },
        g: next,
      };
      trial.key = key;
      selected = String(next.layers.length - 1);
      $("commit").disabled = false;
      refresh();
    } else
      change(
        (n) => n.layers.push(...copy),
        String(state().g.layers.length + copy.length - 1),
        assets,
      );
    toast("Applied at top level to preserve the layer or nesting limit.");
  }
}
function gradientStops(p) {
  if (p.SampleDensity && !p.Stops.length)
    return [p.Tint, p.EndTint].map((color, at) => ({
      at,
      color,
      mid: 0.5,
      mode: "Linear",
    }));
  return p.Stops.length
    ? p.Stops
    : [p.Shadows, p.Middle, p.Highlights].map((color, i) => ({
        color,
        at: [0, p.Pivot, 1][i],
        mid: 0.5,
        mode: p.Mode,
      }));
}
function rampCSS(stops) {
  const sample = gradient(
    stops,
    get().params.Interpolation,
    operatorFlags(get())?.gradientTable,
  );
  return (
    "linear-gradient(90deg," +
    Array.from(
      { length: 257 },
      (_, i) =>
        "rgb(" +
        [0, 1, 2].map((k) => Math.round(sample(i / 256, k))).join(",") +
        ")",
    ).join(",") +
    ")"
  );
}
function gradientUI() {
  let stops = gradientStops(get().params);
  return (
    '<div class="section">Gradient stops<div class="spacer"></div>' +
    (stops.length >= 64 ? "" : btn("addStop", "Add stop", "plus")) +
    '</div><div id="ramp" style="background:' +
    rampCSS(stops) +
    '">' +
    stops
      .slice(0, -1)
      .map(
        (s, i) =>
          '<button class="mid" aria-label="Midpoint ' +
          (i + 1) +
          " " +
          s.mode +
          '" title="' +
          s.mode +
          ' · click to change, drag to move" data-mid="' +
          i +
          '" style="left:' +
          100 * (s.at + s.mid * (stops[i + 1].at - s.at)) +
          '%"></button>',
      )
      .join("") +
    stops
      .map(
        (s, i) =>
          '<i tabindex="0" role="slider" aria-label="Gradient stop ' +
          (i + 1) +
          '" aria-valuemin="0" aria-valuemax="1" aria-valuenow="' +
          s.at +
          '" data-stop="' +
          i +
          '" style="left:' +
          100 * s.at +
          "%;background:" +
          s.color +
          '"></i>',
      )
      .join("") +
    "</div><small>Double-click to add · position / midpoint</small>" +
    stops
      .map(
        (s, i) =>
          "<div " +
          (i === Math.min(stops.length - 1, view("stop", 0)) ? "" : "hidden") +
          ' class="row stop" data-index="' +
          i +
          '"><input data-prop="color" aria-label="Stop color" type="color" value="' +
          s.color +
          '"><input data-prop="at" aria-label="Position" type="number" min="0" max="1" step=".01" value="' +
          s.at +
          '">' +
          (i === stops.length - 1
            ? ""
            : '<input data-prop="mid" aria-label="Midpoint" type="number" min=".01" max=".99" step=".01" value="' +
              s.mid +
              '"><select data-prop="mode" aria-label="Interpolation">' +
              opts(["Smooth", "Linear", "Constant"], s.mode) +
              "</select>") +
          (stops.length > 2
            ? btn("eraseStop:" + i, "Remove stop", "minus")
            : "") +
          "</div>",
      )
      .join("")
  );
}
function stopsEdit(fn) {
  change((g) => {
    let p = get(selected, g).params;
    p.Stops = gradientStops(p);
    fn(p.Stops);
    const a = p.Stops,
      i = Math.min(a.length - 1, view("stop", 0)),
      old = a[i].at;
    a[i].at = Math.min(
      (a[i + 1]?.at ?? 1.001) - 0.001,
      Math.max((a[i - 1]?.at ?? -0.001) + 0.001, old),
    );
    if (!Number.isFinite(a[i].at)) a[i].at = gradientStops(get().params)[i].at;
    if (Math.abs(a[i].at - old) > 1e-10 || !Number.isFinite(old))
      toast("Position limited by neighboring stops.");
  });
  inspect(true);
}
function insertStop(x) {
  const list = gradientStops(get().params);
  if (list.length >= 64) return toast("Maximum 64 stops");
  if (x != null && list.some((s) => Math.abs(s.at - x) < 0.001)) return;
  stopsEdit((a) => {
    let j = 1;
    for (let i = 2; i < a.length; i++)
      if (a[i].at - a[i - 1].at > a[j].at - a[j - 1].at) j = i;
    let pos = x ?? (a[j].at + a[j - 1].at) / 2;
    a.push({ at: pos, color: "#df7748", mode: "Linear", mid: 0.5 });
    a.sort((a, b) => a.at - b.at);
    remember(
      "stop",
      a.findIndex((s) => s.at === pos),
    );
  });
}
function metric(m) {
  const { width: w, height: h } = $("before");
  return m.type === "Shape" && m.geometry === "Circle"
    ? [Math.min(w, h) / w, Math.min(w, h) / h]
    : [1, 1];
}
function transformAspect(l) {
  if (!operatorFlags(l)?.orientedArchive) return [1,1];
  const {width:w,height:h} = $("before");
  return [Math.min(w,h)/w, Math.min(w,h)/h];
}
function handles() {
  let el = $("handles"),
    l = get(),
    html = "";
  if (!el) return;
  const dot = (k, x, y) =>
    '<button data-handle="' +
    k +
    '" aria-label="' +
    k +
    '" style="left:' +
    100 * x +
    "%;top:" +
    100 * y +
    '%"></button>';
  if (!compare && selected && l) {
    let m = l.masks[maskIndex];
    if (m && ["Shape", "Gradient"].includes(m.type)) {
      let w = m.type === "Shape" ? m.size * m.aspect : m.feather / 2,
        h = m.type === "Shape" ? m.size : 0.15;
      const a = (m.angle * Math.PI) / 180,
        c = Math.cos(a),
        s = Math.sin(a);
      const [dx, dy] = metric(m);
      let pts = [
        [-w, -h],
        [w, -h],
        [w, h],
        [-w, h],
      ].map(([x, y]) => [
        m.x + dx * (x * c - y * s),
        m.y + dy * (x * s + y * c),
      ]);
      html =
        '<svg viewBox="0 0 1 1" preserveAspectRatio="none"><polygon points="' +
        pts.map((q) => q.join(",")).join(" ") +
        '"/></svg>';
      html +=
        dot("Move", m.x, m.y) +
        dot("Rotate", m.x + dx * s * (h + 0.05), m.y - dy * c * (h + 0.05));
      for (let [i, q] of pts.entries()) html += dot("Resize" + i, ...q);
    } else if (!m && l.id === 52) {
      let a = ["TL", "TR", "BR", "BL"].map((k) => [
        k,
        l.params[k + "X"],
        l.params[k + "Y"],
      ]);
      html =
        '<svg viewBox="0 0 1 1" preserveAspectRatio="none"><polygon points="' +
        a.map(([k, x, y]) => x + "," + y).join(" ") +
        '"/></svg>' +
        a.map((q) => dot(...q)).join("");
    } else if (
      !m &&
      l.params?.CenterX != null &&
      (l.id !== 41 || l.params.Mode === "Circle")
    ) {
      const [sx,sy] = transformAspect(l);
      const pin = key => dot(key, .5 + (l.params[key + "X"] - .5) * sx,
        .5 + (l.params[key + "Y"] - .5) * sy);
      html = pin("Center") + (l.id === 49 ? pin("Input") : "");
    }
  }
  el.innerHTML = html;
}
var pointer = 0;
function settle(ok) {
  const next = transient;
  transient = null;
  optionPreview = null;
  gesture = null;
  staged = null;
  if (ok && next && JSON.stringify(next.g) !== JSON.stringify(state().g)) {
    if (trial) trial.draft = next;
    else history.commit(next);
    invalidateRequests();
  }
}
function cancelGesture() {
  if (!gesture && !transient) return false;
  const el = gesture;
  if (el) {
    el.onpointermove = el.onlostpointercapture = null;
    if (el.hasPointerCapture(pointer)) el.releasePointerCapture(pointer);
  }
  pointer = 0;
  settle(false);
  inspect(true);
  preview();
  return true;
}
document.addEventListener(
  "keydown",
  (e) => {
    if (e.key === "Escape" && cancelGesture()) {
      e.stopImmediatePropagation();
      e.preventDefault();
    }
  },
  true,
);
document.addEventListener(
  "pointercancel",
  (e) => {
    if (!pointer || pointer === e.pointerId) cancelGesture();
  },
  true,
);
document.addEventListener(
  "pointerdown",
  (e) => {
    if (pointer && pointer !== e.pointerId) {
      e.stopImmediatePropagation();
      e.preventDefault();
    }
  },
  true,
);
// The hex swatch alone cannot round-trip a low-radius wheel (or a hue
// selected at radius zero). Preserve the exact edited coordinates.
function setWheel(p, key, h, r) {
  p[key] = wheelHex(h, r);
  (p.Wheels ??= {})[key] = [h, r];
}
function closedHue(l, points) {
  return operatorFlags(l ?? {})?.cyclicHue && points[0][0] === 0 &&
    points.at(-1)[0] === 100 && points[0][1] === points.at(-1)[1];
}
function curvePlot(l, key, points) {
  if (l?.id === 1 && operatorFlags(l)?.cyclicHue) {
    return hueCurve(points, key === "params.HueVsLight"
      ? l.params.LumaSoftness : l.params.HueSoftness);
  }
  return transfer(points, l?.params?.Interpolation);
}
function drag(element, e, fn) {
  if (e.button !== 0) return;
  e.preventDefault();
  let original = state(),
    next = null;
  gesture = element;
  pointer = e.pointerId;
  element.setPointerCapture(pointer);
  const rect = element.getBoundingClientRect();
  element.onpointermove = (ev) => {
    let g = structuredClone(original.g),
      l = get(selected, g);
    let x = clamp((ev.clientX - rect.left) / rect.width),
      y = clamp((ev.clientY - rect.top) / rect.height);
    if (ev.pointerId !== pointer || fn(l, x, y, ev) === false) return;
    try {
      validate(g);
    } catch {
      return;
    }
    if (!next) {
      next = { ...original, g, selection: l.uid };
      transient = next;
    } else next.g = g;
    handles();
    preview(12);
  };
  element.onlostpointercapture = () => {
    element.onpointermove = null;
    element.onlostpointercapture = null;
    pointer = 0;
    settle(true);
    if (next) {
      sync();
      let open = [...document.querySelectorAll(".curve")].map((e) => e.open);
      inspect(true);
      document.querySelectorAll(".curve").forEach((e, i) => (e.open = open[i]));
      preview();
    }
  };
}
$("handles").onpointerdown = (e) => {
  const key = e.target.dataset.handle;
  if (!key) return;
  drag($("handles"), e, (l, x, y) => {
    let m = l.masks[maskIndex];
    if (m && key !== "Move") {
      const [dx, dy] = metric(m);
      x = m.x + (x - m.x) / dx;
      y = m.y + (y - m.y) / dy;
    }
    if (!m) {
      if (l.id === 52) remember("tab", key);
      let k = key === "Center" ? "Center" : key;
      if (operatorFlags(l)?.orientedArchive || operatorFlags(l)?.axisStretch) {
        const [sx,sy] = transformAspect(l);
        const pos = (v,s) => .5 + Math.round(Math.max(-1,Math.min(1,(v-.5)/s))*200)/200;
        x = pos(x,sx);
        y = pos(y,sy);
      }
      l.params[k + "X"] = x;
      l.params[k + "Y"] = y;
    } else if (key === "Move") {
      m.x = x;
      m.y = y;
    } else if (key === "Rotate")
      m.angle = Math.round((Math.atan2(x - m.x, m.y - y) * 180) / Math.PI);
    else {
      let a = (m.angle * Math.PI) / 180,
        u = Math.abs((x - m.x) * Math.cos(a) + (y - m.y) * Math.sin(a)),
        v = Math.abs((y - m.y) * Math.cos(a) - (x - m.x) * Math.sin(a));
      if (m.type === "Gradient") m.feather = clamp(u * 2);
      else {
        m.size = Math.max(0.005, v);
        m.aspect = Math.max(0.1, clamp(u / m.size, 5));
      }
    }
  });
};
$("inspector").ondblclick = (e) => {
  if (e.target.id === "ramp") insertStop(e.offsetX / e.target.clientWidth);
};
$("inspector").onpointerdown = (e) => {
  const trash = e.target.closest("[data-op=remove]");
  if (trash && e.button === 0) {
    // Focus change commits the editor and rebuilds this DOM subtree.
    // Defer blur until a real click, preserving drag-away cancellation.
    trash.dataset.owner = get()?.uid;
    e.preventDefault();
    return;
  }
  const track = e.target.closest("[data-interval]");
  if (track) {
    if (track.closest("fieldset:disabled")) return;
    const keys = track.dataset.interval.split(","),
      c = specs[get().id].controls;
    let active;
    drag(track, e, (l, x) => {
      const fract = (k) => (l.params[k] - c[k].min) / (c[k].max - c[k].min);
      active ??=
        Math.abs(x - fract(keys[0])) < Math.abs(x - fract(keys[1])) ? 0 : 1;
      const k = keys[active],
        { min, max, step } = c[k];
      const value = +(
        min +
        Math.round((x * (max - min)) / step) * step
      ).toFixed(6);
      l.params[k] = Math.min(max, Math.max(min, value));
      track.style.setProperty(active ? "--b" : "--a", fract(k) * 100 + "%");
      $("inspector")
        .querySelectorAll('[data-field="params.' + k + '"]')
        .forEach((el) => {
          el.value = l.params[k];
          el.style.setProperty("--p", fract(k) * 100 + "%");
        });
    });
    track.onpointermove?.(e);
    return;
  }
  const pad = e.target.closest("[data-pad]");
  if (pad?.closest("fieldset:disabled")) return;
  if (pad) {
    const [key, ykey] = pad.dataset.pad.split(","),
      c = specs[get().id].controls;
    const quant = (v, k) =>
      +Math.min(
        c[k].max,
        c[k].min +
          Math.round((v * (c[k].max - c[k].min)) / c[k].step) * c[k].step,
      ).toFixed(6);
    drag(pad, e, (l, x, y) => {
      const h = ((Math.atan2(y - 0.5, x - 0.5) * 180) / Math.PI + 360) % 360,
        s = clamp(2 * Math.hypot(x - 0.5, y - 0.5));
      if (ykey) {
        const axis = (k, v) => {
          const input = panelControl(l, k, c[k]);
          if (l.id === 58 && l.params.NormalizedRegistration)
            return registrationValue(input, v, k.endsWith("Y"));
          if (!input.store) return quant(k === "CameraY" && operatorFlags(l)?.cameraPlane ? 1-v : v, k);
          const signed = (k.endsWith("Y") ? 1-v : v) * (input.max-input.min) + input.min;
          return input.store(+signed.toFixed(2));
        };
        l.params[key] = axis(key,x);
        l.params[ykey] = axis(ykey,y);
      } else if (c[key].type === "color") {
        const measured = operatorFlags(l)?.polarGrade;
        if (operatorFlags(l)?.orderedZones) {
          setWheel(l.params, key, Math.round(h) % 360, Math.round(s * 100) / 100);
          for (const el of pad.parentNode.querySelectorAll("[data-wheel]"))
            el.value = l.params.Wheels[key][+el.dataset.axis];
        } else l.params[key] = measured ? wheelHex(h, s) : tint(h, s);
        const [angle, radius] = measured ? (l.params.Wheels?.[key] ?? wheelPolar(l.params[key])) : [h, s];
        pad.nextElementSibling.textContent =
          Math.round(angle) + "° · " + Math.round(100 * radius) + "%";
      } else {
        const { min, max, step } = operatorFlags(l)?.cameraPlane
          ? panelControl(l, key, c[key])
          : c[key],
          angle = min < 0 && h > 180 ? h - 360 : h;
        l.params[key] = Math.min(
          max,
          Math.max(min, +(Math.round(angle / step) * step).toFixed(5)),
        );
      }
      pad.style.setProperty("--x", 100 * x + "%");
      pad.style.setProperty("--y", 100 * y + "%");
      for (const k of [key, ykey].filter(Boolean))
        $("inspector")
          .querySelectorAll('[data-field="params.' + k + '"]')
          .forEach((el) => {
            const display = controls["params."+k]?.show;
            el.value = display ? display(l.params[k]) : l.params[k];
          });
    });
    pad.onpointermove?.(e);
    return;
  }
  const el = e.target.closest("[data-curve],#ramp");
  if (!el) return;
  const { knot, stop, mid } = e.target.dataset;
  const curve = el.dataset.curve;
  if (curve && knot == null) {
    const rect = el.getBoundingClientRect(),
      x = +(100 * clamp((e.clientX - rect.left) / rect.width)).toFixed(2),
      y = +(100 * clamp(1 - (e.clientY - rect.top) / rect.height)).toFixed(2);
    return change((g) => {
      const a = get(selected, g).params[curve.slice(7)];
      if (a.some((q) => Math.abs(x - q[0]) < 0.01)) return;
      a.push([x, y]);
      a.sort((a, b) => a[0] - b[0]);
      remember(
        curve,
        a.findIndex((q) => q[0] === x),
      );
    });
  }
  if (knot != null) {
    remember(curve, +knot);
    el.parentElement
      .querySelectorAll(".row")
      .forEach((r, i) => (r.hidden = i !== +knot));
  }
  if (stop != null || mid != null) {
    const j = +(stop ?? mid);
    remember("stop", j);
    $("inspector")
      .querySelectorAll(".stop")
      .forEach((r, i) => (r.hidden = i !== j));
  }
  if (mid != null) {
    drag(el, e, (l, x, y, ev) => {
      const arr = (l.params.Stops = gradientStops(l.params)),
        a = arr[+mid],
        b = arr[+mid + 1];
      if (Math.abs(e.clientX - ev.clientX) < 2 && !transient) return false;
      a.mid = Math.max(0.01, Math.min(0.99, (x - a.at) / (b.at - a.at)));
      e.target.style.left = 100 * (a.at + (b.at - a.at) * a.mid) + "%";
      el.style.background = rampCSS(arr);
    });
    const end = el.onlostpointercapture;
    el.onlostpointercapture = () => {
      const click = !transient;
      end();
      if (click) toggleMid(+mid);
    };
  }
  if (knot != null)
    drag(el, e, (l, x, y) => {
      let a = l.params[el.dataset.curve.split(".")[1]],
        i = +knot;
      const linked = closedHue(l, a) && (i === 0 || i === a.length - 1);
      a[i] = [
        linked ? a[i][0] : Math.max(
          (a[i - 1]?.[0] ?? -0.01) + 0.01,
          Math.min(
            (a[i + 1]?.[0] ?? 100.01) - 0.01,
            Math.round(x * 10000) / 100,
          ),
        ),
        Math.round((1 - y) * 10000) / 100,
      ];
      if (linked) {
        const other = i === 0 ? a.length - 1 : 0;
        a[other][1] = a[i][1];
        el.querySelector('[data-knot="' + other + '"]').setAttribute("cy", (100 - a[i][1]) * 2.55);
      }
      e.target.setAttribute("cx", a[i][0] * 2.55);
      e.target.setAttribute("cy", (100 - a[i][1]) * 2.55);
      for (let z = 0; z < 2; z++)
        $("inspector").querySelector(
          '[data-point="' + el.dataset.curve + ":" + i + ":" + z + '"]',
        ).value = a[i][z];
      el.querySelector("polyline").setAttribute(
        "points",
        Array.from(
          curvePlot(l, el.dataset.curve, a),
          (v, j) => j + "," + (255 - v),
        ).join(" "),
      );
    });
  if (stop != null)
    drag(el, e, (l, x) => {
      let a = (l.params.Stops = gradientStops(l.params)),
        i = +stop;
      a[i].at = Math.max(
        (a[i - 1]?.at ?? -0.001) + 0.001,
        Math.min((a[i + 1]?.at ?? 1.001) - 0.001, x),
      );
      e.target.style.left = a[i].at * 100 + "%";
      el.style.background = rampCSS(a);
      for (const btn of el.querySelectorAll("[data-mid]")) {
        const j = +btn.dataset.mid;
        btn.style.left =
          100 * (a[j].at + a[j].mid * (a[j + 1].at - a[j].at)) + "%";
      }
    });
};

function toggleMid(i) {
  stopsEdit(
    (arr) => (arr[i].mode = arr[i].mode === "Smooth" ? "Linear" : "Smooth"),
  );
}
$("inspector").addEventListener("keydown", (e) => {
  const i = e.target.dataset.stop,
    m = e.target.dataset.mid;
  if (i == null && m == null) return;
  remember("stop", +(i ?? m));
  e.stopPropagation();
  if (m != null && e.key === "Enter") {
    e.preventDefault();
    return toggleMid(+m);
  }
  if (
    i != null &&
    ["Backspace", "Delete"].includes(e.key) &&
    gradientStops(get().params).length > 2
  )
    return stopsEdit((a) => a.splice(+i, 1));
  if (!["ArrowLeft", "ArrowRight"].includes(e.key)) return;
  e.preventDefault();
  const d = e.key === "ArrowLeft" ? -0.01 : 0.01;
  stopsEdit((a) => {
    if (i != null) a[i].at = clamp(a[i].at + d);
    else a[m].mid = Math.max(0.01, clamp(a[m].mid + d, 0.99));
  });
  $("ramp")
    .querySelector(
      i != null ? '[data-stop="' + i + '"]' : '[data-mid="' + m + '"]',
    )
    ?.focus();
});
function duplicate() {
  let [parent, j] = parts(),
    copy = structuredClone(get());
  identify([copy], true);
  change(
    (g) => get(parent, g).layers.splice(j + 1, 0, copy),
    join(parent, j + 1),
  );
}
function removeLayer(uid = get()?.uid) {
  if (trial || maskIndex != null)
    return toast("Finish the preset trial or select the parent layer first.");
  if (!uid) return;
  clearTimeout(hoverTimer);
  if (gesture || optionPreview) cancelGesture();
  else if (transient) settle(true);
  const path = locate(history.value.g, uid);
  if (path == null) return;
  selected = path;
  let [parent, j] = parts();
  change((g) => get(parent, g).layers.splice(j, 1), parent);
}
function addMask(type) {
  change((g) => get(selected, g).masks.push(mask(type)));
  select(selected, get().masks.length - 1);
}
function menu(e, entries) {
  const panel = $("menu");
  panel.innerHTML = entries
    .map(
      ([name], i) => '<button data-item="' + i + '">' + esc(name) + "</button>",
    )
    .join("");
  panel.onclick = (event) => {
    let i = event.target.closest("button")?.dataset.item;
    if (i == null) return;
    panel.hidePopover();
    entries[i][1]();
    if (!dialog.open) panel.restoreFocus?.();
  };
  const uid = get()?.uid;
  const mi = maskIndex;
  panel.restoreFocus = () => focusLayer("more", uid, mi);
  panel.showPopover();
  panel.querySelector("button")?.focus();
  panel.style.left =
    Math.max(
      0,
      Math.min(
        e.clientX || e.anchor?.left || 0,
        innerWidth - panel.offsetWidth - 5,
      ),
    ) + "px";
  panel.style.top =
    Math.max(
      0,
      Math.min(
        e.clientY || e.anchor?.bottom || 0,
        innerHeight - panel.offsetHeight - 5,
      ),
    ) + "px";
}
const maskMenu = (e) =>
  menu(
    e,
    ["Shape", "Gradient", "Range", "Color"].map((t) => [t, () => addMask(t)]),
  );
function maskRows(l, k, depth) {
  return l.masks
    .map(
      (m, i) =>
        '<div data-parent="' +
        k +
        '" data-mi="' +
        i +
        '" class="layer maskRow ' +
        (k === selected && maskIndex === i ? "chosen " : "") +
        (m.enabled ? "" : "muted") +
        '" style="--depth:' +
        (depth + 1) +
        '"><button data-op="select"><b>' +
        m.type +
        "</b><small>" +
        m.operation +
        "</small></button>" +
        btn("view", "View mask", "blend") +
        btn("toggle", "Toggle mask", m.enabled ? "eye" : "eye-off") +
        btn("more", "Mask menu", "ellipsis") +
        "</div>",
    )
    .reverse()
    .join("");
}
function select(k, mi = null) {
  const was = previewMask || debug;
  debug = null;
  previewMask = false;
  selected = k;
  maskIndex = mi;
  rememberMask();
  state().selection = get()?.uid;
  tree();
  inspect();
  if (was) preview();
  if (mobile()) panel("right");
}
// Commit a dirty inspector only on an actual action. Its blur can replace
// every row. Locate the owner again by UID instead of trusting a stale path.
$("layers").addEventListener("pointerdown", (e) => {
  if (
    e.button === 0 &&
    e.target.closest("button") &&
    // Keep native row dragging off the eye. A small move inside the
    // button otherwise starts a drag and suppresses the click.
    (e.target.closest('[data-op="eye"], [data-op="toggle"]') ||
      $("inspector").contains(document.activeElement))
  )
    e.preventDefault();
});
function layerAction(e) {
  e.anchor = e.target.closest("button")?.getBoundingClientRect();
  let row = e.target.closest(".layer");
  if (!row) return;
  let { parent, path, mi } = row.dataset,
    k = path || parent,
    op =
      e.type === "contextmenu"
        ? "more"
        : e.target.closest("button")?.dataset.op;
  e.preventDefault();
  const owner = row.dataset.uid || get(k)?.uid;
  if ($("inspector").contains(document.activeElement))
    document.activeElement.blur();
  k = locate(state().g, owner);
  if (k == null) return;
  if (parent != null) {
    const i = +mi;
    if (op === "toggle") {
      change((g) => {
        let m = get(k, g).masks[i];
        m.enabled = !m.enabled;
      });
      focusLayer("toggle", get(k).uid, i);
      return;
    }
    if (op === "view") {
      let on = previewMask && selected === k && maskIndex === i;
      select(k, i);
      previewMask = !on;
      rememberMask();
      focusLayer("view", get(k).uid, i);
      preview();
      return;
    }
    select(k, i);
    if (op === "select") focusLayer("select", get(k).uid, i);
    if (op === "more")
      menu(e, [
        ...["Add", "Subtract", "Intersect"].map((t) => [
          t,
          () => {
            change((g) => (get(k, g).masks[i].operation = t));
            select(k, i);
          },
        ]),
        [
          "Duplicate mask",
          () =>
            change((g) =>
              get(k, g).masks.push(structuredClone(get(k, g).masks[i])),
            ),
        ],
        ["Remove mask", () => change((g) => get(k, g).masks.splice(i, 1))],
      ]);
    return;
  }
  if (op === "fold") {
    select(k);
    const id = owner;
    if (folds.has(id)) folds.delete(id);
    else folds.add(id);
    tree();
    focusLayer("fold", id);
    return;
  }
  if (op === "eye") {
    change((g) => (get(k, g).enabled = !get(k, g).enabled));
    focusLayer("eye", get(k).uid);
    return;
  }
  select(k);
  if (op === "select") focusLayer();
  if (op === "more")
    menu(e, [
      ...(get().id === 37 ? [] : [["Add mask", () => maskMenu(e)]]),
      ...["duplicate", "lower", "raise", "bottom", "top"].map((id) => [
        caption(command(id)),
        () => execute(command(id)),
      ]),
      [
        "Rename",
        () => {
          panel("right");
          $("rename")?.select();
        },
      ],
      [caption(command("remove")), () => removeLayer(owner)],
    ]);
}
$("layers").onclick = $("layers").oncontextmenu = layerAction;
$("layers").ondblclick = (e) => {
  if (e.target.closest("[data-path]")) $("rename")?.select();
};

function move(to) {
  let [parent, i] = parts(),
    list = get(parent).layers;
  if (i === to || to < 0 || to >= list.length) return;
  change(
    (g) => {
      let a = get(parent, g).layers;
      a.splice(to, 0, ...a.splice(i, 1));
    },
    join(parent, to),
  );
}
let dragging;
$("layers").ondragstart = (e) => {
  dragging = e.target.dataset.path;
  e.dataTransfer.setData("text/plain", dragging);
};
$("layers").ondragover = (e) => {
  if (dragging) e.preventDefault();
};
$("layers").ondrop = (e) => {
  e.preventDefault();
  let path = e.target.closest("[data-path]")?.dataset.path;
  if (path && dragging) {
    selected = dragging;
    let [p] = parts();
    if (path === join(p, +path.split(".").pop())) move(+path.split(".").pop());
    else toast("Move within the same group.");
  }
  dragging = null;
};
$("layers").ondragend = () => (dragging = null);

const number = (min = 0, max = 1, step = 0.01, unit = "") => ({
  type: "number",
  min,
  max,
  step,
  unit,
});
let controls = {},
  staged;
function field(key, c, v, label = c.label || key) {
  controls[key] = c;
  const tool = get()?.id != null ? specs[get().id].name : "Layer";
  let tag =
      ' data-field="' +
      key +
      '" aria-label="' +
      esc(tool + " · " + label + (c.unit ? " (" + c.unit + ")" : "")) +
      '" ',
    name =
      "<span>" +
      esc(label) +
      (c.unit ? " <small>" + esc(c.unit) + "</small>" : "") +
      "</span>";
  if (c.type === "number") {
    let bounds =
      ' min="' +
      c.min +
      '" max="' +
      c.max +
      '" step="' +
      c.step +
      '" value="' +
      v +
      '" ';
    return (
      '<div class="control">' +
      name +
      '<input type="range" ' +
      tag +
      bounds +
      ' style="--p:' +
      (100 * (v - c.min)) / (c.max - c.min) +
      '%"><input type="number" ' +
      tag +
      bounds +
      "></div>"
    );
  }
  if (c.type === "swatches")
    return "<div data-colors>" + colorFields(get().params) + "</div>";
  if (c.type === "patterns")
    return (
      '<details data-section="' +
      get().uid +
      '.tones"><summary>' +
      v.length +
      '/38 density tones</summary><div class="patterns" aria-label="Density patterns">' +
      Array.from(
        { length: 38 },
        (_, i) =>
          '<button aria-pressed="' +
          v.includes(i) +
          '" title="Density ' +
          i +
          '/37" data-op="pattern:' +
          i +
          '" style="--tone:' +
          i / 37 +
          '">' +
          (i + 1) +
          "</button>",
      ).join("") +
      "</div></details>"
    );
  if (c.type === "scan")
    return (
      (state().assets?.[v]
        ? '<img class="scanThumb" alt="Texture" src="' +
          esc(state().assets[v].data) +
          '">' +
          btn("removeScan", "Remove asset", "trash-2")
        : "") +
      '<div class="row"><button data-op="scan">' +
      (v ? (state().assets?.[v] ? "Replace" : "Relink") : "Load scan") +
      "</button><b>" +
      esc(state().assets?.[v]?.name || v || "Choose PNG or JPEG") +
      "</b></div>"
    );
  if (c.type === "stops") return gradientUI(v);
  if (c.type === "curve") {
    const linked = closedHue(get(), v);
    let points = Array.from(
      curvePlot(get(), key, v),
      (y, x) => x + "," + (255 - y),
    ).join(" ");
    return (
      '<details class="curve" ' +
      (get()?.id === 2 ? "open" : "") +
      "><summary>" +
      name +
      '</summary><svg data-curve="' +
      key +
      '" viewBox="0 0 255 255" preserveAspectRatio="none"><polyline points="' +
      points +
      '"/>' +
      v
        .map(
          ([x, y], i) =>
            '<circle tabindex="0" role="button" aria-label="Point ' +
            (i + 1) +
            ", input " +
            x +
            ", output " +
            y +
            '" data-knot="' +
            i +
            '" cx="' +
            x * 2.55 +
            '" cy="' +
            (100 - y) * 2.55 +
            '" r="6"/>',
        )
        .join("") +
      "</svg><small>Input / Output · %" +
      (linked ? " · 0° and 360° linked" : "") + "</small>" +
      v
        .map(
          ([x, y], i) =>
            "<div " +
            (i === Math.min(view(key, 1), v.length - 1) ? "" : "hidden") +
            ' class="row">' +
            [x, y]
              .map(
                (value, j) =>
                  '<input aria-label="' +
                  label +
                  " " +
                  (j ? "Y" : "X") +
                  '" data-point="' +
                  key +
                  ":" +
                  i +
                  ":" +
                  j +
                  (linked && !j && (i === 0 || i === v.length - 1) ? '" readonly' : '"') +
                  ' type="number" step=".01" min="0" max="100" value="' +
                  value +
                  '">',
              )
              .join("") +
            (v.length > 2 && !(linked && (i === 0 || i === v.length - 1))
              ? btn("deletePoint:" + key + ":" + i, "Remove point", "minus")
              : "") +
            "</div>",
        )
        .join("") +
      btn("point:" + key, "Add point", "plus", "Add point") +
      "</details>"
    );
  }
  let el =
    c.type === "select"
      ? "<select " + tag + ">" + opts(c.options, v) + "</select>"
      : c.type === "boolean"
        ? '<input type="checkbox" ' + tag + (v ? " checked" : "") + ">"
        : ["params.Offsets", "params.Text"].includes(key)
          ? '<textarea rows="5" ' + tag + ">" + esc(v) + "</textarea>"
          : '<input type="' + c.type + '" ' + tag + ' value="' + esc(v) + '">';
  return '<label class="control other">' + name + el + "</label>";
}
const choose = (options) => ({ type: "select", options });
const modeTitle = {
  direct: "Still",
  seed: "Fixed state",
  history: "Simulated history",
  motion: "Motion only",
};
function measuredDither(l) {
  const params = observedDither[l.slot];
  return operatorFlags(l)?.dither4 ? ditherStep(params) : params;
}
function inspectorPalette(p) {
  return staticPalette({ ...p, ...operatorFlags(get()) });
}
function swatches(p) {
  if (!p.Palette.startsWith("Adaptive")) return inspectorPalette(p);
  const committed = trial?.draft || history.value,
    assets = usedAssets(committed.g);
  return lastFull &&
    lastFull.source === committed.source &&
    lastFull.sig === signatureOf(committed.g) &&
    Object.keys({ ...assets, ...lastFull.assets }).every(
      (k) => assets[k] === lastFull.assets[k],
    )
    ? (lastFull.palettes?.[get()?.uid]?.slice() ?? [])
    : [];
}
function paletteBar(colors) {
  return colors.length
    ? '<span style="display:flex;height:12px;flex:1" aria-label="Resolved palette">' +
        colors
          .map((c) => '<i style="flex:1;background:' + c + '"></i>')
          .join("") +
        "</span>"
    : "";
}
function colorFields(p) {
  const colors = swatches(p);
  if (!colors.length) return "<small>Waiting for active layer</small>";
  const index = Math.min(view("swatch", 0), colors.length - 1);
  return (
    '<div class="swatchList">' +
    colors
      .map(
        (v, i) =>
          '<input type="color" aria-label="Swatch ' +
          (i + 1) +
          '" data-swatch="' +
          i +
          '" title="' +
          v +
          '" value="' +
          v +
          '">',
      )
      .join("") +
    '</div><div class="row">' +
    `<input type="text" style="min-width:0;flex:1" data-swatch-code="${index}" aria-label="HEX or RGB" title="#rrggbb or rgb(0, 0, 0)" value="${colors[index]}">` +
    btn("newColor", "Add swatch", "plus") +
    btn("dropColor", "Remove selected swatch", "minus") +
    "<small>" +
    colors.length +
    "/18</small></div>"
  );
}
function refreshPalette() {
  const p = get()?.params;
  const el = $("inspector").querySelector("[data-colors]");
  if (
    !el ||
    get()?.id !== 30 ||
    optionPreview ||
    el.contains(document.activeElement)
  )
    return;
  el.innerHTML = colorFields(p);
  const bar = $("inspector").querySelector("[data-active-palette]");
  if (bar) bar.innerHTML = paletteBar(swatches(p));
}
function editColors(fn) {
  if (
    get()?.params?.Palette?.startsWith("Adaptive") &&
    (busy || !lastFull || lastFull.sig !== lastImage?.sig)
  ) {
    toast("Wait for the full palette");
    return;
  }
  const a = swatches(get().params);
  if (!a.length) return;
  fn(a);
  if (a.length < 1 || a.length > 18) return;
  change((g) => {
    const p = get(selected, g).params;
    p.Palette = "Custom";
    p.Colors = Math.max(2, a.length);
    p.Swatches = a;
  });
}
const thumbs = new Map();
function sampleOption(key, value, p) {
  if (key === "Palette") {
    const colors =
      value === "Custom" && p.Palette !== "Custom"
        ? swatches(p)
        : inspectorPalette({ ...p, Palette: value });
    return paletteBar(value === p.Palette ? swatches(p) : colors);
  }
  const flags = operatorFlags(get());
  // v4 and v5 differ in screen rank and phase, even at the same label.
  const id = key + value + (flags?.dither5 ? ":5" : flags?.dither4 ? ":4" : ":old");
  if (!thumbs.has(id)) {
    const c = document.createElement("canvas"),
      w = (c.width = 96),
      h = (c.height = 40),
      ctx = c.getContext("2d"),
      img = ctx.createImageData(w, h);
    for (let i = 0; i < w * h; i++) {
      const v = ((i % w) / (w - 1)) * 255;
      img.data.set([v, v, v, 255], i * 4);
    }
    const settings = {
      ...defaults(30),
      ...flags,
      Palette: "Mono",
      Scale: 1,
      Gamma: 1,
      Strength: 1,
      Colors: 2,
      [key]: value,
    };
    img.data.set(bitmap(30, img.data, w, h, settings));
    ctx.putImageData(img, 0, 0);
    if (thumbs.size >= 80) thumbs.delete(thumbs.keys().next().value);
    thumbs.set(id, c.toDataURL());
  }
  return '<img alt="" src="' + thumbs.get(id) + '">';
}
function tools(l, f) {
  const p = l.params,
    k = f.key,
    c = f.control,
    a = p[k],
    v = f.axis[1];
  const fraction = (k) => {
    const field = panelControl(l,k,specs[l.id].controls[k]);
    const value = field.show ? field.show(p[k]) : p[k];
    const pos = (value-field.min)/(field.max-field.min);
    return k.endsWith("Y") && (field.show || (l.id === 58 && p.NormalizedRegistration) || (k === "CameraY" && operatorFlags(l)?.cameraPlane)) ? 1-pos : pos;
  };
  if (["wheel", "xy", "angle"].includes(f.widget)) {
    const [h, s] = f.widget === "wheel"
        ? (operatorFlags(l)?.polarGrade ? (p.Wheels?.[k] ?? wheelPolar(a)) : polar(a))
        : [a, 1],
      x = v ? fraction(k) : 0.5 + 0.48 * s * Math.cos((h * Math.PI) / 180),
      y = v ? fraction(v) : 0.5 + 0.48 * s * Math.sin((h * Math.PI) / 180);
    return (
      '<div class="axisPad ' +
      f.widget +
      '" data-pad="' +
      f.axis.join(",") +
      '" style="--x:' +
      100 * x +
      "%;--y:" +
      100 * y +
      '%"></div>' +
      (f.widget === "wheel"
        ? "<small>" + Math.round(h) + "° · " + Math.round(s * 100) + "%</small>"
        : "") +
      (f.widget === "wheel" && operatorFlags(l)?.orderedZones
        ? '<div class="row">' + ["Radius", "Hue °"].map((label, i) =>
            '<label>' + label + '<input type="number" aria-label="' + k + ' ' + label +
            '" data-wheel="' + k + '" data-axis="' + (1 - i) + '" min="0" max="' +
            (i ? '360" step="1' : '1" step="0.01') + '" value="' + (i ? h : s) +
            '"></label>').join("") + "</div>"
        : "")
    );
  }
  if (f.widget === "range")
    return (
      '<div class="interval" data-interval="' +
      f.axis.join(",") +
      '" style="--a:' +
      fraction(k) * 100 +
      "%;--b:" +
      fraction(v) * 100 +
      '%"></div>'
    );
  if (l.id === 30 && k === "Scale" && operatorFlags(l)?.dither4) {
    const buttons = [1, 2, 3, 4].map(step => {
      const pitch = ditherStep({ Scale: step }).Scale;
      return '<button data-op="ditherStep:' + step + '" aria-pressed="' +
        (p.Scale === pitch) + '">' + step + ' · ' + pitch + ' px</button>';
    });
    return '<small>Pixel Step</small><div class="segments">' + buttons.join("") + "</div>";
  }
  if (f.widget === "segment" || f.widget === "gallery") {
    const gallery = f.widget === "gallery";
    const choiceLabel = value => {
      if (l.id !== 30 || k !== "Pattern" || !operatorFlags(l)?.dither4) return value;
      const id = Object.keys(screens).find(i => screens[i] === value);
      return id == null ? value + " · Raster" : id + " · " + value;
    };
    const options = (k === "GrainStock" ? grainControl(l, c) : c).options
      .map(
        (o, i) =>
          '<button data-choice="' +
          k +
          '" data-opt="' +
          i +
          '" aria-pressed="' +
          (o === a) +
          '">' +
          (gallery ? sampleOption(k, o, p) : "") +
          esc(choiceLabel(o)) +
          "</button>",
      )
      .join("");
    if (gallery)
      return (
        '<details class="gallery" data-section="' +
        l.uid +
        "." +
        k +
        '" ' +
        (folded.get(l.uid + "." + k) === false ? "open" : "") +
        "><summary>" +
        esc(c.label || k) +
        " · " +
        esc(choiceLabel(a)) +
        (k === "Palette"
          ? '<span data-active-palette style="display:flex;flex:1">' +
            paletteBar(swatches(p)) +
            "</span>"
          : sampleOption(k, a, p)) +
        '</summary><div class="choiceGrid">' +
        options +
        "</div></details>"
      );
    return (
      "<small>" +
      esc(c.label || k) +
      '</small><div class="segments">' +
      options +
      "</div>"
    );
  }
  if (c.type === "color" && k.includes("Ink"))
    return (
      '<details><summary>Raster inks</summary><div class="segments">' +
      Object.entries([58,60].includes(l.id) ? { ...risographInks, ...namesInk } : namesInk)
        .map(
          ([name, v]) =>
            '<button style="border-left:8px solid ' +
            v +
            '" data-ink="' +
            v +
            '" data-target="' +
            k +
            '">' +
            name +
            "</button>",
        )
        .join("") +
      "</div></details>"
    );
  return "";
}
import { toolTabs, included } from "./inspector.js";
// Keep the broad storage contract for saved Raster controls. A fresh
// instrument uses the observed panel travel, including normalized dispersion.
import { priorLensControls, tileV2Controls, priorGridControls, screenPanelControl } from "./spec.js";
function panelControl(l, key, c) {
  if (l.id === 60 && !l.archived && !l.legacy9 && !l.legacy10) return screenPanelControl(key, c);
  const mode = operatorFlags(l);
  if(l.id===66){
    if(!mode?.irisBlur)return priorLensControls[key];
    if(key==="CenterY")return {...c,min:-1,max:0,show:v=>-v,store:v=>-v};
  }
  if(l.id===35){
    if(!mode?.tileSpace)return priorGridControls[key];
    if(!mode.tileSignal)c=tileV2Controls[key];
    if(l.params.Layout==="Tiles" && (key==="StretchX"||key==="StretchY")){
      const sign=key==="StretchY"?-1:1;
      return {...c,label:"UV stretch "+key.at(-1),min:Math.min(-3,sign*Math.log2(l.params[key])),max:Math.max(3,sign*Math.log2(l.params[key])),step:.01,
        show:v=>+(sign*Math.log2(v)).toFixed(6),store:v=>2**(sign*v)};
    }
    if(key==="ShowVisible"&&l.params.Layout==="Tiles")return {...c,label:"Guides on revealed tiles"};
  }
  if (l.id === 58) return registrationControl(l.params, key, c);
  if ((mode?.orientedArchive || mode?.axisStretch) && /^(Input|Center)[XY]$/.test(key)) {
    const limit = mode.orientedArchive ? 2 : 1;
    const sign = key.endsWith("Y") ? -1 : 1;
    return { ...c, min:-limit, max:limit, step:.01, unit:"",
      label:(mode.axisStretch ? "Aberration center " : key.startsWith("Input") ? "Input center " : "Output center ") + key.at(-1),
      show:v => +((2*v-1)*sign).toFixed(6), store:v => (1+sign*v)/2 };
  }
  if (l.id === 30 && mode?.dither4) {
    if (key === "Scale") return { ...c, label: "Pixel pitch", unit: "px" };
    if (key === "Strength") return { ...c, label: "Dither strength" };
    if (key === "Colors") return { ...c, label: "Color count" };
    if (key === "Gamma") return { ...c, label: "Gamma" };
  }
  if (mode?.orientedArchive) {
    if (key === "Scale")
      return { ...c, min:-3, max:3, step:.01, label:"Scale amount", unit:"",
        show:v => +Math.log2(v).toFixed(6), store:v => 2**v };
    if (key === "Rotation" || key === "AxisAngle")
      return { ...c, min:0, max:360, show:v => v<0 ? 360+v : v, store:v => v>180 ? v-360 : v };
    if (key === "Axes") return { ...c, label:"Symmetry axes" };
    if (key === "Mirror" || key === "Transparent") return { ...c, label:c.label+" · Raster" };
  }
  if (l.id === 52 && !mode?.cameraPlane) {
    if (key === "DepthValue") return { ...c, min:0, max:1 };
    if (key === "DepthRange") return { ...c, min:.001, max:1, step:.001 };
  }
  if (mode?.cameraPlane) {
    const labels = {CameraX:"Camera position X",CameraY:"Camera position Y",FOV:"Field of view",
      DepthKey:"Depth-based alpha",DepthValue:"Depth key value",DepthInvert:"Invert depth"};
    if (labels[key]) return { ...c, label:labels[key] };
    if (key === "RotateZ") return { ...c, min:Math.min(-90,l.params[key]),max:Math.max(90,l.params[key]) };
  }
  if ((mode?.cameraPlane || mode?.orientedArchive) && key === "BackgroundAlpha")
    return { ...c,label:"Background opacity" };
  if (mode?.axisStretch && key === "Stretch")
    return { ...c, label:"Stretch ratio",max:Math.max(2,l.params[key]) };
  if (l.id === 1 && operatorFlags(l)?.cyclicHue) {
    const labels = { HueVsLight: "Hue vs Luminance", HueVsHue: "Hue vs Hue",
      HueVsSaturation: "Hue vs Saturation", HueSoftness: "Hue softness",
      LumaSoftness: "Luma softness" };
    if (labels[key]) return { ...c, label: labels[key] };
  }
  if (l.id === 12 && !l.operatorVersion) return priorThermalControls[key];
  if (l.id === 44 && key === "Amount" && operatorFlags(l)?.scanXY)
    return scanTravel;
  if (l.id === 13) {
    if (operatorFlags(l)?.thresholdInk) {
      if (key === "Distance") return { ...c, unit: "/255" };
      if (key === "Offset")
        return { ...c, min: Math.min(l.params.Offset, 0), unit: "" };
      if (key === "Outline")
        return { ...c, max: Math.max(10, l.params.Outline) };
    } else if (!l.operatorVersion) {
      if (key === "Mode" || key === "OutlineType")
        return { ...c, options: c.options.slice(0, 3) };
    }
  }
  // Native Noise has hundredths. Retain the extended travel when a
  // saved Raster value exceeds 3, without changing the storage schema.
  if (
    l.id === 76 &&
    l.operatorVersion === 4 &&
    !l.legacy9 &&
    !l.legacy10 &&
    ["Shadows", "Mids", "Highlights"].includes(key) &&
    l.params[key] <= 1
  )
    return { ...c, max: 1 };
  if (l.id === 72 && l.operatorVersion === 2 && key === "Radius")
    return {
      ...c,
      min: l.params.Radius < 0.3 ? c.min : 0.3,
      max: l.params.Radius > 50 ? c.max : 50,
    };
  if (l.id === 7 && key === "Gamma" && !l.operatorVersion)
    return { ...c, min: 0.1, max: 3 };
  if (l.id === 76 && key === "Size")
    return { ...c, max: l.params.Size > 3 ? c.max : 3, step: 0.01 };
  if (l.legacy10) {
    if (l.id === 28 && key === "Wobble") return { ...c, max: 100 };
    return c;
  }
  if (l.id === 40 && key === "Stretch") return { ...c, max: 2 };
  if (l.id === 42) {
    const overrides = {
      Facets: { min: 3, max: 16 },
      Scale: { min: 1, label: "Size" },
      Chroma: { max: 1, label: "Dispersion" },
      TiltX: { step: 1 },
      TiltY: { step: 1 },
      Seed: { max: 100 },
    };
    if (overrides[key]) return { ...c, ...overrides[key] };
  }
  return c;
}
function inspectorFields(spec, l, p) {
  const tabs = toolTabs(l.id),
    active = view("tab", tabs?.[0]);
  let html = tabs
    ? '<div class="segments subTabs">' +
      tabs
        .map((k) => {
          const plate = l.id === 60 || l.id === 58,
            col = l.id === 60 ? p[k + "Ink"] : p["Ink" + k],
            on = l.id === 60 ? p[k] : p["Enable" + k];
          return (
            '<button data-tab="' +
            k +
            '" aria-pressed="' +
            (k === active) +
            '" ' +
            (plate ? 'style="border-top:4px solid ' + col + '"' : "") +
            ">" +
            k +
            (plate && !on ? " · off" : "") +
            "</button>"
          );
        })
        .join("") +
      "</div>"
    : "";
  for (const group of contracts[l.id]) {
    if (l.id === 0 && tabs.includes(group.title) && group.title !== active)
      continue;
    if (group.title.startsWith("Plate ") && group.title !== "Plate " + active)
      continue;
    const contents = group.fields
      .filter(
        (f) =>
          included(l, f) &&
          (l.id !== 2 ||
            active === f.key ||
            f.key === "Interpolation" ||
            f.key === "ApplyMode") &&
          (l.id !== 52 || group.role !== "corners" || f.key.startsWith(active)),
      )
      .map((f) => {
        const k = f.key,
          reason =
            (l.legacy10 && f.control.since === 11) ||
            (l.legacy9 &&
              (f.control.since === 10 ||
                (l.id === 75 &&
                  p.Source !== "Scan" &&
                  ["Fit", "Zoom"].includes(k))))
              ? "Preserving legacy rendering. Reset this effect to use the current controls."
              : k === "AxisAngle" && operatorFlags(l)?.orientedArchive
                ? null
                : k === "Seed" && operatorFlags(l)?.screenedKey ? false : inactive(l.id, k, p),
          c = panelControl(l, k, f.control);
        const control = field(
          "params." + k,
          c,
          debugKeys.has(k) ? debug?.uid === l.uid && debug.key === k : c.show ? c.show(p[k]) : p[k],
          l.id === 27 && k === "Pattern"
            ? "Weave"
            : l.id === 75 && k === "InternalBlend"
              ? "Source ↔ image"
              : c.label || k,
        );
        const s =
          tools(l, f) +
          (["segment", "gallery"].includes(f.widget) ? "" : control);
        return (
          '<div data-contract="' +
          esc(f.id) +
          '" title="' +
          esc(f.hint) +
          '">' +
          (reason
            ? "<fieldset disabled>" +
              s +
              "<small>" +
              esc(reason) +
              "</small></fieldset>"
            : s) +
          "</div>"
        );
      })
      .join("");
    if (!contents) continue;
    const key = l.uid + "." + group.role;
    html +=
      '<details class="toolGroup" data-section="' +
      key +
      '" ' +
      ((folded.get(key) ?? group.fields[0].collapsed) ? "" : "open") +
      "><summary>" +
      esc(group.title) +
      "</summary>" +
      contents +
      "</details>";
  }
  for (const [id, key, title] of [
    [66, "PreviewAperture", "Preview aperture"],
    [66, "PreviewFocus", "Preview focus"],
    [65, "PreviewTexture", "Preview texture"],
  ])
    if (id === l.id)
      html +=
        '<button data-op="debug:' +
        key +
        '" aria-pressed="' +
        (debug?.key === key) +
        '">' +
        title +
        "</button>";
  if (
    l.id === 2 &&
    Object.hasOwn(observedKnots, l.slot) &&
    Object.keys(observedKnots[l.slot]).some(
      (k) =>
        JSON.stringify(l.params[k]) !==
        JSON.stringify(observedKnots[l.slot][k]),
    )
  )
    html += btn(
      "observedKnots",
      "Replace all four curves using panel measurements. Saved native state unknown.",
      "sliders-horizontal",
      "Try observed knots · approx.",
    );
  if (l.id === 30 && Object.hasOwn(observedDither, l.slot)) {
    const values = measuredDither(l);
    if (Object.keys(values).some((k) => values[k] !== p[k])) {
      html += btn(
        "observedDither",
        "Use panel values for pixel step, gamma and strength where observed. Pattern, distance and palette stay unchanged.",
        "sliders-horizontal",
        "Try measured step " + values.Scale + " px · approx.",
      );
    }
  }
  return html;
}
$("inspector").addEventListener(
  "toggle",
  (e) => {
    if (e.target.dataset.section && e.target.isConnected) {
      folded.set(e.target.dataset.section, !e.target.open);
      persistViews();
    }
  },
  true,
);
$("inspector").addEventListener(
  "scroll",
  (e) => {
    const el = e.currentTarget;
    if (el.dataset.uid && get()?.uid)
      remember("scroll." + el.dataset.uid, el.scrollTop);
  },
  { passive: true },
);
function inspect(keep = false) {
  const focused = document.activeElement?.dataset;
  const token = ["choice", "stop", "knot", "point"].find(
    (k) => focused?.[k] != null,
  );
  const curve = document.activeElement?.closest("svg")?.dataset.curve;
  const box = $("inspector"),
    scroll = box.scrollTop,
    l = get();
  controls = {};
  staged = null;
  handles();
  if (!selected || !l) {
    box.innerHTML = "<p>Layer controls appear here.</p>";
    return;
  }
  const scope = l.uid + "." + (maskIndex ?? "main");
  keep ||= box.dataset.uid === scope;
  box.dataset.uid = scope;
  let spec = specs[l.id],
    p = l.params;
  let html =
    '<div class="row bar">' +
    icon(l.layers ? "folder" : "sliders-horizontal") +
    "<strong>" +
    esc(l.name) +
    '</strong><div class="spacer"></div>' +
    btn("up", "Move up", "arrow-up") +
    btn("down", "Move down", "arrow-down") +
    btn("duplicate", "Duplicate", "copy") +
    btn("remove", "Delete", "trash-2") +
    '</div><div class="pad">';
  if (l.id === 37) {
    box.innerHTML = html + "<p>" + spec.description + "</p></div>";
    icons();
    return;
  }
  const wrapper = mobile() && spec;
  if (wrapper)
    html +=
      '<details class="layerScope" data-section="' +
      l.uid +
      '.wrapper" ' +
      (folded.get(l.uid + ".wrapper") === false ? "open" : "") +
      "><summary>Layer · " +
      esc(l.blend) +
      " · " +
      Math.round(l.opacity * 100) +
      "% · Masks " +
      l.masks.length +
      "</summary>";
  html +=
    field(
      "blend",
      choose(modes.filter((k) => k !== "Add" || l.blend === "Add")),
      l.blend,
      "Layer ↔ stack",
    ) + field("opacity", number(), l.opacity, "Opacity");
  html +=
    '<div class="section">Masks <small>' +
    l.masks.length +
    '</small><div class="spacer"></div>' +
    (l.masks.length
      ? btn("preview", "Mask preview", previewMask ? "eye-off" : "eye")
      : "") +
    btn("mask", "Add mask", "plus") +
    "</div>";
  if (wrapper) html += "</details>";
  if (maskIndex != null && l.masks[maskIndex]) {
    html =
      '<div class="row bar"><button data-op="parent">‹ ' +
      esc(l.name) +
      "</button><strong>" +
      l.masks[maskIndex].type +
      ' mask</strong><div class="spacer"></div>' +
      btn("preview", "View mask", "blend") +
      '</div><div class="pad">';
    for (let [i, m] of l.masks.entries()) {
      if (i !== maskIndex) continue;
      html +=
        '<div class="mask"><div class="row"><strong>Mask ' +
        (i + 1) +
        '</strong><div class="spacer"></div>' +
        btn("unmask:" + i, "Remove mask", "trash-2") +
        "</div>";
      let fields = {
        enabled: { type: "boolean" },
        type: choose(["Shape", "Gradient", "Range", "Color"]),
        operation: choose(["Add", "Subtract", "Intersect"]),
        opacity: number(),
        invert: { type: "boolean" },
        feather: number(),
      };
      if (["Shape", "Gradient"].includes(m.type))
        Object.assign(fields, { x: number(), y: number() });
      if (m.type === "Shape")
        Object.assign(fields, {
          geometry: choose(["Normalized", "Circle"]),
          shape: choose([
            "Ellipse",
            "Rectangle",
            "Triangle",
            "Diamond",
            "Hexagon",
            "Octagon",
          ]),
          angle: number(-180, 180, 1, "°"),
          size: number(0, 2),
          aspect: number(0.1, 5),
        });
      if (m.type === "Gradient") {
        fields.ramp = choose(["Linear", "Reflected"]);
        fields.curve = choose(["Linear", "Smooth"]);
      }
      if (m.type === "Gradient") fields.angle = number(-180, 180, 1, "°");
      if (m.type === "Range")
        Object.assign(fields, {
          channel: choose(["Luminance", "Saturation", "Hue", "Combined"]),
          low: number(),
          high: number(),
        });
      if (m.type === "Range" && m.channel === "Combined") {
        delete fields.low;
        delete fields.high;
        delete fields.feather;
        for (const prefix of ["light", "sat", "hue"])
          for (const suffix of ["Low", "High", "Soft"])
            fields[prefix + suffix] = number();
      }
      if (m.type === "Color")
        Object.assign(fields, { color: { type: "color" }, size: number(0, 1) });
      for (let [k, c] of Object.entries(fields))
        html += field(
          "masks." + i + "." + k,
          c,
          m[k],
          k[0].toUpperCase() + k.slice(1),
        );
      html += "</div>";
    }
    box.innerHTML = html + "</div>";
    icons();
    box.scrollTop = keep ? scroll : view("scroll." + scope, 0);
    return;
  }
  if (spec) {
    html +=
      '<div class="section">Parameters<div class="spacer"></div>' +
      btn("random", "Randomize parameters", "shuffle") +
      (l.id !== 37
        ? btn("reset", "Reset module defaults", "rotate-ccw", "Reset")
        : "") +
      "</div>";
    html += inspectorFields(spec, l, p);
    html +=
      "<p>" +
      esc(spec.description) +
      (p.Layout === "Mapped"
        ? " Offsets are X,Y multipliers per tile, separated by spaces in row order. Switch to Random for seeded placement."
        : "") +
      "</p><small>" +
      modeTitle[spec.mode] +
      " · Independent approximation</small>";
  } else {
    html +=
      '<div class="section">Recipe · ' +
      l.layers.length +
      " layers</div><p>Input → " +
      l.layers
        .map((c) => esc(c.name) + (c.enabled ? "" : " (off)"))
        .join(" → ") +
      "</p><small>Independent approximation · unverified</small>";
  }
  html +=
    '<div class="section">Organisation</div><label class="control other">Layer name<input id="rename" type="text" maxlength="100" value="' +
    esc(l.name) +
    '"></label>';
  let destinations = [];
  function targets(node, path, indent) {
    if (path === selected) return;
    if (path !== parts()[0])
      destinations.push(
        '<option value="' +
          path +
          '">' +
          esc(indent + (path ? node.name : "Top level")) +
          "</option>",
      );
    node.layers.forEach((child, j) => {
      if (child.layers) targets(child, join(path, j), indent + " › ");
    });
  }
  targets(state().g, "", "");
  if (destinations.length)
    html +=
      '<label class="control other">Move to<select id="destination"><option disabled selected>Choose group</option>' +
      destinations.join("") +
      "</select></label>";
  html += btn("wrap", "Wrap as group", "folder", "Wrap in group");
  box.innerHTML = html + "</div>";
  if (keep && token) {
    const target = [...box.querySelectorAll("[data-" + token + "]")].find(
      (e) =>
        e.dataset[token] === focused[token] &&
        (token !== "choice" || e.dataset.opt === focused.opt) &&
        (!curve || e.closest("svg")?.dataset.curve === curve),
    );
    target?.focus({ preventScroll: true });
  }
  icons();
  box.scrollTop = keep ? scroll : view("scroll." + scope, 0);
}
$("inspector").onclick = catchIt((e) => {
  const b = e.target.closest("button");
  if (b?.dataset.tab) {
    remember("tab", b.dataset.tab);
    inspect(true);
    $("inspector")
      .querySelector('[data-tab="' + b.dataset.tab + '"]')
      ?.focus({ preventScroll: true });
    return;
  }
  if (b?.dataset.ink)
    return change(
      (g) => (get(selected, g).params[b.dataset.target] = b.dataset.ink),
    );
  if (b?.dataset.choice) {
    const k = b.dataset.choice;
    settle(false);
    update(
      {
        target: {
          dataset: { field: "params." + k },
          type: "select-one",
          value: optionValue(b),
        },
      },
      true,
    );
    preview();
    return;
  }
  let op = e.target.closest("button")?.dataset.op;
  if (!op) return;
  let [action, key, i] = op.split(":"),
    [parent, j] = parts();
  if (action === "ditherStep" && get()?.id === 30) {
    const pitch = ditherStep({ Scale: +key }).Scale;
    if (pitch !== get().params.Scale)
      return change(g => { get(selected, g).params.Scale = pitch; });
    return;
  }
  if (action === "pattern") {
    const keys = get().params.Patterns;
    if (keys.length === 1 && keys.includes(+key))
      return toast("Keep at least one pattern.");
    return change(
      (g) =>
        (get(selected, g).params.Patterns = keys.includes(+key)
          ? keys.filter((k) => k !== +key)
          : [...keys, +key]),
    );
  }
  if (action === "debug") {
    debug = debug?.key === key ? null : { uid: get().uid, key };
    inspect(true);
    preview();
    return;
  }
  if (action === "addStop") return insertStop();
  if (action === "eraseStop") return stopsEdit((a) => a.splice(+key, 1));
  if (action === "mask") return maskMenu(e);
  if (action === "removeScan" || action === "reset") requests.delete(get().uid);
  if (action === "removeScan")
    return change((g) => {
      const l = get(selected, g),
        k = lKey(l.params);
      l.params.Scan = "";
      l.params[k] = defaults(l.id)[k];
    });
  if (action === "scan") return chooseScan();
  if (action === "newColor") return editColors((a) => a.push("#888888"));
  if (action === "dropColor")
    return editColors((a) =>
      a.splice(Math.min(view("swatch", a.length - 1), a.length - 1), 1),
    );
  if (action === "parent") return select(selected);
  if (action === "duplicate") return duplicate();
  if (action === "remove") {
    const uid = b.dataset.owner || get()?.uid;
    if ($("inspector").contains(document.activeElement))
      document.activeElement.blur();
    return removeLayer(uid);
  }
  if (action === "up" || action === "down")
    return move(j + (action === "up" ? 1 : -1));
  if (action === "preview") {
    previewMask = !previewMask;
    rememberMask();
    inspect(true);
    preview();
    return;
  }
  change((g) => {
    let a = get(selected, g);
    if (action === "wrap") get(parent, g).layers[j] = group("Group", [a]);
    if (action === "random") randomize(a);
    if (action === "reset") resetOperator(a);
    if (
      action === "observedKnots" &&
      a.id === 2 &&
      Object.hasOwn(observedKnots, a.slot)
    )
      Object.assign(a.params, structuredClone(observedKnots[a.slot]));

    if (
      action === "observedDither" &&
      a.id === 30 &&
      Object.hasOwn(observedDither, a.slot)
    )
      Object.assign(a.params, measuredDither(a));
    if (action === "unmask") a.masks.splice(+key, 1);
    if (action === "point" || action === "deletePoint") {
      let arr = a.params[key.split(".")[1]];
      if (action === "deletePoint") arr.splice(+i, 1);
      else {
        let index = 1;
        for (let j = 2; j < arr.length; j++)
          if (arr[j][0] - arr[j - 1][0] > arr[index][0] - arr[index - 1][0])
            index = j;
        remember(key, index);
        arr.splice(
          index,
          0,
          arr[index].map((v, k) => +(v / 2 + arr[index - 1][k] / 2).toFixed(2)),
        );
      }
    }
  });
});
function chooseScan() {
  const uid = get().uid,
    id = get().id,
    start = generation,
    role = lKey(get().params);
  return pick(images, async ([file]) => {
    const request = {
      role,
      start,
      mode: get(locate(state().g, uid))?.params?.[role],
      prev: get(locate(state().g, uid))?.params?.Scan,
    };
    requests.set(uid, request);
    let s = await sourceFile(file);
    await pixels(s);
    if (requests.get(uid) !== request) return;
    requests.delete(uid);
    const ref = crypto.randomUUID() + " · " + s.name.slice(0, 160),
      g = structuredClone(state().g);
    const path = locate(g, uid),
      owner = path != null && get(path, g);
    if (
      generation !== start ||
      owner?.id !== id ||
      !owner.params ||
      lKey(owner.params) !== role
    )
      return toast("Asset target is no longer available.");
    let params = owner.params;
    params.Scan = ref;
    params[lKey(params)] = "Shape" in params ? "Sprite" : "Scan";
    validate(g);
    history.commit({
      ...state(),
      selection: get()?.uid,
      g,
      assets: { ...state().assets, [ref]: s },
    });
    refresh();
  });
}
function lKey(p) {
  return "Shape" in p ? "Shape" : "Source" in p ? "Source" : "Map";
}
function update(e, finish) {
  let el = e.target,
    key = el.dataset.field;
  if (!key && !el.dataset.point && !el.dataset.wheel) return;
  if (debugKeys.has(key?.split(".")[1])) {
    if (finish) {
      debug = el.checked ? { key: key.split(".")[1], uid: get().uid } : null;
      preview();
    }
    return;
  }
  if (
    finish &&
    ["params.Source", "params.Map", "params.Shape"].includes(key) &&
    ["Scan", "Sprite"].includes(el.value) &&
    !state().assets?.[get().params.Scan]
  ) {
    el.value = get().params[lKey(get().params)];
    return chooseScan();
  }
  if (!finish && !["range", "color"].includes(el.type)) return;
  let g = structuredClone(state().g),
    l = get(selected, g);
  try {
    if (el.dataset.wheel) {
      if (!el.validity.valid || !Number.isFinite(el.valueAsNumber))
        throw Error("Check wheel range and step.");
      const k = el.dataset.wheel;
      const pair = [...(l.params.Wheels?.[k] ?? wheelPolar(l.params[k]))];
      pair[+el.dataset.axis] = el.valueAsNumber;
      setWheel(l.params, k, ...pair);
    } else if (el.dataset.point) {
      let [path, i, j] = el.dataset.point.split(":");
      const points = l.params[path.split(".")[1]];
      if (closedHue(l, points) && (+i === 0 || +i === points.length - 1)) {
        if (+j === 0) return;
        points[+i === 0 ? points.length - 1 : 0][1] = el.valueAsNumber;
      }
      points[i][j] = el.valueAsNumber;
    } else {
      let c = controls[key],
        v =
          c.type === "number"
            ? el.valueAsNumber
            : c.type === "boolean"
              ? el.checked
              : el.value,
        path = key.split("."),
        last = path.pop();
      if (c.type === "number" && Number.isFinite(v)) {
        if (((l.id >= 0 && l.id <= 15) || c.store || [40,49,52].includes(l.id)) && key.startsWith("params.") &&
          (v < c.min || v > c.max || (c.step === 1 && !Number.isInteger(v))))
          throw Error("Enter " + (c.step === 1 ? "a whole number " : "a value ") + "from " + c.min + " to " + c.max + ".");
        v = Math.max(c.min, Math.min(c.max, v));
        if (c.step === 1) v = Math.round(v);
      }
      if (!valid(c, v)) throw Error("Value outside allowed range.");
      if (
        l.id === 30 &&
        last === "Palette" &&
        v === "Custom" &&
        l.params.Palette !== "Custom"
      ) {
        const colors = swatches(l.params);
        if (!colors.length) throw Error("Wait for palette");
        l.params.Swatches = colors;
        l.params.Colors = Math.max(2, colors.length);
      }
      if (l.id === 0 && l.params.Wheels?.[last] && c.type === "color") {
        delete l.params.Wheels[last];
        if (!Object.keys(l.params.Wheels).length) delete l.params.Wheels;
      }
      path.reduce((a, k) => a[k], l)[last] = c.store ? c.store(v) : v;
      if (el.type === "range") {
        el.nextElementSibling.value = v;
        el.style.setProperty(
          "--p",
          (100 * (v - c.min)) / (c.max - c.min) + "%",
        );
      }
    }
    validate(g);
  } catch (error) {
    toast(error.message);
    inspect(true);
    return;
  }
  if (!finish) {
    staged = true;
    transient = { ...history.value, g };
    preview(12);
    return;
  }
  transient = { ...history.value, g };
  settle(true);
  const point = el.dataset.point || el.dataset.wheel,
    focusIndex = [
      ...$("inspector").querySelectorAll("input,select,textarea"),
    ].indexOf(el);
  const refocus = document.activeElement === el;
  let opened = [...document.querySelectorAll(".curve")].map((e) => e.open);
  sync();
  tree();
  inspect(true);
  document.querySelectorAll(".curve").forEach((x, i) => (x.open = opened[i]));
  if (point && refocus)
    $("inspector")
      .querySelectorAll("input,select,textarea")
      [focusIndex]?.focus({ preventScroll: true });
  if (refocus && key)
    $("inspector")
      .querySelector(
        '[data-field="' +
          key +
          '"]' +
          (el.tagName === "INPUT" ? '[type="' + el.type + '"]' : ""),
      )
      ?.focus({ preventScroll: true });
  preview();
}
$("inspector").addEventListener("keydown", (e) => {
  const b = e.target.closest("[data-choice]"),
    el = e.target;
  if (el.dataset.knot != null && e.key === "Enter") {
    e.preventDefault();
    el.closest("details").querySelector(".row:not([hidden]) input")?.focus();
    return;
  }
  if (b && e.key.startsWith("Arrow")) {
    e.preventDefault();
    const dir = ["ArrowLeft", "ArrowUp"].includes(e.key) ? -1 : 1;
    const next = dir < 0 ? b.previousElementSibling : b.nextElementSibling;
    if (next) {
      next.focus();
      tryOption(next.dataset.choice, optionValue(next));
    }
    return;
  }
  if ((el.dataset.point || el.dataset.wheel) && e.key === "Tab") {
    e.preventDefault();
    const nodes = [
      ...$("inspector").querySelectorAll("input,select,textarea,button"),
    ];
    const next = nodes.indexOf(el) + (e.shiftKey ? -1 : 1);
    update(e, true);
    $("inspector")
      .querySelectorAll("input,select,textarea,button")
      [next]?.focus();
    return;
  }
  if (el.tagName === "SELECT" && el.dataset.field?.startsWith("params.")) {
    if (["ArrowDown", "ArrowUp"].includes(e.key)) {
      e.preventDefault();
      el.selectedIndex = clamp(
        el.selectedIndex + (e.key === "ArrowDown" ? 1 : -1),
        el.options.length - 1,
      );
      tryOption(el.dataset.field.slice(7), el.value);
    }
    if (e.key === "Enter") {
      e.preventDefault();
      settle(false);
      update(e, true);
    }
  }
});
document.addEventListener(
  "pointerdown",
  (e) => {
    if (optionPreview && !e.target.closest("[data-choice],select")) {
      const key = optionPreview;
      settle(false);
      const input = $("inspector").querySelector(
        '[data-field="params.' + key + '"]',
      );
      if (input) input.value = get().params[key];
      preview();
    }
  },
  true,
);
$("inspector").addEventListener("focusout", (e) => {
  if (optionPreview && e.target.tagName === "SELECT") {
    const key = optionPreview;
    settle(false);
    e.target.value = get().params[key];
    preview();
  }
});
const optionValue = (b) => {
  const l = get(),
    k = b.dataset.choice,
    c = specs[l.id].controls[k];
  return (k === "GrainStock" ? grainControl(l, c) : c).options[+b.dataset.opt];
};
function tryOption(k, v) {
  clearTimeout(hoverTimer);
  if (["Scan", "Sprite"].includes(v) && !state().assets?.[get().params.Scan])
    return;
  if (staged || gesture) return;
  optionPreview = k;
  const g = structuredClone((trial?.draft || history.value).g);
  if (k === "Palette" && v === "Custom") {
    const colors = swatches(get(selected, g).params);
    if (colors.length)
      Object.assign(get(selected, g).params, {
        Swatches: colors,
        Colors: Math.max(2, colors.length),
      });
  }
  get(selected, g).params[k] = v;
  transient = { ...history.value, g };
  preview(12);
}
let hoverChoice;
// pointerover also fires when a rebuilt panel appears under a stationary cursor.
$("inspector").onpointermove = (e) => {
  const b = e.target.closest("[data-choice]");
  if (hoverChoice === b) return;
  hoverChoice = b;
  if (
    b &&
    e.pointerType === "mouse" &&
    !b.disabled &&
    !b.closest("fieldset:disabled")
  )
    tryOption(b.dataset.choice, optionValue(b));
};
$("inspector").onpointerout = (e) => {
  if (
    e.target.closest("[data-choice]") ===
    e.relatedTarget?.closest?.("[data-choice]")
  )
    return;
  hoverChoice = null;
  if (e.target.closest("[data-choice]") && optionPreview) {
    settle(false);
    hoverTimer = setTimeout(() => {
      if (!optionPreview && !transient) preview();
    }, 70);
  }
};
$("inspector").addEventListener("focusout", (e) => {
  if (
    e.target.dataset.choice &&
    optionPreview &&
    !e.relatedTarget?.dataset.choice
  ) {
    settle(false);
    preview();
  }
});
$("inspector").addEventListener("focusin", (e) => {
  const el = e.target;
  if (el.dataset.knot != null) {
    const key = el.closest("svg").dataset.curve;
    remember(key, +el.dataset.knot);
    el.closest("details")
      .querySelectorAll(".row")
      .forEach((r, i) => (r.hidden = i !== +el.dataset.knot));
  }
  if (el.dataset.stop != null) {
    remember("stop", +el.dataset.stop);
    $("inspector")
      .querySelectorAll(".row.stop")
      .forEach((r) => (r.hidden = r.dataset.index !== el.dataset.stop));
  }
  if (e.target.dataset.swatch != null) {
    remember("swatch", +e.target.dataset.swatch);
    const code = $("inspector").querySelector("[data-swatch-code]");
    code.dataset.swatchCode = e.target.dataset.swatch;
    code.value = e.target.value;
  }
});
$("inspector").oninput = (e) => update(e, false);
$("inspector").onchange = (e) => {
  const el = e.target;
  if (el.dataset.swatchCode != null) {
    const text = el.value.trim().toLowerCase();
    const rgb = text
      .match(/^rgb\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*\)$/)
      ?.slice(1)
      .map(Number);
    const hex = rgb?.every((v) => v <= 255)
      ? "#" + rgb.map((v) => v.toString(16).padStart(2, "0")).join("")
      : text;
    if (!/^#[a-f0-9]{6}$/.test(hex)) {
      toast("Use #rrggbb or rgb(0, 0, 0)");
      refreshPalette();
      return;
    }
    return editColors((a) => (a[+el.dataset.swatchCode] = hex));
  }
  if (el.dataset.swatch != null)
    return editColors((a) => (a[+el.dataset.swatch] = el.value));
  if (el.dataset.prop)
    return stopsEdit(
      (a) =>
        (a[+el.closest("[data-index]").dataset.index][el.dataset.prop] =
          el.type === "number" ? el.valueAsNumber : el.value),
    );
  if (el.id === "rename")
    return change(
      (g) => (get(selected, g).name = el.value.trim() || get().name),
    );
  if (el.id === "destination") {
    let [parent, index] = parts(),
      path = el.value;
    change((g) => {
      let dest = get(path, g);
      dest.layers.push(...get(parent, g).layers.splice(index, 1));
    });
    return;
  }
  update(e, true);
};

const dialog = $("modal");
let cancel = () => {};
dialog.onclose = () => {
  cancel();
  cancel = () => {};
};
function modal(title, html) {
  dialog.innerHTML =
    '<div class="row"><h2>' +
    title +
    '</h2><div class="spacer"></div><button id="close" aria-label="Close">' +
    icon("x") +
    "</button></div>" +
    html;
  $("close").onclick = () => dialog.close();
  icons();
  if (!dialog.open) dialog.showModal();
}
function pick(accept, onFiles, multiple = false) {
  let el = $("file");
  el.value = "";
  el.accept = accept;
  el.multiple = multiple;
  el.onchange = catchIt(() => el.files.length && onFiles([...el.files]));
  el.click();
}
const images = "image/png,image/jpeg";
let loadVersion = 0;
function legacyCopy(record) {
  return confirm(
    "Open a converted copy of Raster v" +
      record.version +
      "? Colors, textures, edges and blending may differ. Your original file or saved preset stays unchanged.",
  );
}
async function open(file, mode = "open") {
  if (trial && mode !== "preset") endTrial(false);
  const token = ++loadVersion;
  if (file.name.toLowerCase().endsWith(".json")) {
    if (mode === "replace") throw Error("Select an image.");
    checkBudget(file);
    let record = JSON.parse(await file.text()),
      { kind, g, source } = unpack(record);
    if (record.version < g.version && !legacyCopy(record)) return;
    if (token !== loadVersion) return;
    if (kind === "preset") {
      await attachPreset(file.name.slice(0, 100), g);
      return;
    }
    if (mode === "preset") throw Error("This file is a project.");
    try {
      const frame = await media.load(source, () => token === loadVersion);
      if (!frame) return;
      media.remember(source, frame);
    } catch {
      modal(
        "Relink source",
        "<p>Missing or unreadable image · <b>" +
          esc(source.name) +
          '</b></p><p>Choose the original PNG or JPEG to restore the project. The stack and crop will be retained.</p><button id="relink" class="accent">Relink image</button>',
      );
      $("relink").onclick = () =>
        pick(images, async ([f]) => {
          let s = await sourceFile(f);
          const frame = await media.load(s, () => token === loadVersion);
          if (!frame) return;
          media.remember(s, frame);
          dialog.close();
          await openWithSource(s);
        });
      return;
    }
    async function openWithSource(source) {
      const assets = await resolveAssets(g, record.assets || {});
      if (token !== loadVersion) return;
      restore(source, g, false, assets);
      if (
        typeof record.selection === "string" &&
        /^\d+(\.\d+)*$/.test(record.selection) &&
        get(record.selection)
      )
        select(
          record.selection,
          Number.isInteger(record.maskIndex) &&
            get(record.selection).masks?.[record.maskIndex]
            ? record.maskIndex
            : null,
        );
    }
    await openWithSource(source);
  } else {
    if (mode === "preset") throw Error("Expected a preset JSON.");
    let s = await sourceFile(file);
    const frame = await media.load(s, () => token === loadVersion);
    if (!frame) return;
    media.remember(s, frame);
    if (token !== loadVersion) return;
    if (mode === "demo") s.demo = true;
    restore(s, mode === "new" ? graph() : state().g, mode !== "new");
  }
}
function restore(source, g, keep = false, assets = keep ? state().assets : {}) {
  if (!keep) generation++;
  identify(g.layers);
  const prev = state(),
    crops = new Map(prev.crops);
  if (keep && prev.source) {
    crops.delete(prev.source);
  } else if (prev.source && tray.includes(prev.source))
    crops.set(prev.source, prev.g.crop);
  for (const src of crops.keys()) if (!tray.includes(src)) crops.delete(src);
  if (!keep) {
    const same = tray.find(
      (item) => item.name === source.name && item.data === source.data,
    );
    if (same) {
      source = same;
    }
  }
  if (keep && tray.includes(prev.source)) {
    tray[tray.indexOf(prev.source)] = source;
    if (picked.delete(prev.source)) picked.add(source);
  } else if (!tray.includes(source)) tray.push(source);
  if (!state().source)
    history = timeline({ source, g, assets, demo: source.demo === true });
  else
    history.commit({
      source,
      g,
      assets,
      crops,
      selection: keep ? get()?.uid : undefined,
    });
  if (!keep) {
    selected = "";
    folds.clear();
    picked.clear();
    activeLook = null;
  }
  zoom = 0;
  comparison(false);
  refresh();
  panel();
}
$("open").onclick = () =>
  pick(
    images + ",.json",
    (files) =>
      files.length === 1 && files[0].name.toLowerCase().endsWith(".json")
        ? open(files[0])
        : ingest(files),
    true,
  );
$("replace").onclick = () => pick(images, ([f]) => open(f, "replace"));
$("loadpreset").onclick = () => pick(".json", ([f]) => open(f, "preset"));
document.ondragover = (e) => {
  if (e.dataTransfer.types.includes("Files")) {
    e.preventDefault();
    if (!dialog.open) {
      $("drop").textContent = "Add to Media";
      $("drop").classList.add("show");
    }
  }
};
document.ondragleave = (e) => {
  if (!e.relatedTarget) $("drop").classList.remove("show");
};
document.ondrop = catchIt(async (e) => {
  e.preventDefault();
  $("drop").classList.remove("show");
  if (dialog.open) return;
  let files = [...e.dataTransfer.files];
  if (files.length === 1 && files[0].name.toLowerCase().endsWith(".json"))
    await open(files[0]);
  else if (files.length) await ingest(files);
});
const stem = () => state().source?.name.replace(/\.[^.]+$/, "") || "Raster";
function download(blob, name) {
  let a = document.createElement("a");
  a.download = name;
  a.href = URL.createObjectURL(blob);
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
function checkBudget(file) {
  if (file.size > 256 * 1024 * 1024)
    throw Error(
      "Over 256 MiB. Reduce source or scans. Save the preset separately.",
    );
}
function save(project) {
  let { g, source } = state();
  validate(g);
  const blob = new Blob(
    [
      JSON.stringify(
        project
          ? {
              ...pack(g, source),
              assets: usedAssets(g, true, true),
              selection: selected,
              maskIndex,
            }
          : pack(g),
      ),
    ],
    { type: "application/json" },
  );
  checkBudget(blob);
  if (project)
    toast(
      scanKeys(g, true).some(isStock)
        ? "Project saved. Stock textures are referenced by SHA."
        : "Project includes current image, crop and scans only. Other Media items stay in this session.",
    );
  download(blob, project ? stem() + ".project.json" : "Raster.preset.json");
}
$("save").onclick = catchIt(() => save(true));
$("savepreset").onclick = catchIt(() => save(false));
$("crop").onclick = catchIt(async () => {
  const source = state().source;
  if (!source) return;
  const src = await media.current(source);
  if (!src || state().source !== source || dialog.open || trial) return;
  cropEditor({
    src,
    rect: state().g.crop,
    modal,
    dialog,
    apply: (a) => {
      zoom = 0;
      change((g) => (g.crop = a));
    },
  });
});
function exportWindow(batch = false) {
  if (optionPreview) cancelGesture();
  const snapshot = structuredClone(state().g),
    source = state().source;
  let batchSources = batch ? [...picked].filter((s) => tray.includes(s)) : [];
  if (batch) snapshot.crop = full;
  modal(
    batch ? "Batch export" : "Export image",
    "<p>" +
      (batch
        ? "Download one ZIP. Cancel keeps completed files. Apply this stack to " +
          (batchSources.length
            ? batchSources.length + " selected images with individual crops."
            : "new files at full size.") +
          ""
        : "Full resolution · " +
          $("size").textContent +
          " px · Current crop and stack") +
      '</p><label class="control other">Format<select id="format"><option value="png">PNG</option><option value="jpg">JPEG</option></select></label><p id="alpha">RGBA · Includes transparency where the stack allows it.</p><div id="jpeg" hidden><label class="control other">JPEG background<input type="color" id="matte" value="#ffffff"></label><label class="control other">Quality<input type="range" min="1" max="100" id="quality" value="94"></label></div><div id="jobs"></div><div class="row"><button id="cancel">Cancel</button><div class="spacer"></div><button class="accent" id="go">' +
      (batch
        ? batchSources.length
          ? "Export " + batchSources.length + " images"
          : "Choose images"
        : "Download PNG") +
      "</button></div>",
  );
  let finishCurrent = false,
    running = false;
  let stopped = false,
    runner,
    links = [];
  let force = false,
    resume = false;
  const halt = document.createElement("button");
  halt.id = "forceStop";
  halt.textContent = "Force stop";
  halt.hidden = true;
  if (batch) $("cancel").after(halt);
  halt.onclick = () => {
    if (!running) return;
    force = finishCurrent = true;
    halt.disabled = true;
    interrupted?.(Error("Stopped · Retry available"));
  };
  let interrupted,
    archived = false;
  let zip,
    part = 0,
    completed = 0,
    errors = 0,
    skipped = 0;
  const failed = new Map(),
    ledger = $("jobs"),
    stats = document.createElement("p"),
    zipStatus = document.createElement("small");
  stats.setAttribute("role", "status");
  let closing = 0,
    zipError = false;
  function status() {
    zipStatus.textContent = closing
      ? "Closing ZIP…"
      : zipError
        ? "ZIP failed · use individual downloads"
        : completed
          ? "ZIP ready"
          : "";
  }
  function addZip(entry) {
    if (!zip) {
      const writer = (zip = worker());
      zip.onmessage = ({ data }) => {
        writer.watch?.beat();
        if (data.blob)
          download(
            data.blob,
            "Raster-" +
              (batchSources.length || completed) +
              (part++ ? "-" + part : "") +
              ".zip",
          );
        if (data.error) toast(data.error);
        if (data.error || data.done) finish(data.error);
        function finish(error) {
          writer.watch?.stop();
          writer.terminate();
          closing = Math.max(0, closing - 1);
          zipError ||= !!error;
          ledger.dataset.closed = performance.now();
          status();
        }
      };
      zip.onerror = () => {
        writer.watch?.stop();
        writer.onmessage = null;
        writer.terminate();
        zipError = true;
        closing = Math.max(0, closing - 1);
        status();
        toast("ZIP failed. Use the individual downloads.");
      };
    }
    zip.postMessage({ archive: { entry } });
  }
  function archive() {
    if (!archived && zip) {
      archived = true;
      closing++;
      ledger.dataset.closing = performance.now();
      status();
      const writer = zip;
      writer.watch = watchJob(() => writer.onerror());
      writer.postMessage({ archive: { end: true } });
    }
  }
  cancel = () => {
    dialog.oncancel = null;
    stopped = true;
    interrupted?.(Error("Canceled"));
    if (resume && !busy) {
      resume = false;
      preview();
    }
    archive();
    runner?.terminate();
    links.forEach(URL.revokeObjectURL);
    // Closed export controls otherwise keep their sources and retry handlers.
    if (!dialog.open && dialog.contains(ledger)) dialog.replaceChildren();
  };
  function stopAfter() {
    finishCurrent = true;
    $("cancel").textContent = "Stopping after current image…";
  }
  $("cancel").onclick = $("close").onclick = () =>
    batch && running ? stopAfter() : dialog.close();
  $("format").parentElement.hidden = !batch;
  $("format").onchange = () => {
    let png = $("format").value === "png";
    if (!batch) $("quickFormat").value = $("format").value;
    $("jpeg").hidden = png;
    $("alpha").hidden = !png;
    if (!batch) $("go").textContent = png ? "Download PNG" : "Download JPEG";
  };
  $("format").value = $("quickFormat").value;
  $("format").onchange();
  dialog.oncancel = (e) => {
    if (batch && running) {
      e.preventDefault();
      finishCurrent = true;
      $("cancel").textContent = "Stopping after current image…";
    }
  };
  const start = async (files, retryIndex = null) => {
    if (running) return;
    running = true;
    force = false;
    if (batch) {
      halt.hidden = false;
      halt.disabled = false;
      $("cancel").textContent = "Stop after current";
    }
    let options = {
      format: $("format").value,
      quality: +$("quality").value / 100,
      matte: $("matte").value,
    };
    $("go").disabled = true;
    $("quality").disabled = $("matte").disabled = true;
    $("format").disabled = true;
    if (retryIndex === null)
      ledger.innerHTML = files
        .map(
          (f, i) =>
            '<div class="row"><b>' +
            esc(f.name) +
            '</b><span class="spacer"></span><span id="job' +
            i +
            '">Queued</span></div>',
        )
        .join("");
    for (let [i, f] of files.entries()) {
      if (retryIndex !== null) i = retryIndex;
      if (stopped) return;
      let el = $("job" + i);
      if (finishCurrent) {
        skipped++;
        el.textContent = "Canceled";
        continue;
      }
      el.className = "";
      el.textContent = "Rendering…";
      try {
        let item = batch ? (f.data ? f : await sourceFile(f)) : source;
        if (force) throw Error("Stopped");
        if (batch && f.data)
          snapshot.crop =
            f === source ? state().g.crop : state().crops?.get(f) || full;
        if (stopped) return;
        const assets = usedAssets(snapshot),
          cached = batch ? null : await reusableFull(snapshot, item, assets);
        if (stopped) return;
        if (force) throw Error("Stopped");
        if (!cached && (busy || lastImage?.queued || draftPending)) {
          stopRender();
          $("activity").hidden = true;
          resume = true;
        }
        $("frame").dataset.exportSource = cached ? "refined" : "render";
        let blob = await new Promise((resolve, reject) => {
          const active = (runner = worker());
          let done = false;
          const guard = watchJob((err) => finish(err));
          function finish(error, blob) {
            if (done) return;
            done = true;
            guard.stop();
            active.onmessage = active.onerror = null;
            active.terminate();
            interrupted = null;
            runner = null;
            if (error) reject(error);
            else resolve(blob);
          }
          interrupted = finish;
          active.onerror = (e) => finish(Error(e.message || "Render failed"));
          active.onmessage = ({ data }) => {
            if (done || active !== runner) return;
            if (data.progress != null) {
              guard.beat();
              el.textContent = "Rendering " + data.progress + "%";
              return;
            }
            if (data.error || !data.blob)
              finish(Error(data.error || "No image returned"));
            else finish(null, data.blob);
          };
          try {
            active.postMessage({
              backend,
              heartbeat: true,
              graph: snapshot,
              full: cached,
              source: cached ? null : item,
              options,
              assets: cached ? {} : assets,
            });
          } catch (e) {
            finish(e);
          }
        });
        if (stopped) return;
        const name =
          f.name.replace(/\.[^.]+$/, "") + "-raster." + options.format;
        if (!batch) {
          download(blob, name);
          dialog.close();
          return;
        }
        let a = document.createElement("a");
        a.textContent = "Download";
        completed++;
        addZip([i + 1 + "-" + name.replace(/[\\/]/g, "-"), blob]);
        a.download = name;
        a.href = URL.createObjectURL(blob);
        links.push(a.href);
        el.replaceChildren(a);
      } catch (e) {
        if (stopped) return;
        errors++;
        failed.set(i, f);
        el.textContent = e.message;
        el.className = "error";
      } finally {
        runner?.terminate();
      }
    }
    running = false;
    halt.hidden = true;
    if (resume && !busy) {
      resume = false;
      preview();
    }
    if (!stopped) {
      archive();
      $("cancel").textContent = "Done";

      stats.setAttribute("role", "status");
      stats.textContent =
        completed +
        " finished · " +
        errors +
        " failed · " +
        skipped +
        " skipped";
      ledger.append(stats, zipStatus);
      ledger.querySelectorAll("[data-retry]").forEach((b) => b.remove());
      for (const [index, item] of failed) {
        const retry = document.createElement("button");
        retry.dataset.retry = index;
        retry.textContent = "Retry " + item.name;
        retry.onclick = () => {
          if (running) return;
          failed.delete(index);
          errors--;
          finishCurrent = archived = false;
          zip = null;
          start([item], index);
        };
        ledger.append(retry);
      }
      $("go").hidden = true;
    }
  };
  $("go").onclick = () =>
    batch
      ? batchSources.length
        ? start(batchSources)
        : pick(images, start, true)
      : start([source]);
}
$("export").onclick = () => exportWindow();
$("batch").onclick = () => exportWindow(true);
const mac = /Mac|iPhone|iPad/.test(navigator.platform);
const command = (id) => commands.find((c) => c.id === id);
const caption = (c) => c.label + "  " + shortcut(c, mac);
const editable = (e) =>
  e.target?.isContentEditable ||
  e.target?.closest?.("input,textarea,select,[role=textbox]");
function focusLayer(op = "select", uid = get()?.uid, mi = null) {
  let k = locate(state().g, uid);
  if (k != null && mi != null) {
    const b = $("layers").querySelector(
      '[data-parent="' + k + '"][data-mi="' + mi + '"] [data-op="' + op + '"]',
    );
    if (b) {
      b.focus();
      return;
    }
  }
  if (k != null)
    $("layers")
      .querySelector('[data-path="' + k + '"] [data-op="' + op + '"]')
      ?.focus({ preventScroll: false });
}
let holding = false;
function release() {
  if (holding) {
    holding = false;
    comparison(compare);
  }
}
const actions = {
  duplicate,
  remove: removeLayer,
  eye: () => {
    if (get().id !== 37)
      change((g) => (get(selected, g).enabled = !get(selected, g).enabled));
  },
  lower: () => move(parts()[1] - 1),
  raise: () => move(parts()[1] + 1),
  bottom: () => move(0),
  top: () => move(get(parts()[0]).layers.length - 1),
  compare: () => {
    if (!state().source) return;
    holding = true;
    $("before").hidden = false;
    $("before").style.clipPath = "none";
    $("result").style.clipPath = "inset(100%)";
  },
  help: () =>
    modal(
      "Help · Phím tắt",
      '<table class="keys">' +
        commands
          .map(
            (c) =>
              "<tr><td>" +
              c.scope +
              "</td><td>" +
              c.label +
              "</td><td><kbd>" +
              shortcut(c, mac) +
              "</kbd></td></tr>",
          )
          .join("") +
        "</table>",
    ),
};
function execute(c) {
  if (c.id === "remove" && !trial) {
    const row = document.activeElement?.closest("#layers .layer[data-uid]");
    if (row && row.dataset.parent == null) {
      removeLayer(row.dataset.uid);
      focusLayer();
      return;
    }
  }
  if (c.scope === "Layer" && (!selected || trial || maskIndex != null)) return;
  if (actions[c.id]) actions[c.id]();
  else $(c.id)?.click();
  if (c.scope === "Layer") focusLayer();
}
for (let c of commands) if ($(c.id)) $(c.id).title = caption(c);
$("help").onclick = actions.help;
document.onkeydown = (e) => {
  if (dialog.open || e.isComposing || e.keyCode === 229) return;
  if (
    editable(e) &&
    !(e.key === "Delete" && e.target.matches?.("#inspector input[type=range]"))
  )
    return;
  if ($("menu").matches(":popover-open")) {
    if (e.key === "Escape") {
      e.preventDefault();
      $("menu").hidePopover();
      $("menu").restoreFocus?.();
    }
    return;
  }
  if (e.key === "Escape") {
    if (trial) endTrial(false);
    else if (picked.size && tool === "media") {
      picked.clear();
      anchor = null;
      sync();
    }
    panel();
    return;
  }
  let c = binding(e);
  if (
    !c ||
    c.id === "paste" ||
    c.scope === "Crop" ||
    c.scope === "Batch" ||
    c.scope === "Layers" ||
    (c.id === "compare" && e.target.closest?.("button,a"))
  )
    return;
  e.preventDefault();
  if (!e.repeat) execute(c);
};
window.addEventListener("blur", release);
document.onkeyup = (e) => {
  if (e.code === "Space") release();
};

function panels() {
  const picker = mobile() && $("library").classList.contains("pickerOpen"),
    inspector = mobile() && document.body.classList.contains("inspecting");
  $("stack").inert = picker || inspector;
  $("right").inert = mobile() && (!inspector || picker);
  $("library").inert = mobile() && !picker;
}
const panelObserver = new MutationObserver(panels);
for (const el of [document.body, $("library")])
  panelObserver.observe(el, { attributes: true, attributeFilter: ["class"] });
let compact = mobile();
window.addEventListener("resize", () => {
  if (compact !== mobile()) {
    compact = mobile();
    if (!compact && trial) {
      endTrial(false);
      toast("Unconfirmed preview canceled on desktop.");
    }
    inspect(true);
  }
  panels();
});
panels();
for (const id of ["stack", "right"]) {
  const b = document.createElement("button");
  b.className = "skip";
  b.textContent = id === "stack" ? "Skip to Layers" : "Skip to Inspector";
  b.onclick = () => {
    panel(id === "right" ? id : null);
    panels();
    $(id).querySelector("button:not([disabled]),input")?.focus();
  };
  document.body.prepend(b);
}
icons();
library(1);
document.querySelector('[data-tool="explore"]').classList.add("active");
refresh();
catchIt(async () => {
  let f = await fetch(offline?.poster || "/Fluxform.png");
  if (!state().source && loadVersion === 0)
    await open(
      new File([await f.blob()], "Fluxform.png", { type: "image/png" }),
      "demo",
    );
})();
