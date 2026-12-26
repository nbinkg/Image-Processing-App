import "../scripts/capture/preload.js";
import { chromium } from "playwright";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import { createCanvas } from "@napi-rs/canvas";
import { graph, layer } from "../app/src/graph.js";
import { render } from "../app/src/render.js";
import { unzipSync } from "fflate";
import { decode } from "fast-png";
import assert from "node:assert/strict";
import { scratch, report, hash } from "../scripts/case.js";
const server = await chromium.launchServer({
  channel: process.env.CHANNEL || "chrome",
});
const browser = await chromium.connect(server.wsEndpoint());
const multipart = process.argv.includes("--multipart"),
  dir = scratch + (multipart ? "multi/" : "stress/");
fs.mkdirSync(dir, { recursive: true });
let stats = {
  browser: browser.version(),
  scope:
    "Sum RSS Chrome process tree, KiB, shared pages may be counted repeatedly",
  peakKiB: 0,
};
function rss() {
  const entries = execFileSync("ps", ["-axo", "pid=,ppid=,rss="], {
    encoding: "utf8",
  })
    .trim()
    .split("\n")
    .map((l) => l.trim().split(/\s+/).map(Number));
  const seen = new Set([server.process().pid]);
  for (let n = 0; n < 5; n++)
    for (const [id, parent] of entries) if (seen.has(parent)) seen.add(id);
  const sum = entries.reduce((s, [id, , kb]) => (seen.has(id) ? s + kb : s), 0);
  stats.peakKiB = Math.max(stats.peakKiB, sum);
  return sum;
}
let timer;
try {
  const page = await browser.newPage({
    viewport: { width: 1400, height: 890 },
  });
  page.on("pageerror", (e) => console.log(e.message));
  await page.context().setOffline(true);
  await page.goto(new URL("../Raster.html", import.meta.url).href);
  const ready = async (name) =>
    page.waitForFunction(
      (name) =>
        document.querySelector("#activity").hidden &&
        document.querySelector("#frame").dataset.resolution === "full" &&
        (!name || document.querySelector("#filename").textContent === name),
      name,
    );
  const file = async (sel, paths) => {
    let req = page.waitForEvent("filechooser");
    await page.locator(sel).click();
    await (await req).setFiles(paths);
  };
  await ready();
  if (!process.argv.includes("--batch")) {
    const tiny = fs.readFileSync("samples/orbital.png");
    const start = rss();
    for (let i = 0; i < 100; i++) {
      let name = "logo-" + i + ".png";
      await file("#replace", { name, mimeType: "image/png", buffer: tiny });
      await ready(name);
    }
    stats.replaced = 100;
    stats.afterReplaceKiB = rss();
    for (const [op, sign] of [
      ["undo", -1],
      ["redo", 1],
    ])
      for (let j = 1; j <= 50; j++) {
        await page.locator("#" + op).evaluate((e) => e.click());
        await ready("logo-" + ((sign === -1 ? 99 : 49) + sign * j) + ".png");
      }
    stats.history = "50 Undo + 50 Redo";
    stats.startKiB = start;
    stats.endKiB = rss();
    await page.click("[data-tool=media]");
    stats.cards = await page.locator(".mediaCard").count();
    assert.equal(stats.cards, 1);
    report("replace.json", stats);
  } else {
    const c = createCanvas(3840, 2160),
      ctx = c.getContext("2d"),
      files = [];
    for (let i = 0; i < 20; i++) {
      ctx.fillStyle = "rgb(" + i * 10 + ",50,80)";
      ctx.fillRect(0, 0, 3840, 2160);
      ctx.fillStyle = "#f7e6a5";
      ctx.beginPath();
      ctx.arc(1520 + i * 23, 1130, 755, 0, 2 * Math.PI);
      ctx.fill();
      ctx.fillStyle = "#212326";
      ctx.font = "bold 280px sans-serif";
      ctx.fillText("PRINT / " + (i + 1), 260, 1450);
      const path = dir + i + ".png";
      fs.writeFileSync(path, c.toBuffer("image/png"));
      files.push(path);
    }
    stats.startKiB = rss();
    timer = setInterval(rss, 750);
    await file("#import", files);
    await ready("0.png");
    await page.click("[data-tool=explore]");
    await page.click("#effects");
    await page.click("[data-key=e3]");
    await page.fill('input[type=number][data-field="params.Exposure"]', "0.6");
    await page.keyboard.press("Enter");
    await page.click("[data-key=e72]");
    if (multipart) await page.click("[data-key=e61]");
    await page.click("[data-key=e76]");
    stats.stack = [
      "Exposure .6",
      "Gaussian blur",
      ...(multipart ? ["Paper scan"] : []),
      "Noise",
    ];
    await ready();
    await page.click("[data-tool=media]");
    await page.click("#selectAll");
    await page.click("#runSelected");
    await page.evaluate(() => {
      let t = performance.now();
      window.latency = [];
      window.done = [];
      setInterval(() => {
        let now = performance.now();
        latency.push(now - t);
        t = now;
      }, 16);
      new MutationObserver(() => {
        let n = document.querySelectorAll("#jobs a").length;
        if (n > done.length) done.push(performance.now());
      }).observe(document.getElementById("jobs"), {
        childList: true,
        subtree: true,
      });
      window.begin = performance.now();
    });
    const parts = [],
      names = [];
    if (multipart)
      await page.evaluate(() => {
        const post = Worker.prototype.postMessage;
        Worker.prototype.postMessage = function (m, ...args) {
          if (m.archive) m.archive.limit = 128 * 1024 * 1024;
          return post.call(this, m, ...args);
        };
      });
    page.on("download", (d) => {
      names.push(d.suggestedFilename());
      parts.push(d.saveAs(dir + "part-" + parts.length + ".zip"));
    });
    await page.click("#go");
    await page.waitForFunction(
      () => document.querySelector("#jobs").dataset.closed,
      null,
      { timeout: 650000 },
    );
    await page.waitForTimeout(500);
    await Promise.all(parts);
    stats.parts = names;
    if (multipart) assert.ok(parts.length > 1);
    Object.assign(
      stats,
      await page.evaluate(() => {
        let times = latency.sort((a, b) => a - b);
        return {
          elapsed: performance.now() - begin,
          closeZipMs:
            Number(document.querySelector("#jobs").dataset.closed) -
            Number(document.querySelector("#jobs").dataset.closing),
          saveReturnedMs: performance.now() - done.at(-1),
          jobTimes: done.map((t, i) => t - (done[i - 1] || begin)),
          heartbeatP95: times[Math.floor(times.length * 0.95)],
          heartbeatMax: times.at(-1),
        };
      }),
    );
    stats.endKiB = rss();
    const entries = {};
    stats.zipBytes = 0;
    for (const i of parts.keys()) {
      const bytes = fs.readFileSync(dir + "part-" + i + ".zip");
      stats.zipBytes += bytes.length;
      Object.assign(entries, unzipSync(bytes));
    }
    const list = Object.values(entries);
    stats.names = Object.keys(entries);
    stats.expected = [];
    assert.equal(list.length, 20);
    stats.hashes = list.map((b, i) => {
      assert.equal(stats.names[i], i + 1 + "-" + i + "-raster.png");
      const src = decode(fs.readFileSync(files[i])),
        g = graph([
          layer(3, { Exposure: 0.6 }),
          layer(72),
          ...(multipart ? [layer(61)] : []),
          layer(76),
        ]);
      const expected = hash(render(src, g).data);
      stats.expected.push({ input: hash(src.data), expected });
      let img = decode(b);
      assert.equal(img.width, 3840);
      assert.equal(img.height, 2160);
      assert.equal(hash(img.data), expected);
      return hash(img.data);
    });
    assert.equal(new Set(stats.hashes).size, 20);
    report(multipart ? "multipart.json" : "batch.json", stats);
  }
  console.log("PASS", JSON.stringify(stats).slice(0, 380));
} finally {
  clearInterval(timer);
  await browser.close();
  await server.close();
}
