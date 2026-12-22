import fs from "node:fs";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { unzipSync } from "fflate";
import { chromium } from "playwright";
import { createServer } from "vite";
import { decode } from "fast-png";
import { createCanvas, loadImage } from "@napi-rs/canvas";
import { render } from "../app/src/render.js";
import { unpack } from "../app/src/graph.js";
import { recipes } from "../app/src/recipes.js";

const root = ".private/",
  chart = "effect-still-codex-handoff-v2-qa/inputs/effect-calibration-v1.png";
const server = await createServer({
  root: "app",
  server: { host: "127.0.0.1", port: 5333, watch: null, hmr: false },
});
let browser,
  page,
  errors = [];
const sha = (b) => createHash("sha256").update(b).digest("hex");
try {
  await server.listen();
  browser = await chromium.launch({ channel: process.env.CHANNEL || "chrome" });
  page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  page.setDefaultTimeout(12000);
  page.on("pageerror", (e) => {
    console.log(e.message);
    errors.push(e.message);
  });
  let offline = process.argv.includes("--offline");
  if (offline) await page.context().setOffline(true);
  await page.goto(
    offline
      ? new URL("../Raster.html", import.meta.url).href
      : server.resolvedUrls.local[0],
  );
  const el = (s) => page.locator(s).first(),
    click = (s) => el(s).click();
  const ready = () =>
    page.waitForFunction(
      () =>
        document.querySelector("#activity").hidden &&
        document.querySelector("#size").textContent &&
        document.querySelector("#frame").dataset.resolution === "full",
      null,
      { timeout: 45000 },
    );
  const file = async (s, files) => {
    let req = page.waitForEvent("filechooser");
    await click(s);
    await (await req).setFiles(files);
  };
  const get = async (s, name) => {
    let req = page.waitForEvent("download", { timeout: 45000 });
    await click(s);
    await (await req).saveAs(root + name);
    return fs.readFileSync(root + name);
  };
  const project = async () => JSON.parse(await get("#save", "editor.json"));
  const png = async (name) => {
    await click("#export");
    return decode(await get("#go", name + ".png"));
  };
  const input = async (key, value) => {
    let e = el('input[type=number][data-field="params.' + key + '"]');
    await e.fill(String(value));
    await e.press("Enter");
  };
  const preview = () =>
    page.evaluate(async () => {
      let c = document.querySelector("#result");
      let b = c.getContext("2d").getImageData(0, 0, c.width, c.height).data;
      return Array.from(
        new Uint8Array(await crypto.subtle.digest("SHA-256", b)),
        (v) => v.toString(16).padStart(2, "0"),
      ).join("");
    });
  const top = () =>
    page.locator('#layers [data-path]:not([data-path*="."])').count();
  const selected = () => el(".layer.chosen").getAttribute("data-uid");
  const select = (k) => click('[data-path="' + k + '"] [data-op=select]');
  const drag = async (s, x, y) => {
    await ready();
    await el(s).scrollIntoViewIfNeeded();
    let b = await el(s).boundingBox(),
      u = b.x + b.width / 2,
      v = b.y + b.height / 2;
    await page.mouse.move(u, v);
    await page.mouse.down();
    await page.mouse.move(u + x, v + y, { steps: 5 });
    await page.mouse.up();
  };
  await ready();
  await click("#new");
  await click("#startNew");
  await page.evaluate(
    (payload) => {
      let dt = new DataTransfer();
      for (let [name, b] of payload)
        dt.items.add(
          new File([Uint8Array.from(atob(b), (c) => c.charCodeAt(0))], name, {
            type: name.endsWith(".jpg") ? "image/jpeg" : "image/png",
          }),
        );
      document.dispatchEvent(
        new DragEvent("drop", {
          dataTransfer: dt,
          cancelable: true,
          bubbles: true,
        }),
      );
    },
    [chart, "samples/alpha.png", "samples/Fluxform.jpg"].map((f) => [
      f.split("/").at(-1),
      fs.readFileSync(f).toString("base64"),
    ]),
  );
  await ready();
  assert.equal(await page.locator(".mediaCard").count(), 3);
  await click("[data-tool=explore]");
  for (let n of [1, 5]) {
    await click("[data-key=p" + n + "]");
    await ready();
    let img = await png("export-" + n);
    let g = unpack(await project()).g;
    assert.equal(g.layers.length, 1);
    assert.deepEqual(
      g.layers[0].layers.map((l) => l.id),
      recipes[n - 1].node.layers.map((l) => l.id),
    );
    assert.equal(
      sha(img.data),
      sha(render(decode(fs.readFileSync(chart)), g).data),
    );
    assert.equal(await preview(), sha(img.data));
    console.log("Downloaded chart", n, img.width, img.height, sha(img.data));
    if (n === 1) {
      await select("0.3");
      assert.ok(await el('[data-field="params.Seed"]').isDisabled());
      await click("#clear");
    }
  }
  await select("0.0");
  await input("Radius", 2);
  await select("0.4");
  await input("Radius", 3);
  let nodes = (await project()).layers[0].layers;
  assert.deepEqual([nodes[0].params.Radius, nodes[4].params.Radius], [2, 3]);
  await click("[data-key=p1]");
  assert.equal(await top(), 2);
  await click("#clear");
  await click("#effects");
  const effect = async (n) => {
    await page.fill("#query", "");
    await click("[data-key=e" + n + "]");
  };
  await effect(3);
  await effect(10);
  await ready();
  assert.equal(await el(".layer").getAttribute("data-path"), "1");
  let contrast = await selected();
  assert.equal(await el(".chosen b").innerText(), "Contrast");
  await select("0");
  let exposure = await selected();
  assert.equal(
    await el('[data-field="params.Exposure"]').getAttribute("step"),
    "0.01",
  );
  let before = await preview();
  await click("#crop");
  await page.selectOption("#ratio", "1:1");
  await click("#cancelcrop");
  assert.equal(await selected(), exposure);
  assert.equal(await preview(), before);
  await click("#undo");
  assert.equal(await top(), 1);
  await click("#redo");
  await select("0");
  await click("[data-op=duplicate]");
  let dupe = await selected();
  assert.notEqual(dupe, exposure);
  await click("[data-op=up]");
  assert.equal(await selected(), dupe);
  await click('[data-path="2"] [data-op=eye]');
  assert.equal(await selected(), dupe);
  await click("#undo");
  assert.equal(await selected(), dupe);
  await click("#undo");
  assert.equal(await selected(), dupe);
  await click("#undo");
  assert.equal(await selected(), exposure);
  assert.equal(await el('[data-path="1"]').getAttribute("data-uid"), contrast);
  console.log("PASS ordering, duplicate, selection, cancel, undo");
  await click("[data-op=mask]");
  await click("#menu button");
  await drag("[data-handle=Move]", 30, 15);
  await ready();
  let a = await project();
  assert.ok(a.layers[0].masks[0].x > 0.51);
  let raw = sha(render(decode(fs.readFileSync(chart)), unpack(a).g).data),
    normal = await preview();
  await click("[data-op=preview]");
  await ready();
  assert.notEqual(await preview(), normal);
  assert.equal(sha((await png("overlay-free")).data), raw);
  await click("[data-op=toggle]");
  await ready();
  assert.equal((await project()).layers[0].masks[0].enabled, false);
  await click("#undo");
  await ready();
  assert.equal(await preview(), normal);
  await click("[data-tool=media]");
  for (let n of [1, 0]) {
    await click('[data-i="' + n + '"] [data-media=show]');
    await ready();
  }
  assert.equal(await preview(), normal);
  for (let n of [0, 2]) await click('[data-i="' + n + '"] [data-media=pick]');
  await click("#runSelected");
  let archive = unzipSync(await get("#go", "selected.zip"));
  assert.equal(Object.keys(archive).length, 2);
  assert.equal(sha(decode(Object.values(archive)[0]).data), raw);
  assert.match(Object.keys(archive)[1], /Fluxform/);
  await click("#cancel");
  await click("#runSelected");
  await click("#go");
  await page.waitForSelector("#job0 a");
  let partial = unzipSync(await get("#cancel", "partial.zip"));
  assert.equal(Object.keys(partial).length, 1);
  assert.equal(await preview(), normal);
  console.log("PASS media A/B/A, red overlay, ZIP 2/3, cancel 1/2");
  await click("[data-tool=explore]");
  await click("[data-star=e3]");
  await click("#bookmark");
  await page.fill("#lookName", "LOCAL");
  await click("#storeLook");
  await click("#clear");
  await click("[data-key^=u]");
  assert.equal(await top(), 1);
  await click('[data-save="0"]');
  await click("#storeLook");
  let saved = await page.evaluate(
    () => JSON.parse(localStorage.getItem("raster-saved"))[0].data,
  );
  assert.ok(
    !saved.crop && !saved.source && !JSON.stringify(saved).includes("base64"),
  );
  assert.equal(saved.layers[0].layers.length, 2);
  await page.reload();
  await ready();
  await click("[data-tool=favorites]");
  assert.ok(await el("[data-key=e3]").isVisible());
  await click("[data-tool=mine]");
  await click("[data-key^=u]");
  assert.equal(await top(), 2);
  console.log("PASS local storage favorite, save and update");
  await click("#clear");
  await click("[data-tool=explore]");
  await click("#effects");
  await effect(2);
  await drag('[data-knot="1"]', 16, -14);
  assert.notEqual((await project()).layers[0].params.Master[1][0], 28);
  await effect(11);
  await click("[data-op=addStop]");
  await drag('[data-stop="1"]', 9, 0);
  assert.equal((await project()).layers[1].params.Stops.length, 4);
  await effect(52);
  await drag("[data-handle=TL]", 20, 16);
  assert.ok((await project()).layers[2].params.TLX > 0);
  await effect(75);
  let ask = page.waitForEvent("filechooser");
  await page.selectOption('[data-field="params.Source"]', "Scan");
  await (await ask).setFiles("samples/orbital.png");
  await page.waitForSelector("[data-op=scan]");
  await page.selectOption('[data-field="params.Fit"]', "Tile");
  await page.selectOption('[data-field="params.InternalBlend"]', "Hard Light");
  await ready();
  let scan = await project();
  assert.equal(Object.keys(scan.assets).length, 1);
  let p = JSON.parse(await get("#savepreset", "scan.json"));
  assert.ok(!JSON.stringify(p).includes("base64"));
  let scanHash = await preview();
  await page.reload();
  await ready();
  await file("#open", root + "editor.json");
  await page.waitForSelector("[data-op=scan]");
  await ready();
  assert.equal(await preview(), scanHash);
  await page.reload();
  await ready();
  await click("#clear");
  await file("#loadpreset", root + "scan.json");
  await page.waitForSelector("#chooseScan");
  await file("#chooseScan", "samples/orbital.png");
  await page.waitForSelector('[data-path="0.3"]');
  await ready();
  assert.equal(await preview(), scanHash);
  console.log("PASS curves, stops, perspective, scan, relink");
  await click("#clear");
  await page.setViewportSize({ width: 390, height: 844 });
  await click("[data-tool=explore]");
  await click("#presets");
  await click("[data-key=p1]");
  await click("[data-key=p5]");
  assert.equal(await top(), 1);
  await click("#commit");
  assert.equal(await top(), 1);
  assert.match(await el(".layer b").innerText(), /Abstract comics/i);
  await click("[data-tool=explore]");
  await click("[data-key=p1]");
  await click("#commit");
  assert.equal(await top(), 2);
  await click("[data-tool=explore]");
  await click("[data-key=p6]");
  await click("#discard");
  assert.equal(await top(), 2);
  await ready();
  let canvas = await el("#stage").boundingBox(),
    layers = await el("#stack").boundingBox();
  assert.ok(layers.y >= canvas.y + canvas.height - 1);
  console.log("PASS mobile trial, commit, add, discard and layout");
  if (!offline) {
    await page.setViewportSize({ width: 1440, height: 900 });
    await click("#clear");
    let c = createCanvas(3840, 2160);
    c.getContext("2d").drawImage(
      await loadImage("app/public/Fluxform.png"),
      0,
      0,
      3840,
      2160,
    );
    fs.writeFileSync(root + "large.png", c.toBuffer("image/png"));
    await file("#import", root + "large.png");
    await page.waitForFunction(
      () => document.getElementById("filename").textContent === "large.png",
    );
    await ready();
    await click("[data-tool=explore]");
    await click("[data-key=p1]");
    await select("0.3");
    await ready();
    let t = Date.now(),
      slider = el('input[type=range][data-field="params.Stroke"]');
    await slider.evaluate((e) => {
      e.value = "6";
      e.dispatchEvent(new Event("input", { bubbles: true }));
    });
    await page.waitForSelector("#frame[data-resolution=draft]");
    let draft = Date.now() - t;
    assert.equal(await el("#result").getAttribute("width"), "960");
    t = Date.now();
    await slider.dispatchEvent("change");
    await ready();
    let full = Date.now() - t;
    let actual = await png("4k");
    assert.equal(actual.width, 3840);
    assert.equal(actual.height, 2160);
    assert.equal(sha(actual.data), await preview());
    console.log(
      "PASS 4K Shift, draft ms",
      draft,
      "settled ms",
      full,
      "RGBA",
      sha(actual.data),
    );
  }
  assert.deepEqual(errors, []);
} catch (e) {
  await page?.screenshot({ path: root + "error.png" });
  throw e;
} finally {
  await browser?.close();
  await server.close();
}
