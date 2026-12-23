import {
  root as resultsRoot,
  scratch,
  identity,
  artifact,
  hash,
} from "../scripts/case.js";
fs.mkdirSync(resultsRoot, { recursive: true });
import { chartPath } from "../scripts/inputs.js";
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

fs.mkdirSync(scratch, { recursive: true });
const root = scratch,
  chart = chartPath();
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
  const perf = process.argv.includes("--perf"),
    before = process.argv.includes("--before");
  let offline = perf || process.argv.includes("--offline");
  if (offline) await page.context().setOffline(true);
  await page.goto(
    offline
      ? new URL(
          before ? "../.private/v101/old/Raster.html" : "../Raster.html",
          import.meta.url,
        ).href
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
  if (process.argv.includes("--keys")) {
    const key = (k) => page.keyboard.press(k);
    const selectUid = (uid) => el('[data-uid="' + uid + '"] [data-op=select]');
    const order = () =>
      page
        .locator('[data-path^="0."]')
        .evaluateAll((rows) => rows.map((r) => r.dataset.uid));
    const focus = () =>
      page.evaluate(() => [
        document.activeElement.closest("[data-path]")?.dataset.uid,
        document.activeElement.dataset.op,
      ]);
    await click("[data-key=p1]");
    await ready();
    let original = await order(),
      middle = original[1];
    await selectUid(middle).focus();
    await key("Enter");
    assert.deepEqual(await focus(), [middle, "select"]);
    await key("Tab");
    assert.deepEqual(await focus(), [middle, "eye"]);
    await key("Tab");
    await key("Enter");
    assert.equal(await page.locator("#menu button").count(), 8);
    await key("Escape");
    assert.deepEqual(await focus(), [middle, "more"]);
    let frameBefore = await preview();
    await click("#help");
    assert.ok(await el(".keys").isVisible());
    await key("Escape");
    await key("?");
    assert.ok(await el(".keys").isVisible());
    await key("Escape");
    assert.equal(await preview(), frameBefore);
    await key("Meta+z");
    assert.equal(await top(), 0);
    await key("Meta+Shift+z");
    await select("0.2");
    for (let [chord, target] of [
      ["Meta+[", 2],
      ["Meta+]", 0],
      ["Meta+Shift+[", 3],
      ["Meta+Shift+]", 0],
    ]) {
      await key(chord);
      assert.equal((await order())[target], middle, chord);
      assert.equal(await selected(), middle);
      assert.equal(await top(), 1);
      await key("Meta+z");
      assert.deepEqual(await order(), original);
      assert.equal(await selected(), middle);
    }
    await key("Meta+d");
    assert.notEqual(await selected(), middle);
    await key("Delete");
    assert.deepEqual(await order(), original);
    await select("0.2");
    await page.evaluate(() => {
      document.body.dispatchEvent(
        new KeyboardEvent("keydown", {
          key: "h",
          isComposing: true,
          bubbles: true,
        }),
      );
      document.body.dispatchEvent(
        new KeyboardEvent("keydown", {
          key: "Delete",
          repeat: true,
          bubbles: true,
        }),
      );
      let el = document.createElement("div");
      el.contentEditable = true;
      document.body.append(el);
      el.focus();
      el.dispatchEvent(
        new KeyboardEvent("keydown", {
          key: "d",
          metaKey: true,
          bubbles: true,
        }),
      );
      el.remove();
    });
    assert.deepEqual(await order(), original);
    const paste = (target) =>
      page.evaluate(
        ([target, bytes]) => {
          let dt = new DataTransfer();
          dt.items.add(
            new File(
              [Uint8Array.from(atob(bytes), (c) => c.charCodeAt(0))],
              "pasted.png",
              { type: "image/png" },
            ),
          );
          dt.setData("text/plain", "Ảnh Việt");
          return document.querySelector(target).dispatchEvent(
            new ClipboardEvent("paste", {
              clipboardData: dt,
              bubbles: true,
              cancelable: true,
            }),
          );
        },
        [target, fs.readFileSync("samples/orbital.png", "base64")],
      );
    await selectUid(middle).focus();
    await key("h");
    assert.equal(await selected(), middle);
    assert.equal((await project()).layers[0].layers[2].enabled, false);
    await key("Meta+z");
    await ready();
    assert.equal(await selected(), middle);
    await page.fill("#rename", "Ảnh thử • Việt");
    assert.equal(await paste("#rename"), true);
    await key("h");
    await key("Enter");
    await ready();
    assert.ok((await project()).layers[0].layers[2].enabled);
    await page.evaluate(() => document.activeElement.blur());
    await key("Meta+0");
    assert.equal(await el("#fit").innerText(), "100%");
    await key("Meta+=");
    assert.equal(await el("#fit").innerText(), "125%");
    await key("Meta+-");
    assert.equal(await el("#fit").innerText(), "100%");
    await key("Shift+1");
    await page.keyboard.down("Space");
    assert.ok(await el("#before").isVisible());
    await page.evaluate(() => window.dispatchEvent(new Event("blur")));
    await page.keyboard.up("Space");
    assert.ok(await el("#before").isHidden());
    await select("0.3");
    await input("Stroke", 5.2);
    await page.evaluate(() => document.activeElement.blur());
    await key("Meta+[");
    await key("Meta+z");
    await ready();
    let saveRequest = page.waitForEvent("download");
    await key("Meta+Shift+s");
    await (await saveRequest).saveAs(root + "keys.project.json");
    await key("Meta+s");
    let bytes = decode(await get("#go", "key.png"));
    await click("#clear");
    await file("#open", root + "keys.project.json");
    await page.waitForSelector('[data-path="0.3"]');
    await ready();
    assert.equal(sha(bytes.data), sha((await png("button")).data));
    assert.equal(sha(bytes.data), await preview());
    console.log(
      "PASS keyboard group moves, focus, menu, help, zoom, IME guards, rename, reopen, keyboard and button PNG",
      sha(bytes.data),
    );
    await page.selectOption("#quickFormat", "jpg");
    await page.evaluate(() => document.activeElement.blur());
    await key("Meta+s");
    const jpeg = await get("#go", "key.jpg");
    assert.equal(jpeg.readUInt16BE(0), 0xffd8);
    let decoded = await loadImage(jpeg);
    assert.deepEqual([decoded.width, decoded.height], [512, 512]);
    await page.selectOption("#quickFormat", "png");
    await click("#crop");
    await el("[data-grip=se]").hover();
    await page.keyboard.down("Shift");
    await page.keyboard.down("Alt");
    await page.mouse.down();
    const rect = await el("#bounds").boundingBox();
    await page.mouse.move(rect.x + rect.width - 55, rect.y + rect.height - 18, {
      steps: 4,
    });
    await page.mouse.up();
    await page.keyboard.up("Alt");
    await page.keyboard.up("Shift");
    let [x, y, w, h] = await page
      .locator("#cropfields input")
      .evaluateAll((list) => list.map((i) => i.valueAsNumber));
    assert.ok(
      x > 0 &&
        y > 0 &&
        w === h &&
        Math.abs(x * 2 + w - 512) <= 1 &&
        Math.abs(y * 2 + h - 512) <= 1,
    );
    await key("Escape");
    assert.equal(sha(bytes.data), await preview());
    await click("#clear");
    await click("#crop");
    await page.fill("#crop2", "384");
    await key("Enter");
    await ready();
    assert.equal(await el("#result").getAttribute("width"), "384");
    await click("[data-tool=media]");
    await click('[data-i="1"] [data-media=show]');
    await file("#replace", "samples/orbital.png");
    await page.waitForFunction(
      () => document.querySelector("#filename").textContent === "orbital.png",
    );
    await click('[data-i="0"] [data-media=show]');
    await ready();
    assert.equal(await el("#result").getAttribute("width"), "384");
    await click('[data-i="0"] [data-media=remove]');
    await click("#undo");
    assert.equal(
      await el(".mediaCard.current b").innerText(),
      await el("#filename").innerText(),
    );
    assert.equal(await page.locator(".mediaCard").count(), 3);
    await click("#selectAll");
    await click("#runSelected");
    let zip = unzipSync(await get("#go", "crops.zip"));
    assert.equal(decode(Object.values(zip)[0]).width, 384);
    await click("#cancel");
    await click("#runSelected");
    const partialRequest = page.waitForEvent("download");
    await click("#go");
    await key("Escape");
    let partialFile = await partialRequest;
    await partialFile.saveAs(root + "escape.zip");
    let count = Object.keys(
      unzipSync(fs.readFileSync(root + "escape.zip")),
    ).length;
    assert.ok(count > 0 && count < 3);
    await click("#cancel");
    console.log(
      "PASS crop A → B replaced C → A, remove/undo, ZIP crop, Esc batch",
      count,
    );
    await click("#new");
    await click("#startNew");
    assert.equal(await paste("#result"), false);
    await page.waitForFunction(
      () => document.querySelector("#filename").textContent === "pasted.png",
    );
    await ready();
    assert.equal(await el("#result").getAttribute("width"), "240");
    console.log(
      "PASS H, paste event (editable and canvas), crop Shift+Alt and Escape, keyboard JPEG",
    );
  } else {
    if (!perf) {
      for (let n of [1, 5]) {
        await click("[data-key=p" + n + "]");
        await ready();
        let img = await png("export-" + n);
        let g = unpack(await project()).g;
        const canonical = {
          version: g.version,
          renderer: g.renderer,
          layers: [recipes[n - 1].node],
          crop: g.crop,
        };
        artifact(
          identity(
            recipes[n - 1].ref,
            sha(fs.readFileSync(chart)),
            canonical,
            img.width,
            img.height,
          ),
          "download",
          fs.readFileSync(root + "export-" + n + ".png"),
        );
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
        console.log(
          "Downloaded chart",
          n,
          img.width,
          img.height,
          sha(img.data),
        );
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
      assert.deepEqual(
        [nodes[0].params.Radius, nodes[4].params.Radius],
        [2, 3],
      );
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
      assert.equal(
        await el('[data-path="1"]').getAttribute("data-uid"),
        contrast,
      );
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
      assert.notEqual(await preview(), normal);
      assert.equal((await project()).maskIndex, 0);
      await click("[data-op=preview]");
      await ready();
      assert.equal(await preview(), normal);
      await click("[data-tool=media]");
      for (let n of [1, 0]) {
        await click('[data-i="' + n + '"] [data-media=show]');
        await ready();
      }
      assert.equal(await preview(), normal);
      for (let n of [0, 2])
        await click('[data-i="' + n + '"] [data-media=pick]');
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
      assert.equal(Object.keys(partial).length, 2);
      assert.equal(sha(decode(Object.values(partial)[0]).data), raw);
      await click("#cancel");
      assert.equal(await preview(), normal);
      console.log(
        "PASS media A/B/A, red overlay, ZIP 2/3, cancel finishes current",
      );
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
        !saved.crop &&
          !saved.source &&
          !JSON.stringify(saved).includes("base64"),
      );
      assert.equal(saved.layers.length, 2);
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
      await click('[data-op="point:params.Master"]');
      await drag('[data-knot="1"]', 16, -14);
      assert.notEqual((await project()).layers[0].params.Master[1][0], 50);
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
      await page.selectOption(
        '[data-field="params.InternalBlend"]',
        "Hard Light",
      );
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
    }
    if (!offline || perf) {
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
      const slider = el('input[type=range][data-field="params.Stroke"]');
      await slider.scrollIntoViewIfNeeded();
      let bounds = await slider.boundingBox();
      if (perf && !before && process.argv.includes("--warm")) {
        await page.mouse.move(
          bounds.x + bounds.width * 0.72,
          bounds.y + bounds.height * 0.5,
        );
        await page.mouse.down();
        await page.waitForFunction(
          () => document.querySelector("#frame").dataset.resolution === "draft",
        );
        await page.mouse.up();
        await ready();
        await slider.scrollIntoViewIfNeeded();

        bounds = await slider.boundingBox();
      }
      assert.ok(bounds.width > 60);
      await page.evaluate(() => {
        const frame = document.querySelector("#frame"),
          control = document.querySelector(
            'input[type=range][data-field="params.Stroke"]',
          );
        window.stats = { raf: [], draft: [], release: null, passes: [] };
        let first = null;
        control.addEventListener("input", () => {
          let now = performance.now();
          first ??= now;
          requestAnimationFrame(() => stats.raf.push(performance.now() - now));
        });
        control.addEventListener(
          "change",
          () => (stats.release = performance.now()),
        );
        new MutationObserver(() => {
          if (frame.dataset.resolution === "draft" && first != null) {
            let since = first;
            stats.passes.push(JSON.parse(frame.dataset.passes || "[]"));
            requestAnimationFrame(() =>
              stats.draft.push(performance.now() - since),
            );
            first = null;
          }
          if (frame.dataset.resolution === "full" && stats.release)
            stats.refine = performance.now() - stats.release;
        }).observe(frame, {
          attributes: true,
          attributeFilter: ["data-resolution"],
        });
      });
      let x = bounds.x + bounds.width * 0.1,
        y = bounds.y + bounds.height / 2;
      await page.mouse.move(x, y);
      await page.mouse.down();
      const started = performance.now();
      let moves = 0;
      while (performance.now() - started < 2000) {
        await page.mouse.move(
          x + bounds.width * (0.38 + 0.34 * Math.sin(moves * 0.17)),
          y,
        );
        if (moves === 34) {
          const check = await page.evaluate(() => {
            const f = document.getElementById("frame"),
              before = f.getBoundingClientRect().width;
            document.getElementById("plus").click();
            return (stats.zoom = {
              resolution: f.dataset.resolution,
              ratio: f.getBoundingClientRect().width / before,
            });
          });
          assert.ok(Math.abs(check.ratio - 1.25) < 0.002);
        }
        moves++;
      }
      const elapsed = performance.now() - started;
      await page.mouse.move(x + bounds.width * 0.28, y);
      await page.mouse.up();
      // No await ready() between release and requesting an export.
      const exportStart = performance.now();
      let actual = await png("4k");
      const exportMs = performance.now() - exportStart;
      await ready();
      let metrics = await page.evaluate(() => stats);
      function p95(a) {
        return [...a].sort((x, y) => x - y)[Math.ceil(0.95 * a.length) - 1];
      }
      metrics.durationMs = elapsed;
      metrics.moves = moves;
      metrics.exportAndDecodeMs = exportMs;
      metrics.median = [...metrics.draft].sort((a, b) => a - b)[
        Math.floor(metrics.draft.length / 2)
      ];
      metrics.paintRate = (metrics.draft.length * 1000) / elapsed;
      assert.ok(metrics.raf.length > 30 && metrics.draft.length > 2);
      metrics.inputToRafP95 = p95(metrics.raf);
      metrics.draftP95 = p95(metrics.draft);
      metrics.rgba = sha(actual.data);
      metrics.exportSource = await page
        .locator("#frame")
        .getAttribute("data-export-source");
      if (process.env.RASTER_GATE === "1" && !before) {
        assert.ok(
          metrics.paintRate >= 15 &&
            metrics.draftP95 <= 100 &&
            metrics.refine <= 1000,
          JSON.stringify([metrics.paintRate, metrics.draftP95, metrics.refine]),
        );
      }
      metrics.chrome = browser.version();
      const project4k = await project();
      metrics.stroke = project4k.layers[0].layers[3].params.Stroke;
      assert.notEqual(metrics.stroke, 2.9);
      fs.writeFileSync(
        resultsRoot +
          (before
            ? "drag-before.json"
            : process.argv.includes("--warm")
              ? "drag-warm.json"
              : "drag.json"),
        JSON.stringify(metrics, null, 2),
      );
      console.log(
        "4K",
        metrics.draftP95,
        metrics.inputToRafP95,
        metrics.refine,
      );
      assert.equal(actual.width, 3840);
      assert.equal(actual.height, 2160);
      assert.equal(sha(actual.data), await preview());
      console.log("PASS 4K immediate export vs settled RGBA", sha(actual.data));
    }
  }
  assert.deepEqual(errors, []);
} catch (e) {
  await page?.screenshot({ path: root + "error.png" });
  throw e;
} finally {
  await browser?.close();
  await server.close();
}
