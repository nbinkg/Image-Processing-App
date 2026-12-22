import { createServer } from "vite";
import { chromium } from "playwright";
import assert from "node:assert/strict";
import fs from "node:fs";
import { decode } from "fast-png";
import { createCanvas, loadImage } from "@napi-rs/canvas";
import { render } from "../app/src/render.js";
import { unpack } from "../app/src/graph.js";
fs.mkdirSync(".private", { recursive: true });
const server = await createServer({
  root: "app",
  server: { host: "127.0.0.1", port: 5321 },
});
await server.listen();
let browser,
  errs = [];
try {
  browser = await chromium.launch({
    channel: process.env.CHANNEL || "chrome",
    headless: true,
  });
  const page = await browser.newPage({
    viewport: { width: 1440, height: 900 },
    acceptDownloads: true,
  });
  page.on("dialog",d=>d.accept());
  page.setDefaultTimeout(15000);
  page.on("pageerror", (e) => {
    console.log(e);
    errs.push(e.message);
  });
  page.on("console", (m) => {
    if (m.type() === "error") console.log(m.text());
  });
  let url = server.resolvedUrls.local[0];
  if (process.argv.includes("--offline")) {
    url = new URL("../Raster.html", import.meta.url).href;
    await page.context().setOffline(true);
  }
  await page.goto(url);
  const click = (s) => page.locator(s).first().click(),
    ready = async () => {
      await page.waitForFunction(
        () =>
          document.querySelector("#size").textContent &&
          document.querySelector("#activity").hidden,
      );
    };
  const shot = (name) => page.screenshot({ path: ".private/" + name + ".png" });
  await ready();
  await page.waitForTimeout(400);
  await shot("desktop");
  console.log("loaded", await page.title());
  if (process.argv.includes("--look")) {
    await page.setViewportSize({ width: 390, height: 844 });
    await shot("mobile");
  } else {
    const upload = async (s, f) => {
      let request = page.waitForEvent("filechooser");
      await click(s);
      await (await request).setFiles(f);
    };
    const getFile = async (s, name) => {
      let request = page.waitForEvent("download");
      await click(s);
      let d = await request;
      await d.saveAs(".private/" + name);
      return fs.readFileSync(".private/" + name);
    };
    const png = async (name) => {
      await page.selectOption("#quickFormat", "png");
      await click("#export");
      return decode(await getFile("#go", name + ".png"));
    };
    const waitName = async (s) => {
      await page.waitForFunction(
        (s) => document.querySelector("#filename").textContent === s,
        s,
      );
      await ready();
    };
    const number = async (s, v) => {
      let el = page.locator(s).first();
      await el.fill(String(v));
      await el.press("Enter");
      await ready();
    };
    let src = "samples/alpha.png";
    await page.evaluate((payload) => {
      const files = new DataTransfer();
      files.items.add(
        new File(
          [Uint8Array.from(atob(payload), (v) => v.charCodeAt(0))],
          "alpha.png",
          { type: "image/png" },
        ),
      );
      document.dispatchEvent(
        new DragEvent("drop", {
          bubbles: true,
          cancelable: true,
          dataTransfer: files,
        }),
      );
    }, fs.readFileSync(src).toString("base64"));
    await waitName("alpha.png");
    assert.equal(await page.locator(".layer").count(), 0);
    const rgba = decode(fs.readFileSync(src));
    const same = (a, b) => {
      assert.equal(a.width, b.width);
      assert.equal(a.height, b.height);
      assert.equal(Buffer.compare(Buffer.from(a.data), Buffer.from(b.data)), 0);
    };
    same(await png("bypass"), rgba);
    for (let color of ["#000000", "#ffffff"]) {
      await page.selectOption("#quickFormat", "jpg");
      await click("#export");
      await page.locator("#matte").fill(color);
      let bytes = await getFile("#go", color.slice(1) + ".jpg"),
        jpg = await loadImage(bytes);
      let ctx = createCanvas(960, 1200).getContext("2d");
      ctx.drawImage(jpg, 0, 0);
      assert.ok(
        Math.abs(
          ctx.getImageData(10, 10, 1, 1).data[0] -
            (color === "#000000" ? 0 : 255),
        ) <= 2,
      );
    }
    await click("[data-tool=explore]");
    await click("[data-key=p5]");
    await ready();
    assert.equal(await page.locator(".layer").count(), 9);
    await click('[data-path="0.3"] [data-op=select]');
    const slider = page.locator(
      'input[type=range][data-field="params.Stroke"]',
    );
    await slider.press("ArrowRight");
    await ready();
    assert.equal(await slider.inputValue(), "4.1");
    await number('input[type=number][data-field="params.Stroke"]', 8);
    await click("[data-op=up]");
    await click("[data-op=mask]");
    await click('#menu [data-item="0"]');
    await click("[data-op=preview]");
    await ready();
    await click("[data-op=preview]");
    await click('[data-path="0.4"] [data-op=eye]');
    await click('[data-path="0.4"] [data-op=eye]');
    await click('[data-path="0"] [data-op=select]');
    await number('input[type=number][data-field="opacity"]', 0.72);
    await click("[data-op=mask]");
    await click('#menu [data-item="0"]');
    await page.locator('[data-field="masks.0.type"]').selectOption("Gradient");
    await click("#crop");
    await page.fill("#crop2", "720");
    await page.locator("#crop2").press("Tab");
    await click("#applycrop");
    await ready();
    assert.match(await page.innerText("#size"), /720/);
    await click("#undo");
    await ready();
    assert.match(await page.innerText("#size"), /960/);
    await click("#redo");
    await ready();
    assert.match(await page.innerText("#size"), /720/);
    await click("#compare");
    assert.ok(await page.isVisible("#before"));
    await click("#compare");
    let project = JSON.parse(await getFile("#save", "browser.project.json")),
      preset = JSON.parse(await getFile("#savepreset", "browser.preset.json"));
    assert.ok(
      !preset.source &&
        !preset.crop &&
        !JSON.stringify(preset).includes("base64"),
    );
    let { g } = unpack(project);
    assert.equal(g.layers[0].layers[4].params.Stroke, 8);
    assert.equal(g.layers[0].masks[0].type, "Gradient");
    assert.equal(g.layers[0].opacity, 0.72);
    let a = await png("edited");
    same(a, render(rgba, g));
    console.log("decoded export equals engine", a.width, a.height);
    await upload("#replace", "samples/Fluxform.jpg");
    await waitName("Fluxform.jpg");
    await upload("#replace", src);
    await waitName("alpha.png");
    same(a, await png("back"));
    await page.reload();
    await ready();
    await upload("#open", ".private/browser.project.json");
    await waitName("alpha.png");
    same(a, await png("reopened"));
    await page.selectOption("#quickFormat", "jpg");
    await click("#export");
    let jpg = await getFile("#go", "out.jpg");
    assert.equal(jpg[0], 255);
    assert.equal(jpg[1], 216);
    await click("#clear");
    await upload("#loadpreset", ".private/browser.preset.json");
    await page.waitForSelector('[data-path="0.0.4"]');
    await ready();
    await click("#batch");
    await upload("#go", [
      "samples/alpha.png",
      "package.json",
      "samples/Fluxform.jpg",
    ]);
    await page.waitForSelector("#job2 a");
    assert.match(await page.innerText("#job1"), /PNG or JPEG/);
    assert.ok(await page.isVisible("#job0 a"));
    await click("#cancel");
    same(a, await png("batch-preserved"));
    delete project.source.data;
    fs.writeFileSync(".private/missing.json", JSON.stringify(project));
    await upload("#open", ".private/missing.json");
    await page.waitForSelector("#relink");
    await upload("#relink", src);
    await page.waitForSelector("#relink", { state: "hidden" });
    await ready();
    same(a, await png("relink"));
    await upload("#open", "samples/Fluxform.project.json");
    await waitName("Fluxform.jpg");
    await click("#clear");
    await upload("#loadpreset", "samples/Shift.preset.json");
    await page.waitForSelector('[data-path="0.0.3"]');
    await ready();
    await click("#effects");
    await page.fill("#query", "Pixel sort");
    await click("[data-key=e34]");
    await ready();
    await click("[data-op=wrap]");
    assert.ok(await page.isVisible('[data-path="1.0"]'));
    await click('[data-path="1.0"] [data-op=select]');
    await page.locator("#destination").selectOption("0");
    await ready();
    await click("#undo");
    await click("#undo");
    await ready();
    await click("#export");
    await click("#go");
    await click("#cancel");
    await ready();
    await page.setViewportSize({ width: 390, height: 844 });
    await click('[data-path="0"] [data-op=select]');
    await shot("mobile-edit");
    await click("#backLayers");
    await click("#browse");
    await shot("mobile-browse");
    assert.equal(
      await page.evaluate(() => document.documentElement.scrollWidth),
      390,
    );
    assert.equal(errs.length, 0);
    console.log(
      "PASS browser A/B/A, nested edits, crop, undo, masks, relink, batch isolation, reload, PNG, JPEG, narrow layout",
    );
  }
} finally {
  await browser?.close();
  await server.close();
}
