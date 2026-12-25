import fs from "node:fs";
import { pathToFileURL } from "node:url";
import { encode, decode } from "fast-png";
import { specs } from "../../app/src/spec.js";
import { snapshot } from "./ui.js";
import { openSeries, saveSeries } from "./series.js";
import { capture } from "./capture.js";
import { exclusive, home, prepare, runPath } from "./session.js";
import { sha, digest } from "./paper.js";
// Densely sample both sides of four period boundaries. Every row
// uses a different RGB mix, independent of observed output pixels.
function seams() {
  const data = new Uint8Array(512 * 512 * 4);
  for (let i = 0; i < 512 * 512; i++) {
    const n = i % 512,
      y = i >> 9,
      t = (1 + (y % 4) - 0.28 + (n - 256) / 32000) / 4;
    const g = Math.round(255 * t);
    let best = Infinity,
      red,
      blue;
    for (let r = Math.max(0, g - 24); r <= Math.min(255, g + 24); r++) {
      const b = Math.round((255 * t - 0.2126 * r - 0.7152 * g) / 0.0722);
      if (b < 0 || b > 255) continue;
      const error = Math.abs(0.2126 * r + 0.7152 * g + 0.0722 * b - 255 * t);
      if (error < best) {
        best = error;
        red = r;
        blue = b;
      }
    }
    data.set([red, g, blue, 255], 4 * i);
  }
  return Buffer.from(encode({ data, width: 512, height: 512 }));
}
const panel = ".aside_controls .param-control:visible";
export const keys = {
  6: "RR RG RB GR GG GB BR BG BB OffsetR OffsetG OffsetB".split(" "),
  11: ["Stops", "Shift", "Repeat"],
  13: [
    "Threshold",
    "Edge",
    "Offset",
    "Distance",
    "Outline",
    "OutlineStrength",
    "Type",
    "Mix",
    "Blend",
    "Ink",
  ],
};
export const defaults = {
  6: [-0.5, 1.6, 0.33, -0.75, -1.4, 1.8, 0.8, -1, 1, 1.35, 1.3, -0.2],
  11: [["#ff0000", "#000000", "#0080ff"], 0, 1],
  13: [128, false, 0, 0, 0, 1, 0, 1, 5, "#000000"],
};
const labels = {
  6: "Red from Red|Red from Green|Red from Blue|Green from Red|Green from Green|Green from Blue|Blue from Red|Blue from Green|Blue from Blue|Red Offset|Green Offset|Blue Offset",
  11: "Gradient map|Gradient shift|Gradient repeat",
  13: "threshold|edge mode|offset amount|distance|outline|outline strength|outline type|blend strength|blend mode|color",
};
export function ramp() {
  const width = 512,
    height = 512,
    data = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const k = x % 256,
        q = (x >> 4) % 8,
        p = (y >> 4) % 8;
      let rgb = [k, k, k];
      if (y >= 32 && y < 128) {
        rgb = x < 256 ? [0, 0, 0] : [73, 109, 161];
        rgb[Math.floor((y - 32) / 32)] = k;
      } else if (y >= 128 && y < 256)
        rgb = [15 + q * 31, 17 + p * 31, 19 + ((x >> 7) + 2 * (p % 2)) * 37];
      else if (y >= 256 && y < 320) rgb = [k, 255 - k, x < 256 ? 36 : 204];
      else if (y >= 320 && y < 416)
        rgb = Array(3).fill(
          x < 256
            ? x < 128
              ? 32
              : 223
            : x < 384
              ? x - 256 < y - 320
                ? 180
                : 76
              : (x >> 2) % 2
                ? 127
                : 129,
        );
      data.set([...rgb, 255], 4 * (y * width + x));
    }
  return Buffer.from(encode({ data, width, height }));
}
async function read(page) {
  const s = await snapshot(page);
  s.dimensions = await page
    .locator(".canvas-container canvas:visible")
    .evaluate((c) => [c.width, c.height]);
  s.checks = await page
    .locator(panel)
    .locator("input[type=checkbox]")
    .evaluateAll((es) => es.map((e) => e.checked));
  s.stops = await page
    .locator(panel)
    .locator(".gradient-control__stop")
    .evaluateAll((es) => es.map((e) => parseFloat(e.style.left) / 100));
  s.pivots = await page
    .locator(panel)
    .locator(".gradient-control__pivot")
    .evaluateAll((es) =>
      es.map((e) => [
        parseFloat(e.style.left) / 100,
        Array.from(e.classList)
          .find((c) => c.includes("pivot--"))
          ?.split("--")[1] || "UNKNOWN",
      ]),
    );
  return s;
}
function values(s) {
  return s.controls.slice(2).map((c) => {
    const first = c.inputs[0];
    if (first.type === "checkbox") return s.checks[0];
    if (first.type === "color")
      return c.inputs.length === 1 ? first.value : c.inputs.map((x) => x.value);
    return Number(first.value);
  });
}
export function verifySolo(s, t) {
  const one = s.layerState[0];
  if (
    s.format !== "PNG" ||
    s.canvas !== 1 ||
    s.layerState.length !== 1 ||
    one.name !== t.effect.toLowerCase() ||
    one.group ||
    one.eye !== "Hide layer" ||
    s.maskCount ||
    s.controls[0].text !== "Blend\nNormal" ||
    +s.controls[1].inputs[0].value !== 100 ||
    s.dimensions.join() !== t.dimensions.join() ||
    s.controls
      .slice(2)
      .map((c) => c.label)
      .join("|") !== labels[t.id]
  )
    throw Error("BLOCKED_WRAPPER");
  if (
    t.id === 11 &&
    (s.stops.join() !== (t.positions ?? [0, 0.5, 1]).join() ||
      s.pivots.length !== s.stops.length - 1 ||
      s.pivots.some(
        ([x, m], i) =>
          Math.abs(x - (s.stops[i] + s.stops[i + 1]) / 2) > 1e-6 ||
          m !== (t.pivots?.[i] ?? "linear"),
      ))
  )
    throw Error("BLOCKED_STOPS");
  if (digest(values(s)) !== digest(t.values)) throw Error("BLOCKED_VALUES");
}
const adapter = {
  read,
  verify: verifySolo,
  async add(page, t) {
    await page
      .locator(".card__name:visible")
      .filter({ hasText: new RegExp("^" + t.effect + "$", "i") })
      .last()
      .click();
    await page.locator(panel).nth(2).waitFor();
  },
  async configure(page, t, settle) {
    if (t.positions) {
      const box = await page
        .locator(".gradient-control__bar-preview")
        .boundingBox();
      await page.mouse.click(
        box.x + box.width * 0.25,
        box.y + box.height * 0.45,
      );
    }
    const before = values(await read(page));
    for (const [j, v] of t.values.entries()) {
      if (digest(v) === digest(before[j])) continue;
      const c = page.locator(panel).nth(j + 2);
      if (typeof v === "boolean")
        await c.locator("input[type=checkbox]").setChecked(v);
      else if (typeof v === "number") {
        const f = c.locator("input[type=number]").first();
        await f.fill(String(v));
        await f.press("Enter");
        await f.press("Tab");
      } else
        for (const [i, col] of [v].flat().entries())
          await c.locator("input[type=color]").nth(i).fill(col);
    }
    if (t.pivots)
      for (let j = 0; j < 2; j++) {
        const loc = page.locator(".gradient-control__pivot").nth(j);
        for (
          let k = 0;
          k < 2 &&
          !(await loc.getAttribute("class")).includes("--" + t.pivots[j]);
          k++
        )
          await loc.click();
      }
    await page.mouse.move(1, 1);
    const meta = await settle(page);
    const state = await read(page);
    verifySolo(state, t);
    return { ...meta, state };
  },
};
const cases = {
  6: {
    add: {},
    edit: { RR: 0.06 },
    basis: {
      RR: 0.4,
      RG: 0.1,
      RB: 0.2,
      GR: 0.15,
      GG: 0.6,
      GB: 0.15,
      BR: 0.2,
      BG: 0.25,
      BB: 0.45,
      OffsetR: 0.15,
      OffsetG: -0.05,
      OffsetB: 0.05,
    },
  },
  11: {
    four: {
      Stops: ["#178452", "#eedc25", "#e55092", "#54b8fc"],
      positions: [0, 0.252232, 0.5, 1],
    },
    seams: { Shift: 0.28, Repeat: 4 },
    modes: {
      Stops: ["#178452", "#e55092", "#54b8fc"],
      pivots: ["smooth", "constant"],
    },
    holdCombo: {
      Stops: ["#178452", "#e55092", "#54b8fc"],
      Shift: 0.28,
      Repeat: 3,
    },
    add: {},
    edit: { Shift: 0.28 },
    repeat: { Repeat: 3 },
    white: {
      Stops: ["#ffffff", "#000000", "#23c58a"],
      Shift: -0.19,
      Repeat: 2,
    },
    colors: { Stops: ["#178452", "#e55092", "#54b8fc"] },
  },
  13: {
    add: {},
    edit: { Threshold: 92 },
    edge: { Edge: true },
    line: { Edge: true, Outline: 3 },
    mix: { Mix: 0.5 },
    soft25: { Edge: true, Outline: 3, OutlineStrength: 0.25, Ink: "#1465b2" },
    fillOffset: { Offset: 2, Distance: 12 },
    offset1: { Edge: true, Offset: 1, Distance: 16 },
    diamond: { Edge: true, Outline: 4, Type: 2 },
    soft: { Edge: true, Outline: 3, OutlineStrength: 0.5 },
    holdEdge: { Edge: true, Outline: 3 },
    holdFill: { Blend: 0, Threshold: 85 },
    paperEdge: {
      Edge: true,
      Outline: 1,
      Blend: 0,
      Threshold: 119,
      Distance: 1,
    },
    type1: {
      Edge: true,
      Threshold: 80,
      Outline: 6,
      Type: 1,
      Blend: 0,
      Distance: 1,
      Ink: "#0054ff",
    },
    type2: { Edge: true, Outline: 1, Distance: 31, Type: 2, Blend: 0 },
    wide: { Edge: true, Outline: 10, Distance: 50, Threshold: 156, Blend: 0 },
    dark: { Threshold: 101, Distance: 1 },
    offset: { Edge: true, Offset: 3, Distance: 4 },
    plain: { Blend: 0, Ink: "#1465b2" },
    ink: { Ink: "#1465b2" },
    distance: { Edge: true, Distance: 4 },
    fillLine: { Outline: 3, Ink: "#1465b2" },
    edgeInk: { Edge: true, Outline: 2, Ink: "#1465b2" },
  },
};
let sharedRamp;
export function solo(id, tag) {
  const hold = tag.startsWith("hold");
  const bytes = hold
    ? fs.readFileSync("samples/atlas3.png")
    : tag === "seams"
      ? seams()
      : (sharedRamp ??= ramp());
  const { width, height } = decode(bytes),
    dimensions = [width, height],
    input = {
      width,
      height,
      file: hold ? "raster-atlas119.png" : "raster-ramp119.png",
      sha256: sha(bytes),
      crop: "full",
    };
  const size = {
    width,
    height,
    excludedXYXY: [0, hold ? 448 : 416, width, height],
  };
  const override = tag === "hold" ? {} : cases[id][tag];
  if (!override) throw Error("BLOCKED_PLAN");
  const target = {
    effect: specs[id].name,
    id,
    mode: "Still",
    dimensions,
    values: keys[id].map((k, i) => override[k] ?? defaults[id][i]),
  };
  if (override.positions) target.positions = override.positions;
  if (override.pivots) target.pivots = override.pivots;
  const key = digest([input, size, target]);
  const root = runPath("solo119-" + id + "-" + tag);
  const plan = [
    { id: tag, key, input, size, target, status: "PENDING", attempts: [] },
  ];
  return {
    root,
    ...openSeries(root, {
      kind: "solo119",
      bytes,
      input,
      size,
      cases: plan,
      check: verifySolo,
      source: "Normal 100% solo, no masks. seed unknown.",
    }),
  };
}
export function existing(id) {
  return [...Object.keys(cases[id] ?? {}), "hold"]
    .filter((t) =>
      fs.existsSync(runPath("solo119-" + id + "-" + t) + "/manifest.json"),
    )
    .map((t) => {
      const item = solo(id, t);
      const { data } = item;
      if (data.cases[0].status === "COMPLETE")
        verifySolo(data.profiles.at(-1).defaults, {
          effect: specs[id].name,
          id,
          dimensions: [data.input.width, data.input.height],
          values: defaults[id],
        });
      return item;
    });
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  prepare();
  await exclusive(home, async () => {
    const [, , id, ...tags] = process.argv;
    for (const tag of tags) {
      const { root, data, finish } = solo(+id, tag);
      const r = data.cases[0];
      if (r.status !== "COMPLETE")
        await capture(root, data, [r], finish, saveSeries, {
          adapter,
          profile: true,
          viewport: { width: 1920, height: 1100 },
          requireCanvas: [data.input.width, data.input.height],
        });
      console.log(id, tag, r.status, r.profile.totalMs);
    }
  });
}
export function rasterState(t) {
  const p = Object.fromEntries(keys[t.id].map((k, i) => [k, t.values[i]]));
  if (t.id === 6) return { params: p, wrapper: {} };
  if (t.id === 11) {
    const [Shadows, Middle] = p.Stops;
    const params = {
      Shadows,
      Middle,
      Highlights: p.Stops.at(-1),
      Shift: p.Shift,
      Repeat: p.Repeat,
    };
    if (t.pivots || t.positions)
      params.Stops = p.Stops.map((color, i) => ({
        color,
        mid: 0.5,
        at: t.positions?.[i] ?? i / 2,
        mode:
          { smooth: "Smooth", constant: "Constant" }[t.pivots?.[i]] ?? "Linear",
      }));
    return { params, wrapper: {} };
  }
  if (![0, 5].includes(p.Blend)) throw Error("BLOCKED_BLEND");
  const Mode = (p.Blend === 5 ? "Source " : "") + (p.Edge ? "Edge" : "Fill");
  const { Threshold, Ink, Distance, Offset, Outline, OutlineStrength } = p;
  return {
    params: {
      Mode,
      Threshold,
      Ink,
      Distance,
      Offset,
      Outline,
      OutlineStrength,
      OutlineType: ["Both", "Round", "Diamond"][p.Type],
    },
    wrapper: { opacity: p.Mix },
  };
}

// Same-coordinate change in RGB, independent of the absolute Add error.
export function response(base, edited, cut) {
  const n = edited.local.width * cut;
  let total = 0,
    nativePixels = 0,
    localPixels = 0;
  for (let i = 0; i < 4 * n; i += 4) {
    let a = 0,
      b = 0;
    for (let k = i; k < i + 3; k++) {
      const ref = edited.native.data[k] - base.native.data[k];
      const out = edited.local.data[k] - base.local.data[k];
      a += Math.abs(ref);
      b += Math.abs(out);
      total += Math.abs(ref - out);
    }
    nativePixels += +(a > 0);
    localPixels += +(b > 0);
  }
  return {
    nativePixels,
    localPixels,
    responseMAE: +(total / (3 * n)).toFixed(5),
  };
}
