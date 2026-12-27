// Opt-in only. No backend state in serialized layers or in the recipe resolver.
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
  { width, height, max, format = "RGBA8", opaque = true },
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
  const chain = new Float64Array(passes.length * 13);
  passes.forEach(({ id, values }, i) => {
    chain[13 * i] = id;
    chain.set(values, 13 * i + 1);
  });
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
    run(list, index, data, width, height, profile) {
      if (failed) return null;
      const passes = [];
      for (let i = index; i < list.length; i++) {
        const op = supports(list[i], { width, height, max });
        if (!op) break;
        passes.push(op);
      }
      if (!passes.length) return null;
      for (let i = 3; i < data.length; i += 4) if (data[i] !== 255) return null;
      let q;
      const t = performance.now(),
        n = data.byteLength;
      const stats = {
        id: passes.map((p) => p.id).join("/"),
        backend: gpu ? "WebGL2" : "WASM",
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
        if (gpu) {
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
                p.id === 6 ? 49152 : p.variant === "luma" ? 261376 : 768;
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
