// Real source changes, including a Crop click before the new preview has started.
import { chromium } from "playwright";
import { encode, decode } from "fast-png";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import assert from "node:assert/strict";
import { unzipSync } from "fflate";
const [html, dir] = process.argv.slice(2);
const hash = (d) => createHash("sha256").update(d).digest("hex");
mkdirSync(dir, { recursive: true });
const rows = [3840, 6000, 3840, 6000].map((w, i) => {
  const h = w === 6000 ? 4000 : 2160,
    name = "img" + i + ".png",
    path = resolve(dir, name);
  if (!existsSync(path)) {
    const data = new Uint8Array(w * h * 4);
    for (let j = 0; j < w * h; j++) {
      const k = 4 * j;
      data[k] = (j % w) + 51 * i;
      data[k + 1] = (j / w) | 0;
      data[k + 2] = 63 * i;
      data[k + 3] = 255;
    }
    writeFileSync(
      path,
      encode({ width: w, height: h, channels: 4, depth: 8, data }),
    );
  }
  return { w, h, name, path, sha: hash(decode(readFileSync(path)).data) };
});
const server = await chromium.launchServer({ channel: "chrome" }),
  browser = await chromium.connect(server.wsEndpoint());
const errors = [],
  stats = {
    version: browser.version(),
    html: hash(readFileSync(html)),
    errors,
    peakKiB: 0,
    inputs: rows.map(({ path, ...r }) => r),
    samples: [],
    switchMs: [],
  };
function rss() {
  const rows = execFileSync("ps", ["-axo", "pid=,ppid=,rss="], {
    encoding: "utf8",
  })
    .trim()
    .split("\n")
    .map((l) => l.trim().split(/ +/).map(Number));
  const seen = new Set([server.process().pid]);
  for (let n = 0; n < 5; n++)
    for (const [pid, parent] of rows) if (seen.has(parent)) seen.add(pid);
  const sum = rows.reduce((s, [pid, , v]) => s + (seen.has(pid) ? v : 0), 0);
  stats.peakKiB = Math.max(stats.peakKiB, sum);
  return sum;
}
const timer = setInterval(rss, 200);
try {
  const p = await browser.newPage({ viewport: { width: 1440, height: 920 } });
  const session = await p.context().newCDPSession(p);
  p.on("pageerror", (e) => errors.push(e.message));
  await p.context().setOffline(true);
  await p.goto(pathToFileURL(resolve(html)).href);
  const idle = (name, w) =>
    p.waitForFunction(
      ([name, w]) =>
        document.querySelector("#activity").hidden &&
        document.querySelector("#frame").dataset.resolution === "full" &&
        (!name || document.querySelector("#filename").textContent === name) &&
        (!w || document.querySelector("#result").width === w),
      [name, w],
    );
  async function sample(label) {
    await session.send("HeapProfiler.collectGarbage");
    const { backingStorageSize, usedSize } = await session.send(
      "Runtime.getHeapUsage",
    );
    const dom = await p.evaluate(() => ({
      thumbs: [...document.querySelectorAll("#tray img")].map(
        (i) => i.naturalWidth,
      ),
      canvas: ["before", "result", "original"].map(
        (k) => document.getElementById(k)?.width ?? 0,
      ),
    }));
    stats.samples.push({
      label,
      rssKiB: rss(),
      backingStorageSize,
      usedSize,
      ...dom,
    });
  }
  await idle();
  const [c] = await Promise.all([
    p.waitForEvent("filechooser"),
    p.click("#import"),
  ]);
  await c.setFiles(rows.map((r) => r.path));
  const show = (i) => '.mediaCard[data-i="' + i + '"] [data-media=show]';
  await p.waitForSelector(show(3));
  await idle(rows[0].name, 3840);
  await sample("import");
  await p.evaluate((s) => {
    document.querySelector(s).click();
    document.querySelector("#crop").click();
  }, show(1));
  await idle(rows[1].name, 6000);
  stats.earlyCrop = await p.locator("#crop2").isVisible();
  if (!stats.earlyCrop) await p.click("#crop");
  assert.equal(await p.inputValue("#crop2"), "6000");
  await p.fill("#crop2", "3000");
  await p.press("#crop2", "Tab");
  await p.click("#applycrop");
  await idle(rows[1].name, 3000);
  for (const [btn, w] of [
    ["undo", 6000],
    ["redo", 3000],
    ["undo", 6000],
  ]) {
    await p.click("#" + btn);
    await idle(rows[1].name, w);
  }
  for (let round = 0; round < 2; round++) {
    for (const i of [2, 3, 0, 1]) {
      const t = performance.now();
      await p.click(show(i));
      await idle(rows[i].name, rows[i].w);
      stats.switchMs.push(performance.now() - t);
    }
    await sample("visit" + round);
  }
  await p.evaluate((seq) => {
    for (const s of seq) document.querySelector(s).click();
  }, [0, 3, 2, 1, 0].map(show));
  await idle(rows[0].name, 3840);
  await sample("rapid");
  stats.peakSwitchKiB = stats.peakKiB;
  await p.selectOption("#quickFormat", "png");
  await p.click(show(1), { modifiers: ["Shift"] });
  await p.click("#runSelected");
  const [dl] = await Promise.all([
    p.waitForEvent("download", { timeout: 90000 }),
    p.click("#go"),
  ]);
  const path = resolve(dir, stats.html + ".zip");
  await dl.saveAs(path);
  const zip = unzipSync(readFileSync(path));
  stats.batch = Object.values(zip).map((b) =>
    hash(decode(b, { checkCrc: true }).data),
  );
  assert.deepEqual(
    stats.batch,
    rows.slice(0, 2).map((r) => r.sha),
  );
  if (await p.locator("#modal").isVisible()) await p.click("#close");
  await p.click("#new");
  await p.click("#startNew");
  await p.waitForFunction(() => document.getElementById("frame").hidden);
  await sample("new");
  if (!process.argv.includes("--baseline")) {
    assert.equal(stats.earlyCrop, true);
    assert.deepEqual(errors, []);
    assert.ok(
      stats.samples
        .find((r) => r.label === "visit1")
        .thumbs.every((n) => n > 0 && n <= 512),
    );
    assert.ok(stats.samples.at(-1).canvas.every((w) => w <= 1));
  }
} finally {
  clearInterval(timer);
  console.log(JSON.stringify(stats));
  await browser.close();
  await server.close();
}
