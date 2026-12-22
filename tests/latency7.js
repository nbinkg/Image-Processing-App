// Measure request → worker response → download separately from frame-rate tests.
import fs from "node:fs";
import { createCanvas, loadImage } from "@napi-rs/canvas";
import { decode } from "fast-png";
import { chromium } from "playwright";
import { report, hash } from "../scripts/case.js";
import { resolveFactory } from "../app/src/recipes.js";
import assert from "node:assert/strict";
const b = await chromium.launch({ channel: process.env.CHANNEL || "chrome" });
try {
  const page = await b.newPage({ viewport: { width: 1440, height: 900 } });
  await page.context().setOffline(true);
  await page.addInitScript(() => {
    const W = Worker;
    window.Worker = class extends W {
      constructor(url, ...args) {
        super(url, ...args);
        window.url = url;
      }
      postMessage(m, ...args) {
        if (m.options) {
          window.began = performance.now();
          window.cached = !!m.full;
          this.addEventListener(
            "message",
            () => (window.encoded = performance.now()),
            { once: true },
          );
        }
        return super.postMessage(m, ...args);
      }
    };
  });
  const board = createCanvas(3840, 2160);
  board
    .getContext("2d")
    .drawImage(await loadImage("app/public/Fluxform.png"), 0, 0, 3840, 2160);
  const bytes = board.toBuffer("image/png");
  await page.goto(new URL("../Raster.html", import.meta.url).href);
  const ready = () =>
    page.waitForFunction(
      () =>
        document.querySelector("#activity").hidden &&
        document.querySelector("#frame").dataset.resolution === "full",
      null,
      { timeout: 60000 },
    );
  await ready();
  const input = page.waitForEvent("filechooser");
  await page.click("#import");
  await (
    await input
  ).setFiles({ name: "probe7.png", mimeType: "image/png", buffer: bytes });
  await page.waitForFunction(
    () => document.querySelector("#filename").textContent === "probe7.png",
  );
  await ready();
  await page.click("[data-tool=explore]");
  await page.click("[data-key=p1]");
  await ready();
  const timing = [];
  for (let i = 0; i < 3; i++) {
    await page.click("#export");
    const d = page.waitForEvent("download");
    await page.click("#go");
    const data = fs.readFileSync(await (await d).path());
    const a = await page.evaluate(() => ({
      requestToBlobMs: encoded - began,
      blobToDiskAndReadMs: performance.now() - encoded,
      cached,
    }));
    assert.ok(a.cached);
    timing.push({ ...a, rgba: hash(decode(data).data) });
  }
  assert.equal(new Set(timing.map((x) => x.rgba)).size, 1);
  const cases = [
    "effect:dither",
    "effect:halftone screen",
    "effect:depth of field",
    "preset:abstract comics",
  ].map((ref) => [ref, resolveFactory(ref).graph]);
  const draft = await page.evaluate(async (cases) => {
    const rows = [];
    for (const [ref, graph] of cases) {
      const worker = new Worker(window.url);
      for (let i = 0; i < 3; i++) {
        const source =
          i === 0
            ? {
                name: "probe7.png",
                data: document.querySelector("#before").toDataURL(),
              }
            : null;
        const leaf = graph.layers[0].layers?.at(-1) ?? graph.layers[0];
        leaf.opacity = 1 - 0.02 * i;
        const started = performance.now();
        const a = await new Promise((ok, fail) => {
          worker.onmessage = ({ data }) =>
            data.error ? fail(Error(data.error)) : ok(data);
          worker.postMessage({ graph, draft: true, source, token: i });
        });
        rows.push({
          ref,
          i,
          ms: performance.now() - started,
          width: a.img.width,
          height: a.img.height,
          passes: a.profile,
        });
      }
      worker.terminate();
    }
    return rows;
  }, cases);
  report("latency7.json", {
    browser: b.version(),
    input: hash(bytes),
    timing,
    draft,
  });
  console.log(
    timing.map((a) => [a.requestToBlobMs, a.blobToDiskAndReadMs]),
    draft.map((d) => Math.round(d.ms)),
  );
} finally {
  await b.close();
}
