import { chromium } from "playwright";
import { decode } from "fast-png";
import { unzipSync } from "fflate";
import fs from "node:fs";
import assert from "node:assert/strict";
import { report, hash } from "../scripts/case.js";
import { graph, layer, pack, unpack } from "../app/src/graph.js";
import { render } from "../app/src/render.js";
const b = await chromium.launch({ channel: process.env.CHANNEL || "chrome" }),
  errors = [],
  passed = [];
const pass = (t) => {
  passed.push(t);
  console.log("PASS", t);
};
try {
  const p = await b.newPage({
    viewport: { width: 1280, height: 720 },
    hasTouch: true,
  });
  p.setDefaultTimeout(6000);
  p.on("pageerror", (e) => errors.push(e.message));
  await p.context().setOffline(true);
  await p.addInitScript(() => {
    window.sent = [];
    const post = Worker.prototype.postMessage;
    Worker.prototype.postMessage = function (m, ...args) {
      if (m.graph) sent.push(m.options ? "export" : m.draft ? "draft" : "full");
      if (m.archive?.end && window.deferClose) {
        window.flushZip = () => post.call(this, m, ...args);
        return;
      }
      return post.call(this, m, ...args);
    };
    const read = FileReader.prototype.readAsDataURL;
    FileReader.prototype.readAsDataURL = function (f) {
      if (f.name === "slow.png") {
        window.flushRead = () => read.call(this, f);
        return;
      }
      return read.call(this, f);
    };
  });
  const c = (s) => p.locator(s).first().click(),
    upload = async (fn, file) => {
      let req = p.waitForEvent("filechooser");
      await fn();
      await (await req).setFiles(file);
    };
  const ready = () =>
    p.waitForFunction(
      () =>
        document.querySelector("#activity").hidden &&
        document.querySelector("#frame").dataset.resolution === "full",
    );
  const get = async (sel) => {
    for (let i = 0; i < 3; i++) {
      const q = p.waitForEvent("download", { timeout: 2700 }).catch(() => null);
      if (sel === "#go" && !(await p.isVisible("#go"))) await c("#export");
      await c(sel);
      const d = await q;
      if (d) return fs.readFileSync(await d.path());
    }
    throw Error("Missing download " + sel);
  };
  const save = async () => JSON.parse(await get("#save"));
  const path = "samples/orbital.png",
    src = decode(fs.readFileSync(path)),
    source = {
      name: "orbital.png",
      data: "data:image/png;base64," + fs.readFileSync(path, "base64"),
    };
  const png = async (observe) => {
    await ready();
    const g = unpack(await save()).g;
    await c("#export");
    const img = decode(await get("#go"));
    assert.equal(hash(img.data), hash(render(src, g).data));
    observe?.(img.data);
    return hash(img.data);
  };
  const num = async (k, v) => {
    const input = p.locator(
      'input[type=number][data-field="params.' + k + '"]',
    );
    await input.fill(String(v));
    await input.press("Enter");
    await ready();
  };
  const project = async (g) => {
    await upload(() => c("#open"), {
      name: "test.project.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(pack(g, source))),
    });
    await ready();
  };
  await p.goto(new URL("../Raster.html", import.meta.url).href);
  await ready();
  await upload(() => c("#replace"), path);
  await p.waitForFunction(
    () => document.querySelector("#filename").textContent === "orbital.png",
  );
  await c("[data-tool=explore]");
  await c("[data-key=p1]");
  await ready();
  for (const [op, count] of [
    ["undo", 0],
    ["redo", 1],
    ["clear", 0],
  ]) {
    await c("#" + op);
    await ready();
    assert.equal(await p.locator(".applied [data-key=p1]").count(), count);
  }
  pass("Preset highlight follows undo/redo/clear");
  await c("#effects");
  const add = async (id) => {
    await c("#clear");
    await c("[data-key=e" + id + "]");
    await ready();
  };
  await add(2);
  await p.evaluate(() => (sent.length = 0));
  await p.tap("[data-tab=Red]");
  await p.fill("#rename", "Đỏ");
  await p.press("#rename", "Enter");
  await c(".toolGroup summary");
  await c(".toolGroup summary");
  await p.waitForTimeout(80);
  assert.deepEqual(await p.evaluate(() => sent), []);
  const knots = await p.locator("[data-knot]").count();
  await c("[data-curve]");
  assert.equal(await p.locator("[data-knot]").count(), knots + 1);
  await c("#undo");
  assert.equal(await p.locator("[data-knot]").count(), knots);
  assert.equal(await p.locator(".curve").count(), 1);
  assert.equal(
    await p.locator("[data-tab=Red]").getAttribute("aria-pressed"),
    "true",
  );
  pass("Zero renders rename, tab and fold. Red direct point + Undo");
  await add(52);
  await num("RotateY", 17);
  await num("RotateX", -22);
  const camera = (await save()).layers[0];
  assert.equal(camera.params.RotateY, 17);
  assert.equal(await p.locator("[data-pad=RotateX]").count(), 0);
  await c("[data-tab=BR]");
  await num("BRX", 1.25);
  const stored = unpack(await save()).g;
  await project(stored);
  assert.equal((await save()).layers[0].params.RotateY, 17);
  await png();
  pass("Independent X/Y rotations and BR outside image after reopen");
  await add(30);
  await num("Colors", 18);
  await c(".gallery:nth-of-type(1) summary");
  const buttons = p.locator("[data-choice=Palette]");
  await p.evaluate(() => (sent.length = 0));
  for (let j = 0; j < 10; j++) await buttons.nth(j).hover();
  await p.mouse.move(5, 5);
  await p.waitForTimeout(200);
  await ready();
  assert.equal(
    await p.evaluate(() => sent.filter((x) => x === "full").length),
    0,
  );

  const colors = () =>
    p.locator("[data-swatch]").evaluateAll((a) => a.map((el) => el.value));
  const resolved = await colors();
  assert.equal(resolved.length, 18);
  await buttons.filter({ hasText: "Custom" }).click();
  await ready();
  assert.deepEqual(await colors(), resolved);
  assert.equal(await p.locator('[data-field="params.Colors"]').count(), 0);
  const frozen = (await save()).layers[0].params;
  assert.equal(frozen.Palette, "Custom");
  assert.equal(frozen.Colors, 18);
  assert.deepEqual(frozen.Swatches, resolved);
  await num("Gamma", 1);
  const initial = await colors();
  assert.equal(initial.length, 18);
  // A valid adaptive swatch may have zero assignments on this image.
  // Pick a color that actually occurs in the decoded PNG.
  const usage = new Map();
  const first = await png((d) => {
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] !== 255) continue;
      const color = "#" + Buffer.from(d.subarray(i, i + 3)).toString("hex");
      usage.set(color, (usage.get(color) ?? 0) + 1);
    }
  });
  const [used] = [...usage].sort((a, b) => b[1] - a[1])[0];
  const index = initial.indexOf(used);
  assert.ok(index >= 0);
  await p.locator("[data-swatch]").nth(index).fill("#ed2787");
  let after = await colors();
  assert.equal(after.filter((v, i) => v !== initial[i]).length, 1);
  const second = await png();
  assert.notEqual(second, first);
  await num("Gamma", 4);
  const gamma = await png();
  assert.notEqual(second, gamma);
  await project(unpack(await save()).g);
  assert.equal(await png(), gamma);
  assert.equal((await save()).layers[0].params.Gamma, 4);
  await num("Strength", 0);
  let off = await png();
  await c(".gallery:has([data-choice=Pattern]) summary");
  await p
    .locator("[data-choice=Pattern]")
    .filter({ hasText: "Fishnet" })
    .click();
  assert.equal(await png(), off);
  await num("Strength", 1);
  assert.notEqual(await png(), off);
  pass(
    "10 hovers, 0 full. Custom assigned swatch/18, gamma 4 save/open, Strength 0 and Fishnet, actual PNG",
  );
  for (const count of [8, 32]) {
    const Stops = Array.from({ length: count }, (_, i) => ({
      at: i / (count - 1),
      color: i % 2 ? "#fe0303" : "#13dd23",
      mode: "Linear",
      mid: 0.5,
    }));
    await project(graph([layer(11, { Stops })]));
    await p.waitForSelector('[data-stop="' + (count - 1) + '"]');
    assert.equal(await p.locator(".stop:visible").count(), 1);
    const input = p.locator(".stop:visible [data-prop=at]");
    await input.fill(".9");
    await input.press("Enter");
    const stored = (await save()).layers[0].params.Stops;
    assert.ok(stored[0].at < stored[1].at);
    assert.equal(+(await input.inputValue()), stored[0].at);
    await c("#undo");
    const mid = p.locator("[data-mid]").first();
    await mid.scrollIntoViewIfNeeded();
    const box = await mid.boundingBox();
    await p.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await p.mouse.down();
    await p.mouse.move(box.x + box.width / 2 + 1, box.y + box.height / 2);
    await p.mouse.up();
    assert.equal((await save()).layers[0].params.Stops[0].mode, "Smooth");
    await c("#undo");
    await png();
  }
  pass("8/32 stops, clamped readout, 1px midpoint and undo");
  await add(75);
  const scan = async (name) =>
    upload(() => p.selectOption('[data-field="params.Source"]', "Scan"), {
      name,
      mimeType: "image/png",
      buffer: fs.readFileSync(path),
    });
  await scan("slow.png");
  await p.waitForFunction(() => window.flushRead != null);
  await scan("fast.png");
  await p.waitForSelector("[data-op=removeScan]");
  await p.evaluate(() => flushRead());
  await p.waitForTimeout(300);
  assert.match((await save()).layers[0].params.Scan, /fast.png/);
  await c("#undo");
  assert.equal((await save()).layers[0].params.Scan, "");
  pass("Same asset target slow A/fast B, B wins, one Undo");
  await c("#clear");
  for (const early of [true, false]) {
    await p.evaluate((early) => {
      window.deferClose = early;
      window.flushZip = null;
    }, early);
    await c("#batch");
    await upload(
      () => c("#go"),
      [
        {
          name: "ok.png",
          mimeType: "image/png",
          buffer: fs.readFileSync(path),
        },
        ...["bad1", "bad2"].map((n) => ({
          name: n + ".png",
          mimeType: "image/png",
          buffer: Buffer.from("invalid"),
        })),
      ],
    );
    await p.waitForSelector("[data-retry]");
    if (!early)
      await p.waitForFunction(
        () => document.querySelector("#jobs").dataset.closed,
      );
    const original = await p.locator("#job0 a").getAttribute("href");
    for (const index of [1, 2]) {
      await c('[data-retry="' + index + '"]');
      await p.waitForFunction(
        () => document.querySelectorAll("[data-retry]").length === 2,
      );
      if (early && index === 1) {
        const q = p.waitForEvent("download");
        await p.evaluate(() => flushZip());
        const list = unzipSync(fs.readFileSync(await (await q).path()));
        assert.deepEqual(Object.keys(list), ["1-ok-raster.png"]);
      }
      assert.equal(await p.locator("#job0 a").getAttribute("href"), original);
    }
    await c("#cancel");
  }
  pass("1 success + 2 retries. ZIP before/after retry, links preserved");
  assert.deepEqual(errors, []);
  report("interactions6.json", { browser: b.version(), passed });
} finally {
  await b.close();
}
