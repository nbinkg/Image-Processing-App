// Grouped capture, using the CAP120 chart and one isolated, paused factory plate.
import fs from "node:fs";
import { pathToFileURL } from "node:url";
import { prepare, exclusive, home, runPath } from "./session.js";
import { adapter, printChart, values } from "./print120.js";
import { capture } from "./capture.js";
import { openSeries, saveSeries, halfChart } from "./series.js";
import { sha, digest } from "./paper.js";
import panels from "../../qa/v101/panels125.json" with { type: "json" };
const verify = (s, t) => {
  const o = panels[t.preset];
  if (
    s.format !== "PNG" ||
    s.maskCount !== 0 ||
    s.dimensions.join() !== t.dimensions.join() ||
    digest(s.layerState) !== digest(t.order) ||
    s.controls[0].text !== "Blend\nNormal" ||
    +s.controls[1].inputs[0].value !== 100 ||
    digest(values(s)) !== digest(t.values) ||
    digest(s.controls.map((c) => c.text)) !== digest(o.controls)
  )
    throw Error("BLOCKED_PORTRA");
};
async function toggle(p, i) {
  const l = p.locator(".layers__item:visible").nth(i);
  await l.hover();
  await l.locator(".layers__icon_eye").click({ timeout: 4000 });
  await p.mouse.move(1, 1);
}
async function set(p, t) {
  const s = await adapter.read(p);
  const n = t.order.findIndex((l) => l.name === "film grain (archived)");
  if (t.order[n].eye !== s.layerState[n].eye) await toggle(p, n);
  if (values(s)[1] !== t.values[1]) {
    const field = p
      .locator(".aside_controls .param-control:visible")
      .nth(3)
      .locator("input[type=number]");
    await field.fill(String(t.values[1]));
    await field.press("Enter");
    await field.press("Tab");
  }
  await p.mouse.move(1, 1);
}
const operator = {
  verify,
  read: adapter.read,
  async add(p, t) {
    await p
      .locator(".card__name:visible")
      .filter({ hasText: new RegExp("^" + t.preset + "$", "i") })
      .first()
      .click({ timeout: 7000 });
    await p.locator('[aria-label="Expand group"]').first().click();
    const pause = p.getByRole("button", { name: "Pause", exact: true });
    if (await pause.count()) await pause.click();
    await p
      .locator(".layers__item:visible .layers__name")
      .filter({ hasText: /film grain/i })
      .click();
    const orig = panels[t.preset];
    verify(await adapter.read(p), {
      ...t,
      values: orig.values,
      order: orig.order,
    });
    if (orig.values[5] !== t.values[5]) {
      const interval = p
        .locator(".aside_controls .param-control:visible")
        .last()
        .locator("input[type=number]");
      await interval.fill(String(t.values[5]));
      await interval.press("Enter");
      await interval.press("Tab");
    }
    for (
      let i = 1;
      i < orig.order.length && orig.order[i].name !== "film grain (archived)";
      i++
    )
      await toggle(p, i);
  },
  async configure(p, t, settle) {
    await set(p, t);
    const meta = await settle(p),
      state = await adapter.read(p);
    verify(state, t);
    return { ...meta, state };
  },
};
export function series125(kind) {
  if (!["chart", "half", "photo"].includes(kind)) throw Error("Invalid group");
  const photo = kind === "photo",
    half = kind === "half",
    preset = photo ? "thermal scan" : "teal and peach",
    p = panels[preset];
  const bytes = photo
    ? fs.readFileSync(home + "/paper121-photo/raster-holdout.png")
    : half
      ? halfChart(printChart())
      : printChart();
  const width = photo ? 480 : half ? 256 : 512,
    height = photo ? 640 : width;
  const root = runPath("portra125-" + kind),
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
    };
  const cases = (kind === "chart" ? ["zero", "max"] : ["on", "off"]).map(
    (id) => {
      const v = [...p.values],
        order = structuredClone(p.order);
      if (photo) v[5] = 0;
      if (kind === "chart") v[1] = id === "zero" ? 0 : 1;
      for (let i = 1; i < order.length; i++) {
        if (order[i].name === "film grain (archived)") {
          if (id === "off") order[i].eye = "Show layer";
          break;
        }
        order[i].eye = "Show layer";
      }
      const target = {
        mode: "Still",
        id: 20,
        effect: "Film Grain (Archived)",
        preset,
        dimensions: [width, height],
        values: v,
        order,
      };
      return {
        id,
        input,
        size,
        target,
        key: digest([input, target, size]),
        status: "PENDING",
        attempts: [],
      };
    },
  );
  return {
    root,
    ...openSeries(root, {
      kind: "portra125",
      input,
      bytes,
      cases,
      check: verify,
      source: "Portra 800 pre-Paper or solo first layer, frozen UI frame",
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
      const { root, data, finish } = series125(k),
        todo = data.cases.filter((r) => r.status !== "COMPLETE");
      if (!todo.length) continue;
      let first;
      const grouped = {
        ...operator,
        async configure(p, t, settle) {
          const a = await operator.configure(p, t, settle);
          if (!first && todo.length === 2) {
            first = a;
            const b = await operator.configure(p, todo[1].target, settle);
            const again = await operator.configure(p, t, settle);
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
