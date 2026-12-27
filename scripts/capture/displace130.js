// CAP130. Only --capture requests new exports. All evidence stays private.
import fs from "node:fs";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
import { encode } from "fast-png";
import { capture } from "./capture.js";
import { adapter } from "./print120.js";
import { sha, digest, png } from "./paper.js";
import { openSeries, saveSeries } from "./series.js";
import { exclusive, home, runPath } from "./session.js";
import { mixSlots } from "../../app/src/mixStock.js";
export function grid(width, height) {
  const data = new Uint8Array(width * height * 4);
  for (let y = 0, z = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      data[z++] = 8 + 8 * ((x + 7) % 31);
      data[z++] = 4 + 6 * ((y + 17) % 42);
      data[z++] =
        x % 37 === 11 || y % 23 === 5 || (y + 2 * x) % 103 === 7
          ? 255
          : ((x >> 3) ^ (y >> 4)) & 1
            ? 42
            : 4;
      data[z++] = 255;
    }
  return Buffer.from(encode({ width, height, data }));
}
const survey = JSON.parse(
  fs.readFileSync(runPath("mix129-towel") + "/manifest.json"),
);
const ref = survey.cases.find((c) => c.id === "warp").readback,
  panel = ref.panels[1];
const checkOrder = ref.layerState.map((r, i) =>
  i === 5 ? { ...r, eye: "Show layer" } : r,
);
const hash = mixSlots.s35143f7801d4.sha;
assert.equal(ref.asset, "stock:sha256:" + hash);
assert.equal(sha(fs.readFileSync("app/src/mix/" + hash + ".jpg")), hash);
function verify(s, t) {
  assert.deepEqual(s.dimensions, [t.w, t.h]);
  assert.equal(s.format, "PNG");
  assert.equal(s.canvas, 1);
  assert.deepEqual(
    s.layerState,
    t.base
      ? checkOrder.map((l, i) => (i === 4 ? { ...l, eye: "Show layer" } : l))
      : checkOrder,
  );
  assert.equal(s.maskCount, 0);
  assert.equal(s.asset, hash);
  assert.equal(s.file, panel.file);
  assert.deepEqual(s.points, panel.points);
  assert.deepEqual(s.radio, ["0", "0"]);
  assert.deepEqual(s.checks, [!!t.debug]);
  const expected = structuredClone(panel.controls);
  for (const a of expected[8].inputs) a.value = Number(t.amount);
  const norm = (arr) =>
    arr.map((c) => ({
      ...c,
      inputs: c.inputs.map((a) => ({
        ...a,
        value:
          a.type === "number" || a.type === "range" ? Number(a.value) : a.value,
      })),
    }));
  assert.deepEqual(norm(s.controls), norm(expected));
}
export function plan130(id) {
  const [w, h, amounts, cut] = {
    portrait: [400, 640, [0], 500],
    base: [480, 320, [0.36], 216],
    map: [480, 320, [0.36], 216],
    grid: [480, 320, [0, 0.36, 1.08], 216],
    small: [240, 160, [0.36], 84],
    photo: [480, 640, [0.36], 500],
  }[id];
  const bytes =
    id === "photo"
      ? fs.readFileSync(home + "/paper121-photo/raster-holdout.png")
      : grid(w, h);
  png(bytes, w, h);
  const input = {
    file: "raster-holdout.png",
    width: w,
    height: h,
    crop: "full",
    sha256: sha(bytes),
  };
  const size = { width: w, height: h, excludedXYXY: [0, cut, w, h] };
  const cases = amounts.map((amount) => {
    const target = {
      mode: "still",
      slot: "9-ui4",
      w,
      h,
      amount,
      hash,
      fit: "Fill",
      direction: "XY",
      zoom: 1,
      blur: 0,
      points: panel.points,
    };
    if (id === "base") target.base = true;
    if (id === "map") target.debug = true;
    return {
      id: "a" + Math.round(amount * 100),
      input,
      size,
      target,
      key: digest([target, input, size]),
      status: "PENDING",
      attempts: [],
    };
  });
  const root = runPath("disp130-" + id);
  return {
    root,
    ...openSeries(root, {
      kind: "disp130",
      input,
      bytes,
      cases,
      source: "9-ui4 solo",
      check: verify,
    }),
  };
}
async function run(id) {
  const { root, data, finish } = plan130(id);
  const todo = data.cases.filter((c) => c.status !== "COMPLETE");
  if (!todo.length) return;
  let response, asset;
  async function read(p) {
    const s = await adapter.read(p);
    const other = await p.locator(".aside_controls").evaluate((el) => ({
      points: [...el.querySelectorAll(".param-plane__point")].map((e) => [
        e.style.left,
        e.style.top,
      ]),
      radio: [...el.querySelectorAll("input[type=radio]:checked")].map(
        (e) => e.value,
      ),
      file: el.querySelector("img")?.currentSrc.split("?")[0],
    }));
    return { ...s, ...other, asset };
  }
  await capture(root, data, todo, finish, saveSeries, {
    viewport: { width: 1680, height: 1080 },
    profile: true,
    preparePage(p) {
      p.on("response", (r) => {
        if (r.ok() && r.url() === panel.file) response = r;
      });
    },
    adapter: {
      read,
      verify,
      async add(p) {
        await p
          .locator(".card__name:visible")
          .filter({ hasText: /^paper towel print$/i })
          .first()
          .click();
        await p.locator('[aria-label="Expand group"]').first().click();
        const pause = p.getByRole("button", { name: "Pause", exact: true });
        if (await pause.count()) await pause.click();
        const rows = p.locator(".layers__item:visible");
        for (const i of [1, 2, 3, 5]) {
          await rows.nth(i).hover();
          await rows.nth(i).locator(".layers__icon_eye").click();
        }
        await rows.nth(4).locator(".layers__name").click();
        await p
          .locator(".aside_controls img")
          .first()
          .evaluate((im) => im.decode());
        asset = sha(await response.body());
      },
      async configure(p, t, settle) {
        if (t.base) {
          const el = p.locator(".layers__item:visible").nth(4);
          await el.hover();
          await el.locator(".layers__icon_eye").click();
        }
        if (t.debug)
          await p
            .locator(".aside_controls label.switch")
            .first()
            .click({ timeout: 2000 });
        const f = p.locator(".aside_controls input[type=number]").nth(3);
        if (+(await f.inputValue()) !== t.amount) {
          await f.fill(String(t.amount));
          await f.press("Enter");
          await f.press("Tab");
        }
        await p.mouse.move(1, 1);
        const time = await settle(p),
          state = await read(p);
        try {
          verify(state, t);
        } catch (e) {
          console.log(e.message.slice(0, 600));
          throw e;
        }
        return { ...time, state };
      },
    },
  });
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href &&
  process.argv[2] === "--capture"
)
  await exclusive(home, async () => {
    for (const id of process.argv.slice(3)) await run(id);
  });
