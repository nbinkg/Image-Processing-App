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

import { specs, defaults, visible, inactive } from "./spec.js";
import {
  graph,
  layer,
  group,
  pack,
  unpack,
  timeline,
  mask,
  modes,
  validate,
  valid,
  full,
} from "./graph.js";
import { recipes } from "./recipes.js";
import { sourceFile, pixels } from "./io.js";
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
const worker = () =>
  offline
    ? new Worker(offline.worker)
    : new Worker(new URL("./worker.js", import.meta.url), { type: "module" });
import { cropEditor } from "./crop-editor.js";
const mobile = () => innerWidth < 980;
let anchor = null;
const applied = new Map();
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
const state = () => trial?.draft || history.value,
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
const cache = new WeakMap();
function paint(el, img) {
  el.width = img.width;
  el.height = img.height;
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
  zoom = Math.min(8, ($("frame").clientWidth / $("result").width) * 1.25);
  fit();
};
$("minus").onclick = () => {
  zoom = Math.max(0.02, $("frame").clientWidth / $("result").width / 1.25);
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
function preview(delay = 0) {
  if (delay && draftPending) {
    draftAgain = true;
    return;
  }
  draftPending = !!delay;
  draftAgain = false;
  if (!state().source) {
    rev++;
    clearTimeout(timer);
    job?.terminate();
    job = null;
    currentSource = null;
    busy = false;
    $("activity").hidden = true;
    return;
  }
  let token = ++rev;
  clearTimeout(timer);
  $("activity").hidden = false;
  $("activity").textContent = "Rendering…";
  timer = setTimeout(
    catchIt(async () => {
      let { source, g } = state();
      if (busy || !job || source !== currentSource) {
        job?.terminate();
        job = worker();
        currentSource = null;
        job.onerror = (e) => {
          busy = false;
          draftPending = false;
          currentSource = null;
          $("activity").textContent = "Preview error";
          toast(e.message);
        };
        job.onmessage = ({ data }) => {
          busy = false;
          if (data.token !== rev) return;
          draftPending = false;
          if (data.error) {
            currentSource = null;
            $("activity").textContent = "Preview error";
            toast(data.error);
            return;
          }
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
      if (!cache.has(source)) cache.set(source, await pixels(source));
      if (token !== rev) return;
      if (changed || $("before").dataset.crop !== String(g.crop)) {
        paint($("before"), crop(cache.get(source), g.crop));
        $("before").dataset.crop = String(g.crop);
        $("size").textContent = $("before").width + " × " + $("before").height;
      }
      busy = true;
      job.postMessage({
        source: changed ? source : null,
        graph: g,
        assets: usedAssets(g),
        mask: previewMask ? { path: selected, index: maskIndex } : null,
        draft: !!delay,
        token,
      });
      currentSource = source;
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
  previewMask = false;
  maskIndex = null;
  if (!get() || !selected)
    selected = state().g.layers.length
      ? String(state().g.layers.length - 1)
      : "";
  sync();
  tree();
  inspect();
  preview();
}
function change(fn, sel = selected) {
  const prev = state(),
    before = get()?.uid;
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
  history.commit({ ...state(), g, selection: get(sel, g)?.uid });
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
    activeLook = t.key;
    if (t.key?.startsWith("u")) applied.set(t.key, t.draft.g.layers.at(-1).uid);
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
  $("mediaCount").textContent = tray.length;
  $("runSelected").disabled = !picked.size;
  $("runSelected").textContent = "Export (" + picked.size + ")";
  $("selectAll").textContent =
    tray.length && picked.size === tray.length ? "Clear" : "Select all";
  if ($("media").hidden) return;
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
          s.data +
          '"><b>' +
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
    anchor = s;
    if (picked.has(s)) picked.delete(s);
    else picked.add(s);
  } else {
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
    added = [],
    errors = [];
  for (let f of files) {
    try {
      let src = await sourceFile(f);
      let decoded = await pixels(src);
      if (!added.length) cache.set(src, decoded);
      added.push(src);
    } catch (e) {
      errors.push(f.name + " · " + e.message);
    }
  }
  if (token !== loadVersion) return;
  if (added.length) {
    const demo = state().demo && !history.back;
    if (demo) tray = [];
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
    loadVersion++;
    tray = [];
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
  const target = current && locate(state().g, applied.get("u" + current.id));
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
    let item = { name, data, id: current?.id || crypto.randomUUID() };
    if (current) saved[index] = item;
    else saved.push(item);
    persist("saved", saved);
    dialog.close();
    if (!mobile()) switchTool("mine");
  };
}
$("bookmark").onclick = () => saveLocal();
function tiles() {
  const category = $("category").value,
    query = $("query").value.toLowerCase().trim();
  let items = [
    ...preferred.map((i) => recipes[i - 1]),
    ...recipes.filter((r) => !preferred.includes(r.number)),
  ].map((r) => ({ ...r, key: "p" + r.number }));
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
      r.name.toLowerCase().includes(query),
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
  icons();
}
function library(t) {
  tab = t;
  $("presets").classList.toggle("on", !!t);
  $("effects").classList.toggle("on", !t);
  $("query").value = "";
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
  tiles();
}
$("presets").onclick = () => library(1);
$("effects").onclick = () => library(0);
$("query").oninput = $("category").onchange = tiles;
function append(node, key) {
  const copy = structuredClone(node);
  identify([copy], true);
  if (trial && trial.key === key && key?.startsWith("e")) {
    const old = trial.draft.g.layers.at(-1);
    Object.assign(copy.params, old.params);
    for (const [k, c] of Object.entries(specs[copy.id].controls)) {
      if (
        c.type !== "number" ||
        !visible(c, copy.params) ||
        inactive(copy.id, k, copy.params)
      )
        continue;
      copy.params[k] = +Math.min(
        c.max,
        c.min + c.step * Math.round((Math.random() * (c.max - c.min)) / c.step),
      ).toFixed(5);
    }
    if (copy.id === 2)
      copy.params.Master[1][1] = Math.round(10 + Math.random() * 70);
    if (copy.id === 52)
      for (const k of ["TL", "TR", "BL", "BR"])
        for (const a of ["X", "Y"]) copy.params[k + a] = old.params[k + a];
  }
  if (trial) {
    let g = structuredClone(trial.base.g);
    g.layers.push(copy);
    validate(g);
    selected = String(g.layers.length - 1);
    trial.draft = { ...trial.base, g, selection: copy.uid };
    trial.key = key;
    $("commit").disabled = false;
    refresh();
  } else {
    change((g) => g.layers.push(copy), String(state().g.layers.length));
    activeLook = key;
    if (key?.startsWith("u")) applied.set(key, copy.uid);
  }
  $("layers").scrollTop = 0;
  document
    .querySelectorAll(".card")
    .forEach((c) =>
      c.classList.toggle(
        "applied",
        c.querySelector(".tile").dataset.key === key,
      ),
    );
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
    tiles();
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
    return attachPreset(r.name, g, k);
  }
  append(k[0] === "p" ? recipes[+k.slice(1) - 1].node : layer(+k.slice(1)), k);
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
  $("nLayers").textContent = count;
  icons();
}
function scanKeys(g, all = false) {
  let keys = new Set();
  function visit(list) {
    for (let l of list)
      if (l.layers) visit(l.layers);
      else if (
        (all && l.params.Scan) ||
        l.params.Source === "Scan" ||
        l.params.Map === "Scan" ||
        l.params.Shape === "Sprite"
      )
        keys.add(l.params.Scan);
  }
  visit(g.layers);
  return [...keys];
}
function usedAssets(g, all = false) {
  return Object.fromEntries(
    scanKeys(g, all).map((k) => [k, state().assets?.[k]]),
  );
}
async function resolveAssets(g, existing) {
  let assets = {};
  for (let key of scanKeys(g, true)) {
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
async function attachPreset(name, g, key) {
  const assets = await resolveAssets(g, state().assets || {});
  append(group(name, g.layers), key);
  state().assets = { ...state().assets, ...assets };
  preview();
}
function gradientStops(p) {
  return p.Stops.length
    ? p.Stops
    : [p.Shadows, p.Middle, p.Highlights].map((color, i) => ({
        color,
        at: [0, p.Pivot, 1][i],
        mid: 0.5,
        mode: p.Mode,
      }));
}
function gradientUI() {
  let stops = gradientStops(get().params);
  return (
    '<div class="section">Gradient stops<div class="spacer"></div>' +
    (stops.length >= 64 ? "" : btn("addStop", "Add stop", "plus")) +
    '</div><div id="ramp" style="background:linear-gradient(90deg,' +
    stops.map((s) => s.color + " " + 100 * s.at + "%").join(",") +
    ')">' +
    stops
      .map(
        (s, i) =>
          '<i data-stop="' +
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
          '<div class="row stop" data-index="' +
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
  });
}
function insertStop(x) {
  const list = gradientStops(get().params);
  if (list.length >= 64) return toast("Maximum 64 stops");
  if (x != null && list.some((s) => Math.abs(s.at - x) < 1e-7)) return;
  stopsEdit((a) => {
    let j = 1;
    for (let i = 2; i < a.length; i++)
      if (a[i].at - a[i - 1].at > a[j].at - a[j - 1].at) j = i;
    let pos = x ?? (a[j].at + a[j - 1].at) / 2;
    a.push({ at: pos, color: "#df7748", mode: "Linear", mid: 0.5 });
    a.sort((a, b) => a.at - b.at);
  });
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
      let pts = [
        [-w, -h],
        [w, -h],
        [w, h],
        [-w, h],
      ].map(([x, y]) => [m.x + x * c - y * s, m.y + x * s + y * c]);
      html =
        '<svg viewBox="0 0 1 1" preserveAspectRatio="none"><polygon points="' +
        pts.map((q) => q.join(",")).join(" ") +
        '"/></svg>';
      html +=
        dot("Move", m.x, m.y) +
        dot("Rotate", m.x + s * (h + 0.05), m.y - c * (h + 0.05));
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
    } else if (!m && l.params?.CenterX != null)
      html = dot("Center", l.params.CenterX, l.params.CenterY);
  }
  el.innerHTML = html;
}
var pointer = 0;
function drag(element, e, fn) {
  if (e.button !== 0) return;
  e.preventDefault();
  let original = state(),
    next = null;
  pointer = e.pointerId;
  element.setPointerCapture(pointer);
  const rect = element.getBoundingClientRect();
  element.onpointermove = (ev) => {
    let g = structuredClone(original.g),
      l = get(selected, g);
    let x = clamp((ev.clientX - rect.left) / rect.width),
      y = clamp((ev.clientY - rect.top) / rect.height);
    fn(l, x, y, ev);
    try {
      validate(g);
    } catch {
      return;
    }
    if (!next) {
      next = { ...original, g, selection: l.uid };
      history.commit(next);
    } else next.g = g;
    handles();
    preview(36);
    sync();
  };
  element.onlostpointercapture = () => {
    element.onpointermove = null;
    element.onlostpointercapture = null;
    pointer = 0;
    if (next) {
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
    if (!m) {
      let k = key === "Center" ? "Center" : key;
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
  const el = e.target.closest("[data-curve],#ramp");
  if (!el) return;
  const { knot, stop } = e.target.dataset;
  if (knot != null)
    drag(el, e, (l, x, y) => {
      let a = l.params[el.dataset.curve.split(".")[1]],
        i = +knot;
      a[i] = [
        Math.max(
          (a[i - 1]?.[0] ?? -0.01) + 0.01,
          Math.min(
            (a[i + 1]?.[0] ?? 100.01) - 0.01,
            Math.round(x * 10000) / 100,
          ),
        ),
        Math.round((1 - y) * 10000) / 100,
      ];
      e.target.setAttribute("cx", a[i][0] * 2.55);
      e.target.setAttribute("cy", a[i][1] * 2.55);
      el.querySelector("polyline").setAttribute(
        "points",
        Array.from(transfer(a), (v, j) => j + "," + (255 - v)).join(" "),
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
    });
};

function duplicate() {
  let [parent, j] = parts(),
    copy = structuredClone(get());
  identify([copy], true);
  change(
    (g) => get(parent, g).layers.splice(j + 1, 0, copy),
    join(parent, j + 1),
  );
}
function removeLayer() {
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
  const was = previewMask;
  previewMask = false;
  selected = k;
  maskIndex = mi;
  state().selection = get()?.uid;
  tree();
  inspect();
  if (was) preview();
  if (mobile()) panel("right");
}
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
    const id = get(k).uid;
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
      [caption(command("remove")), () => execute(command("remove"))],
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
  let tag = ' data-field="' + key + '" aria-label="' + esc(label) + '" ',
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
  if (c.type === "scan")
    return (
      '<div class="row"><button data-op="scan">Load scan</button><b>' +
      esc(state().assets?.[v]?.name || v || "Choose PNG or JPEG") +
      "</b></div>"
    );
  if (c.type === "stops") return gradientUI(v);
  if (c.type === "curve") {
    let points = Array.from(transfer(v), (y, x) => x + "," + (255 - y)).join(
      " ",
    );
    return (
      '<details class="curve" ' +
      (key === "params.Master" ? "open" : "") +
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
            '<circle data-knot="' +
            i +
            '" cx="' +
            x * 2.55 +
            '" cy="' +
            (100 - y) * 2.55 +
            '" r="6"/>',
        )
        .join("") +
      "</svg><small>Points · X, Y in %</small>" +
      v
        .map(
          ([x, y], i) =>
            '<div class="row">' +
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
                  '" type="number" step=".01" min="0" max="100" value="' +
                  value +
                  '">',
              )
              .join("") +
            (v.length > 2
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
function inspect(keep = false) {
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
  html +=
    field("blend", choose(modes), l.blend, "Blend") +
    field("opacity", number(), l.opacity, "Opacity");
  html +=
    '<div class="section">Masks <small>' +
    l.masks.length +
    '</small><div class="spacer"></div>' +
    (l.masks.length
      ? btn("preview", "Mask preview", previewMask ? "eye-off" : "eye")
      : "") +
    btn("mask", "Add mask", "plus") +
    "</div>";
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
          channel: choose(["Luminance", "Saturation", "Hue"]),
          low: number(),
          high: number(),
        });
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
    box.scrollTop = keep ? scroll : 0;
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
    for (let [k, c] of Object.entries(spec.controls)) {
      if (!visible(c, p)) continue;
      const reason = inactive(spec.id, k, p);
      const control = field("params." + k, c, p[k]);
      html += reason
        ? "<fieldset disabled>" +
          control +
          "<small>" +
          reason +
          "</small></fieldset>"
        : control;
    }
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
  icons();
  box.scrollTop = keep ? scroll : 0;
}
$("inspector").onclick = catchIt((e) => {
  let op = e.target.closest("button")?.dataset.op;
  if (!op) return;
  let [action, key, i] = op.split(":"),
    [parent, j] = parts();
  if (action === "addStop") return insertStop();
  if (action === "eraseStop") return stopsEdit((a) => a.splice(+key, 1));
  if (action === "mask") return maskMenu(e);
  if (action === "scan") return chooseScan();
  if (action === "parent") return select(selected);
  if (action === "duplicate") return duplicate();
  if (action === "remove") return removeLayer();
  if (action === "up" || action === "down")
    return move(j + (action === "up" ? 1 : -1));
  if (action === "preview") {
    previewMask = !previewMask;
    inspect(true);
    preview();
    return;
  }
  change((g) => {
    let a = get(selected, g);
    if (action === "wrap") get(parent, g).layers[j] = group("Group", [a]);
    if (action === "random")
      for (let [k, c] of Object.entries(specs[a.id].controls)) {
        if (
          c.type === "number" &&
          visible(c, a.params) &&
          !inactive(a.id, k, a.params)
        )
          a.params[k] =
            +clamp(
              c.min +
                Math.round(((c.max - c.min) * Math.random()) / c.step) *
                  c.step -
                c.min,
              c.max - c.min,
            ).toFixed(5) + c.min;
      }
    if (action === "reset") a.params = defaults(a.id);

    if (action === "unmask") a.masks.splice(+key, 1);
    if (action === "point" || action === "deletePoint") {
      let arr = a.params[key.split(".")[1]];
      if (action === "deletePoint") arr.splice(+i, 1);
      else {
        let index = 1;
        for (let j = 2; j < arr.length; j++)
          if (arr[j][0] - arr[j - 1][0] > arr[index][0] - arr[index - 1][0])
            index = j;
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
  return pick(images, async ([file]) => {
    let s = await sourceFile(file);
    await pixels(s);
    const ref = crypto.randomUUID() + " · " + s.name.slice(0, 160),
      g = structuredClone(state().g);
    let params = get(selected, g).params;
    params.Scan = ref;
    params[lKey(params)] = "Shape" in params ? "Sprite" : "Scan";
    history.commit({ ...state(), g, assets: { ...state().assets, [ref]: s } });
    refresh();
  });
}
function lKey(p) {
  return "Shape" in p ? "Shape" : "Source" in p ? "Source" : "Map";
}
function update(e, finish) {
  let el = e.target,
    key = el.dataset.field;
  if (!key && !el.dataset.point) return;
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
    if (el.dataset.point) {
      let [path, i, j] = el.dataset.point.split(":");
      l.params[path.split(".")[1]][i][j] = el.valueAsNumber;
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
      if (!valid(c, v)) throw Error("Value outside allowed range.");
      path.reduce((a, k) => a[k], l)[last] = v;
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
    if (!staged) {
      history.commit({ ...state(), g });
      staged = true;
    } else state().g = g;
    sync();
    preview(42);
    return;
  }
  if (staged) state().g = g;
  else history.commit({ ...state(), g });
  const refocus = document.activeElement === el;
  let opened = [...document.querySelectorAll(".curve")].map((e) => e.open);
  sync();
  tree();
  inspect(true);
  document.querySelectorAll(".curve").forEach((x, i) => (x.open = opened[i]));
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
$("inspector").oninput = (e) => update(e, false);
$("inspector").onchange = (e) => {
  const el = e.target;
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
      cache.set(source, await pixels(source));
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
          cache.set(s, await pixels(s));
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
    cache.set(s, await pixels(s));
    if (token !== loadVersion) return;
    if (mode === "demo") s.demo = true;
    restore(s, mode === "new" ? graph() : state().g, mode !== "new");
  }
}
function restore(source, g, keep = false, assets = keep ? state().assets : {}) {
  identify(g.layers);
  const prev = state(),
    crops = new Map(prev.crops);
  if (keep && prev.source) {
    crops.delete(prev.source);
    cache.delete(prev.source);
  } else if (prev.source && tray.includes(prev.source))
    crops.set(prev.source, prev.g.crop);
  for (const src of crops.keys()) if (!tray.includes(src)) crops.delete(src);
  if (!keep) {
    const same = tray.find(
      (item) => item.name === source.name && item.data === source.data,
    );
    if (same) {
      cache.set(same, cache.get(source));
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
              assets: usedAssets(g, true),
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
      "Project includes current image, crop and scans only. Other Media items stay in this session.",
    );
  download(blob, project ? stem() + ".project.json" : "Raster.preset.json");
}
$("save").onclick = catchIt(() => save(true));
$("savepreset").onclick = catchIt(() => save(false));
$("crop").onclick = () =>
  cropEditor({
    src: cache.get(state().source),
    rect: state().g.crop,
    modal,
    dialog,
    apply: (a) => {
      zoom = 0;
      change((g) => (g.crop = a));
    },
  });
function exportWindow(batch = false) {
  const snapshot = structuredClone(state().g),
    source = state().source;
  let batchSources = batch ? tray.filter((s) => picked.has(s)) : [];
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
  let interrupted,
    archived = false;
  const finished = [];
  function archive() {
    if (archived || !finished.length) return;
    archived = true;
    // Stream each blob in the worker. Split before ZIP32 offsets overflow.
    const entries = finished.splice(0);
    const job = worker();
    let part = 0;
    job.onmessage = ({ data }) => {
      if (data.error) toast(data.error);
      if (data.blob)
        download(
          data.blob,
          "Raster-" + entries.length + (part++ ? "-" + part : "") + ".zip",
        );
      if (data.done || data.error) job.terminate();
    };
    job.onerror = () => {
      job.terminate();
      toast("ZIP failed. Download finished images individually.");
    };
    job.postMessage({ archive: entries });
  }
  cancel = () => {
    dialog.oncancel = null;
    stopped = true;
    interrupted?.(Error("Canceled"));
    archive();
    runner?.terminate();
    links.forEach(URL.revokeObjectURL);
  };
  $("cancel").onclick = () => dialog.close();
  $("format").onchange = () => {
    let png = $("format").value === "png";
    $("quickFormat").value = $("format").value;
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
  const start = async (files) => {
    running = true;
    let options = {
      format: $("format").value,
      quality: +$("quality").value / 100,
      matte: $("matte").value,
    };
    $("go").disabled = true;
    $("quality").disabled = $("matte").disabled = true;
    $("format").disabled = true;
    $("jobs").innerHTML = files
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
      if (stopped) return;
      let el = $("job" + i);
      if (finishCurrent) {
        el.textContent = "Canceled";
        continue;
      }
      el.textContent = "Rendering…";
      try {
        let item = batch ? (f.data ? f : await sourceFile(f)) : source;
        if (batch && f.data)
          snapshot.crop =
            f === source ? state().g.crop : state().crops?.get(f) || full;
        if (stopped) return;
        let blob = await new Promise((resolve, reject) => {
          interrupted = reject;
          runner = worker();
          runner.onerror = (e) => reject(Error(e.message || "Render failed"));
          runner.onmessage = ({ data }) =>
            data.error ? reject(Error(data.error)) : resolve(data.blob);
          runner.postMessage({
            graph: snapshot,
            source: item,
            options,
            assets: usedAssets(snapshot),
          });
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
        finished.push([i + 1 + "-" + name.replace(/[\\/]/g, "-"), blob]);
        a.download = name;
        a.href = URL.createObjectURL(blob);
        links.push(a.href);
        el.replaceChildren(a);
      } catch (e) {
        el.textContent = e.message;
        el.className = "error";
      } finally {
        runner?.terminate();
      }
    }
    running = false;
    if (!stopped) {
      archive();
      $("cancel").textContent = "Done";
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
  if (c.scope === "Layer" && (!selected || trial || maskIndex != null)) return;
  if (actions[c.id]) actions[c.id]();
  else $(c.id)?.click();
  if (c.scope === "Layer") focusLayer();
}
for (let c of commands) if ($(c.id)) $(c.id).title = caption(c);
$("help").onclick = actions.help;
document.onkeydown = (e) => {
  if (dialog.open || editable(e) || e.isComposing || e.keyCode === 229) return;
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
