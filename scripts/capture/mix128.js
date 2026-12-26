// Isolate a single visible Layer Mix in the normal editor. Never set a
// disabled upload field. Receipts and observed texture bytes stay local.
import fs from "node:fs";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
import { encode } from "fast-png";
import { capture } from "./capture.js";
import { openSeries, saveSeries } from "./series.js";
import { adapter } from "./print120.js";
import { sha, digest } from "./paper.js";
import { prepare, home, exclusive, runPath } from "./session.js";
const side = ".aside_controls";
const paths = {
  dot: "s6f967e8e472f",
  receipt: "s809230a0457d",
  bvel: "se429cbfc28c0",
  pair: "sea0e8c1c3f46",
  contour: "s772d96f3fae6",
  overlay: "s35143f7801d4",
  multiply: "sea0e8c1c3f46",
};
export function chart128(width = 480, height = 320, alpha = false) {
  const data = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const v = Math.round((255 * x) / (width - 1));
      data.set(
        x === 7 || y === 19
          ? [255, 20, 144, 255]
          : [
              v,
              y < 105 ? v : (255 * y) / height,
              y < 105 ? v : (x ^ y) & 255,
              alpha && x % 17 === 1 ? 0 : alpha && x % 9 === 3 ? 128 : 255,
            ],
        4 * (y * width + x),
      );
    }
  return Buffer.from(encode({ width, height, data }));
}
async function read(p) {
  const s = await adapter.read(p);
  const extras = await p.locator(side).evaluate((el) => ({
    url: el.querySelector("img")?.currentSrc.split("?")[0],
    fit: +el.querySelector("input[type=radio]:checked")?.value,
    numbers: [...el.querySelectorAll("input[type=number]")]
      .slice(0, 7)
      .map((e) => +e.value),
    points: [...el.querySelectorAll(".param-plane__point")].map((e) => [
      e.style.left,
      e.style.top,
    ]),
    checks: [...el.querySelectorAll("input[type=checkbox]")].map(
      (e) => e.checked,
    ),
    key: el.querySelector("input[type=color]")?.value,
    details: [...el.querySelectorAll("details")].map((e) =>
      e.textContent.replace(/\s+/g, " ").trim(),
    ),
  }));
  return { ...s, extras };
}
function verify(s, t) {
  assert.equal(s.format, "PNG");
  assert.deepEqual(s.dimensions, t.dimensions);
  assert.equal(s.canvas, 1);
  assert.equal(s.maskCount, 0);
  assert.deepEqual(s.layerState, t.order);
  assert.equal(s.controls[0].text, "Blend\nNormal");
  assert.equal(s.controls[4].text, "Blend mode\n" + t.blend);
  assert.deepEqual(s.extras.points, t.points);
  assert.deepEqual(s.extras.numbers, t.numbers);
  assert.equal(s.extras.fit, t.fit);
  assert.equal(s.extras.url, t.url);
  assert.deepEqual(s.extras.checks, [false, false]);
  assert.ok(s.extras.details.some((d) => d.includes("MatteNone")));
}
export function plan128(group) {
  const photo = group.endsWith("Photo"),
    gate = group.endsWith("Gate"),
    kind = group.replace(/(Gate|Photo)$/, ""),
    raw = kind === "sample",
    slot = paths[raw ? "overlay" : kind];
  const meta = JSON.parse(fs.readFileSync(".private/cap128/survey.json"))[slot];
  const bytes = gate
    ? Buffer.from(
        encode({
          width: 480,
          height: 320,
          data: Uint8Array.from({ length: 480 * 320 * 4 }, (_, i) => {
            const x = (i >> 2) % 480,
              y = Math.floor(i / 1920),
              k = i % 4;
            return k === 3
              ? 255
              : k === y % 3
                ? x % 256
                : Math.min(255, Math.floor(y / 3) * 4 + 4);
          }),
        }),
      )
    : photo
      ? fs.readFileSync(home + "/paper121-photo/raster-holdout.png")
      : chart128();
  const width = 480,
    height = photo ? 640 : 320;
  const input = {
    file: "raster-holdout.png",
    width,
    height,
    sha256: sha(bytes),
    crop: "full",
  };
  const size = {
    width,
    height,
    excludedXYXY: [0, photo ? 500 : 216, width, height],
  };
  const order = meta.order.map((l, i) =>
    i
      ? {
          ...l,
          eye:
            i === meta.ui || (kind === "pair" && i === 3)
              ? "Hide layer"
              : "Show layer",
        }
      : l,
  );
  const cases = (
    gate
      ? [["solo", 1]]
      : raw
        ? [
            ["tile", 1, 2],
            ["fraction", 1.31, 2],
            ["stretch", 1, 1],
            ["fill", 1, 0],
          ]
        : photo || !["overlay", "multiply"].includes(kind)
          ? [["solo", meta.numbers[2]]]
          : [
              ["solo", 1],
              ["zoom", 1.31],
            ]
  ).map(([id, zoom, fit]) => {
    const numbers = [...meta.numbers];
    numbers[2] = zoom;
    if (raw) numbers[1] = 1;
    const target = {
      slot,
      preset: meta.ref.slice(7),
      mode: "Still",
      effect: "Layer Mix",
      ui: meta.ui,
      order,
      dimensions: [width, height],
      url: meta.url,
      sha: meta.sha,
      fit: fit ?? +meta.fit,
      blend: raw ? "Normal" : meta.blend,
      numbers,
      points: meta.points,
    };
    return {
      id,
      input,
      size,
      target,
      key: digest([input, size, target]),
      status: "PENDING",
      attempts: [],
    };
  });
  const root = runPath("mix128-" + group);
  return {
    root,
    ...openSeries(root, {
      kind: "mix128",
      input,
      bytes,
      cases,
      check: verify,
      source: "Isolated factory Layer Mix",
    }),
  };
}
async function run(group) {
  const { root, data, finish } = plan128(group),
    todo = data.cases.filter((r) => r.status !== "COMPLETE");
  if (!todo.length) return;
  let first = true,
    response;
  const op = {
    read,
    verify,
    async add(p, t) {
      await p
        .locator(".card__name:visible")
        .filter({ hasText: new RegExp("^" + t.preset + "$", "i") })
        .first()
        .click();
      await p.locator('[aria-label="Expand group"]').first().click();
      const pause = p.getByRole("button", { name: "Pause", exact: true });
      if (await pause.count()) await pause.click();
      const ls = p.locator(".layers__item:visible");
      const before = await adapter.read(p);
      for (let i = 1; i < t.order.length; i++)
        if (t.order[i].eye !== before.layerState[i].eye) {
          await ls.nth(i).hover();
          await ls.nth(i).locator(".layers__icon_eye").click();
        }
      if (group === "pair") {
        await ls.nth(3).locator(".layers__name").click();
        const s = await read(p);
        const prefix = plan128("overlay").data.cases[0];
        verify(s, { ...prefix.target, order: t.order });
        data.prefix = s;
      }
      await ls.nth(t.ui).locator(".layers__name").click();
      await p
        .locator(side + " summary")
        .first()
        .click();
      await p.mouse.move(1, 1);
      await p
        .locator(side + " img")
        .first()
        .evaluate((im) => im.decode());
      assert.equal(sha(await response.body()), t.sha);
    },
    async configure(p, t, settle) {
      const apply = async (target) => {
        if (group === "sample") {
          const menu = p.locator(side + " .param-control:visible").nth(4);
          if ((await menu.innerText()).includes("Overlay")) {
            await menu.locator(".dropdown__trigger-text").click();
            await p
              .locator(".dropdown__item:visible")
              .getByText("Normal", { exact: true })
              .click();
          }
          const mix = p.locator(side + " input[type=number]").nth(1);
          if (+(await mix.inputValue()) !== 1) {
            await mix.fill("1");
            await mix.press("Enter");
            await mix.press("Tab");
          }
          const radio = p.locator(side + " input[type=radio]").nth(target.fit);
          if (!(await radio.isChecked())) await radio.locator("..").click();
        }
        const f = p.locator(side + " input[type=number]").nth(2);
        if (+(await f.inputValue()) !== target.numbers[2]) {
          await f.fill(String(target.numbers[2]));
          await f.press("Enter");
          await f.press("Tab");
        }
        await p.mouse.move(1, 1);
        const meta = await settle(p),
          state = await read(p);
        verify(state, target);
        return { ...meta, state };
      };
      const a = await apply(t);
      if (first && todo.length > 1) {
        first = false;
        const b = await apply(todo[1].target),
          again = await apply(t);
        data.aba = {
          state: [a, b, again].map((x) => digest(x.state)),
          preview: [a.preview, b.preview, again.preview],
        };
        assert.equal(data.aba.state[0], data.aba.state[2]);
        assert.equal(a.preview, again.preview);
        assert.notEqual(a.preview, b.preview);
      }
      return a;
    },
  };
  await capture(root, data, todo, finish, saveSeries, {
    viewport: { width: 1680, height: 1080 },
    profile: true,
    adapter: op,
    preparePage(p) {
      p.on("response", (r) => {
        if (r.url() === todo[0].target.url && r.ok()) response = r;
      });
    },
  });
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  prepare();
  await exclusive(home, async () => {
    for (const group of process.argv.slice(2)) await run(group);
  });
}
