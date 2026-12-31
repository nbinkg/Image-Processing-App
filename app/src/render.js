import { withMixStock, stockFormat } from "./mixStock.js";
import { draftParams } from "./proxy.js";
import { mappedGrid, fastGrid } from "./accelerate.js";
import { core, rgb, lum, clamp, rad } from "./core.js";
import { tone, mix, hue } from "./tone.js";
import { spatial, print, sort } from "./spatial.js";
import {
  bitmap,
  draw,
  sampledAdaptive,
  resolvePalette,
  paletteHex,
} from "./draw.js";
import { blur, gaussian, scanMap } from "./blur.js";
import { validate, operatorFlags } from "./graph.js";
function visibleData(d) {
  // Normalize invisible samples before non-local reads, never on bypass.
  {
    let copy = false;
    for (let i = 0; i < d.length; i += 4)
      if (!d[i + 3] && (d[i] || d[i + 1] || d[i + 2])) {
        if (!copy) {
          d = d.slice();
          copy = true;
        }
        d[i] = d[i + 1] = d[i + 2] = 0;
      }
  }
  return d;
}
function run(l, d, w, h, base, assets, onPalette, progress, onOperator) {
  const { id } = l;
  const flags = operatorFlags(l);
  const params = flags ? { ...l.params, ...flags } : l.params;
  onOperator?.({ id, marker: l.operatorVersion ?? null, flags: flags ?? {} });
  if (flags?.filteredScan) params.field = scanMap(w, h, params, assets);
  const args = [id, d, w, h, params, base, assets, blend, progress];
  if (id === 35) {
    const config = mappedGrid(w, h, l.params);
    if (config) return fastGrid(d, w, h, l.params, config);
  }
  if (id === 2 && ["Color", "Luminosity"].includes(l.params.ApplyMode)) {
    // CAP136 isolates encoded RGB luma inside Curves. The outer blend and
    // unmarked documents retain their original component weights.
    const top = core(...args);
    for (let i = 0; i < top.length; i += 4) {
      const components = componentBlend(
        d,
        top,
        i,
        l.params.ApplyMode,
        l.legacy9,
        flags?.curve709,
      );
      for (let k = 0; k < 3; k++) top[i + k] = components[k];
    }
    return top;
  }
  if (id === 60 && flags?.areaScreen) {
    // The measured line width tapers on both sides of a tone step. Sample
    // a footprint proportional to screen pitch before separation. The three
    // sliding boxes approximate sigma = pitch/5, not a blur of printed dots.
    const radius = Math.max(0, h / (5 * params.Frequency) - 0.5);
    const tones = gaussian(d, w, h, radius);
    const top = core(id, tones, w, h, params);
    if (!params.Opaque) for (let i = 3; i < top.length; i += 4) top[i] = d[i];
    return top;
  }
  if ([2, 13, 35, 60].includes(id)) return core(...args);
  if ([19, 23, 24, 64, 65, 66, 67, 68, 69, 70, 71, 72].includes(id))
    return blur(...args);
  if ([29, 43, 73, 74].includes(id))
    return draw(id, d, w, h, params, base, assets);
  if ([26, 27, 30].includes(id)) return bitmap(id, d, w, h, params, onPalette);
  if (id === 34) return sort(d, w, h, l.params);
  if (id === 37) return d;
  if ([55, 56, 57, 58, 61, 62, 75].includes(id)) return print(...args);
  if (id <= 25 || [38, 41, 76].includes(id)) return tone(...args);
  return spatial(...args);
}
export function blend(a, b, mode) {
  switch (mode) {
    case "Linear Burn":
      return Math.max(0, a + b - 255);
    case "Linear Dodge":
      return Math.min(255, a + b);
    case "Linear Light":
      return clamp(a + 2 * b - 255, 255);
    case "Pin Light":
      return b < 128 ? Math.min(a, 2 * b) : Math.max(a, 2 * b - 255);
    case "Vivid Light":
      return b < 128
        ? blend(a, 2 * b, "Color Burn")
        : blend(a, 2 * b - 255, "Color Dodge");
    case "Divide":
      return b === 0 ? 255 : Math.min(255, (255 * a) / b);
    case "Hard Mix":
      return a + b >= 255 ? 255 : 0;
    case "Hard Light":
      return b < 128
        ? (2 * a * b) / 255
        : 255 - (2 * (255 - a) * (255 - b)) / 255;
    case "Color Dodge":
      return a === 0
        ? 0
        : b === 255
          ? 255
          : Math.min(255, (a * 255) / (255 - b));
    case "Color Burn":
      return a === 255
        ? 255
        : b === 0
          ? 0
          : 255 - Math.min(255, ((255 - a) * 255) / b);
    case "Exclusion":
      return a + b - (2 * a * b) / 255;
    case "Subtract":
      return Math.max(0, a - b);
    case "Multiply":
      return (a * b) / 255;
    case "Screen":
      return 255 - ((255 - a) * (255 - b)) / 255;
    case "Lighten":
      return Math.max(a, b);
    case "Darken":
      return Math.min(a, b);
    case "Difference":
      return Math.abs(a - b);
    case "Overlay":
      return a < 128
        ? (2 * a * b) / 255
        : 255 - (2 * (255 - a) * (255 - b)) / 255;
    case "Soft light": {
      const x = a / 255;
      const d = x <= 0.25 ? ((16 * x - 12) * x + 4) * x : Math.sqrt(x);
      return a + (2 * b - 255) * (b < 128 ? x * (1 - x) : d - x);
    }
    case "Add":
      return Math.min(255, a + b);
    default:
      return b;
  }
}
// In a revised luminance selection, Smooth acts on the incoming image
// before the tonal band. Keep this buffer local to the render, never the graph.
function prepareMasks(masks, d, w, h) {
  if (
    !masks.some(
      (m) =>
        m.enabled &&
        m.maskVersion === 2 &&
        m.type === "Range" &&
        m.channel === "Luminance" &&
        m.feather,
    )
  )
    return masks;
  return masks.map((m) =>
    m.enabled &&
    m.maskVersion === 2 &&
    m.type === "Range" &&
    m.channel === "Luminance" &&
    m.feather
      ? { ...m, filtered: gaussian(d, w, h, (m.feather * Math.min(w, h)) / 90) }
      : m,
  );
}
function smoothStep(t) {
  const z = clamp(t);
  return z * z * (3 - 2 * z);
}
export function coverage(masks, d, i, w, h) {
  if (!masks.length) return 1;
  let x = (((i / 4) % w) + 0.5) / w,
    y = (((i / 4 / w) | 0) + 0.5) / h,
    t = null;
  for (let m of masks) {
    if (m.enabled === false) continue;
    if (t === null) t = m.operation === "Add" ? 0 : 1;
    const metric = m.type === "Shape" && m.geometry === "Circle";
    let X = (x - m.x) * (metric ? w / Math.min(w, h) : 1),
      Y = (y - m.y) * (metric ? h / Math.min(w, h) : 1),
      r = m.feather || 0.000001,
      a = 0;
    const c = Math.cos(m.angle * rad),
      s = Math.sin(m.angle * rad),
      u = (X * c + Y * s) / m.aspect,
      v = Y * c - X * s;
    if (m.type === "Shape") {
      let dist = Math.hypot(u, v);
      if (m.shape === "Rectangle") dist = Math.max(Math.abs(u), Math.abs(v));
      if (m.shape === "Diamond") dist = Math.abs(u) + Math.abs(v);
      if (m.shape === "Triangle") dist = Math.max(v, 2 * Math.abs(u) - v);
      if (m.shape === "Hexagon" || m.shape === "Octagon") {
        let q = Math.PI / (m.shape === "Hexagon" ? 6 : 8);
        dist *=
          Math.cos(((Math.atan2(v, u) + Math.PI * 4) % (2 * q)) - q) /
          Math.cos(q);
      }
      a =
        m.maskVersion === 2
          ? smoothStep((m.size - dist) / (r * Math.max(1e-6, m.size)))
          : clamp((m.size - dist) / r + 0.5);
    }
    if (m.type === "Gradient")
      a = clamp(m.ramp === "Reflected" ? 1 - Math.abs(u) / r : u / r + 0.5);
    if (m.type === "Gradient" && m.curve === "Smooth") a = a * a * (3 - 2 * a);
    if ((m.type === "Range" || m.type === "Color") && !d[i + 3]) a = 0;
    else if (m.type === "Range" && m.channel === "Combined") {
      const R = d[i],
        G = d[i + 1],
        B = d[i + 2],
        mx = Math.max(R, G, B),
        mn = Math.min(R, G, B);
      const band = (v, lo, hi, soft, wrap = false) => {
        let dist =
          wrap && lo > hi ? Math.max(v - lo, hi - v) : Math.min(v - lo, hi - v);
        if (lo === 0 && hi === 1) return 1;
        return soft ? clamp(dist / soft + 0.5) : Number(dist >= 0);
      };
      a =
        band((mx + mn) / 510, m.lightLow, m.lightHigh, m.lightSoft) *
        band((mx - mn) / (mx || 1), m.satLow, m.satHigh, m.satSoft) *
        band(hue(R, G, B), m.hueLow, m.hueHigh, m.hueSoft, true);
    } else if (
      m.type === "Range" &&
      m.maskVersion === 2 &&
      m.channel === "Luminance"
    ) {
      const src = m.filtered ?? d;
      const value =
        (0.299 * src[i] + 0.587 * src[i + 1] + 0.114 * src[i + 2]) / 255;
      const soft = m.lightSoft ?? 0;
      a = soft
        ? smoothStep((value - m.low) / soft + 1) *
          smoothStep((m.high - value) / soft + 1)
        : Number(value >= m.low && value <= m.high);
    } else if (m.type === "Range") {
      let R = d[i],
        G = d[i + 1],
        B = d[i + 2],
        max = Math.max(R, G, B);
      let z =
        m.channel === "Hue"
          ? hue(R, G, B)
          : m.channel === "Saturation"
            ? (max - Math.min(R, G, B)) / (max || 1)
            : lum(d, i) / 255;
      let diff =
        m.channel === "Hue" && m.low > m.high
          ? Math.max(z - m.low, m.high - z)
          : Math.min(z - m.low, m.high - z);
      a = m.feather === 0 ? Number(diff >= 0) : clamp(diff / r + 0.5);
    } else if (m.type === "Color") {
      let c = rgb(m.color);
      a = clamp(
        (m.size -
          Math.hypot(d[i] - c[0], d[i + 1] - c[1], d[i + 2] - c[2]) / 442) /
          r +
          0.5,
      );
    }
    a = (m.invert ? 1 - a : a) * m.opacity;
    t =
      m.operation === "Add"
        ? Math.max(t, a)
        : m.operation === "Subtract"
          ? t * (1 - a)
          : t * a;
  }
  return t ?? 1;
}
export function crop(src, rect) {
  let [l, t, r, b] = rect,
    x = Math.min(src.width - 1, Math.round(src.width * l)),
    y = Math.min(src.height - 1, Math.round(src.height * t)),
    width = Math.min(src.width - x, Math.max(1, Math.round(r * src.width))),
    height = Math.min(src.height - y, Math.max(1, Math.round(b * src.height)));
  let data = new Uint8ClampedArray(width * height * 4);
  for (let j = 0; j < height; j++) {
    let i = ((y + j) * src.width + x) * 4;
    data.set(src.data.subarray(i, i + width * 4), j * width * 4);
  }
  return { width, height, data };
}
// W3C non-separable blends use the backdrop lightness except for Luminosity.
function componentBlend(d, t, i, mode, legacy, curve709 = false) {
  const light = (v) =>
      curve709 ? lum(v, i) : 0.3 * v[i] + 0.59 * v[i + 1] + 0.11 * v[i + 2],
    span = (v) =>
      Math.max(v[i], v[i + 1], v[i + 2]) - Math.min(v[i], v[i + 1], v[i + 2]);
  const base = mode === "Saturation" || mode === "Luminosity" ? d : t;
  const L = light(base),
    target = light(mode === "Luminosity" ? t : d);
  // Identical integer channels can acquire a negative span through FP luma.
  if (!legacy && !span(base)) return [target, target, target];
  let scale =
    mode === "Hue" || mode === "Saturation"
      ? span(base)
        ? span(base === d ? t : d) / span(base)
        : 0
      : 1;
  const low = L - Math.min(base[i], base[i + 1], base[i + 2]),
    high = Math.max(base[i], base[i + 1], base[i + 2]) - L;
  if (low) scale = Math.min(scale, target / low);
  if (high) scale = Math.min(scale, (255 - target) / high);
  return [0, 1, 2].map((k) => target + scale * (base[i + k] - L));
}
const normalized = new WeakMap();
function activeLayer(l) {
  return (
    l.enabled &&
    l.opacity > 0 &&
    l.id !== 37 &&
    (!l.layers || l.layers.some(activeLayer))
  );
}
// Gamma, strength, pitch, wrapper and screen operate after extraction.
// Use the original prefix (including scan identities) and the extraction mode.
function paletteKey(prefix, l, key) {
  if (l.params.Palette !== "Adaptive") return key;
  const flags = operatorFlags(l);
  if (!flags?.dither5) return key;
  const sampler = flags.centeredTies ? 8 : flags.adaptiveCounts ? 7 : 5;
  return (
    prefix +
    "#adaptive" +
    sampler +
    ":" +
    l.params.Colors +
    ":" +
    l.params.Distance
  );
}
// The worker owns this disposable draft graph. Resolve against the full
// layer input before scaling any parameters. Never substitute raw source
// for an absent upstream checkpoint, or rescan a full histogram on drag.
export function alignDraftPalettes(
  src,
  g,
  assets,
  cache,
  cropped,
  memo = new Map(),
) {
  const usesAdaptive = (l) =>
    l.enabled &&
    l.opacity > 0 &&
    (l.layers
      ? l.layers.some(usesAdaptive)
      : l.id === 30 && l.params.Palette === "Adaptive");
  if (!g.layers.some(usesAdaptive)) return;
  const same =
    cache.src === src &&
    cache.scope === cache.scopeKey(src, g) &&
    Object.keys({ ...cache.assets, ...assets }).every(
      (k) => cache.assets[k] === assets[k],
    );
  const base = (same && cache.base) || cropped;
  const origin = same ? (cache.origin ?? "") : "";
  const resolved = [];
  function visit(list, prefix) {
    for (const l of list) {
      if (!activeLayer(l)) continue;
      const key = same ? cache.key(prefix, l) : null;
      if (l.layers) visit(l.layers, prefix);
      else if (l.id === 30 && l.params.Palette === "Adaptive") {
        const p = { ...l.params, ...operatorFlags(l) };
        if (p.dither5) {
          const pk = paletteKey(prefix, l, key);
          let colors =
            (same && cache.palettes.get(pk)) ||
            (prefix === origin && memo.get(pk));
          const data =
            prefix === origin
              ? base?.data
              : same &&
                (cache.session?.peek(prefix) ?? cache.entries.get(prefix));
          if (!colors && data && sampledAdaptive(p, base.width, base.height)) {
            const { palette } = resolvePalette(
              p,
              data,
              base.width,
              base.height,
            );
            colors = paletteHex(p, palette);
            if (prefix === origin) memo.set(pk, colors);
          }
          if (colors) resolved.push([l, colors]);
        }
      }
      prefix = key;
    }
  }
  visit(g.layers, origin);
  for (const [l, Swatches] of resolved)
    l.params = { ...l.params, Palette: "Custom", Swatches };
}
export function render(
  src,
  g,
  show = null,
  assets = {},
  debug = null,
  ctx = {},
) {
  assets = withMixStock(g, assets);
  const cache = !debug && !show && ctx.cache;
  if (cache)
    cache.begin(
      src,
      g,
      assets,
      ctx.ratio,
      !!(ctx.executor?.modern && !ctx.onOperator),
    );

  validate(g);
  // Decoded bitmaps are immutable. Resolve only scans actually read on a cache miss.
  const bitmaps = assets;
  assets = Object.create(null);
  for (const key of Object.keys(bitmaps))
    Object.defineProperty(assets, key, {
      enumerable: true,
      get() {
        const a = bitmaps[key];
        // Frame mips interpolate straight RGBA, including RGB under zero
        // alpha. Never expose hidden source or user-scan RGB this way.
        if (stockFormat(key)?.straightRGBA) return a;
        if (!normalized.has(a))
          normalized.set(a, { ...a, data: visibleData(a.data) });
        return normalized.get(a);
      },
    });
  let {
      width: w,
      height: h,
      data: base,
    } = cache
      ? (cache.base ??= crop(src, g.crop))
      : ctx.executor?.modern &&
          src.data instanceof Uint8ClampedArray &&
          g.crop.join() === "0,0,1,1"
        ? src
        : crop(src, g.crop),
    maskPreview;
  // Accelerator paths check alpha themselves. Materialize the normalized
  // source only when a fallback or a base-dependent operator reads it.
  let normalizedBase;
  const safeBase = () => cache
    ? (cache.safe ??= visibleData(base))
    : (normalizedBase ??= visibleData(base));
  // Find reusable prefixes before a single cache write. Otherwise a cold
  // early layer can evict the only useful checkpoint later in the group.
  const keys = new WeakMap();
  const needsPalette = new WeakSet();
  // QA opt-in only. Never share an experimental checkpoint with CPU/export.
  const pilot =
    !debug &&
    !show &&
    !ctx.onOperator &&
    (!ctx.ratio || ctx.ratio === 1) &&
    ctx.curveBlurPilot?.accepts(g.layers)
      ? ctx.curveBlurPilot
      : null;
  // Backend identity belongs to the execution, never to a saved graph.
  const executor = !debug && !show && !ctx.onOperator && !pilot && ctx.executor;
  if (executor) executor.begin(assets);
  const frame = executor?.compile?.(g.layers, w, h, cache);
  const space = executor ? executor.namespace + ":" : "";
  let missingPalette = false;
  if (cache) {
    cache.pin = null;
    function plan(list, prefix = "") {
      for (const l of frame ? frame.order(list) : list) {
        if (!frame && !activeLayer(l)) continue;
        if (ctx.active && l.uid === ctx.active) cache.pin = prefix;
        if (l.layers) plan(l.layers, prefix);
        const prev = prefix;
        prefix = cache.key(prefix, l);
        keys.set(l, prefix);
        if (l.id === 30 && ctx.palettes && l.uid) {
          const colors = cache.palettes.get(paletteKey(prev, l, prefix));
          if (colors) ctx.palettes[l.uid] = colors;
          else missingPalette = true;
        }
        if (missingPalette) needsPalette.add(l);
        frame?.bind(l, prefix, !missingPalette);
      }
    }
    cache.origin = pilot ? "curve-blur-pilot:" : space;
    plan(g.layers, cache.origin);
    if (cache.pin) frame?.pin(cache.pin);
  }
  function publishPalette(l, prev, key, colors) {
    if (!ctx.palettes || !l.uid) return;
    ctx.palettes[l.uid] = colors;
    if (cache) {
      if (cache.palettes.size >= 128)
        cache.palettes.delete(cache.palettes.keys().next().value);
      cache.palettes.set(paletteKey(prev, l, key), colors);
    }
  }
  function compose(list, d, path = "", prefix = "") {
    let first = 0;
    if (frame) {
      list = frame.order(list);
      first = cache ? frame.depth(list) : 0;
      if (first) {
        const l = list[first - 1];
        d = frame.hit(l);
        prefix = keys.get(l);
        ctx.profile?.push({ id: l.id, hit: true, depth: first });
      }
    } else if (cache)
      for (let j = list.length - 1; j >= 0; j--) {
        const key = keys.get(list[j]);
        if (!key || needsPalette.has(list[j])) continue;
        const prior = cache.get(key);
        if (prior) {
          first = j + 1;
          prefix = key;
          d = prior;
          ctx.profile?.push({ id: list[j].id, hit: true, depth: first });
          break;
        }
      }
    if (pilot && list === g.layers && first === 0) {
      const start = ctx.profile && performance.now();
      const result = pilot.run(safeBase(), w, h, list);
      if (result) {
        ctx.profile?.push({
          id: "2/72/2",
          backend: "WebGL2",
          ms: performance.now() - start,
        });
        if (cache) cache.set(keys.get(list[2]), result);
        return result;
      }
    }
    for (let j = first; j < list.length; j++) {
      const l = list[j];
      let ref = path + j;
      if (ref === show || ref === show?.path) {
        maskPreview = d.slice();
        const masks = prepareMasks(
          show?.index != null
            ? [{ ...l.masks[show.index], operation: "Add", enabled: true }]
            : l.masks,
          d,
          w,
          h,
        );
        for (let i = 0; i < d.length; i += 4) {
          let v = 255 * coverage(masks, d, i, w, h);
          maskPreview[i] = maskPreview[i + 1] = maskPreview[i + 2] = v;
          maskPreview[i + 3] = 255;
        }
      }
      if (!frame && !activeLayer(l)) continue;
      if (executor && (!l.layers || frame)) {
        const batch = executor.run(
          list,
          j,
          d,
          w,
          h,
          ctx.profile,
          ctx.ratio,
          cache && ctx.active,
          assets,
          ctx.progress,
        );
        if (batch) {
          for (const [offset, colors] of batch.palettes ?? []) {
            const node = list[j + offset];
            const prev = offset > 0 ? keys.get(list[j + offset - 1]) : prefix;
            publishPalette(node, prev, keys.get(node), colors);
          }
          j += batch.count - 1;
          d = batch.data;
          if (cache) {
            prefix = keys.get(list[j]);
            if (frame) frame.store(list[j], d);
            else cache.set(prefix, d);
          }
          continue;
        }
      }
      let active = l;
      if (
        !l.layers &&
        ((debug?.uid === l.uid && debug) ||
          l.params.DebugMask ||
          l.params.ShowZones ||
          l.params.ShowClipping)
      ) {
        const params = { ...l.params };
        for (const key of ["DebugMask", "ShowZones", "ShowClipping"])
          if (key in params) params[key] = false;
        if (debug && debug.uid === l.uid) params[debug.key] = true;
        active = { ...l, params };
      }
      if (!l.layers && ctx.ratio && ctx.ratio !== 1)
        active = {
          ...active,
          params:
            (active.id === 75 && operatorFlags(active)?.stockScan) ||
            (active.id === 65 && operatorFlags(active)?.discScan)
              ? active.params
              : active.id === 44 && operatorFlags(active)?.filteredScan
                ? { ...active.params, proxyRatio: ctx.ratio }
                : draftParams(active.id, active.params, ctx.ratio),
        };
      const key = cache ? keys.get(l) : "";
      const start = ctx.profile && performance.now();
      const overlay = l.id === 73 || l.id === 74;
      const oldPrefix = prefix;
      prefix = key;
      const store = (value) => {
        if (cache) {
          if (frame) frame.store(l, value);
          else cache.set(key, value);
        }
        return value;
      };
      const identityCurve =
        l.id === 2 &&
        l.params.Interpolation === "Natural" &&
        ["Master", "Red", "Green", "Blue"].every((key) => {
          const points = l.params[key];
          return (
            points.length === 2 &&
            points[0][0] === 0 &&
            points[0][1] === 0 &&
            points[1][0] === 100 &&
            points[1][1] === 100
          );
        });
      const safe = identityCurve ? d : d === base ? safeBase() : visibleData(d);
      const gpu =
        ctx.gpu &&
        !l.layers &&
        [35, 66].includes(l.id) &&
        !(l.id === 66 && operatorFlags(l)?.irisBlur) &&
        ctx.gpu(safe, w, h, l.params, l.id);
      const wrapped =
        executor?.modern &&
        !l.layers &&
        !overlay &&
        !gpu &&
        (l.blend !== "Normal" || l.opacity !== 1 || l.masks.length) &&
        executor.run(
          [{ ...l, blend: "Normal", opacity: 1, masks: [] }],
          0,
          safe,
          w,
          h,
          ctx.profile,
          ctx.ratio,
          null,
          assets,
          ctx.progress,
        );
      if (wrapped?.palettes?.length)
        publishPalette(l, oldPrefix, key, wrapped.palettes[0][1]);
      const layout =
        !l.layers &&
        [29, 43, 74].includes(l.id) &&
        executor?.layout?.(active, safe, w, h, ctx.profile);
      let top = l.layers
        ? compose(l.layers, d, ref + ".", oldPrefix)
        : layout
          ? draw(l.id, safe, w, h, active.params, safeBase(), assets, layout)
          : wrapped?.data ||
            gpu ||
            run(
              active,
              safe,
              w,
              h,
              safeBase(),
              assets,
              l.id === 30 && ctx.palettes && l.uid
                ? (colors) => publishPalette(l, oldPrefix, key, colors)
                : undefined,
              ctx.progress,
              ctx.onOperator,
            );
      if (!l.layers && !wrapped)
        ctx.profile?.push({
          id: l.id,
          ms: performance.now() - start,
          backend: gpu ? "WebGL2" : "CPU",
        });
      if (
        !overlay &&
        l.opacity === 1 &&
        l.blend === "Normal" &&
        !l.masks.length
      ) {
        d = store(top);
        continue;
      }

      const nonsep = ["Luminosity", "Hue", "Saturation", "Color"].includes(
        l.blend,
      );
      if (frame && (!nonsep || !l.legacy9) && w * h <= 24000000) {
        const merged = frame.merge(l, d, top, ctx.profile);
        if (merged) {
          d = store(merged);
          continue;
        }
      }
      const selections = prepareMasks(l.masks, d, w, h);
      if (
        !frame &&
        executor?.modern &&
        (!nonsep || !l.legacy9) &&
        w * h <= 12 * 1024 * 1024
      ) {
        const mask = new Float64Array(selections.length ? w * h : 0);
        for (let j = 0; j < mask.length; j++)
          mask[j] = coverage(selections, d, 4 * j, w, h);
        const merged = executor.compose(
          d,
          top,
          mask,
          l.opacity,
          l.blend,
          overlay,
          ctx.profile,
          l.id,
        );
        if (merged) {
          d = store(merged);
          continue;
        }
      }
      let out = d.slice();
      for (let i = 0; i < d.length; i += 4) {
        let f = l.opacity * coverage(selections, d, i, w, h);
        if (!f || (overlay && !top[i + 3])) continue;
        let a = d[i + 3],
          b = top[i + 3],
          alpha = overlay ? a + f * b * (1 - a / 255) : mix(a, b, f);
        out[i + 3] = alpha;
        const components = nonsep
          ? componentBlend(d, top, i, l.blend, l.legacy9)
          : null;
        for (let k = 0; k < 3; k++) {
          let x = d[i + k],
            y = top[i + k],
            v = mix(
              y,
              components ? components[k] : blend(x, y, l.blend),
              a / 255,
            );
          out[i + k] =
            alpha === 0
              ? x
              : ((1 - (overlay ? (f * b) / 255 : f)) * a * x + f * b * v) /
                alpha;
        }
      }
      d = store(out);
    }
    return d;
  }
  let result = compose(g.layers, base, "", cache?.origin ?? "");
  if (maskPreview && show?.path) {
    let overlay = result.slice();
    for (let i = 0; i < overlay.length; i += 4) {
      let a = (maskPreview[i] / 255) * 0.58;
      for (let k = 0; k < 3; k++)
        overlay[i + k] = mix(
          result[i + 3] ? result[i + k] : 0,
          k === 0 ? 255 : 28,
          a,
        );
      overlay[i + 3] = mix(result[i + 3], 255, a);
    }
    return { width: w, height: h, data: overlay };
  }
  return {
    width: w,
    height: h,
    data:
      maskPreview || (!cache && result === src.data ? result.slice() : result),
  };
}
