import { grainPlanes } from "./risoStock.js";
import { glassSettings, risoPlates } from "./spatial.js";
import { rgb as paperRGB } from "./core.js";
// Backend choices are per render and never serialized in recipes or layers.
import { scanPass, fieldCache } from "./scanPass.js";
import { gradient, noiseParameters } from "./tone.js";
import { orderedParameters, cellParameters } from "./draw.js";
import { operatorFlags } from "./graph.js";
import { stockSampler } from "./paperStock.js";
import { discSettings, lensSettings, scanMap } from "./blur.js";
import { modes, extension, stockRows } from "./migration.js";
import {
  prism,
  layout,
  Device,
  cpu,
  initSync,
  composite,
  stock,
  disc,
  paper,
} from "./generated/raster_web.js";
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
// Two binary64 terms per RGBA32I texel, plus one palette row.
const orderedBytes = 385 * 256 * 16;
const orderedWorkingSet = 3 * orderedBytes; // Rust table, JS upload, resident texture
const budgetLimit = 96 * 1024 * 1024;
const limit = 12 * 1024 * 1024;
export function supports(
  l,
  {
    width,
    height,
    max,
    format = "RGBA8",
    opaque = true,
    ratio = 1,
    assets,
    data,
    modern = false,
  },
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
    (l.legacy9 &&
      !(
        modern &&
        ratio === 1 &&
        !l.operatorVersion &&
        [2, 20, 61].includes(l.id)
      )) ||
    (l.legacy10 &&
      !(
        modern &&
        ratio === 1 &&
        l.legacy9 &&
        !l.operatorVersion &&
        [20, 61].includes(l.id)
      )) ||
    (l.archived &&
      !(
        modern &&
        ratio === 1 &&
        ((l.id === 20 && l.operatorVersion === 2) ||
          (l.id === 49 && l.operatorVersion === 3) ||
          (!l.operatorVersion &&
            [20, 25, 40, 48, 49, 51, 54, 60].includes(l.id)) ||
          (l.id === 30 && l.operatorVersion === 5))
      )) ||
    l.blend !== "Normal" ||
    l.opacity !== 1 ||
    l.masks.length
  )
    return null;
  const p = l.params,
    id = l.id,
    revision = l.operatorVersion ?? 1;
  if (modern && ratio === 1) {
    const pass = extension(l, width, height);
    if (pass) return pass;
  }
  if (
    ratio === 1 &&
    id === 30 &&
    [5, 6, 7, 8].includes(revision) &&
    operatorFlags(l)?.dither5 &&
    p.Palette === "Custom" &&
    p.Colors === 4 &&
    p.Swatches?.length === 4 &&
    p.Pattern === "Bayer" &&
    p.Distance === "Perceptual" &&
    !p.Invert &&
    p.Scale === 4 &&
    p.Strength >= 0 &&
    p.Strength <= 2 &&
    p.Gamma >= 0.1 &&
    p.Gamma <= 5
  ) {
    const budget = 16 * width * height + orderedWorkingSet + 1024 * 1024;
    return {
      id,
      revision: 5, // v6 targets P21, v7–8 change Adaptive only. Custom Bayer keeps v5.
      variant: "ordered4",
      ...orderedParameters(p, width, height),
      budget,
      wasmOnly: budget > budgetLimit || max < 385,
    };
  }
  if (ratio === 1 && modern && id === 30 && [5, 6, 7, 8].includes(revision)) {
    const cell = cellParameters(
      { ...p, ...operatorFlags(l) },
      data,
      width,
      height,
    );
    return cell && { id, revision, ...cell };
  }
  if (
    ratio === 1 &&
    id === 76 &&
    revision === 4 &&
    operatorFlags(l)?.noiseTransfer &&
    Number.isInteger(p.Seed) &&
    p.Seed >= 0 &&
    p.Seed <= 9999 &&
    p.Size >= 0.5 &&
    p.Size <= 3 &&
    p.Floor >= 0 &&
    p.Floor <= 0.3 &&
    p.Chroma >= 0 &&
    p.Chroma <= 1 &&
    [p.Shadows, p.Mids, p.Highlights, p.Amount].every((n) => n >= 0 && n <= 3)
  ) {
    return {
      id,
      revision,
      values: noiseParameters(p, width, height),
      variant: "noise-transfer",
      wasmOnly: true,
    };
  }
  if (ratio === 1 && typeof WeakRef === "function" && (id === 44 || id === 75))
    return scanPass(l, width, height, assets, max, modern);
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
    (p.ApplyMode === "Normal" || (modern && operatorFlags(l)?.curve709)) &&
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
    if (p.ApplyMode !== "Normal")
      return {
        id,
        revision,
        code: 202,
        wasmOnly: true,
        variant: "component-curves",
        values: [width, height, modes.indexOf(p.ApplyMode), ...values],
      };
    return { id, revision, values, variant: "natural" };
  }
  if (
    id === 4 &&
    (revision === 2 || revision === 3) &&
    operatorFlags(l)?.hueAxis &&
    (modern || p.PreserveLightness || !p.InvertColors) &&
    [p.Hue, p.Saturation].every(Number.isFinite)
  ) {
    const a = (p.Hue % 360) * (Math.PI / 180);
    return {
      id,
      revision: 2, // Only the unchanged v2 axis paths use WASM.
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
    (l.operatorVersion === undefined ||
      (revision === 2 && !operatorFlags(l)?.halfUpExposure)) &&
    !p.Reinhard &&
    !p.ShowClipping &&
    p.GamutMapping === 0 &&
    Number.isFinite(p.Exposure) &&
    p.Gamma > 0 &&
    Number.isFinite(p.Gamma)
  )
    return {
      id,
      revision: 1, // Unchanged encoded-gain path only. Half-up stays on JS.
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
    (revision === 2 || revision === 3) &&
    operatorFlags(l)?.balanceGain &&
    p.Gamma <= 5
  ) {
    const values = [p.Red, p.Green, p.Blue, p.Gamma];
    if (
      values.every(Number.isFinite) &&
      values.slice(0, 3).every((v) => Math.abs(v) <= 1)
    )
      return { id, revision: 2, values, variant: "gain" };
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
  for (const { id, values, code } of passes) {
    chain[at++] = code ?? id;
    chain[at++] = values.length;
    chain.set(values, at);
    at += values.length;
  }
  const out = data.slice();
  const fields = passes.filter((p) => p.field);
  if (fields.length > 1) throw Error("one field per WASM segment");
  const scan = fields[0];
  cpu(
    new Uint8Array(out.buffer, out.byteOffset, out.byteLength),
    chain,
    scan?.field ?? new Uint8Array(),
    scan?.gates ?? new Uint8Array(),
  );
  return out;
}
let moduleReady;
export function pilot(mode) {
  const modern = mode === "auto" || mode === "cpu184";
  if (!modern && !["wasm", "webgl2"].includes(mode)) return null;
  const start = performance.now(),
    gpu = mode === "webgl2" || mode === "auto";
  let device,
    gl,
    renderer = "",
    timer,
    epoch = 0,
    failed = false,
    pending = [],
    max = 16384;
  const times = [],
    prepare = fieldCache();
  // Units 2 and 3 are private to this executor. The device only flips
  // the image pair on unit 0 and owns the point tables on unit 1.
  let resident,
    orderedResident = false;
  function releaseScan() {
    if (!resident) return;
    for (const texture of resident.textures) gl.deleteTexture(texture);
    resident = null;
  }
  function bindScan(p, width, height, stats) {
    if (resident?.key.deref() === p.field) return;
    releaseScan();
    resident = { key: new WeakRef(p.field), width, height, textures: [] };
    for (const [unit, w, h, bytes] of [
      [2, width, height, p.field],
      [3, 256, p.gates.length / 1024, p.gates],
    ]) {
      const tex = gl.createTexture();
      if (!tex) throw Error("scan allocation");
      resident.textures.push(tex);
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      for (const key of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER])
        gl.texParameteri(gl.TEXTURE_2D, key, gl.NEAREST);
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.RGBA8UI,
        w,
        h,
        0,
        gl.RGBA_INTEGER,
        gl.UNSIGNED_BYTE,
        bytes,
      );
      stats.mapUploads++;
      stats.mapUploadBytes += bytes.byteLength;
    }
    gl.activeTexture(gl.TEXTURE0);
  }
  function invalidate() {
    releaseScan();
    device?.free();
    device = null;
    orderedResident = false;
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
    modern,
    layout(l, d, w, h, profile) {
      if (
        !modern ||
        failed ||
        !moduleReady ||
        l.legacy9 ||
        l.legacy10 ||
        l.operatorVersion !== undefined ||
        l.archived ||
        w * h > limit
      )
        return null;
      const { id, params: p } = l;
      const ranged = id === 43 && p.SizeMode === "Range";
      const step =
        id === 74
          ? Math.max(2, Math.ceil(Math.max(w, h) / 512))
          : ranged
            ? Math.max(1, Math.round(Math.min(w, h) / p.Density))
            : p.Pitch || p.Size;
      if (!Number.isInteger(step) || step <= 0 || p.DebugMask) return null;
      const sx = id === 29 ? Math.max(2, Math.round(step * p.Aspect)) : step;
      const args =
        id === 29
          ? [+p.Invert, p.Contrast, p.Threshold, (p.Glyphs || " .#").length - 1]
          : id === 43
            ? [
                p.Seed,
                p.Spread,
                p.Size,
                p.Variation,
                ranged ? p.MinSize : p.SizeMode === "Fixed" ? -1 : -2,
                p.MaxSize ?? 1,
                p.Threshold,
                +!!p.ColorKey,
                ...paperRGB(p.Key || "#000000"),
                +(p.KeySpace === "Hue + lightness"),
                p.Tolerance ?? 0,
              ]
            : [...paperRGB(p.Key), p.Tolerance, p.Minimum];
      try {
        const t = performance.now(),
          a = Float64Array.of(id, w, h, step, sx, ...args);
        const plan = layout(
          new Uint8Array(d.buffer, d.byteOffset, d.byteLength),
          a,
        );
        if (!plan.length) return null;
        profile?.push({
          id: String(id),
          variant: "canvas-layout",
          backend: "WASM",
          uploads: 0,
          reads: 0,
          ms: performance.now() - t,
          transferBytes: d.byteLength + plan.byteLength + a.byteLength,
        });
        return plan;
      } catch (error) {
        profile?.push({ backend: "fallback", reason: String(error) });
        return null;
      }
    },
    compose(data, top, mask, opacity, blend, overlay, profile, id) {
      const mode = modes.indexOf(blend);
      if (
        !modern ||
        !moduleReady ||
        mode < 0 ||
        data.length > limit * 4 ||
        failed
      )
        return null;
      const t = performance.now(),
        out = data.slice();
      try {
        if (
          !composite(
            new Uint8Array(out.buffer, out.byteOffset, out.byteLength),
            new Uint8Array(top.buffer, top.byteOffset, top.byteLength),
            mask,
            opacity,
            mode,
            overlay,
          )
        )
          return null;
        profile?.push({
          backend: "WASM",
          stage: "composite",
          uploads: 0,
          reads: 0,
          wasmFrameCopies: 3,
          id: id ?? "group",
          ms: performance.now() - t,
          transferBytes: 3 * out.length + mask.byteLength,
        });
        return out;
      } catch (error) {
        profile?.push({
          backend: "fallback",
          stage: "composite",
          reason: String(error),
        });
        failed = true;
        return null;
      }
    },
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
    begin(assets) {
      if (!assets || !Object.keys(assets).length) {
        prepare.release();
        releaseScan();
      }
      failed = false;
      if (gl?.isContextLost()) invalidate();
      poll();
    },
    run(
      list,
      index,
      data,
      width,
      height,
      profile,
      ratio,
      active,
      assets,
      progress,
    ) {
      if (failed) return null;
      if (resident && (resident.width !== width || resident.height !== height))
        releaseScan();
      const passes = [];
      let useGL,
        hasField = false,
        fieldBytes = 0,
        scanPeak = 0,
        orderedBudget = 0;
      const t = performance.now();
      for (let i = index; i < list.length; i++) {
        let op;
        try {
          op = supports(list[i], {
            width,
            height,
            max,
            ratio,
            assets,
            modern,
            data: i === index ? data : undefined,
          });
        } catch (error) {
          // The reference path owns missing-asset and invalid-graph errors.
          if (!modern) throw error;
          profile?.push({ backend: "fallback", reason: String(error) });
          break;
        }
        if (!op) break;
        // One reusable ordered table per device. Reserve the table when
        // a stock pass and a Dither pass share this segment in either order.
        const withOrdered = (op.id === 30 && !op.code) || orderedBudget > 0;
        const peak = op.scan
          ? Math.max(scanPeak, (op.budget ?? 0) + fieldBytes)
          : scanPeak;
        const reservation = withOrdered
          ? orderedWorkingSet
          : orderedResident
            ? orderedBytes
            : 0;
        const eligible =
          gpu &&
          !op.wasmOnly &&
          peak + reservation <= budgetLimit &&
          (!modern ||
            (!gl.isContextLost() &&
              Math.max(peak, 8 * width * height) + reservation <= budgetLimit));
        // Keep the preceding result for tail edits, without splitting GPU runs.
        if (
          passes.length &&
          (useGL !== eligible || (!useGL && active && list[i].uid === active))
        )
          break;
        if (op.scan) {
          if (!eligible && hasField) break;
          hasField = true;
          if (eligible) {
            scanPeak = peak;
            op.preflight = scanPeak;
            fieldBytes += op.fieldBudget;
          }
        }
        if (op.id === 30 && !op.code) orderedBudget = op.budget;
        useGL = eligible;
        passes.push(op);
        // These projections can introduce transparent borders. Recheck
        // opacity before admitting another opaque-only segment.
        if (
          op.id === 52 ||
          (op.id === 49 && list[i].params.BackgroundAlpha !== 1)
        )
          break;
      }
      if (!passes.length) {
        const l = list[index];
        if (
          !modern ||
          ![42, 58, 61, 65, 66, 75].includes(l.id) ||
          l.archived ||
          l.legacy9 ||
          l.legacy10 ||
          !l.enabled ||
          l.layers ||
          l.opacity !== 1 ||
          l.blend !== "Normal" ||
          l.masks.length ||
          !moduleReady ||
          width * height > limit
        )
          return null;
        try {
          // The reference clears hidden RGB at layer entry. Preserve its
          // transparent-input path rather than sample an uncleared source.
          for (let i = 3; i < data.length; i += 4)
            if (!data[i] && (data[i - 3] || data[i - 2] || data[i - 1]))
              return null;
          if (l.id === 42) {
            if (l.operatorVersion !== undefined || (ratio ?? 1) !== 1)
              return null;
            const p = l.params;
            const stone = [
              "Crystal",
              "Prism",
              "Diamond",
              "Drop",
              "Quartz",
              "Kaleidoscope",
              "Strips",
              "Wedge",
              "Ball",
              "Rod",
              "Lens",
              "Melted glass",
            ].indexOf(p.Stone);
            if (stone < 0) return null;
            const {
              scale,
              cx,
              cy,
              roll,
              cs,
              sn,
              tx,
              ty,
              sx,
              sy,
              pitch,
              refract,
              spread,
              taps,
              aperture,
              cut,
            } = glassSettings(width, height, p);
            const args = Float64Array.of(
              width,
              height,
              stone,
              scale,
              cx,
              cy,
              roll,
              cs,
              sn,
              Math.sin(tx),
              Math.sin(ty),
              sx,
              sy,
              pitch,
              Math.cos(pitch / 2),
              refract,
              spread,
              p.Roundness,
              p.Irregularity,
              p.Proximity,
              p.Reflection,
              p.Facets,
              ...cut.flat(),
              ...aperture.slice(0, taps).flat(),
            );
            const out = data.slice();
            if (
              !prism(
                new Uint8Array(out.buffer, out.byteOffset, out.byteLength),
                args,
                progress ? (row) => progress(row, height, 42) : undefined,
              )
            )
              return null;
            profile?.push({
              backend: "WASM",
              id: "42",
              variant: "glass",
              uploads: 0,
              reads: 0,
              wasmFrameCopies: 2,
              ms: performance.now() - t,
              transferBytes: data.byteLength * 2 + args.byteLength,
            });
            return { data: out, count: 1 };
          }
          if (l.id === 58) {
            if (!operatorFlags(l)?.registeredGrain || (ratio ?? 1) !== 1)
              return null;
            const p = l.params,
              scale = p.GrainSize * p.GrainScale;
            const { n, step, frac, first, second } = p.Grain
              ? grainPlanes(scale)
              : {
                  n: 0,
                  step: 0,
                  frac: 0,
                  first: new Uint8Array(),
                  second: new Uint8Array(),
                };
            const values = [
              width,
              height,
              scale,
              p.Seed - 27,
              p.Grain,
              p.GrainContrast,
              p.GrainSoftness,
              p.Contrast,
              p.InkScatter,
              +p.Opaque,
              ...paperRGB(p.Paper),
              n,
              step,
              frac,
              ...risoPlates(width, height, p).flatMap(
                ({ q, dx, dy, ink, weights }) => [
                  "ABCD".indexOf(q),
                  dx,
                  dy,
                  ...ink,
                  ...Object.values(weights),
                ],
              ),
            ];
            const out = data.slice();
            cpu(
              new Uint8Array(out.buffer, out.byteOffset, out.byteLength),
              Float64Array.of(258, values.length, ...values),
              first,
              second,
            );
            profile?.push({
              backend: "WASM",
              id: "58",
              variant: "registered",
              uploads: 0,
              reads: 0,
              wasmFrameCopies: 2,
              stockBytes: first.length + second.length,
              ms: performance.now() - t,
              transferBytes:
                out.byteLength * 2 +
                first.length +
                second.length +
                8 * (values.length + 2),
            });
            return { data: out, count: 1 };
          }
          if (l.id === 61) {
            // Bound the host + Wasm f64 material planes to 96 MiB.
            if (
              !operatorFlags(l)?.stockPaper ||
              width * height * 48 > budgetLimit
            )
              return null;
            for (let i = 3; i < data.length; i += 4)
              if (data[i] !== 255) return null;
            const p = l.params;
            const sample = stockSampler(
              p.Mode,
              width,
              height,
              (p.TextureScale * p.Scale) / 35,
            );
            const field = new Float64Array(3 * width * height);
            for (let i = 0, y = 0; y < height; y++)
              for (let x = 0; x < width; x++)
                for (let k = 0; k < 3; k++) field[i++] = sample(x, y, k);
            const params = new Float64Array([
              width,
              height,
              +(p.Mode === "White"),
              p.Contrast,
              p.Brightness,
              p.Amount,
              p.Distortion,
              p.DistortionScale,
              p.Seed,
            ]);
            const out = data.slice();
            if (
              !paper(
                new Uint8Array(out.buffer, out.byteOffset, out.length),
                field,
                params,
              )
            )
              return null;
            profile?.push({
              id: "61",
              backend: "WASM",
              variant: "paper",
              uploads: 0,
              reads: 0,
              wasmFrameCopies: 2,
              ms: performance.now() - t,
              transferBytes:
                data.length * 2 + field.byteLength + params.byteLength,
            });
            return { data: out, count: 1 };
          }
          if (l.id === 66) {
            const p = l.params;
            if (
              (ratio !== 1 && ratio != null) ||
              !operatorFlags(l)?.irisBlur ||
              p.PreviewFocus ||
              p.PreviewAperture ||
              p.Radius <= 0 ||
              p.Strength <= 0 ||
              p.Samples > 2048
            )
              return null;
            const settings = lensSettings(width, height, p);
            const out = data.slice();
            if (
              !disc(
                new Uint8Array(out.buffer, out.byteOffset, out.byteLength),
                new Uint8Array(),
                settings,
                progress ? (row) => progress(row, height, 66) : undefined,
              )
            )
              return null;
            profile?.push({
              backend: "WASM",
              id: "66",
              variant: "lens",
              uploads: 0,
              reads: 0,
              wasmFrameCopies: 2,
              ms: performance.now() - t,
              transferBytes: data.length * 2 + settings.byteLength,
            });
            return { data: out, count: 1 };
          }
          if (l.id === 65) {
            const flags = operatorFlags(l);
            if (!flags?.discScan || !assets?.[l.params.Scan]) return null;
            const params = { ...l.params, ...flags };
            const map = scanMap(width, height, params, assets);
            const settings = discSettings(width, height, params);
            const out = data.slice();
            if (
              !disc(
                new Uint8Array(out.buffer, out.byteOffset, out.byteLength),
                map,
                settings,
                progress ? (row) => progress(row, height, 65) : undefined,
              )
            )
              return null;
            profile?.push({
              id: "65",
              backend: "WASM",
              variant: "disc",
              uploads: 0,
              reads: 0,
              wasmFrameCopies: 2,
              ms: performance.now() - t,
              transferBytes: data.length * 2 + map.length + settings.byteLength,
            });
            return { data: out, count: 1 };
          }
          const result = stockRows(l, data, width, height, assets, stock);
          if (result)
            profile?.push({
              id: "75",
              backend: "WASM",
              variant: "stock-strips",
              uploads: 0,
              reads: 0,
              wasmFrameCopies: 2,
              ms: performance.now() - t,
              transferBytes:
                data.length * 2 + result.fieldBytes + result.paramsBytes,
            });
          return result;
        } catch (error) {
          profile?.push({ backend: "fallback", reason: String(error) });
          return null;
        }
      }
      for (let i = 3; i < data.length; i += 4)
        if (data[i] !== 255) {
          // Only these two kernels preserve coverage on straight RGB. At
          // each layer boundary hidden color must be cleared again.
          const op = passes[0];
          if (!modern || !moduleReady || op.code || ![2, 72].includes(op.id))
            return null;
          if (
            op.id === 2 &&
            ["Master", "Red", "Green", "Blue"].every((k) => {
              const v = list[index].params[k];
              return (
                v.length === 2 &&
                v[0][0] === 0 &&
                v[0][1] === 0 &&
                v[1][0] === 100 &&
                v[1][1] === 100
              );
            })
          )
            return null;
          passes.length = 1;
          useGL = false;
          hasField = false;
          data = data.slice();
          for (let j = i; j < data.length; j += 4)
            if (!data[j]) data.fill(0, j - 3, j);
          break;
        }
      let q;
      const n = data.byteLength;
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
        if (hasField) {
          Object.assign(stats, {
            mapBytes: 0,
            mapUploads: 0,
            mapUploadBytes: 0,
            mapHit: true,
          });
          const start = performance.now();
          for (const op of passes)
            if (op.scan) {
              if (!prepare(op)) return null;
              if (resident && resident.key.deref() !== op.field) releaseScan();
              stats.mapHit &&= op.mapHit;
              stats.preflightBytes = op.preflight ?? op.budget;
              stats.stockBytes = op.scan.data.byteLength;
              stats.mapBytes +=
                op.field.byteLength + (op.gates?.byteLength ?? 0);
            }
          stats.mapMs = performance.now() - start;
        }
        if (orderedBudget)
          stats.preflightBytes =
            hasField && useGL ? scanPeak + orderedWorkingSet : orderedBudget;
        else if (useGL && hasField && orderedResident)
          stats.preflightBytes += orderedBytes;
        if (passes.some((p) => p.id === 30 || p.id === 76))
          stats.descriptorBytes = passes.reduce(
            (sum, p) => sum + 8 * (p.values.length + (useGL ? 0 : 2)),
            0,
          );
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
            if (p.field) bindScan(p, width, height, stats);
            const flags = device.draw(
              p.code ?? p.id,
              p.code ? 1 : p.revision,
              new Float64Array(p.values),
            );
            if (p.id === 30) orderedResident = true;
            stats.compiles += flags & 1;
            if (flags & 2)
              stats.paramsBytes +=
                p.code === 247
                  ? 12
                  : p.code === 233
                    ? 256 * (1 + p.values[2] ** 2)
                    : p.id === 30
                      ? orderedBytes
                      : p.id === 11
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
          if (hasField) stats.mapCopyBytes = stats.mapBytes;
          stats.transferBytes = n * 2;
        }
        stats.ms = performance.now() - t;
        profile?.push(stats);
        // Publish inspector metadata atomically with the final image.
        const palettes = passes.some((p) => p.palette)
          ? passes.flatMap((p, i) => (p.palette ? [[i, p.palette]] : []))
          : undefined;
        return { data: result, count: passes.length, palettes };
      } catch (err) {
        if (q && !gl.isContextLost()) {
          gl.endQuery(timer.TIME_ELAPSED_EXT);
          gl.deleteQuery(q);
        }
        invalidate();
        profile?.push({ ...stats, backend: "fallback", reason: String(err) });
        // Retry from the untouched input. A failed GPU pass cannot publish
        // partial image/palette state. Multiple fields require JS splitting.
        if (
          modern &&
          useGL &&
          passes.filter((p) => p.scan).length <= 1 &&
          passes.every((p) => !p.scan || p.field)
        ) {
          try {
            const start = performance.now();
            const result = wasmChain(data, passes);
            profile?.push({
              backend: "WASM",
              id: stats.id,
              retry: true,
              uploads: 0,
              reads: 0,
              wasmFrameCopies: 2,
              ms: performance.now() - start,
              transferBytes: n * 2,
            });
            return {
              data: result,
              count: passes.length,
              palettes: passes.flatMap((p, i) =>
                p.palette ? [[i, p.palette]] : [],
              ),
            };
          } catch (error) {
            profile?.push({ backend: "fallback", reason: String(error) });
          }
        }
        failed = true;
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
    if (modern && gpu && moduleReady) {
      const cpuOnly = pilot("cpu184");
      cpuOnly.gpuUnavailable = String(err);
      return cpuOnly;
    }
    api.error = String(err);
  }
  api.initMs = performance.now() - start;
  return api;
}
