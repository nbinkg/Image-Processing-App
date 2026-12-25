import fs from "node:fs";
import { specs } from "../../app/src/spec.js";
import { attach, exclusive, home } from "./session.js";
import { openChart } from "./ui.js";
import { chart, sha, digest } from "./paper.js";
import { metadata } from "./metadata.js";
import { schema, settle, schemaDelta } from "./profiler.js";
import { write } from "./store.js";
const bytes = chart();
const labels =
  "global exposure|hue|apply mode|exposure|hue rotation|red|Red from Red|midpoint|red midpoint|shadow temperature|contrast strength|gradient shift|strength|threshold|red weight|strength|strength|strength|strength|threshold|amount|strength|strength|threshold|intensity|intensity|dither|bitmap width|resolution|density|color count|curvature|ringing|pixel size|angle|grid density|compression|fps|wave scale|glitch scale|red offset|repetitions|size|amount|scale|amount|grid X divisions|cube size|amplitude|scale|angle|strength|camera zoom|strength|angle|pattern size|intensity|columns|grain opacity|spread|frequency|contrast|scale|motion scale|threshold|strength|radius|radius|strength|angle|strength|blurriness|strength|size|threshold|zoom|amount".split(
    "|",
  );
// The first control was outside the local domain or had no equivalent.
// Preserve those receipts and probe another visible control independently.
const alternatives = {
  19: "background gain",
  20: "chroma",
  23: "knee",
  29: "contrast",
  32: "noise",
  33: "gap",
  36: "ac gain",
  39: "angle",
  41: "angle",
  44: "amount",
  45: "reflection",
  48: "frequency",
  49: "rotation",
  53: "phase",
  55: "seed",
  56: "depth",
  67: "decay",
  71: "ringing",
  73: "rotation",
};
export async function survey(ids, alternate = false) {
  const root = alternate
    ? ".private/cap118/paired/"
    : ".private/cap118/preview/";
  fs.mkdirSync(root, { recursive: true });
  await exclusive(home, async () => {
    const browser = await attach(),
      start = performance.now();
    let page, phase, requests;
    const setup = async () => {
      if (page) await page.close();
      page = await browser.contexts()[0].newPage();
      requests = [];
      phase = "open";
      await metadata(
        await page.context().newCDPSession(page),
        () => phase,
        requests,
      );
      await openChart(page, bytes, "raster-chart-512.png", null, settle);
      await page.locator(".card__name:visible").first().waitFor();
      await page.keyboard.press("Meta+0");
      await page.waitForFunction(
        () =>
          Math.abs(
            document
              .querySelector(".canvas-container canvas")
              .getBoundingClientRect().width - 512,
          ) < 0.5,
        null,
        { timeout: 2500 },
      );
      await settle(page);
      if (!fs.existsSync(root + "base.png"))
        await page
          .locator(".canvas-container canvas:visible")
          .screenshot({ scale: "css", path: root + "base.png" });
    };
    try {
      for (let { name, id, ref } of specs) {
        if (
          (alternate && !alternatives[id]) ||
          !ids.includes(id) ||
          [37, 64].includes(id)
        )
          continue;
        if (fs.existsSync(root + id + ".json")) {
          const old = JSON.parse(fs.readFileSync(root + id + ".json"));
          if (old.source !== sha(bytes)) throw Error("BLOCKED_INPUT");
          if (old.edit) {
            for (const k of ["add", "edit"])
              if (
                sha(fs.readFileSync(root + id + "-" + k + ".png")) !==
                old[k].hash
              )
                throw Error("BLOCKED_HASH");
            continue;
          }
        }
        const tic = performance.now();
        const rec = {
          id,
          ref,
          chrome: browser.version(),
          source: sha(bytes),
          role: "PREVIEW_ONLY",
        };
        try {
          if (!page) await setup();
          phase = "add-" + id;
          const card = page
            .locator(".card__name:visible")
            .filter({ hasText: new RegExp("^" + name + "$", "i") })
            .last();
          await card.scrollIntoViewIfNeeded({ timeout: 3000 });
          await card.click({ timeout: 3000 });
          await page
            .locator(".layers__item:visible")
            .first()
            .waitFor({ timeout: 2800 });
          await page.mouse.move(1, 1);
          const snap = async (key) => {
            const canvas = page.locator(".canvas-container canvas:visible");
            const state = await schema(page);
            if (
              state.layerState.length !== 1 ||
              state.layerState[0].name !== name.toLowerCase() ||
              state.maskCount ||
              state.layerState[0].eye !== "Hide layer"
            )
              throw Error("BLOCKED_SOLO");
            let hash,
              stable = false,
              buf;
            for (let j = 0; j < 8; j++) {
              buf = await canvas.screenshot({ scale: "css", timeout: 2500 });
              const h = sha(buf);
              if (h === hash) {
                stable = true;
                break;
              }
              hash = h;
            }
            const end = await schema(page);
            if (digest(state.controls) !== digest(end.controls))
              throw Error("BLOCKED_UNSTABLE");
            fs.writeFileSync(root + id + "-" + key + ".png", buf);
            return { state, stable, hash, box: await canvas.boundingBox() };
          };
          rec.add = await snap("add");
          phase = "edit-" + id;
          if (id === 2) {
            const curve = page.locator(".param-plane--curve-master").first();
            await curve.scrollIntoViewIfNeeded();
            const b = await curve.boundingBox();
            await page.mouse.move(b.x + b.width * 0.5, b.y + b.height * 0.5);
            await page.mouse.down();
            await page.mouse.move(b.x + b.width * 0.5, b.y + b.height * 0.25, {
              steps: 8,
            });
            await page.mouse.up();
            await page.mouse.move(1, 1);
            const points = await curve
              .locator(".param-plane__point")
              .evaluateAll((els) =>
                els.map((el) => [el.style.left, el.style.top]),
              );
            if (points.length !== 3) throw Error("BLOCKED_KNOT");
            rec.probe = { order: 3, label: "RGB curve", points };
            rec.edit = await snap("edit");
          } else if ([16, 17, 18, 21, 22, 26].includes(id)) {
            const f = rec.add.state.controls[2];
            const range = page
              .locator(".aside_controls .param-control:visible")
              .nth(2)
              .locator("input[type=range]")
              .first();
            await range.press("ArrowRight", { timeout: 1200 });
            await page.mouse.move(1, 1);
            const ed = await snap("edit"),
              next = ed.state.controls[2];
            if (next.text === f.text) throw Error("BLOCKED_STOCK");
            rec.probe = {
              order: 2,
              label: f.label,
              from: f.text.split("\n").at(-1),
              to: next.text.split("\n").at(-1),
            };
            rec.edit = ed;
          } else {
            const fields = rec.add.state.controls.filter(
              (c) =>
                c.order > 1 &&
                !/upgrade|speed|time/i.test(c.label) &&
                c.inputs.some(
                  (x) =>
                    x.type === "number" &&
                    !x.disabled &&
                    x.max !== "" &&
                    x.min !== "" &&
                    +x.max > +x.min,
                ),
            );
            const c = alternate
              ? fields.find((c) => c.label.toLowerCase() === alternatives[id])
              : fields.find(
                  (c) => c.label.toLowerCase() === labels[id].toLowerCase(),
                ) ||
                fields.find((c) =>
                  c.label.toLowerCase().includes(labels[id].toLowerCase()),
                ) ||
                fields[0];
            if (!c) throw Error("BLOCKED_WIDGET");
            const box = page
              .locator(".aside_controls .param-control:visible")
              .nth(c.order)
              .locator("input[type=number]:visible")
              .first();
            const f = c.inputs.find((x) => x.type === "number"),
              v = +f.value,
              step = +f.step || 0.01;
            const n = Math.min(
              +f.max,
              Math.max(
                +f.min,
                +(
                  v +
                  (v > (+f.max + +f.min) / 2 ? -1 : 1) *
                    step *
                    Math.max(1, Math.round(((+f.max - f.min) / step) * 0.14))
                ).toFixed(5),
              ),
            );
            rec.probe = { order: c.order, label: c.label, from: v, to: n };
            await box.fill(String(n), { timeout: 1600 });
            await box.press("Enter");
            await box.press("Tab");
            await page.mouse.move(1, 1);
            const edited = await snap("edit");
            const read = edited.state.controls[c.order];
            if (
              !read ||
              read.label !== c.label ||
              +read.inputs.find((x) => x.type === "number")?.value !== n
            )
              throw Error("BLOCKED_READBACK");
            rec.edit = edited;
          }
          rec.delta = schemaDelta(
            rec.add.state.controls,
            rec.edit.state.controls,
          );
        } catch (e) {
          rec.block = e.message.startsWith("BLOCKED") ? e.message : e.name;
        }
        rec.ms = Math.round(performance.now() - tic);
        rec.resources = requests?.filter(
          (r) => r.phase === "add-" + id || r.phase === "edit-" + id,
        );
        if (!fs.existsSync(root + "open.json") && requests?.length)
          write(
            root + "open.json",
            requests.filter((r) => r.phase === "open"),
          );
        write(root + id + ".json", rec);
        console.log(id, rec.block || rec.probe.label, rec.ms);
        try {
          await page
            .locator(".layers__item:visible .layers__name")
            .first()
            .click({ timeout: 900 });
          await page.keyboard.press("Delete");
          await page
            .locator(".layers__item:visible")
            .first()
            .waitFor({ state: "hidden", timeout: 900 });
        } catch {
          await page?.close();
          page = null;
        }
      }
    } finally {
      await page?.close();
      await browser.close();
      console.log("total", performance.now() - start);
    }
  });
}
