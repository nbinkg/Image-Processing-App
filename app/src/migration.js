import { basis } from "./jpeg.js";
import { portraDescriptor } from "./tone.js";
import { starTaps } from "./blur.js";
// Descriptors live outside the project format. 100 is the shared planar
// R8UI table; 200+id is a coupled or neighbourhood WASM pass.
import { stocks, filmTable } from "./film.js";
import { retroPalette, retroTile } from "./draw.js";
import { mappedGrid } from "./accelerate.js";
import { knownMix } from "./mixStock.js";
import {
  screenTone,
  keyRadius,
  core,
  rad,
  rgb,
  rand,
  transfer,
} from "./core.js";
import {
  tone,
  mix,
  coneWhite,
  thermalTable,
  polarParameters,
  vignetteParameters,
} from "./tone.js";
import { operatorFlags } from "./graph.js";

export const modes = [
  "Normal",
  "Linear Burn",
  "Linear Dodge",
  "Linear Light",
  "Pin Light",
  "Vivid Light",
  "Divide",
  "Hard Mix",
  "Hard Light",
  "Color Dodge",
  "Color Burn",
  "Exclusion",
  "Subtract",
  "Multiply",
  "Screen",
  "Lighten",
  "Darken",
  "Difference",
  "Overlay",
  "Soft light",
  "Add",
  "Color",
  "Luminosity",
  "Hue",
  "Saturation",
];

const ramp = Uint8ClampedArray.from({ length: 1024 }, (_, i) =>
  i % 4 === 3 ? 255 : i >> 2,
);
export function extension(l, width, height) {
  const { id, params: p, operatorVersion: revision = 1 } = l;
  const cpu = (variant, ...parameters) => {
    const values = [width, height, ...parameters];
    return values.every(Number.isFinite)
      ? { id, revision, code: 200 + id, values, wasmOnly: true, variant }
      : null;
  };
  const flags = operatorFlags(l);
  if (
    [44, 65].includes(id) &&
    !l.operatorVersion &&
    p.Scale > 0 &&
    ["Fold", "Wave", "Lines", "Glass", "Luma"].includes(p.Map)
  ) {
    const mode = ["Fold", "Wave", "Lines", "Glass", "Luma"].indexOf(p.Map);
    if (id === 65 && (p.Radius < 0 || p.Radius > 128 || p.PreviewTexture))
      return null;
    return cpu(
      "surface",
      mode,
      p.Scale,
      p.Seed,
      ...(id === 44
        ? [p.Amount, Math.cos(p.Angle * rad), Math.sin(p.Angle * rad)]
        : [p.Radius, p.Strength, p.HighlightBoost]),
      ...transfer(p.MapCurve),
    );
  }
  if (
    id === 75 &&
    revision === 2 &&
    p.Source === "Grain" &&
    p.Scale > 0 &&
    p.Zoom > 0 &&
    p.Channel === "RGB" &&
    !p.KeyEnabled &&
    !p.Matte &&
    p.Low === 0 &&
    p.UnderLow === 0 &&
    p.High === 1 &&
    p.UnderHigh === 1 &&
    !p.Shoulder
  ) {
    const table = transfer(p.MixCurve),
      k = p.Mix * 255,
      mode = modes.indexOf(p.InternalBlend);
    if (mode >= 0 && mode <= 20)
      return cpu(
        "grain-plate",
        p.Scale,
        p.Seed,
        p.Zoom,
        Math.cos(p.Rotation * rad),
        Math.sin(p.Rotation * rad),
        +(p.Fit === "Tile"),
        +(p.Fit === "Fill"),
        mix(table[Math.floor(k)], table[Math.ceil(k)], k % 1) / 255,
        mode,
      );
  }
  if (
    id === 35 &&
    flags?.tileSignal &&
    p.Layout === "Tiles" &&
    !p.MergeCutoff &&
    !p.Hidden &&
    !p.HideInvert &&
    p.Activation === 1 &&
    !p.Irregularity &&
    p.Guide !== "Frames" &&
    [
      "Plus",
      "Off",
      "Cross",
      "Circle",
      "Ring",
      "Square",
      "Diamond",
      "Triangle",
    ].includes(p.Marker) &&
    (p.Variation === 0 ||
      (p.TileNoise === 1 &&
        ["Lightness", "Saturation", "Edges"].includes(p.TransformSource)))
  ) {
    const size = Math.min(width, height) / p.Density;
    return cpu(
      "uniform-grid",
      -1,
      width /
        Math.max(1, Math.round((width / size) * (1 + Math.min(0, p.Aspect)))),
      height /
        Math.max(1, Math.round((height / size) * (1 - Math.max(0, p.Aspect)))),
      p.TileNoiseSize * height,
      p.Seed,
      p.Variation,
      p.Rotate * rad,
      p.UVx,
      p.UVy,
      p.Scale,
      p.StretchX,
      p.StretchY,
      +p.Wrap,
      p.Guide === "Off" ? 0 : p.Stroke,
      ...rgb(p.Color),
      [
        "Off",
        "Plus",
        "Cross",
        "Circle",
        "Ring",
        "Square",
        "Diamond",
        "Triangle",
      ].indexOf(p.Marker),
      p.MarkerSize,
      p.MarkerStroke / 2,
      ...rgb(p.MarkerColor),
    );
  }
  if (id === 14 && [1, 2].includes(revision) && !flags?.monoTintPower)
    return cpu(
      "weighted-gray",
      p.Red,
      p.Green,
      p.Blue,
      ...rgb(p.Tint),
      p.Normalize ? p.Red + p.Green + p.Blue || 1 : 1,
    );
  if (
    id === 72 &&
    !l.operatorVersion &&
    p.Aspect === 0 &&
    p.Radius >= 0 &&
    p.Radius <= 60 &&
    p.BlurOpacity === 1 &&
    p.InternalBlend === "Normal"
  )
    return cpu("box-gaussian", p.Radius);
  if (id === 61 && !l.operatorVersion && l.legacy9 && p.Scale > 0)
    return cpu(
      "paper-legacy",
      p.Seed,
      p.Scale,
      p.Distortion,
      p.Contrast,
      p.Brightness,
      p.Mode === "White" ? 25 : -40,
      p.Amount,
    );
  if (id === 60 && !flags?.keyScreen && p.Frequency > 0) {
    const plate = (k) => [
      Math.cos(rad * p[k + "Angle"]),
      Math.sin(rad * p[k + "Angle"]),
      p[k + "OffsetX"],
      p[k + "OffsetY"],
      ...rgb(p[k + "Ink"]),
    ];
    const settings = [
      p.Seed,
      +p.Opaque,
      p.InkLimit,
      p.InkMix,
      p.Ragged,
      ...rgb(p.Paper),
    ];
    if (flags?.screenedKey) {
      const pitch = height / p.Frequency,
        line = p.Shape === "Line";
      const projected =
        flags.projectedRank && p.Frequency > Math.round(0.15 * height);
      const { m, table } = projected
        ? { m: 0, table: [] }
        : keyRadius(pitch, line);
      return cpu(
        "key-screen",
        -Math.max(0, height / (5 * p.Frequency) - 0.5),
        ...settings,
        pitch,
        +line,
        ...plate("K"),
        m,
        ...screenTone(p, p.KCoverage),
        ...table,
      );
    }
    if (!flags?.areaScreen && [1, 5].includes(revision)) {
      const shape = [
        "Round",
        "Line",
        "Square",
        "Diamond",
        "Elliptical",
        "Hatch",
      ].indexOf(p.Shape);
      const pitch = Math.min(width, height) / p.Frequency;
      const stride = 2 * Math.ceil((width + height) / pitch) + 5;
      if (
        shape < 0 ||
        stride * stride * 16 + width * height * 12 > 96 * 1024 * 1024
      )
        return null;
      return cpu(
        "cell-screen",
        0,
        ...settings,
        pitch,
        shape,
        p.Black,
        p.Gain,
        stride,
        ...["C", "M", "Y", "K"].flatMap((k, i) =>
          p[k] ? [i, ...plate(k), p[k + "Coverage"]] : [],
        ),
      );
    }
  }
  if (id === 20 && flags?.portraGrain && revision === 2 && p.Width > 0) {
    const desc = portraDescriptor(width, height, p);
    if ((desc.length - 266) * width * 12 > 64 * 1024 * 1024) return null;
    return cpu("portra", ...desc);
  }
  if (
    id === 52 &&
    flags?.cameraPlane &&
    p.TLX === 0 &&
    p.TLY === 0 &&
    p.TRX === 1 &&
    p.TRY === 0 &&
    p.BRX === 1 &&
    p.BRY === 1 &&
    p.BLX === 0 &&
    p.BLY === 1
  ) {
    const unit = Math.min(width, height) / 2,
      ax = p.RotateX * rad,
      ay = p.RotateY * rad,
      az = p.RotateZ * rad;
    return cpu(
      "camera-plane",
      Math.cos(ax),
      Math.cos(ay),
      Math.tan(ax),
      Math.tan(ay),
      Math.tan((p.FOV * rad) / 2) / unit,
      Math.cos(az),
      Math.sin(az),
      unit * Math.exp(-p.CameraZoom),
      p.CameraX,
      p.CameraY,
      p.TiltX,
      p.TiltY,
      p.Shear,
      p.BackgroundAlpha,
      ...rgb(p.Background),
      +p.DepthKey,
      p.DepthValue,
      p.DepthRange,
      +p.DepthInvert,
    );
  }
  if (
    id === 49 &&
    flags?.orientedArchive &&
    p.Scale > 0 &&
    p.Scale < 1 &&
    !p.Axes &&
    !p.Rotation &&
    !p.Mirror &&
    p.BackgroundAlpha === 1 &&
    [p.CenterX, p.CenterY, p.InputX, p.InputY].every((x) => x === 0.5)
  )
    return cpu("archive-plane", p.Scale, ...rgb(p.Background));
  if (id === 36 && !l.operatorVersion && p.Block > 0) {
    const target = ["Both", "Luma", "Chroma"].indexOf(p.Target);
    if (target < 0) return null;
    return cpu(
      "dct",
      p.Sampling === "4:2:0" ? 2 : 1,
      p.Block,
      target,
      p.QuantDamage,
      p.QPosition,
      p.QValue,
      p.Mismatch,
      +p.Dequantize,
      p.ACGain,
      p.Seed,
      p.Corruption,
      +p.InverseDCT,
      p.DropBlocks,
      +p.ToRGB,
      ...basis,
      ...Array.from(
        { length: 64 },
        (_, j) => +(Math.hypot(j & 7, j >> 3) > (1 - p.DetailLoss) * 10),
      ),
      ...[1.2, 2.3].flatMap((f) =>
        Array.from(
          { length: 64 },
          (_, j) =>
            1 +
            Math.round(
              p.Compression ** 2 * (5 + f * ((j & 7) ** 2 + (j >> 3) ** 2)),
            ),
        ),
      ),
    );
  }
  if (
    id === 2 &&
    [1, 2].includes(revision) &&
    p.Interpolation === "Legacy" &&
    p.ApplyMode === "Normal"
  ) {
    const bytes = core(id, ramp, 256, 1, p);
    return {
      id,
      revision,
      code: 100,
      variant: "legacy-curve-table",
      values: Float64Array.from(
        { length: 768 },
        (_, i) => bytes[4 * (i % 256) + (i >> 8)],
      ),
    };
  }
  if (
    id === 3 &&
    revision === 2 &&
    !p.ShowClipping &&
    !p.Reinhard &&
    p.GamutMapping > 0
  )
    return cpu(
      "mapped-exposure",
      2 ** (p.Exposure / p.Gamma),
      p.GamutMapping,
      +!!flags?.halfUpExposure,
    );
  if (
    id === 19 &&
    revision === 3 &&
    flags?.nonnegativeScreen &&
    ["Screen", "Add", "Lighten"].includes(p.Composite) &&
    p.Radius >= 0 &&
    p.GlobalDiffusion >= 0
  )
    return cpu(
      "halation",
      p.Threshold,
      p.Knee * 100,
      p.Boost,
      p.Radius,
      p.GlobalDiffusion,
      p.BackgroundGain,
      p.Intensity,
      p.Spread,
      p.Compensation,
      ["Screen", "Add", "Lighten"].indexOf(p.Composite),
      +(p.Tonemapper === "Soft shoulder"),
      ...rgb(p.Color),
    );
  if (
    id === 72 &&
    flags?.gaussianSigma &&
    !["Normal", "Screen"].includes(p.InternalBlend)
  ) {
    const mode = modes.indexOf(p.InternalBlend);
    const axis = Math.exp(p.Aspect);
    if (
      mode < 0 ||
      mode > 20 ||
      width * height * 2.75 * p.Radius * (axis + 1 / axis) > 1e9
    )
      return null;
    return cpu("sigma-blend", p.Radius, p.Aspect, p.BlurOpacity, mode);
  }
  if (
    id === 34 &&
    l.operatorVersion === undefined &&
    !p.PatchAmount &&
    p.ColorMode === "Original" &&
    !p.StripeMix &&
    !p.Breaks &&
    p.CellSize === 1 &&
    p.CellWidth === 1 &&
    p.MaskBy === "Brightness" &&
    p.SortBy === "Brightness"
  ) {
    const c = Math.cos(p.Angle * rad),
      s = Math.sin(p.Angle * rad),
      row = Math.abs(c) >= Math.abs(s);
    return cpu(
      "sort",
      +row,
      row ? s / c : c / s,
      p.Low,
      p.High,
      +p.Invert,
      Math.sign(row ? c : s) * (p.Reverse ? -1 : 1),
      p.Segment,
    );
  }
  if (
    (id === 63 || (id === 49 && !p.Axes)) &&
    l.operatorVersion === undefined &&
    p.Scale > 0
  ) {
    const a = p.Rotation * rad * (id === 63 ? 2 * rand(1, 1, p.Seed) - 1 : 1);
    const dx =
      id === 63
        ? [
            p.Pan * Math.sin(p.Phase * rad),
            p.Pan * (Math.cos(p.Phase * rad) - 1),
            p.TiltX,
            p.TiltY,
            p.Pan * (rand(2, 0, p.Seed) * 2 - 1),
            p.Pan * (rand(3, 0, p.Seed) * 2 - 1),
          ]
        : [...rgb(p.Background), p.BackgroundAlpha, +p.Transparent, 0];
    return cpu(
      "affine",
      (p.CenterX ?? 0.5) * width,
      (p.CenterY ?? 0.5) * height,
      Math.cos(a),
      Math.sin(a),
      p.Scale,
      p.Mirror ? -1 : 1,
      (p.InputX ?? 0.5) * width,
      (p.InputY ?? 0.5) * height,
      ...dx,
    );
  }
  if (
    id === 25 &&
    l.archived &&
    l.operatorVersion === undefined &&
    !p.Transparent &&
    p.Transparency === 0 &&
    p.Shape === "Ellipse" &&
    p.Composite === "Normal"
  )
    return cpu(
      "archive-vignette",
      p.CenterX,
      p.CenterY,
      Math.cos(p.Angle * rad),
      Math.sin(p.Angle * rad),
      p.Aspect,
      p.Strength,
      p.Radius,
      p.Softness,
      p.Dither,
      ...rgb(p.Color),
    );
  if (
    id === 0 &&
    revision === 5 &&
    flags?.orderedZones &&
    flags.polarGrade &&
    flags.linearStrength &&
    p.Model === "Oklab" &&
    !p.ShowZones
  )
    return cpu("ordered-zones", ...polarParameters(id, { ...p, ...flags }));
  if (
    id === 1 &&
    revision === 3 &&
    flags?.cyclicHue &&
    ["HSV", "OKLab"].includes(p.Model) &&
    p.Width > 0
  )
    return cpu("cyclic-curves", ...polarParameters(id, p));
  if (id === 68 && l.operatorVersion === undefined && !p.DebugMask) {
    const mode = modes.indexOf(p.InternalBlend);
    if (
      mode < 0 ||
      mode > 20 ||
      (p.EnableMask && (p.MaskRadius <= 0 || p.MaskStretch <= -1))
    )
      return null;
    const t = p.MaskRotation * rad;
    return cpu(
      "motion",
      Math.cos(p.Angle * rad),
      Math.sin(p.Angle * rad),
      p.Length,
      +p.BothDirections,
      +p.Box,
      p.BlurOpacity,
      mode,
      +p.EnableMask,
      width * p.MaskX,
      height * p.MaskY,
      Math.cos(t),
      Math.sin(t),
      1 + p.MaskStretch,
      Math.min(width, height) * p.MaskRadius,
      p.MaskFalloff,
      +p.InvertMask,
    );
  }
  if (id === 23 && revision === 2 && !l.legacy11) {
    // Large stars retain the progress-reporting JS pass. Limit both total
    // tap count and lookup scratch while running a synchronous WASM batch.
    const steps = p.Rays * p.SampleDensity;
    if (
      !Number.isInteger(steps) ||
      steps < 1 ||
      steps > 1024 ||
      width * steps > 4194304 ||
      width * height * steps > 128 * 1024 * 1024
    )
      return null;
    const taps = starTaps(p);
    return cpu(
      "star",
      p.Threshold,
      p.Knee * 100,
      p.HighlightBoost,
      ...taps.flatMap((t) => [t.dx, t.dy, t.weight, ...t.color]),
    );
  }
  if (
    id === 25 &&
    flags?.linearVignette &&
    revision === 2 &&
    !p.Transparent &&
    p.Aspect > 0
  ) {
    const mode = modes.indexOf(p.Composite);
    if (mode < 0 || mode > 20) return null;
    const shape = [
      "Ellipse",
      "Rectangle",
      "Diamond",
      "Horizontal",
      "Vertical",
    ].indexOf(p.Shape);
    const root = Math.sqrt(p.Aspect);
    return cpu(
      "linear-vignette",
      width * p.CenterX - 0.5,
      height * p.CenterY - 0.5,
      Math.cos(p.Angle * rad),
      Math.sin(p.Angle * rad),
      root / height,
      1 / (root * height),
      p.Radius * (1 - p.Softness),
      p.Radius * p.Softness,
      p.Strength * p.Transparency,
      p.Dither,
      mode,
      shape,
      ...vignetteParameters(p),
    );
  }
  // Feature predicates are not admission checks for an unknown marker.
  if (
    l.operatorVersion !== undefined &&
    !([5, 10, 13, 35].includes(id) ? [2, 3] : [2]).includes(revision)
  )
    return null;
  // Only channel-separable operators. Preserve JS libm + clamped-byte
  // conversion on the 256 possible inputs; never evaluate the image here.
  if (
    (id === 8 && flags?.signedGain) ||
    (id === 15 && flags?.channelInks) ||
    (id === 3 &&
      revision === 2 &&
      !p.ShowClipping &&
      p.GamutMapping === 0 &&
      (flags?.halfUpExposure || p.Reinhard)) ||
    (id === 7 && flags?.levelsLuma && !p.LumaOnly && p.Invert)
  ) {
    const result = tone(id, ramp, 256, 1, { ...p, ...flags });
    const values = Float64Array.from(
      { length: 768 },
      (_, j) => result[(j % 256) * 4 + (j >> 8)],
    );
    return { id, revision, code: 100, values, variant: "channel-table" };
  }
  if (
    id === 71 &&
    revision === 2 &&
    (!flags?.signedSoften || p.Radius > 2) &&
    p.Radius <= 128
  )
    return cpu(
      "box-detail",
      p.Radius,
      flags?.signedSoften ? 0 : p.Ringing,
      p.Threshold,
      p.Strength,
    );
  const decode = () =>
    Array.from({ length: 256 }, (_, j) => (j / 255) ** p.Gamma);
  if (id === 5 && flags?.balanceLuma)
    return cpu(
      "balance-luma",
      1 / p.Gamma,
      1 + p.Red,
      1 + p.Green,
      1 + p.Blue,
      ...decode(),
    );
  if (id === 9 && flags?.coneAdaptation) {
    const a = coneWhite(p.DarkKelvin),
      b = coneWhite(p.HighlightKelvin);
    return cpu(
      "cone",
      +(p.DarkKelvin === p.HighlightKelvin),
      1 / p.Gamma,
      p.Warmth,
      p.Tint,
      b[0] / a[0],
      b[1] / a[1],
      a[2],
      b[2],
      (a[2] / b[2]) ** 0.0834,
      ...decode(),
    );
  }
  if (id === 10 && (flags?.normalizedContrast || flags?.pivotContrast)) {
    const exp =
      flags.normalizedContrast && p.Pivot > 0 && p.Pivot < 1
        ? Math.log(0.5) / Math.log(p.Pivot)
        : 0;
    return cpu(
      "pivot",
      1 / p.Gamma,
      p.Pivot,
      2 ** p.Contrast,
      p.OutputMapping,
      exp,
      ...decode(),
    );
  }
  if (id === 12 && flags?.thermalMap)
    return cpu(
      "thermal",
      p.ShadowOffset,
      p.MidtoneOffset,
      p.HighlightOffset,
      p.Strength,
      p.Range ? p.Low : 0,
      p.Range ? p.High : 1,
      +p.Reverse,
      p.Edges ? p.EdgeRange : 0,
      ...thermalTable(p),
    );
  if (id === 13 && flags?.thresholdInk) {
    const ink = rgb(p.Ink),
      paper = rgb(p.Paper),
      r = Math.min(8, p.Outline);
    const outer = ink.map((v, i) =>
      Math.round(
        paper[i] * (1 - p.OutlineStrength) ** 2 + v * p.OutlineStrength,
      ),
    );
    const shape = Array.from({ length: r + 1 }, (_, j) =>
      p.OutlineType === "Round"
        ? Math.floor(Math.sqrt(r * r - j * j))
        : p.OutlineType === "Diamond"
          ? r - j
          : r,
    );
    const pass = cpu(
      "threshold",
      +p.Mode.endsWith("Edge"),
      p.Offset,
      p.Threshold,
      Math.max(1, p.Distance),
      r,
      ["", "Inside", "Outside"].indexOf(p.OutlineType),
      p.Mode.startsWith("Source ") ? Number(p.InkBlend?.[0] ?? 5) : 0,
      p.BlendStrength ?? 1,
      ...ink,
      ...paper,
      ...outer,
      ...shape,
    );
    if (pass && !r && !p.Mode.endsWith("Edge")) pass.wasmOnly = false;
    return pass;
  }
  if (id === 40 && (flags?.axisStretch || (l.archived && !l.operatorVersion))) {
    const cx = width * p.CenterX - 0.5,
      cy = height * p.CenterY - 0.5;
    const x = p.Distance * Math.cos(p.Angle * rad),
      y = p.Distance * Math.sin(p.Angle * rad);
    const h = 0.1 * Math.exp(p.Stretch),
      v = flags?.axisStretch ? 0.1 * Math.exp(-p.Stretch) : h;
    return cpu(
      "axis-stretch",
      cx,
      cy,
      p.RedX * h,
      p.RedX * v,
      x,
      y + height * p.RedY,
      p.BlueX * h,
      p.BlueX * v,
      -x,
      -y + height * p.BlueY,
    );
  }
  if (id === 70 && flags?.centeredZoom)
    return cpu(
      "zoom-triplet",
      width * p.CenterX - 0.5,
      height * p.CenterY - 0.5,
      Math.expm1(-p.Strength / 3),
      Math.expm1(p.Strength / 3),
    );
  if (id === 35 && [1, 2, 3].includes(revision)) {
    const grid = mappedGrid(width, height, p);
    if (grid) {
      const pass = cpu(
        "mapped",
        grid.pitch,
        p.Stroke,
        ...grid.ink,
        ...grid.shifts.flat(),
      );
      if (
        pass &&
        grid.pitch <= 65535 &&
        p.Stroke <= 510 &&
        grid.shifts
          .flat()
          .every((v) => Number.isInteger(v) && v >= -32768 && v <= 32767)
      )
        pass.wasmOnly = false;
      return pass;
    }
    if (
      ["Random", "Mapped"].includes(p.Layout) &&
      !p.Hidden &&
      !p.HideInvert &&
      p.Activation === 1 &&
      !p.Rotate &&
      !p.Variation &&
      p.TransformSource === "Random" &&
      p.NoiseSize === 1 &&
      ["Cross", "Off"].includes(p.Marker) &&
      (!p.MergeCutoff || p.MergeSource === "Lightness") &&
      p.MergeDepth <= 12
    ) {
      const size = Math.min(width, height) / p.Density;
      const dx = size * (1 + Math.max(0, -p.Aspect) * (width / size - 1));
      const dy = size * (1 + Math.max(0, p.Aspect) * (height / size - 1));
      if (
        dx < 1 ||
        dy < 1 ||
        (p.MergeCutoff &&
          (Math.ceil(width / dx) + 3) * (Math.ceil(height / dy) + 3) > 262144)
      )
        return null;
      const offsets =
        p.Layout === "Mapped"
          ? p.Offsets.trim()
              .split(/ +/)
              .flatMap((pair) => pair.split(",").map(Number))
          : [];
      if (offsets.length % 2 || offsets.length > 8192) return null;
      return cpu(
        "grid-cells",
        0,
        dx,
        dy,
        p.Irregularity,
        p.Seed,
        p.Layout === "Mapped" ? 0 : p.Seed,
        p.MergeCutoff,
        +p.MergeInvert,
        p.MergeDepth,
        p.Scale,
        p.StretchX,
        p.StretchY,
        p.UVx,
        p.UVy,
        +p.Wrap,
        p.ShowVisible && p.Guide !== "Off"
          ? p.Stroke + (p.Guide === "Frames" ? p.Gap : 0)
          : -1,
        p.ShowVisible && p.Marker === "Cross" ? p.MarkerSize : -1,
        ...rgb(p.Color),
        ...rgb(p.MarkerColor),
        ...offsets,
      );
    }
  }
  if (id === 70 && revision === 2 && p.Samples <= 128)
    return cpu(
      "zoom",
      p.CenterX * width,
      p.CenterY * height,
      p.Strength,
      +p.Box,
      p.Samples,
    );
  if (l.operatorVersion !== undefined) return null;
  if (id === 20 && p.Size > 0 && p.Width > 0) {
    const size =
      p.Size *
      ({ "8 mm": 2.4, "16 mm": 1.6, "35 mm": 0.75, 120: 0.45 }[p.Format] || 1) *
      (p.RelativeScale ? Math.min(width, height) / 512 : 1);
    const [scale, base, fine] = {
      "Fuji Pro 160S": [0.86, 0.66, 0.22],
      "Agfa APX 400": [1.4, 1.14, 0.19],
      "Agfa HDC 100": [1.12, 0.93, 0.11],
      Raster: [1, 1, 0],
    }[p.GrainStock] ?? [1, 0.93, 0.11];
    return cpu(
      "grain",
      p.Seed,
      size,
      size * scale,
      base,
      fine,
      p.Crystals,
      p.Amount,
      !l.legacy9 && p.RelativeScale ? Math.min(1, size) : 1,
      p.Shadows,
      p.Mids,
      p.Highlights,
      p.Chroma,
      p.Peak,
      p.Width,
      p.Midtones,
      p.Red,
      p.Green,
      p.Blue,
    );
  }
  if (id === 55)
    return cpu(
      "fibers",
      p.Seed,
      Math.cos(p.Direction * rad),
      Math.sin(p.Direction * rad),
      ((p.Sheet / 209) * 512) / Math.min(width, height),
      p.Curl,
      p.FiberLength,
      p.Grain,
      p.Fiber,
      p.Density,
      p.Mottling,
      p.CloudSize,
      p.PatternSize,
      p.LightAngle * rad,
      p.Relief,
      ["Off", "Laid", "Wire", "Linen", "Canvas"].indexOf(p.Pattern),
      p.FiberAmount,
      p.Felt,
      Math.max(1, p.FeltSize),
      p.Smoothing,
      Math.cos(p.LightHeight * rad),
      p.Coating,
      p.Feather,
      p.Sheen,
      p.InkTexture,
      ...rgb(p.FiberColor),
      ...rgb(p.Paper),
      +p.Opaque,
      ...rgb(p.Backing),
    );
  if ([16, 17, 18, 21, 22].includes(id)) {
    const base = [p.Amount, p.Contrast, p.ToneStrength, p.ColorStrength];
    const stock = stocks[p.Stock];
    if (stock)
      return cpu(
        "film-profile",
        ...base,
        ...stock.slice(7, 10),
        ...filmTable(p),
      );
    const mode = [
      "Soft",
      "Warm",
      "Cool",
      "Faded amber",
      "Warm portrait",
    ].indexOf(p.Stock);
    if (mode >= 0)
      return cpu(
        "film-style",
        ...base,
        mode,
        ...Array.from(
          { length: 256 },
          (_, i) => 8 * Math.sin((i / 255) * Math.PI),
        ),
      );
  }
  if (id === 26 && !p.Raster43 && p.Mode !== "Double Hi-Res") {
    return cpu(
      "retro",
      p.Scale,
      p.Dither,
      2 ** p.Exposure,
      p.Scanlines,
      p.Priority,
      p.Saturation,
      +(p.Mode === "Mono"),
      ...retroTile(p).map((q, i) =>
        p.Pattern === "Checker"
          ? ((i % 8) + (i >> 3)) % 2
          : p.Pattern === "Lines"
            ? ((i >> 3) % 4) / 4
            : q,
      ),
      ...retroPalette(p).flat(),
    );
  }
  if (id === 27 && ["Bars", "Dots", "Weave"].includes(p.Pattern))
    return cpu(
      "bitmap",
      p.BitmapWidth ? Math.max(width, height) / p.BitmapWidth : p.Scale,
      p.Blur,
      p.Sharpen,
      p.EdgeWidth,
      p.EdgeThreshold,
      +(p.Edges === "Shade"),
      +(p.Edges === "Ink"),
      p.Contrast,
      p.Threshold,
      p.Grain,
      p.Seed,
      ...rgb(p.Paper),
      ...rgb(p.Ink),
      ...retroTile(p),
      ...p.Patterns,
    );
  const cos = Math.cos(p.Angle * rad),
    sin = Math.sin(p.Angle * rad);
  const cx = (p.CenterX ?? 0.5) * width,
    cy = (p.CenterY ?? 0.5) * height;
  if (id === 31)
    return cpu(
      "crt",
      p.Curvature,
      p.Phosphor,
      p.Brightness,
      ["Stripe", "Triad", "Slot"].indexOf(p.ShadowMask),
      ...Array.from(
        { length: height },
        (_, y) =>
          1 - p.Scanlines * (0.5 + 0.5 * Math.cos((y * 6.283) / p.Pitch)),
      ),
    );
  if (id === 45)
    return cpu(
      "reeded",
      cos,
      sin,
      p.Pitch,
      p.Phase,
      p.Refraction,
      p.Chroma,
      p.Reflection,
      ["", "Triangle", "Saw"].indexOf(p.Pattern),
    );
  if (id === 46)
    return cpu(
      "elastic",
      cx,
      cy,
      p.Radius,
      p.Strength,
      p.NoiseSize,
      p.NoiseBlend,
      p.Seed,
      ...Array.from({ length: width }, (_, x) =>
        Math.sin((x / width) * p.GridX * 6.28),
      ),
      ...Array.from({ length: height }, (_, y) =>
        Math.sin((y / height) * p.GridY * 6.28),
      ),
    );
  if (id === 47 && [p.Scale, p.Strength, p.Seed].every(Number.isInteger))
    return {
      id,
      revision,
      variant: "cubify",
      code: 247,
      values: [width, height, p.Scale, p.Strength, p.Seed],
    };
  if (id === 48)
    return cpu("ripple", cx, cy, p.Frequency, p.Phase * rad, p.Intensity);
  if (id === 51) return cpu("pinch", cx, cy, p.Pinch, p.Radius);
  if (id === 53)
    return cpu(
      "swirl",
      cx,
      cy,
      p.Radius,
      p.Angle * rad,
      p.Amplitude * rad,
      p.Frequency,
      p.Phase * rad,
    );
  if (id === 54) return cpu("unpolar", cx, cy, p.Angle * rad, p.Radius);
  if (id === 56 || id === 62)
    return cpu(
      "relief",
      (cos + p.LightX) * p.Size,
      (sin + p.LightY) * p.Size,
      p.Fill,
      p.Depth,
      ...rgb(p.ShadowColor),
      +(p.From === "Alpha"),
      +!!p.Invert,
      ["Both", "Inner", "Outer"].indexOf(p.Direction),
      ["Linear", "Round", "Cove", "Ridge", "Cone"].indexOf(p.Profile),
      p.Highlight ?? 1,
      p.Shadow ?? 1,
      p.Color ?? 1,
    );
  if (id === 57 && p.BackgroundAlpha === 1)
    return cpu(
      "cutout",
      p.Columns,
      p.Rows,
      p.SizeX,
      p.SizeY,
      p.Seed,
      p.Missing,
      p.Tear,
      p.Chunk,
      p.Shadow,
      p.UVX * width,
      p.UVY * height,
      p.Shift,
      p.WhiteEdge,
      p.ColorVariation,
      ...rgb(p.Paper),
    );
  if (id === 59 && p.Map !== "Scan")
    return cpu(
      "bleed",
      p.Spread,
      p.Roughness,
      p.NoiseSize,
      p.Seed,
      p.Decay,
      p.Intensity,
      p.GrainSize,
      p.Grain,
      ...Array.from({ length: 10 }, (_, j) => [
        Math.cos(j * 2.4 + p.Direction * rad),
        Math.sin(j * 2.4 + p.Direction * rad),
      ]).flat(),
    );
  if (id === 64 || (id === 67 && p.Passes === 1) || id === 69) {
    const steps = id === 64 ? p.Copies : id === 67 ? p.Repetitions : p.Samples;
    if (steps > 128) return null;
    const a = (p.Angle ?? 0) * rad;
    const taps = Array.from({ length: steps }, (_, j) => {
      if (id === 64)
        return [
          cos * (j + 1) * p.Length,
          sin * (j + 1) * p.Length,
          p.Intensity * p.Decay ** (j + 1),
        ];
      if (id === 67)
        return [
          Math.cos((j * 6.283) / steps),
          Math.sin((j * 6.283) / steps),
          1,
        ];
      const angle = (j / Math.max(1, steps - 1) - 0.5) * a;
      return [
        Math.cos(angle),
        Math.sin(angle),
        p.Box
          ? 1
          : ((1 - Math.abs(j - (steps - 1) / 2) / ((steps + 1) / 2)) *
              2 *
              (steps + 1)) /
            (steps + 2 + (steps % 2) / steps),
      ];
    }).flat();
    return cpu(
      "travel",
      cx,
      cy,
      p.Radius ?? 0,
      p.Strength ?? 1,
      p.Falloff ?? 1,
      p.Threshold ?? 0,
      (p.Knee ?? 0) * 100,
      p.SourceDim ?? 1,
      ["Screen", "Mix", "Lighten"].indexOf(p.Mode),
      ...taps,
    );
  }
  if (id === 41 && p.Mode !== "Circle")
    return cpu(
      "lines",
      cos,
      sin,
      p.Offset * p.Pitch,
      p.Pitch,
      p.Width * p.Pitch,
      ...rgb(p.Color),
    );
  if (id === 38)
    return cpu(
      "wave",
      cos,
      sin,
      p.Frequency,
      p.Phase * rad,
      p.Sensitivity,
      p.Amplitude,
      ["Square", "Triangle", "Saw"].indexOf(p.Wave),
      +p.Red,
      +p.Green,
      +p.Blue,
    );
  if (
    id === 33 &&
    !p.RGB &&
    !p.Transparent &&
    !p.PixelBlur &&
    Number.isInteger(p.Scale) &&
    p.Scale >= 1 &&
    p.Scale <= 32
  ) {
    const n = p.Scale;
    const cell = Array.from({ length: n * n }, (_, i) => {
      const x = (i % n) + 0.5 - n / 2,
        y = Math.floor(i / n) + 0.5 - n / 2;
      const distance =
        (2 *
          (p.Round ? Math.hypot(x, y) : Math.max(Math.abs(x), Math.abs(y)))) /
        n;
      return distance > 1 - p.Gap ? -1 : 1.3 - 0.35 * distance;
    });
    return {
      id,
      revision,
      code: 233,
      variant: "pixel-cell",
      values: [width, height, n, ...rgb(p.GridColor), p.Brightness, ...cell],
    };
  }
  if (id === 50) {
    const axes = Array.from({ length: width }, (_, x) => {
      const a = (6.283 * x) / width + p.Angle * rad;
      return [Math.cos(a), Math.sin(a)];
    }).flat();
    return cpu(
      "polar",
      p.CenterX * width,
      p.CenterY * height,
      p.Radius,
      ...axes,
    );
  }
  if (id === 32 || id === 39) {
    const params = [
      p.Seed,
      p.Threshold,
      p.Noise,
      p.Ringing,
      +(p.Signal === "Luma"),
      +(p.Signal === "Chroma"),
      p.Red,
      p.Green,
      p.Blue,
    ];
    return id === 32
      ? cpu(
          "analog",
          ...params,
          p.Bleed,
          p.Scanlines,
          ...Array.from(
            { length: height },
            (_, y) => Math.sin(y * 0.08) * p.Warp,
          ),
        )
      : cpu("glitch", ...params, cos, sin, p.Height, p.Strength);
  }
  if (id === 28) {
    // libm row coefficients are O(height), never a precomputed noise frame.
    const pitch = width / p.Resolution;
    const rows = Array.from(
      { length: height },
      (_, y) =>
        pitch *
        (p.Wobble * (Math.sin(y * 0.042) + (rand(y, 0, p.Seed) - 0.5)) +
          p.Distortion * 3 * Math.sin((y * 21) / height) +
          30 * p.Crease * Math.exp(-(((y / height - 0.8) * 28) ** 2)) +
          p.Tracking * 6 * (rand(y >> 3, 1, p.Seed) - 0.5)),
    );
    return cpu(
      "tape",
      pitch,
      p.Softness * pitch,
      1 + (rand(0, 1, p.Seed) - 0.5) * p.Flicker,
      p.VerticalJump * height * 0.01 * (rand(1, 2, p.Seed) - 0.5),
      p.Threshold,
      p.Sharpening,
      p.Ringing,
      p.ColorDelay,
      p.Fringing,
      p.Bleed,
      p.ColorShift * pitch,
      p.ColorBlend,
      p.Seed,
      p.Noise,
      p.Sparkle * 0.012,
      p.Saturation,
      p.Dropout,
      +(p.Signal === "Chroma"),
      +(p.Signal === "Luma"),
      p.Red,
      p.Green,
      p.Blue,
      ...rows,
    );
  }
  return null;
}

// Rust owns mip selection, sampling, key/curve order and compositing.
export function stockRows(l, data, w, h, assets, stock) {
  const flags = operatorFlags(l),
    p = { ...l.params, ...flags };
  if (
    !flags?.stockScan ||
    !flags.mipUnorm ||
    (p.KeyEnabled && !flags.keyBeforeCurve) ||
    p.Matte ||
    p.Channel !== "RGB" ||
    !knownMix(p.Scan)
  )
    return null;
  const channel = ["Red", "Green", "Blue", "Luminance"].indexOf(p.BlendIf);
  const mode = modes.indexOf(p.InternalBlend);
  if (
    mode < 0 ||
    mode > 20 ||
    channel < 0 ||
    (!flags.independentGates && channel !== 3)
  )
    return null;
  const matte = !!flags.keyBeforeCurve;
  if (
    matte &&
    (p.Low !== 0 || p.High !== 1 || p.UnderLow !== 0 || p.UnderHigh !== 1)
  )
    return null;

  const scan = assets?.[p.Scan];
  if (!scan || (scan.fileSHA && !p.Scan.endsWith(scan.fileSHA))) return null;
  if (p.quadWrap && p.filterTiles && p.Fit === "Tile") return null;
  const zoom = p.stretchUV && p.Fit === "Stretch" ? 1 : p.Zoom;
  const sx = scan.width / w,
    sy = scan.height / h,
    tile = p.Fit === "Tile";
  const scale = tile ? Math.max(sx, sy) * zoom : Math.min(sx, sy) / zoom;
  const dx = p.Fit === "Stretch" ? sx / zoom : scale,
    dy = p.Fit === "Stretch" ? sy / zoom : scale;
  const lod =
    tile && !p.filterTiles ? 0 : Math.max(0, Math.log2(Math.max(dx, dy)));
  const a = p.Rotation * rad,
    cardinal = p.Rotation % 90 === 0;
  const c = cardinal ? Math.round(Math.cos(a)) : Math.cos(a),
    s = cardinal ? Math.round(Math.sin(a)) : Math.sin(a);
  const z = p.Mix * 255,
    lut = transfer(p.MixCurve);
  const strength = p.textureCurve
    ? p.Mix
    : mix(lut[Math.floor(z)], lut[Math.ceil(z)], z % 1) / 255;
  const args = new Float64Array([
    w,
    h,
    scan.width,
    scan.height,
    dx,
    dy,
    +tile,
    lod,
    c,
    s,
    ...(matte && p.KeyEnabled
      ? [1, ...rgb(p.Key), p.Tolerance, p.Softness, p.Despill]
      : [0, 0, 0, 0, 0, 0, 0]),
    mode,
    strength,
    +!!flags.independentGates,
    channel,
    +!!(p.textureCurve || p.stretchUV),
    p.Low,
    p.High,
    p.Shoulder,
    p.SourceLowSoftness ?? 0,
    p.SourceHighSoftness ?? 0,
    p.UnderLow,
    p.UnderHigh,
    p.UnderShoulder ?? p.Shoulder,
    p.TextureLowSoftness ?? 0,
    p.TextureHighSoftness ?? 0,
    ...(p.textureCurve
      ? Uint8ClampedArray.from(transfer(p.MixCurve, "Natural"))
      : []),
  ]);
  if (!args.every(Number.isFinite)) return null;
  const out = data.slice();
  const buf = scan.data;
  if (
    !stock(
      new Uint8Array(out.buffer, out.byteOffset, out.byteLength),
      new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength),
      args,
      matte,
    )
  )
    return null;
  return {
    data: out,
    fieldBytes: buf.byteLength,
    paramsBytes: args.byteLength,
    count: 1,
  };
}
