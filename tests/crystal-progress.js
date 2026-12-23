// Opt-in, one worker. Exercise the actual offline watchdog without shortening timers.
import { chromium } from "playwright";
import { encode, decode } from "fast-png";
import { graph, layer, pack } from "../app/src/graph.js";
import assert from "node:assert/strict";
import fs from "node:fs";
const width = Number(process.argv[2] || 512),
  height = width;
const data = new Uint8Array(width * height * 4).fill(220);
for (let i = 3; i < data.length; i += 4) data[i] = 255;
const params = {
  Stone: "Ball",
  Scale: 3,
  Quality: 32,
  Clarity: 0.2,
  TiltX: 0,
  TiltY: 0,
};
const layers = Number(process.argv[3] || 1);
const project = pack(
  graph(Array.from({ length: layers }, () => layer(42, params))),
  {
    name: "ball.png",
    data:
      "data:image/png;base64," +
      Buffer.from(encode({ width, height, data })).toString("base64"),
  },
);
const b = await chromium.launch({ channel: process.env.CHANNEL || "chrome" });
try {
  const page = await b.newPage({
    viewport: { width: 1440, height: 900 },
    acceptDownloads: true,
  });
  await page.context().setOffline(true);
  page.on("dialog", (d) => d.accept());
  await page.addInitScript(() => {
    window.probes = [];
    window.Worker = class extends Worker {
      postMessage(msg, ...args) {
        if (msg.graph?.layers?.[0]?.id === 42) {
          const probe = (this.probe = {
            start: performance.now(),
            pulses: [],
            draft: !!msg.draft,
            export: !!msg.options,
          });
          probes.push(probe);
          this.addEventListener(
            "message",
            ({ data }) => {
              if (this.probe !== probe) return;
              if (data.progress != null)
                probe.pulses.push([
                  performance.now() - probe.start,
                  data.progress,
                  data.effect,
                ]);
              if (data.img || data.blob || data.error) {
                probe.ms = performance.now() - probe.start;
                probe.error = data.error;
              }
            },
            { capture: true },
          );
        }
        return super.postMessage(msg, ...args);
      }
      terminate() {
        if (this.probe && !this.probe.ms)
          this.probe.killed = performance.now() - this.probe.start;
        return super.terminate();
      }
    };
  });
  await page.goto(new URL("../Raster.html", import.meta.url).href);
  await page.waitForFunction(() => document.querySelector("#activity").hidden);
  const f = page.waitForEvent("filechooser");
  await page.click("#open");
  await (
    await f
  ).setFiles({
    name: "ball.project.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(project)),
  });
  await page.waitForFunction(
    () => probes.some((p) => !p.draft && (p.ms || p.killed)),
    null,
    { timeout: 195000 },
  );
  const result = await page.evaluate(() => probes.find((p) => !p.draft));
  const { pulses, ms, killed, error } = result;
  const times = [0, ...pulses.map((p) => p[0]), ms || killed];
  const maxGap = Math.max(...times.slice(1).map((v, i) => v - times[i]));
  console.log(
    JSON.stringify({
      chrome: b.version(),
      width,
      layers,
      params,
      ms,
      killed,
      error,
      maxGap,
      pulses: pulses.length,
      first: pulses.at(0),
      last: pulses.at(-1),
    }),
  );
  assert.ok(ms && !error && !killed && pulses.length > 1 && maxGap < 30000);
  assert.ok(
    pulses.every(
      ([, v, id], i) => id === 42 && (!i || v === 0 || v >= pulses[i - 1][1]),
    ),
  );
  assert.equal(pulses.length, layers * Math.ceil(height / 32));
  await page.click("#export");
  const download = page.waitForEvent("download");
  await page.click("#go");
  const png = decode(fs.readFileSync(await (await download).path()));
  assert.equal(png.width, width);
  assert.equal(png.height, height);
  assert.equal(Buffer.compare(png.data, data), 0);
  console.log(
    "download RGBA matches solid input",
    await page.locator("#frame").getAttribute("data-export-source"),
  );
  if (width <= 512) {
    // Batch cannot reuse the settled canvas. Verify the export worker
    // emits the same kernel pulses before encoding.
    await page.click("#batch");
    const upload = page.waitForEvent("filechooser");
    await page.click("#go");
    await (
      await upload
    ).setFiles({
      name: "uncached.png",
      mimeType: "image/png",
      buffer: Buffer.from(encode({ width, height, data })),
    });
    await page.waitForSelector("#job0 a");
    const batch = await page.evaluate(() => probes.at(-1));
    assert.ok(batch.export && batch.ms && !batch.error);
    assert.equal(batch.pulses.filter((p) => p[2] === 42).length, pulses.length);
    const file = page.waitForEvent("download");
    await page.click("#job0 a");
    assert.equal(
      Buffer.compare(
        decode(fs.readFileSync(await (await file).path())).data,
        data,
      ),
      0,
    );
    console.log("Uncached batch pulse count and PNG verified");
  }
} finally {
  await b.close();
}
