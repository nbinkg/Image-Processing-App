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
} from "lucide";
import { specs, defaults, visible } from "./spec.js";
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
import { transfer } from "./core.js";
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
const initial = structuredClone(recipes[64].node);
let history = timeline({ g: graph([initial]), source: null }),
  selected = "0.2",
  folds = new Set(),
  previewMask = false,
  zoom = 0,
  compare = false;
const state = () => history.value,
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
  let c = $("result"),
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
  $("fit").title = "Fit to window";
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
}
$("compare").onclick = () => comparison(!compare);
function preview(delay = 0) {
  if (!state().source) return;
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
          currentSource = null;
          $("activity").textContent = "Preview error";
          toast(e.message);
        };
        job.onmessage = ({ data }) => {
          busy = false;
          if (data.token !== rev) return;
          if (data.error) {
            currentSource = null;
            $("activity").textContent = "Preview error";
            toast(data.error);
            return;
          }
          paint($("result"), data.img);
          $("activity").hidden = true;
          fit();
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
        mask: previewMask ? selected : null,
        token,
      });
      currentSource = source;
    }),
    delay,
  );
}
function sync() {
  $("undo").disabled = !history.back;
  $("redo").disabled = !history.forward;
  $("filename").textContent = state().source?.name || "Open image";
  for (let id of ["save", "export", "crop", "batch"])
    $(id).disabled = !state().source;
}
function refresh() {
  previewMask = false;
  folds.clear();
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
  let g = structuredClone(state().g);
  fn(g);
  try {
    validate(g);
  } catch (err) {
    toast(err.message);
    return;
  }
  history.commit({ ...state(), g });
  selected = sel;
  refresh();
}
$("undo").onclick = () => {
  history.undo();
  refresh();
};
$("redo").onclick = () => {
  history.redo();
  refresh();
};
$("clear").onclick = () => change((g) => (g.layers = []), "");
let tab = 1;
const preferred = [1, 5, 15, 6, 17, 40, 2, 3, 65, 60, 50, 105, 103, 24];
function tiles() {
  let cat = $("category").value,
    s = $("query").value.trim().toLowerCase();
  let items = tab
    ? [
        ...preferred.map((i) => recipes[i - 1]),
        ...recipes.filter((r) => !preferred.includes(r.number)),
      ]
    : specs;
  items = items.filter(
    (r) =>
      (cat.startsWith("All ") || cat === r.category) &&
      r.name.toLowerCase().includes(s),
  );
  $("count").textContent = items.length;
  $("tiles").innerHTML =
    items
      .map((r) => {
        let key = tab ? "p" + r.number : "e" + r.id,
          skip = r.id === 37;
        return (
          '<button class="tile" data-key="' +
          key +
          '" ' +
          (skip ? "disabled" : "") +
          ' title="' +
          esc(
            skip
              ? r.description
              : tab
                ? r.node.layers.map((l) => l.name).join(" → ")
                : r.description,
          ) +
          '">' +
          (skip
            ? '<span class="motion">Motion only</span>'
            : '<img loading="lazy" src="' +
              (offline?.thumbs[key] || "/thumbs/" + key + ".jpg") +
              '" alt="">') +
          "<span>" +
          esc(r.name) +
          "</span></button>"
        );
      })
      .join("") || "<p>No matches. Try another name or category.</p>";
  $("tiles").scrollTop = 0;
}
function library(t) {
  tab = t;
  $("presets").classList.toggle("on", !!t);
  $("effects").classList.toggle("on", !t);
  $("query").value = "";
  $("query").placeholder = t ? "Search presets" : "Search effects";
  $("category").innerHTML = opts([
    t ? "All collections" : "All categories",
    ...new Set((t ? recipes : specs).map((r) => r.category)),
  ]);
  tiles();
}
$("presets").onclick = () => library(1);
$("effects").onclick = () => library(0);
$("query").oninput = $("category").onchange = tiles;
function append(node) {
  change(
    (g) => g.layers.push(structuredClone(node)),
    String(state().g.layers.length),
  );
  $("layers").scrollTop = 0;
  panel();
}
$("tiles").onclick = (e) => {
  let k = e.target.closest("button")?.dataset.key;
  if (!k) return;
  if (tab) append(recipes[+k.slice(1) - 1].node);
  else append(layer(+k.slice(1)));
};
function panel(id) {
  for (let a of ["library", "right"])
    $(a).classList.toggle(
      "opened",
      a === id && !$(a).classList.contains("opened"),
    );
}
$("add").onclick = () => {
  library(0);
  if (innerWidth < 980) {
    panel();
    panel("library");
  }
  $("query").focus();
};
$("browse").onclick = () => panel("library");
$("edit").onclick = () => panel("right");
$("stage").onclick = () => panel();
function tree() {
  let count = 0;
  function rows(list, path = "", depth = 0) {
    return list
      .map((l, j) => {
        let k = join(path, j),
          fold = folds.has(k);
        if (!l.layers) count++;
        return (
          '<div class="layer ' +
          (k === selected ? "chosen " : "") +
          (l.enabled ? "" : "muted") +
          '" style="--depth:' +
          depth +
          '" data-path="' +
          k +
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
          "</b>" +
          (l.masks.length ? icon("scan") : "") +
          "</button><small>" +
          (l.id === 37 ? "Motion only" : Math.round(100 * l.opacity) + "%") +
          "</small>" +
          (l.id === 37
            ? ""
            : btn(
                "eye",
                l.enabled ? "Disable" : "Enable",
                l.enabled ? "eye" : "eye-off",
              )) +
          "</div>" +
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
function select(k) {
  selected = k;
  tree();
  if (previewMask) {
    previewMask = false;
    preview();
  }
  inspect();
}
$("layers").onclick = (e) => {
  let k = e.target.closest("[data-path]")?.dataset.path;
  if (!k) return;
  switch (e.target.closest("button")?.dataset.op) {
    case "fold":
      if (folds.has(k)) folds.delete(k);
      else folds.add(k);
      tree();
      break;
    case "eye":
      change((g) => (get(k, g).enabled = !get(k, g).enabled), k);
      break;
    default:
      select(k);
  }
};
function move(to) {
  let [parent, i] = parts(),
    list = get(parent).layers;
  if (to < 0 || to >= list.length) return;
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
  if (c.type === "curve") {
    let points = Array.from(transfer(v), (y, x) => x + "," + (255 - y)).join(
      " ",
    );
    return (
      '<details class="curve" ' +
      (key === "params.Master" ? "open" : "") +
      "><summary>" +
      name +
      '</summary><svg viewBox="0 0 255 255" preserveAspectRatio="none"><polyline points="' +
      points +
      '"/></svg><small>Points · X, Y in %</small>' +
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
        : key === "params.Offsets"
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
  for (let [i, m] of l.masks.entries()) {
    html +=
      '<div class="mask"><div class="row"><strong>Mask ' +
      (i + 1) +
      '</strong><div class="spacer"></div>' +
      btn("unmask:" + i, "Remove mask", "trash-2") +
      "</div>";
    let fields = {
      type: choose(["Shape", "Gradient", "Range", "Color"]),
      operation: choose(["Add", "Subtract", "Intersect"]),
      opacity: number(),
      invert: { type: "boolean" },
      feather: number(),
    };
    if (["Shape", "Gradient"].includes(m.type))
      Object.assign(fields, { x: number(), y: number() });
    if (m.type === "Shape")
      Object.assign(fields, { size: number(0, 2), aspect: number(0.1, 5) });
    if (m.type === "Gradient") fields.angle = number(-180, 180, 1, "°");
    if (m.type === "Range")
      Object.assign(fields, { low: number(), high: number() });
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
  if (spec) {
    html +=
      '<div class="section">Parameters<div class="spacer"></div>' +
      (l.id !== 37
        ? btn("reset", "Reset module defaults", "rotate-ccw", "Reset")
        : "") +
      "</div>";
    for (let [k, c] of Object.entries(spec.controls)) {
      if (!visible(c, p)) continue;
      html += field("params." + k, c, p[k]);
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
  if (action === "up" || action === "down")
    return move(j + (action === "up" ? 1 : -1));
  if (action === "preview") {
    previewMask = !previewMask;
    inspect(true);
    preview();
    return;
  }
  if (action === "remove")
    return change((g) => get(parent, g).layers.splice(j, 1), parent);
  if (action === "duplicate")
    return change(
      (g) =>
        get(parent, g).layers.splice(
          j + 1,
          0,
          structuredClone(get(selected, g)),
        ),
      join(parent, j + 1),
    );
  change((g) => {
    let a = get(selected, g);
    if (action === "wrap") get(parent, g).layers[j] = group("Group", [a]);
    if (action === "reset") a.params = defaults(a.id);
    if (action === "mask") a.masks.push(mask());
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
function update(e, finish) {
  let el = e.target,
    key = el.dataset.field;
  if (!key && !el.dataset.point) return;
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
    preview(85);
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
    }, "");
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
async function open(file, mode = "open") {
  const token = ++loadVersion;
  if (file.name.toLowerCase().endsWith(".json")) {
    if (mode === "replace") throw Error("Select an image.");
    if (file.size > 96 * 1024 * 1024) throw Error("Project too large.");
    let record = JSON.parse(await file.text()),
      { kind, g, source } = unpack(record);
    if (token !== loadVersion) return;
    if (kind === "preset") {
      append(group(file.name.slice(0, 100), g.layers));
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
          restore(s, g);
        });
      return;
    }
    if (token === loadVersion) {
      restore(source, g);
      if (
        typeof record.selection === "string" &&
        /^\d+(\.\d+)*$/.test(record.selection) &&
        get(record.selection)
      )
        select(record.selection);
    }
  } else {
    if (mode === "preset") throw Error("Expected a preset JSON.");
    let s = await sourceFile(file);
    cache.set(s, await pixels(s));
    if (token !== loadVersion) return;
    restore(s, mode === "new" ? graph() : state().g, mode !== "new");
  }
}
function restore(source, g, keep = false) {
  if (!state().source) history = timeline({ source, g });
  else history.commit({ source, g });
  if (!keep) selected = "";
  zoom = 0;
  comparison(false);
  refresh();
  panel();
}
$("open").onclick = () => pick(images + ",.json", ([f]) => open(f, "new"));
$("replace").onclick = () => pick(images, ([f]) => open(f, "replace"));
$("loadpreset").onclick = () => pick(".json", ([f]) => open(f, "preset"));
document.ondragover = (e) => {
  if (e.dataTransfer.types.includes("Files")) {
    e.preventDefault();
    if (!dialog.open) {
      $("drop").lastChild.textContent =
        state().source?.name === "Fluxform.png" && !history.back
          ? "Open artwork"
          : "Replace artwork · Keep edits";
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
  const f = e.dataTransfer.files[0];
  if (f)
    await open(
      f,
      state().source?.name === "Fluxform.png" && !history.back ? "new" : "open",
    );
});
const stem = () => state().source?.name.replace(/\.[^.]+$/, "") || "Raster";
function download(blob, name) {
  let a = document.createElement("a");
  a.download = name;
  a.href = URL.createObjectURL(blob);
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
function save(project) {
  let { g, source } = state();
  validate(g);
  download(
    new Blob(
      [
        JSON.stringify(
          project ? { ...pack(g, source), selection: selected } : pack(g),
        ),
      ],
      { type: "application/json" },
    ),
    project ? stem() + ".project.json" : "Raster.preset.json",
  );
}
$("save").onclick = catchIt(() => save(true));
$("savepreset").onclick = catchIt(() => save(false));
$("crop").onclick = () => {
  let a = [...state().g.crop],
    src = cache.get(state().source);
  modal(
    "Crop image",
    '<div id="cropview"><canvas id="original"></canvas><div id="bounds"></div></div><div id="cropfields">' +
      ["Left", "Top", "Width", "Height"]
        .map(
          (s, i) =>
            "<label>" +
            s +
            ' % <input type="number" min="0" max="100" step=".1" id="crop' +
            i +
            '"></label>',
        )
        .join("") +
      '</div><p id="cropinfo"></p><div class="row"><button id="resetcrop">Full image</button><div class="spacer"></div><button class="accent" id="applycrop">Apply crop</button></div>',
  );
  paint($("original"), src);
  let view = $("cropview");
  view.style.width =
    Math.min(
      440,
      innerWidth * 0.77,
      (innerHeight * 0.44 * src.width) / src.height,
    ) + "px";
  function paintCrop() {
    a.forEach((v, i) => ($("crop" + i).value = +(v * 100).toFixed(2)));
    let [x, y, w, h] = a.map((v) => v * 100 + "%");
    Object.assign($("bounds").style, { left: x, top: y, width: w, height: h });
    $("cropinfo").textContent =
      Math.max(1, Math.round(a[2] * src.width)) +
      " × " +
      Math.max(1, Math.round(a[3] * src.height)) +
      " px · Drag on the image to crop.";
  }
  paintCrop();
  $("cropfields").onchange = (e) => {
    let i = +e.target.id.at(-1),
      v = Number(e.target.value) / 100;
    if (i < 2) {
      a[i] = Math.max(0, Math.min(0.99, v));
      a[i + 2] = Math.min(a[i + 2], 1 - a[i]);
    } else a[i] = Math.max(0.001, Math.min(1 - a[i - 2], v));
    paintCrop();
  };
  $("resetcrop").onclick = () => {
    a = [...full];
    paintCrop();
  };
  let pos = (e) => {
    let r = view.getBoundingClientRect();
    return [
      Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)),
      Math.max(0, Math.min(1, (e.clientY - r.top) / r.height)),
    ];
  };
  view.onpointerdown = (e) => {
    view.setPointerCapture(e.pointerId);
    let [x, y] = pos(e);
    view.onpointermove = (m) => {
      let [u, v] = pos(m);
      if (Math.abs(u - x) < 0.003 || Math.abs(v - y) < 0.003) return;
      a = [Math.min(x, u), Math.min(y, v), Math.abs(u - x), Math.abs(v - y)];
      paintCrop();
    };
  };
  view.onlostpointercapture = () => (view.onpointermove = null);
  $("applycrop").onclick = () => {
    zoom = 0;
    change((g) => (g.crop = a));
    dialog.close();
  };
};
function exportWindow(batch = false) {
  const snapshot = structuredClone(state().g),
    source = state().source;
  if (batch) snapshot.crop = full;
  modal(
    batch ? "Batch export" : "Export image",
    "<p>" +
      (batch
        ? "Apply the current stack to full images. Project crop is excluded."
        : "Full resolution · " +
          $("size").textContent +
          " px · Current crop and stack") +
      '</p><label class="control other">Format<select id="format"><option value="png">PNG</option><option value="jpg">JPEG</option></select></label><p id="alpha">RGBA · Includes transparency where the stack allows it.</p><div id="jpeg" hidden><label class="control other">JPEG background<input type="color" id="matte" value="#ffffff"></label><label class="control other">Quality<input type="range" min="1" max="100" id="quality" value="94"></label></div><div id="jobs"></div><div class="row"><button id="cancel">Cancel</button><div class="spacer"></div><button class="accent" id="go">' +
      (batch ? "Choose images" : "Download PNG") +
      "</button></div>",
  );
  let stopped = false,
    runner,
    links = [];
  cancel = () => {
    stopped = true;
    runner?.terminate();
    links.forEach(URL.revokeObjectURL);
  };
  $("cancel").onclick = () => dialog.close();
  $("format").onchange = () => {
    let png = $("format").value === "png";
    $("jpeg").hidden = png;
    $("alpha").hidden = !png;
    if (!batch) $("go").textContent = png ? "Download PNG" : "Download JPEG";
  };
  const start = async (files) => {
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
      el.textContent = "Rendering…";
      try {
        let item = batch ? await sourceFile(f) : source;
        if (stopped) return;
        let blob = await new Promise((resolve, reject) => {
          runner = worker();
          runner.onerror = (e) => reject(Error(e.message || "Render failed"));
          runner.onmessage = ({ data }) =>
            data.error ? reject(Error(data.error)) : resolve(data.blob);
          runner.postMessage({ graph: snapshot, source: item, options });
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
    if (!stopped) {
      $("cancel").textContent = "Done";
      $("go").hidden = true;
    }
  };
  $("go").onclick = () => (batch ? pick(images, start, true) : start([source]));
}
$("export").onclick = () => exportWindow();
$("batch").onclick = () => exportWindow(true);
document.onkeydown = (e) => {
  if (dialog.open || ["INPUT", "SELECT", "TEXTAREA"].includes(e.target.tagName))
    return;
  if (e.code === "Space" && e.target.tagName !== "BUTTON") {
    e.preventDefault();
    if (!e.repeat) {
      $("before").hidden = false;
      $("before").style.clipPath = "none";
    }
  }
  if (e.metaKey || e.ctrlKey) {
    if (e.key.toLowerCase() === "z") {
      e.preventDefault();
      $(e.shiftKey ? "redo" : "undo").click();
    }
    if (e.key.toLowerCase() === "s") {
      e.preventDefault();
      $("save").click();
    }
  }
  if (e.key === "Escape") panel();
};
document.onkeyup = (e) => {
  if (e.code === "Space") comparison(compare);
};
icons();
library(1);
refresh();
catchIt(async () => {
  let f = await fetch(offline?.poster || "/Fluxform.png");
  if (!state().source && loadVersion === 0)
    await open(
      new File([await f.blob()], "Fluxform.png", { type: "image/png" }),
    );
})();
