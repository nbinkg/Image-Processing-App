// Opt-in only. No backend state in serialized layers or in the recipe resolver.
import { gradient } from "./tone.js";
import { operatorFlags } from "./graph.js";
import { Device, cpu, initSync } from "./generated/raster_web.js";
import { binary, build } from "./generated/bytes.js";

const matrix = [
  "RR",
  "RG",
  "RB",
  "GR",
  "GG",
  "GB",
  "BR",
  "BG",
  "BB",
  "OffsetR",
  "OffsetG",
  "OffsetB",
];
const limit = 12 * 1024 * 1024;
export function supports(
  l,
  { width, height, max, format = "RGBA8", opaque = true, ratio = 1 },
) {
  if (
    !opaque ||
    !Number.isInteger(max) ||
    format !== "RGBA8" ||
    !width ||
    !height ||
    width > max ||
    height > max ||
    width * height > limit ||
    !l.enabled ||
    l.layers ||
    l.legacy9 ||
    l.legacy10 ||
    l.archived ||
    l.blend !== "Normal" ||
    l.opacity !== 1 ||
    l.masks.length
  )
    return null;
  const p = l.params,
    id = l.id,
    revision = l.operatorVersion ?? 1;
  if (
    ratio === 1 &&
    id === 71 &&
    revision === 2 &&
    operatorFlags(l)?.signedSoften &&
    p.Radius >= 0 &&
    p.Radius <= 2 &&
    Number.isFinite(p.Strength)
  )
    return {
      id,
      revision,
      values: [width, height, p.Strength, p.Radius],
      variant: "soften",
      wasmOnly: p.Strength !== -1 || p.Radius !== 2,
    };
  if (
    ratio === 1 &&
    id === 24 &&
    revision === 4 &&
    operatorFlags(l)?.linearBloom &&
    p.Radius === 12 &&
    p.Spread === 0 &&
    ["Add", "Screen"].includes(p.Composite) &&
    [undefined, 0, 7].includes(p.ToneIndex) &&
    p.UnresolvedTone === undefined
  ) {
    const values = [
      width,
      height,
      p.Threshold,
      p.Knee,
      p.Intensity,
      p.Boost,
      p.BackgroundGain,
      +(p.Composite === "Add"),
      +(p.ToneIndex === 7),
    ];
    if (values.every(Number.isFinite))
      return { id, revision, values, variant: "linear-bloom", wasmOnly: true };
  }
  // Proxy radius conversion belongs to draftParams. Keep scaled passes on
  // the reference path. Bound scratch memory and work before entering WASM.
  if (
    ratio === 1 &&
    id === 72 &&
    revision === 2 &&
    operatorFlags(l)?.gaussianSigma &&
    ["Normal", "Screen"].includes(p.InternalBlend) &&
    p.Radius >= 0 &&
    p.Radius <= 60 &&
    Math.abs(p.Aspect) <= 2 &&
    p.BlurOpacity >= 0 &&
    p.BlurOpacity <= 1
  ) {
    const axis = Math.exp(p.Aspect);
    const taps =
      Math.ceil(2.75 * (p.Radius * axis)) + Math.ceil(2.75 * (p.Radius / axis));
    if (width * height * taps > 1e9) return null;
    return {
      id,
      revision,
      values: [
        width,
        height,
        p.Radius,
        p.Aspect,
        p.BlurOpacity,
        +(p.InternalBlend === "Screen"),
      ],
      variant: "sigma",
      wasmOnly: true,
    };
  }
  if (
    id === 11 &&
    revision === 2 &&
    operatorFlags(l)?.gradientTable &&
    Number.isFinite(p.Shift) &&
    Number.isFinite(p.Repeat)
  ) {
    // Reuse the inspector's OKLCH palette. Only this 1D table is host-side.
    const stops = p.Stops.length
      ? p.Stops
      : [p.Shadows, p.Middle, p.Highlights].map((color, i) => ({
          color,
          at: [0, p.Pivot, 1][i],
          mode: p.Mode,
          mid: 0.5,
        }));
    const sample = gradient(stops, p.Interpolation, true);
    const values = [p.Shift, p.Repeat];
    for (let i = 0; i < 256; i++)
      for (let c = 0; c < 3; c++) values.push(sample(i / 256, c));
    return {
      id,
      revision,
      values,
      variant: "gradient",
      wasmOnly: p.Shift !== 0 || p.Repeat !== 1,
    };
  }
  if (
    id === 2 &&
    revision === 2 &&
    p.ApplyMode === "Normal" &&
    p.Interpolation === "Natural"
  ) {
    const values = [];
    for (const pts of [p.Master, p.Red, p.Green, p.Blue]) {
      if (
        !Array.isArray(pts) ||
        pts.length < 2 ||
        pts.length > 256 ||
        pts.some(
          ([x, y], i) =>
            !Number.isFinite(x + y) || (i > 0 && x <= pts[i - 1][0]),
        )
      )
        return null;
      values.push(pts.length, ...pts.flat());
    }
    return { id, revision, values, variant: "natural" };
  }
  if (
    id === 4 &&
    revision === 2 &&
    operatorFlags(l)?.hueAxis &&
    [p.Hue, p.Saturation].every(Number.isFinite)
  ) {
    const a = (p.Hue % 360) * (Math.PI / 180);
    return {
      id,
      revision,
      values: [
        Math.cos(a),
        Math.sin(a) / Math.sqrt(3),
        p.PreserveLightness ? p.Saturation : -p.Saturation,
        +p.InvertColors,
      ],
      variant: "axis",
      wasmOnly: true,
    };
  }
  if (
    id === 14 &&
    revision === 2 &&
    operatorFlags(l)?.monoTintPower &&
    /^#[a-f0-9]{6}$/i.test(p.Tint)
  ) {
    const weights = [p.Red, p.Green, p.Blue];
    if (weights.every((x) => Number.isFinite(x) && x >= -1 && x <= 2))
      return {
        id,
        revision,
        values: [
          ...weights,
          ...p.Tint.slice(1)
            .match(/../g)
            .map((s) => parseInt(s, 16)),
        ],
        variant: "mono",
        wasmOnly: weights.some((x) => x !== 0 && Math.abs(x) < 1 / 128),
      };
  }
  if (
    id === 3 &&
    l.operatorVersion === undefined &&
    !p.Reinhard &&
    !p.ShowClipping &&
    p.GamutMapping === 0 &&
    Number.isFinite(p.Exposure) &&
    p.Gamma > 0 &&
    Number.isFinite(p.Gamma)
  )
    return {
      id,
      revision,
      values: [p.Exposure, p.Gamma],
      variant: "encoded-gain",
    };
  if (
    id === 7 &&
    revision === 2 &&
    operatorFlags(l)?.levelsLuma &&
    !p.Invert &&
    p.White !== p.Black &&
    p.Gamma > 0
  )
    return {
      id,
      revision,
      values: [
        p.Black,
        p.White,
        p.Gamma,
        p.OutputBlack,
        p.OutputWhite,
        +p.LumaOnly,
      ],
      variant: p.LumaOnly ? "luma" : "levels",
    };
  if (
    id === 5 &&
    revision === 2 &&
    operatorFlags(l)?.balanceGain &&
    p.Gamma <= 5
  ) {
    const values = [p.Red, p.Green, p.Blue, p.Gamma];
    if (
      values.every(Number.isFinite) &&
      values.slice(0, 3).every((v) => Math.abs(v) <= 1)
    )
      return { id, revision, values, variant: "gain" };
  }
  if (id === 6 && l.operatorVersion === undefined) {
    const values = matrix.map((key) => p[key]);
    if (
      values.every(
        (v) =>
          Number.isFinite(v) &&
          Math.abs(v) <= 2 &&
          (v === 0 || Math.abs(v) >= 1 / 128),
      )
    )
      return { id, revision, values, variant: "matrix64" };
  }
  return null;
}
export function wasmChain(data, passes) {
  const chain = new Float64Array(
    passes.reduce((n, p) => n + 2 + p.values.length, 0),
  );
  let at = 0;
  for (const { id, values } of passes) {
    chain[at++] = id;
    chain[at++] = values.length;
    chain.set(values, at);
    at += values.length;
  }
  const out = data.slice();
  cpu(new Uint8Array(out.buffer, out.byteOffset, out.byteLength), chain);
  return out;
}
let moduleReady;
export function pilot(mode) {
  if (!["wasm", "webgl2"].includes(mode)) return null;
  const start = performance.now(),
    gpu = mode === "webgl2";
  let device,
    gl,
    renderer = "",
    timer,
    epoch = 0,
    failed = false,
    pending = [],
    max = 16384;
  const times = [];
  function invalidate() {
    device?.free();
    device = null;
    epoch++;
    for (const q of pending) gl.deleteQuery(q);
    pending = [];
  }
  function poll() {
    if (!timer || !pending.length || gl.isContextLost()) return;
    const discard = gl.getParameter(timer.GPU_DISJOINT_EXT);
    while (
      pending.length &&
      (discard || gl.getQueryParameter(pending[0], gl.QUERY_RESULT_AVAILABLE))
    ) {
      const q = pending.shift();
      if (!discard) times.push(gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6);
      gl.deleteQuery(q);
    }
  }
  const api = {
    get namespace() {
      return [mode, build, renderer, epoch].join("/");
    },
    get gl() {
      return gl;
    },
    get max() {
      return max;
    },
    get timing() {
      poll();
      return { supported: !!timer, ms: times.splice(0) };
    },
    begin() {
      failed = false;
      if (gl?.isContextLost()) invalidate();
      poll();
    },
    run(list, index, data, width, height, profile, ratio, active) {
      if (failed) return null;
      const passes = [];
      let useGL;
      for (let i = index; i < list.length; i++) {
        const op = supports(list[i], { width, height, max, ratio });
        if (!op) break;
        const eligible = gpu && !op.wasmOnly;
        // Keep the preceding result for tail edits, without splitting GPU runs.
        if (
          passes.length &&
          (useGL !== eligible || (!useGL && active && list[i].uid === active))
        )
          break;
        useGL = eligible;
        passes.push(op);
      }
      if (!passes.length) return null;
      for (let i = 3; i < data.length; i += 4) if (data[i] !== 255) return null;
      let q;
      const t = performance.now(),
        n = data.byteLength;
      const stats = {
        id: passes.map((p) => p.id).join("/"),
        backend: useGL ? "WebGL2" : "WASM",
        renderer,
        uploads: 0,
        reads: 0,
        compiles: 0,
        paramsBytes: 0,
        transferBytes: 0,
        wasmFrameCopies: 0,
        textureBytes: 0,
        initMs: api.initMs,
      };
      api.initMs = 0;
      try {
        if (api.error) throw Error(api.error);
        let result;
        if (useGL) {
          if (gl.isContextLost()) throw Error("context lost");
          device ??= new Device(gl);
          if (timer && pending.length < 4) {
            q = gl.createQuery();
            if (q) gl.beginQuery(timer.TIME_ELAPSED_EXT, q);
          }
          device.begin(
            width,
            height,
            new Uint8Array(data.buffer, data.byteOffset, n),
          );
          stats.uploads++;
          stats.transferBytes += n;
          stats.textureBytes = n * 2;
          for (const p of passes) {
            const flags = device.draw(
              p.id,
              p.revision,
              new Float64Array(p.values),
            );
            stats.compiles += flags & 1;
            if (flags & 2)
              stats.paramsBytes +=
                p.id === 11
                  ? 16384
                  : p.id === 14
                    ? 24576
                    : p.id === 6
                      ? 49152
                      : p.variant === "luma"
                        ? 261376
                        : 768;
          }
          if (q) {
            gl.endQuery(timer.TIME_ELAPSED_EXT);
            pending.push(q);
            q = null;
          }
          result = new Uint8ClampedArray(n);
          device.finish(new Uint8Array(result.buffer));
          stats.reads++;
          stats.transferBytes += n;
        } else {
          result = wasmChain(data, passes);
          stats.wasmFrameCopies = 2;
          stats.transferBytes = n * 2;
        }
        stats.ms = performance.now() - t;
        profile?.push(stats);
        return { data: result, count: passes.length };
      } catch (err) {
        if (q && !gl.isContextLost()) {
          gl.endQuery(timer.TIME_ELAPSED_EXT);
          gl.deleteQuery(q);
        }
        invalidate();
        failed = true;
        profile?.push({ ...stats, backend: "fallback", reason: String(err) });
        return null;
      }
    },
  };
  try {
    if (!moduleReady)
      moduleReady = initSync({
        module: Uint8Array.from(atob(binary), (c) => c.charCodeAt(0)),
      });
    if (gpu) {
      const canvas = new OffscreenCanvas(1, 1);
      gl = canvas.getContext("webgl2", {
        antialias: false,
        depth: false,
        stencil: false,
        preserveDrawingBuffer: false,
      });
      if (!gl) throw Error("WebGL2 unavailable");
      const ext = gl.getExtension("WEBGL_debug_renderer_info");
      renderer = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : "unknown";
      if (/software|swiftshader|llvmpipe/i.test(renderer))
        throw Error("software renderer");
      function configure() {
        max = Math.min(
          gl.getParameter(gl.MAX_TEXTURE_SIZE),
          ...gl.getParameter(gl.MAX_VIEWPORT_DIMS),
        );
        timer = gl.getExtension("EXT_disjoint_timer_query_webgl2");
      }
      configure();
      canvas.addEventListener("webglcontextlost", (e) => {
        e.preventDefault();
        invalidate();
      });
      canvas.addEventListener("webglcontextrestored", () => {
        invalidate();
        configure();
      });
    }
  } catch (err) {
    api.error = String(err);
  }
  api.initMs = performance.now() - start;
  return api;
}
