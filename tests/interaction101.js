import { chromium } from "playwright";
import { createServer } from "vite";
import { createCanvas } from "@napi-rs/canvas";
import { decode } from "fast-png";
import fs from "node:fs";
import assert from "node:assert/strict";
import { hash } from "../scripts/case.js";
import { binding, atomic } from "../scripts/evidence101.js";
const bench = process.argv.includes("--bench");
const old = new URL("../.private/v101/old/Raster.html", import.meta.url).href;
const current = new URL("../Raster.html", import.meta.url).href;
const server =
  !bench &&
  (await createServer({
    root: "app",
    server: { host: "127.0.0.1", port: 5370, watch: null, hmr: false },
  }));
if (server) await server.listen();
const b = await chromium.launch({ channel: process.env.CHANNEL || "chrome" });
let records = { binding: binding(), browser: b.version(), cases: [] };
try {
  for (const [mode, url] of [
    ["old", old],
    ["offline", current],
    ...(!bench ? [["dev", server.resolvedUrls.local[0]]] : []),
  ]) {
    const p = await b.newPage({
      viewport: { width: 1440, height: 900 },
      acceptDownloads: true,
    });
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("dialog", (d) => d.accept());
    p.setDefaultTimeout(8000);
    if (mode !== "dev") await p.context().setOffline(true);
    const ready = () =>
      p.waitForFunction(
        () =>
          document.querySelector("#activity").hidden &&
          document.querySelector("#frame").dataset.resolution === "full",
        null,
        { timeout: 90000 },
      );
    const click = (s) => p.locator(s).first().click();
    const upload = async (s, file) => {
      let a = p.waitForEvent("filechooser");
      await click(s);
      await (await a).setFiles(file);
    };
    const save = async (s) => {
      let event = p.waitForEvent("download", { timeout: 90000 });
      await click(s);
      return fs.readFileSync(await (await event).path());
    };
    const project = async () => JSON.parse(await save("#save"));
    const record = (item) => {
      console.log(mode, JSON.stringify(item));
      records.cases.push({ mode, ...item });
    };
    const card = async (key) => {
      await click("[data-tool=explore]");
      await click(key.startsWith("e") ? "#effects" : "#presets");
      await click("[data-key=" + key + "]");
    };
    const trash = "#inspector [data-op=remove]",
      row = (k, op = "select") =>
        '[data-path="' + k + '"] [data-op=' + op + "]",
      opacity = "input[type=number][data-field=opacity]";
    const count = () => p.locator(".layer[data-path]").count();
    if (bench)
      await p.addInitScript(() => {
        const Original = Worker;
        window.events10 = [];
        window.Worker = class extends Original {
          postMessage(message, ...rest) {
            if (message?.graph || message?.full)
              window.events10.push({
                at: performance.now(),
                event: message.full
                  ? "encode"
                  : message.options
                    ? "export"
                    : message.draft
                      ? "draft"
                      : "full",
                token: message.token,
              });
            return super.postMessage(message, ...rest);
          }
          terminate() {
            window.events10.push({ at: performance.now(), event: "terminate" });
            return super.terminate();
          }
        };
      });
    await p.goto(url);
    await ready();
    await click("#clear");
    if (!bench) {
      await upload("#replace", "samples/prism8.png");
      await p.waitForFunction(
        () => document.querySelector("#filename").textContent === "prism8.png",
      );
      await ready();
      for (const key of ["e0", "p65"]) {
        for (const field of ["opacity", "rename"]) {
          await card(key);
          await ready();
          if (field === "opacity") await p.fill(opacity, "0.77");
          else await p.fill("#rename", "Đổi tên thử");
          await click(trash);
          await ready();
          let left = await count();
          record({ key, field, left });
          if (mode === "old") {
            if (left) await click("#clear");
            continue;
          }
          assert.equal(left, 0);
          await click("#undo");
          await ready();
          const r = (await project()).layers.at(-1);
          assert.equal(
            r[field === "opacity" ? "opacity" : "name"],
            field === "opacity" ? 0.77 : "Đổi tên thử",
          );
          await click("#redo");
          await ready();
          assert.equal(await count(), 0);
        }
      }
      if (mode === "old") {
        await p.close();
        continue;
      }
      await card("p65");
      await click(row("0.2"));
      const group = await project();
      await click("#inspector [data-op=duplicate]");
      const duplicated = await project();
      assert.equal(
        duplicated.layers[0].layers.length,
        group.layers[0].layers.length + 1,
      );
      const target = await p.locator(".layer.chosen").getAttribute("data-uid");
      await click(trash);
      const after = await project();
      assert.ok(!after.layers[0].layers.some((l) => l.uid === target));
      assert.equal(
        after.layers[0].layers.length,
        group.layers[0].layers.length,
      );
      await click("#undo");
      assert.deepEqual((await project()).layers, duplicated.layers);
      await click("#redo");
      const restored = await save("#save");
      await click("#clear");
      await upload("#open", {
        name: "restored.project.json",
        mimeType: "application/json",
        buffer: restored,
      });
      await p.waitForSelector(row("0"));
      assert.deepEqual((await project()).layers, after.layers);
      await card("e3");
      const uid = await p
        .locator(row("1"))
        .evaluate((e) => e.closest(".layer").dataset.uid);
      await click(row("0", "fold"));
      await p.keyboard.press("Delete");
      await ready();
      let survivors = (await project()).layers;
      assert.deepEqual(
        survivors.map((l) => l.uid),
        [uid],
      );
      await click("#undo");
      await ready();
      await click(row("1"));
      await p.fill("#rename", "New name");
      await click(row("0", "more"));
      assert.ok(await p.locator("#menu").isVisible());
      await p
        .locator("#menu button")
        .filter({ hasText: /Delete/ })
        .click();
      let single = (await project()).layers;
      assert.equal(single.length, 1);
      assert.equal(single[0].uid, uid);
      assert.equal(single[0].name, "New name");
      await click(row("0"));
      await p.keyboard.press("Delete");
      assert.equal(await count(), 0);
      await click("#undo");
      await ready();
      const bar = await p
        .locator("input[type=range][data-field=opacity]")
        .boundingBox();
      await p.mouse.move(bar.x + bar.width - 6, bar.y + bar.height / 2);
      await p.mouse.down();
      await p.mouse.move(bar.x + bar.width / 2, bar.y + bar.height / 2, {
        steps: 5,
      });
      await p.keyboard.press("Delete");
      await p.mouse.up();
      await ready();
      assert.equal(await count(), 0);
      await click("#undo");
      await ready();
      assert.equal(await count(), 1);
      const rect = await p.locator(trash).boundingBox();
      await p.mouse.move(rect.x + 5, rect.y + 5);
      await p.mouse.down();
      await p.mouse.move(10, 5);
      await p.mouse.up();
      assert.equal(await count(), 1);
      await p.fill(opacity, "77");
      await click(trash);
      assert.equal(await count(), 0);
      record({
        childDuplicate: true,
        reopen: true,
        foldOtherUid: true,
        keyboard: true,
        midDrag: true,
        cancelClick: true,
        invalidNumber: true,
      });
    } else {
      const canvas = createCanvas(3840, 2160),
        ctx = canvas.getContext("2d"),
        grad = ctx.createLinearGradient(0, 0, 3840, 2160);
      grad.addColorStop(0, "#110d2c");
      grad.addColorStop(1, "#fffaee");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 3840, 2160);
      ctx.fillStyle = "white";
      for (let x = 0; x < 3800; x += 256) ctx.fillRect(x, x % 960, 46, 250);
      const buffer = canvas.toBuffer("image/png");
      await upload("#replace", {
        name: "UHD.png",
        mimeType: "image/png",
        buffer,
      });
      await p.waitForFunction(
        () => document.querySelector("#filename").textContent === "UHD.png",
      );
      await ready();
      const observe = () =>
        p.evaluate(() => {
          window.frames10 = [];
          window.start10 = performance.now();
          window.frameObserver?.disconnect();
          window.frameObserver = new MutationObserver(() => {
            window.frames10.push({
              at: Math.round(performance.now() - window.start10),
              type: document.querySelector("#frame").dataset.resolution,
            });
          });
          window.frameObserver.observe(document.querySelector("#frame"), {
            attributes: true,
            attributeFilter: ["data-resolution"],
          });
        });
      const time = () => p.evaluate(() => performance.now());
      await click("[data-tool=explore]");
      await click("#effects");
      await p.locator("[data-key=e23]").scrollIntoViewIfNeeded();
      await observe();
      const start = await time();
      await click("[data-key=e23]");
      await ready();
      const full = (await time()) - start;
      const frames = await p.evaluate(() => window.frames10.slice());
      const exp = await time();
      await click("#export");
      const file = await save("#go"),
        exportMs = (await time()) - exp;
      const out = decode(file);
      assert.equal(out.width, 3840);
      assert.equal(out.height, 2160);
      const rgba = hash(out.data);
      if (mode === "offline") assert.equal(rgba, records.cases[0].rgba);
      const range = p.locator(
        'input[type=range][data-field="params.Intensity"]',
      );
      await range.scrollIntoViewIfNeeded();
      const box = await range.boundingBox();
      const y = box.y + box.height / 2;
      await p.mouse.move(box.x + box.width * 0.3, y);
      await p.mouse.down();
      await observe();
      const inputs = [];
      for (let j = 0; j < 36; j++) {
        const t = await time();
        await p.mouse.move(box.x + box.width * (0.31 + j * 0.009), y);
        inputs.push((await time()) - t);
        await p.waitForTimeout(22);
      }
      const dragDuration = await p.evaluate(
        () => performance.now() - window.start10,
      );
      const release = await time();
      await p.mouse.up();
      let exported;
      if (mode === "offline") {
        await click("#export");
        exported = await save("#go");
      }
      await ready();
      const releaseToReady = (await time()) - release;
      const drags = await p.evaluate(() => window.frames10.slice());
      const intervals = drags
        .filter((f) => f.type === "draft" && f.at <= dragDuration)
        .map((f, i, z) => (i ? f.at - z[i - 1].at : f.at));
      function stats(arr) {
        const a = arr.slice().sort((a, b) => a - b);
        return {
          n: a.length,
          p50: a[Math.ceil(0.5 * a.length) - 1],
          p95: a[Math.ceil(0.95 * a.length) - 1],
        };
      }
      record({
        source: hash(buffer),
        rgba,
        full,
        exportMs,
        first: frames[0],
        releaseToReady,
        refine: drags.findLast((f) => f.type === "full")?.at - dragDuration,
        dragDuration,
        draftUpdatesPerSecond: (1000 * intervals.length) / dragDuration,
        move: stats(inputs),
        draft: stats(intervals),
        frames: drags,
      });
      if (mode === "offline") {
        const immediate = hash(decode(exported).data);
        assert.notEqual(immediate, rgba);
        await click("#export");
        const settled = hash(decode(await save("#go")).data);
        assert.equal(immediate, settled);
        const jobs = await p.evaluate(() => window.events10.slice());
        assert.ok(!jobs.some((x) => x.event === "export"));
        record({ immediate, settled, jobs });
        await click(trash);
        await ready();
        // Undo can reuse the completed prefix. Use fresh parameter values
        // to require real CPU work, then wait for the first full tile.
        const startFresh = async (fraction) => {
          await ready();
          await range.scrollIntoViewIfNeeded();
          const rect = await range.boundingBox();
          await p.mouse.click(
            rect.x + rect.width * fraction,
            rect.y + rect.height / 2,
          );
          await p.waitForFunction(() => {
            const a = document.querySelector("#activity");
            return !a.hidden && a.textContent.startsWith("Star Glow");
          });
        };
        await click("#undo");
        await startFresh(0.74);
        const t = await time();
        await click(trash);
        await ready();
        const cancel = (await time()) - t;
        await p.waitForTimeout(250);
        assert.equal(await count(), 0);
        const a = await time();
        await click("#undo");
        await startFresh(0.83);
        await click("#undo");
        await ready();
        assert.equal(await count(), 1);
        await click("#redo");
        await ready();
        assert.equal(await count(), 1);
        const afterRedo = await project();
        assert.ok(afterRedo.layers.at(-1).params.Intensity > 0);
        const cancellations = await p.evaluate(() => window.events10.slice());
        assert.ok(
          cancellations
            .slice(jobs.length)
            .filter((x) => x.event === "terminate").length >= 2,
        );
        record({
          cancellations,
          cancel,
          undoRedo: (await time()) - a,
          busy: await p.isVisible("#activity"),
        });
      }
    }
    assert.deepEqual(errors, []);
    await p.close();
  }
  atomic("qa/v101/" + (bench ? "star-ui" : "delete") + ".json", records);
} finally {
  await b.close();
  if (server) await server.close();
}
