import fs from "node:fs";
import { pathToFileURL } from "node:url";
import { encode, decode } from "fast-png";
import { capture } from "./capture.js";
import { snapshot, verify } from "./ui.js";
import { openSeries, saveSeries } from "./series.js";
import { prepare, exclusive, home, runPath } from "./session.js";
import { sha, digest } from "./paper.js";
import { specs } from "../../app/src/spec.js";

export function printChart() {
  const data = new Uint8Array(512 * 512 * 4);
  const bands = [
    [0, 0, 0],
    [1, 0, 0],
    [1, 1, 0],
    [0, 1, 0],
    [0, 1, 1],
    [0, 0, 1],
    [1, 0, 1],
    [1, 1, 1],
  ];
  for (let y = 0; y < 512; y++)
    for (let x = 0; x < 512; x++) {
      const t = x % 256,
        k = x >> 6,
        b = bands[k];
      const rgb =
        y < 64
          ? [t, t, t]
          : y < 192
            ? Array(3).fill([0, 32, 64, 96, 128, 160, 192, 255][k])
            : y < 256
              ? b.map((v) => 255 * v)
              : y < 320
                ? b.map((v) => (v ? 185 : 65))
                : y < 352
                  ? Array(3).fill(x < 256 ? 0 : 255)
                  : y < 416
                    ? b.map((v) => (y < 384 ? v * t : 255 - (1 - v) * t))
                    : [0, 0, 0];
      data.set([...rgb, 255], 4 * (512 * y + x));
    }
  return Buffer.from(encode({ data, width: 512, height: 512 }));
}
const hues = ["Red", "Yellow", "Green", "Cyan", "Blue", "Magenta"];
const plates = ["A", "B", "C", "D"],
  channels = ["C", "M", "Y", "K"];
export const fields = {
  58: [
    "Paper",
    "GrainScale",
    "Grain",
    "GrainSoftness",
    "GrainContrast",
    ...plates.flatMap((q) => [
      "Enable" + q,
      "Ink" + q,
      ...hues.map((h) => q + h),
      "Shift" + (q === "B" ? "" : q),
    ]),
  ],
  60: [
    "Shape",
    "Frequency",
    "Paper",
    "Black",
    "InkLimit",
    "Gain",
    "InkMix",
    "Ragged",
    "Seed",
    ...channels.flatMap((k) => [k, k + "Ink", k + "Angle", k + "Offset"]),
  ],
};
const labels = {
  25: [
    "Border Shape",
    "size",
    "anamorphism",
    "rotation",
    "center X",
    "softness",
    "transparency",
    "color",
    "Composite Type",
    "blend",
    "dithering",
  ],
  58: [
    "Paper color",
    "Grain scale",
    "Grain opacity",
    "Grain softness",
    "Grain contrast",
    ...plates.flatMap((q, i) => [
      "Ink " + (i + 1),
      "Color " + (i + 1),
      ..."reds yellows greens cyans blues magentas shift"
        .split(" ")
        .map((h) => "Ink " + (i + 1) + " " + h),
    ]),
  ],
  60: [
    "Pattern",
    "Frequency",
    "Paper color",
    "Black generation",
    "Total ink",
    "Dot gain",
    "Ink density",
    "Edge roughness",
    "Seed",
    ...channels.flatMap(() => ["Enable", "Color", "Angle", "Shift"]),
  ],
};
export const native = {
  58: [
    "#f5f1e8",
    0.18,
    0.85,
    0.5,
    1,
    true,
    20,
    -0.78,
    1.9,
    3,
    3,
    3,
    3,
    [0, 0],
    true,
    4,
    2.08,
    1.5,
    -2,
    -0.5,
    0.96,
    -2,
    [0, 0.002],
    true,
    13,
    0.44,
    -2,
    3,
    3,
    3,
    3,
    [0.003, 0.001],
    false,
    0,
    0.4,
    0.6,
    0.4,
    0.6,
    0.2,
    0.8,
    [0, 0],
  ],
  60: [
    0,
    80,
    "#eff1f5",
    0.5,
    300,
    0.05,
    1,
    0.3,
    0,
    true,
    4,
    15,
    [0, 0],
    true,
    30,
    75,
    [0, 0],
    true,
    13,
    0,
    [0, 0],
    true,
    0,
    45,
    [0, 0],
  ],
};
const selector = ".aside_controls .param-control:visible";
async function read(page) {
  const s = await snapshot(page);
  s.dimensions = await page
    .locator(".canvas-container canvas:visible")
    .evaluate((c) => [c.width, c.height]);
  s.checks = await page
    .locator(selector)
    .locator("input[type=checkbox]")
    .evaluateAll((es) => es.map((e) => e.checked));
  return s;
}
export function values(s) {
  let j = 0;
  return s.controls.slice(2).map((c) => {
    const [first, ...rest] = c.inputs;
    if (first.type === "checkbox") return s.checks[j++];
    if (first.type === "color") return first.value;
    if (rest[0]?.type === "number") return [+first.value, +rest[0].value];
    return +first.value;
  });
}
function check(s, t) {
  if (s.dimensions.join() !== t.dimensions.join()) throw Error("BLOCKED_SIZE");
  if (!t.mode) return verify(s, t);
  if (
    s.format !== "PNG" ||
    s.canvas !== 1 ||
    s.layerState.length !== 1 ||
    s.layerState[0].name !== t.effect.toLowerCase() ||
    s.layerState[0].eye !== "Hide layer" ||
    s.maskCount ||
    s.controls[0].text !== "Blend\nNormal" ||
    +s.controls[1].inputs[0].value !== 100 ||
    s.controls
      .slice(2)
      .map((c) => c.label)
      .join("|") !== labels[t.id].join("|")
  )
    throw Error("BLOCKED_WRAPPER");
  const v = values(s);
  if (digest(v) !== digest(t.values))
    throw Error(
      "BLOCKED_VALUES " +
        v
          .map((x, i) =>
            String(x) === String(t.values[i])
              ? ""
              : (fields[t.id]?.[i] ?? labels[t.id][i]) + ":" + x,
          )
          .filter(Boolean),
    );
}
const stacks = {
  58: ["grainy riso", "risograph", "vignette"],
  60: ["cross hatch", "halftone screen (archived)", "curves"],
};
async function readStack(page) {
  const rows = page.locator(".layers__item:visible .layers__name");
  const stack = [{ group: true }];
  for (const i of [2, 1]) {
    await rows.nth(i).click();
    await page.waitForFunction(
      () => !document.querySelector(".canvas-container [aria-busy=true]"),
    );
    const s = await read(page);
    const radios = await page
      .locator(selector)
      .locator("input[type=radio]")
      .evaluateAll((es) => es.map((e) => e.checked));
    const points = await page
      .locator(selector)
      .evaluateAll((es) =>
        es.map((e) =>
          Array.from(e.querySelectorAll(".param-plane__point")).map((p) => [
            p.style.left,
            p.style.top,
          ]),
        ),
      );
    stack.push({ controls: s.controls, checks: s.checks, radios, points });
  }
  return { ...(await read(page)), stack };
}
function checkStack(s, t) {
  if (
    s.format !== "PNG" ||
    s.canvas !== 1 ||
    s.maskCount ||
    s.dimensions.join() !== t.dimensions.join() ||
    s.layerState.map((l) => l.name).join() !== stacks[t.id].join() ||
    s.layerState.map((l) => l.eye).join() !==
      [
        "Hide group",
        t.prefix === 1 ? "Show layer" : "Hide layer",
        "Hide layer",
      ].join() ||
    !s.stack
      .slice(1)
      .every(
        (l) =>
          l.controls[0]?.text === "Blend\nNormal" &&
          +l.controls[1]?.inputs[0].value === 100,
      )
  )
    throw Error("BLOCKED_PREFIX");
}
const stackAdapter = {
  read: readStack,
  verify: checkStack,
  async add(page, t) {
    const name = stacks[t.id][0];
    await page
      .locator(".card__name:visible")
      .filter({ hasText: new RegExp("^" + name + "$", "i") })
      .first()
      .click();
    await page.locator('[aria-label="Expand group"]').first().click();
    await page.locator(".layers__name:visible").nth(2).waitFor();
    if (t.prefix === 1)
      await page.locator(".layers__item:visible").nth(1).hover();
    if (t.prefix === 1)
      await page.locator('[aria-label="Hide layer"]').first().click();
  },
  async configure(page, t, settle) {
    await readStack(page);
    const meta = await settle(page);
    const state = await readStack(page);
    checkStack(state, t);
    return { ...meta, state };
  },
};
export const adapter = {
  read,
  verify: check,
  async add(page, t) {
    await page
      .locator(".card__name:visible")
      .filter({ hasText: new RegExp("^" + t.effect + "$", "i") })
      .last()
      .click();
    await page.locator(selector).nth(2).waitFor();
    if (t.id === 60)
      for (const el of await page
        .locator(".aside_controls .param-group__summary:visible")
        .all())
        await el.click();
  },
  async configure(page, t, settle) {
    if (t.mode) {
      const s = await read(page),
        before = values(s);
      for (const [i, val] of t.values.entries()) {
        if (String(val) === String(before[i])) continue;
        const el = page.locator(selector).nth(i + 2),
          f = el.locator("input").first();
        if (typeof val === "boolean") await el.locator("label.switch").click();
        else if (typeof val === "string") await f.fill(val);
        else if (s.controls[i + 2].inputs[0].type === "range") {
          await f.press("Home");
          for (let k = 0; k < val; k++) await f.press("ArrowRight");
        } else
          for (const [n, num] of [val].flat().entries()) {
            const field = el.locator("input[type=number]").nth(n);
            await field.fill(String(num));
            await field.press("Enter");
            await field.press("Tab");
          }
      }
    }
    await page.mouse.move(1, 1);
    const meta = await settle(page);
    const state = await read(page);
    check(state, t);
    return { ...meta, state };
  },
};
const single = (q) =>
  Object.fromEntries(plates.map((p) => ["Enable" + p, q.includes(p)]));
const A = { Grain: 0, ...single("A") },
  K = {
    Ragged: 0,
    Frequency: 32,
    C: false,
    M: false,
    Y: false,
    KAngle: 0,
    Gain: 0,
  };
export const cases = {
  58: {
    kiteBase: {},
    kite: {},
    kiteDry: { Grain: 0 },
    portraitGrain: { ...A, Grain: 0.85 },
    landGrain: { ...A, Grain: 0.85 },
    fine: { ...A, Grain: 0.85, GrainScale: 0.1 },
    prefix: { prefix: 1 },
    full: { prefix: 2 },
    dry: { ...A, GrainSoftness: 0 },
    mid: { ...A, GrainSoftness: 0.25 },
    grayscale: { ...A, Grain: 1, GrainScale: 0.5 },
    hard: { ...A, Grain: 1, GrainSoftness: 0 },
    soft: { ...A, Grain: 1, GrainSoftness: 0.25 },
    max: { ...A, Grain: 1 },
    contrast: { ...A, Grain: 1, GrainContrast: 1.5 },
    pink: { ...A, InkA: 30 },
    base: {},
    add: {},
    edit: { Grain: 0.71 },
    A,
    B: { Grain: 0, ...single("B"), Shift: [0, 0] },
    C: { Grain: 0, ...single("C"), ShiftC: [0, 0] },
    D: { Grain: 0, ...single("D") },
    AB: { Grain: 0, ...single("AB"), Shift: [0, 0] },
    reg: { ...A, ShiftA: [0.001, -0.003] },
    red: { ...A, ARed: 0.5 },
    plain: { Grain: 0 },
    grain: { ...A, Grain: 0.85 },
    large: { ...A, Grain: 0.85, GrainScale: 1.09 },
    hold: {},
    holdPlain: { Grain: 0 },
    holdBase: {},
  },
  60: {
    kite: {},
    kiteK: K,
    K0: { ...K, Frequency: 80 },
    portraitBase: {},
    portraitK: K,
    landK: K,
    landBase: {},
    M80: { C: false, Y: false, K: false },
    Y80: { C: false, M: false, K: false },
    withoutK: { K: false },
    C80: { M: false, Y: false, K: false },
    K80: { M: false, Y: false, C: false },
    capped: { InkLimit: 200 },
    prefix: { prefix: 1 },
    full: { prefix: 2 },
    kBlue: { ...K, KInk: 4 },
    lineAngle: { ...K, Shape: 5, KAngle: 30 },
    cyan: { ...K, C: true, K: false, CAngle: 0 },
    black: { ...K, Black: 1 },
    limit: { ...K, Black: 0 },
    paper: { ...K, Paper: "#f8dfa1", InkMix: 0.5 },
    shift: { ...K, KOffset: [0.25, 0.5] },
    rough: { ...K, Ragged: 1 },
    low: { ...K, Frequency: 16 },
    add: {},
    edit: { Frequency: 121 },
    K,
    ...Object.fromEntries(
      [1, 2, 3, 4, 5, 6].map((Shape) => ["shape" + Shape, { ...K, Shape }]),
    ),
    angle: { ...K, KAngle: 45 },
    gain: { ...K, Gain: 0.2 },
    clean: { Ragged: 0 },
    hold: {},
    holdK: K,
  },
};
export function plan(id, tag) {
  const hold = tag.startsWith("hold"),
    base = /base/i.test(tag),
    over = cases[id][tag];
  if (!over) throw Error("BLOCKED_PLAN");
  const rect = /^(portrait|land)/.test(tag);
  const rw = tag.startsWith("portrait") ? 320 : 480,
    rh = 800 - rw;
  const kite = tag.startsWith("kite");
  const bytes = kite
    ? fs.readFileSync("samples/kite6.png")
    : rect
      ? Buffer.from(
          encode({
            width: rw,
            height: rh,
            data: Uint8Array.from({ length: 4 * rw * rh }, (_, i) =>
              i % 4 === 3 ? 255 : 128,
            ),
          }),
        )
      : hold
        ? fs.readFileSync("samples/atlas3.png")
        : printChart();
  const { width, height } = decode(bytes);
  const input = {
    width,
    height,
    file: hold ? "raster-atlas120.png" : "raster-print120.png",
    sha256: sha(bytes),
    crop: "full",
  };
  const size = {
    width,
    height,
    excludedXYXY: [
      0,
      kite ? height - 108 : rect ? height - 100 : hold ? 448 : 416,
      width,
      height,
    ],
  };
  const target = {
    id,
    effect: specs[id].name,
    mode: base ? null : "Still",
    dimensions: [width, height],
    values: base ? [] : fields[id].map((k, i) => over[k] ?? native[id][i]),
  };
  if (over.prefix) {
    target.prefix = over.prefix;
    target.effect = stacks[id][0];
    target.values = null;
  }
  const root = runPath("print120-" + id + "-" + tag);
  const key = digest([input, size, target]);
  const series = openSeries(root, {
    kind: "print120",
    input,
    size,
    bytes,
    source: over.prefix
      ? "Factory prefix, full crop"
      : "Solo 100% Normal, full crop",
    check: over.prefix ? checkStack : check,
    cases: [
      { id: tag, key, input, size, target, status: "PENDING", attempts: [] },
    ],
  });
  return { root, ...series };
}
export function existing(id) {
  return Object.keys(cases[id])
    .filter((tag) =>
      fs.existsSync(runPath("print120-" + id + "-" + tag) + "/manifest.json"),
    )
    .map((tag) => {
      const result = plan(id, tag),
        row = result.data.cases[0];
      if (row.status === "COMPLETE" && row.target.mode && !row.target.prefix) {
        check(result.data.profiles.at(-1).defaults, {
          ...row.target,
          values: native[id],
        });
      }
      return result;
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
      const { root, data, finish } = plan(+id, tag),
        r = data.cases[0];
      if (r.status !== "COMPLETE")
        await capture(root, data, [r], finish, saveSeries, {
          adapter: r.target.prefix ? stackAdapter : adapter,
          profile: true,
          viewport: { width: 1920, height: 1100 },
          requireCanvas: r.target.dimensions,
        });
      console.log(id, tag, r.status, r.profile.totalMs);
    }
  });
}
// Spot estimates inferred from dry ramps, independent of recipe SWATCHES.
export const stock = {
  0: "#000000",
  4: "#0078bf",
  13: "#ffe800",
  20: "#f15060",
  30: "#ff48b0",
};
export const shapes = [
  "Round",
  "Euclidean",
  "Elliptical",
  "Square",
  "Diamond",
  "Line",
  "Hatch",
];
export function printParams(t) {
  if (!t.mode || t.prefix) throw Error("Not a solo print target");
  const params = {};
  fields[t.id].forEach((k, i) => {
    let v = t.values[i];
    if (Array.isArray(v)) {
      for (let j = 0; j < 2; j++)
        params[k + "XY"[j]] = v[j] * (t.id === 60 ? t.dimensions[j] / 100 : 1);
    } else if (k === "Shape") params.Shape = shapes[v];
    else if (k.includes("Ink") && !["InkLimit", "InkMix"].includes(k)) {
      if (!stock[v]) throw Error("BLOCKED_INK");
      params[k] = stock[v];
    } else params[k] = k === "InkLimit" ? v / 100 : v;
  });
  return params;
}
