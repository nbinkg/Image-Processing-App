// Solo diagnostics only. Native range controls expose the right endpoint negated.
import fs from "node:fs";
import { pathToFileURL } from "node:url";
import { encode, decode } from "fast-png";
import { adapter, printChart } from "./print120.js";
import { openSeries, saveSeries, halfChart } from "./series.js";
import { capture } from "./capture.js";
import { digest, sha } from "./paper.js";
import { prepare, home, exclusive, runPath } from "./session.js";
const groups = {
  blur: [
    72,
    "Gaussian Blur",
    {
      add: [14, 0, 1, "Blend mode\nNormal"],
      small: [4.31, 0, 1, "Blend mode\nNormal"],
      prefix: [2.97, 0, 1, "Blend mode\nNormal"],
    },
  ],
  half: [72, "Gaussian Blur", { prefix: [2.97, 0, 1, "Blend mode\nNormal"] }],
  levels: [
    7,
    "Levels",
    {
      input: [[1, 0], 1, [0, -1], true],
      mid: [[0, -1], 4, [0, -1], true],
      output: [[0, -1], 4, [1, 0], false],
    },
  ],
  aspect: [
    72,
    "Gaussian Blur",
    { wide: [4.31, -1.16, 1, "Blend mode\nNormal"] },
  ],
  reverse: [7, "Levels", { gamma: [[1, 0], 1.04, [0.14, -1], false] }],
  photo: [
    7,
    "Levels",
    {
      reverse: [[1, 0], 1, [0, -1], true],
      gamma: [[0, -1], 1.34, [0, -1], true],
    },
  ],
};
export function diagnosticChart() {
  const { width, height, data } = decode(printChart());
  // A single pixel and border + centre lines, on opaque black.
  for (let y = 64; y < 192; y++)
    for (let x = 0; x < 128; x++) {
      const v =
        x === 0 || x === 76 || y === 96 || (x === 38 && y === 150) ? 255 : 0;
      data.fill(v, (y * 512 + x) * 4, (y * 512 + x) * 4 + 3);
    }
  return Buffer.from(encode({ width, height, data }));
}
const controls = (s) =>
  s.controls.slice(2).map((c) => {
    const [f, g] = c.inputs;
    if (!f) return c.text;
    if (f.type === "checkbox") return s.checks[0];
    return g?.type === "number" ? [+f.value, +g.value] : +f.value;
  });
const labels = {
  7: ["input levels", "midpoint", "output levels", "affect luma only"],
  72: ["strength", "aspect", "opacity", "Blend mode"],
};
export function existing126(id) {
  return Object.keys(groups)
    .filter(
      (k) =>
        groups[k][0] === id &&
        fs.existsSync(runPath("batch126-" + k) + "/manifest.json"),
    )
    .map(series126);
}
// Explicit comparison hypothesis for Blur, not a factory conversion.
export function params126({ id, values: v }) {
  if (id === 72)
    return {
      Radius: v[0],
      Aspect: v[1],
      BlurOpacity: v[2],
      InternalBlend: "Normal",
    };
  if (id !== 7) throw Error("BLOCKED_MAPPING");
  const ends = (a) => a.map((x) => Math.round(Math.abs(x) * 255));
  const [Black, White] = ends(v[0]),
    [OutputBlack, OutputWhite] = ends(v[2]);
  return {
    Black,
    White,
    Gamma: v[1],
    OutputBlack,
    OutputWhite,
    LumaOnly: v[3],
  };
}
function verify(s, t) {
  if (
    s.controls
      .slice(2)
      .map((c) => c.label)
      .join("|") !== labels[t.id].join("|") ||
    s.format !== "PNG" ||
    s.canvas !== 1 ||
    s.maskCount ||
    s.layerState.length !== 1 ||
    s.layerState[0].name !== t.effect.toLowerCase() ||
    s.layerState[0].eye !== "Hide layer" ||
    s.controls[0].text !== "Blend\nNormal" ||
    +s.controls[1].inputs[0].value !== 100 ||
    s.dimensions.join() !== t.dimensions.join() ||
    digest(controls(s)) !== digest(t.values)
  )
    throw Error("BLOCKED_READBACK " + JSON.stringify(controls(s)));
}
async function configure(p, t, settle) {
  const before = controls(await adapter.read(p));
  for (const [i, value] of t.values.entries()) {
    if (digest(value) === digest(before[i])) continue;
    const el = p.locator(".aside_controls .param-control:visible").nth(i + 2);
    if (typeof value === "boolean") await el.locator("label.switch").click();
    else
      for (const [n, v] of [value].flat().entries()) {
        const f = el.locator("input[type=number]").nth(n);
        await f.fill(String(v));
        await f.press("Enter");
        await f.press("Tab");
      }
  }
  await p.mouse.move(1, 1);
  const meta = await settle(p),
    state = await adapter.read(p);
  verify(state, t);
  return { ...meta, state };
}
export function series126(group) {
  const [id, effect, tests] = groups[group],
    half = group === "half",
    photo = group === "photo",
    width = photo ? 480 : half ? 256 : 512,
    height = photo ? 640 : width,
    bytes = photo
      ? fs.readFileSync(home + "/paper121-photo/raster-holdout.png")
      : id === 72
        ? half
          ? halfChart(diagnosticChart())
          : diagnosticChart()
        : printChart(),
    input = {
      file: photo
        ? "raster-holdout.png"
        : half
          ? "raster-chart-256.png"
          : "raster-print120.png",
      width,
      height,
      sha256: sha(bytes),
      crop: "full",
    },
    size = {
      width,
      height,
      excludedXYXY: [0, photo ? 500 : half ? 176 : 416, width, height],
    },
    cases = Object.entries(tests).map(([name, values]) => {
      const target = {
        mode: "Still",
        id,
        effect,
        dimensions: [width, height],
        values,
      };
      return {
        id: name,
        input,
        size,
        target,
        key: digest([input, target, size]),
        status: "PENDING",
        attempts: [],
      };
    }),
    root = runPath("batch126-" + group);
  return {
    root,
    ...openSeries(root, {
      kind: "batch126",
      input,
      bytes,
      cases,
      check: verify,
      source: "Solo CAP126",
    }),
  };
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  prepare();
  await exclusive(home, async () => {
    for (const k of process.argv.slice(2)) {
      const { root, data, finish } = series126(k),
        todo = data.cases.filter((r) => r.status !== "COMPLETE");
      if (!todo.length) continue;
      let first;
      const grouped = {
        ...adapter,
        verify,
        async configure(p, t, settle) {
          const a = await configure(p, t, settle);
          if (!first && todo.length >= 2) {
            first = a;
            const b = await configure(p, todo[1].target, settle);
            const again = await configure(p, t, settle);
            if (
              digest(a.state) !== digest(again.state) ||
              a.preview !== again.preview ||
              b.state.frame !== a.state.frame
            )
              throw Error("BLOCKED_ABA");
            data.aba = {
              group: todo.map((r) => r.key),
              state: [a, b, again].map((x) => digest(x.state)),
              preview: [a.preview, b.preview, again.preview],
            };
          }
          return a;
        },
      };
      await capture(root, data, todo, finish, saveSeries, {
        adapter: grouped,
        profile: true,
        viewport: { width: 1920, height: 1100 },
        requireCanvas: [data.input.width, data.input.height],
      });
    }
  });
}
