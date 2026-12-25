// Metadata only. Do not collect bodies, headers, query strings or identifiers.
import fs from "node:fs";
import path from "node:path";
import { attach, exclusive, home } from "./session.js";
import {
  openChart,
  paper,
  addNoise,
  snapshot,
  addDither,
  selectDitherPalette,
} from "./ui.js";
import { chart, sha } from "./paper.js";
import { write } from "./store.js";
const noise = process.argv.includes("--noise");
const dither = process.argv.includes("--dither");
const dir = dither
  ? ".private/cap115"
  : noise
    ? ".private/cap111"
    : ".private/cap110";
fs.mkdirSync(dir, { recursive: true });
async function observe(browser, disable) {
  const page = await browser.contexts()[0].newPage(),
    cdp = await page.context().newCDPSession(page);
  const requests = [],
    pending = new Map(),
    stages = [],
    cache = new Set();
  let phase = "open";
  const bytes = chart();
  const data = {
    at: new Date().toISOString(),
    browser: browser.version(),
    input: sha(bytes),
    cacheDisabled: disable,
    stages,
    requests,
  };
  const hover = process.argv.includes("--hover");
  const file = path.join(
    dir,
    Date.now() +
      "-" +
      (hover
        ? "network-hover.json"
        : disable
          ? "network-cold.json"
          : "network-warm.json"),
  );
  const checkpoint = async () => {
    await page.waitForTimeout(1700);
    const panel = phase === "open" ? null : await snapshot(page);
    const images = await page.locator("img").evaluateAll((imgs) =>
      imgs
        .map((i) => i.currentSrc || i.src)
        .filter((s) => s.startsWith("https://"))
        .map((s) => new URL(s).pathname.split("/").pop()),
    );
    const phaseRows = requests.filter((r) => r.phase === phase);
    const stage = {
      phase,
      controls: panel?.controls.map((c) => [
        c.label,
        ...c.inputs.map((i) => i.value),
      ]),
      requests: phaseRows.length,
      images: phaseRows.filter((r) => r.mime?.startsWith("image/")).length,
    };
    for (const r of requests)
      if (r.asset && images.includes(r.asset)) r.domImage = true;
    stages.push(stage);
    write(file, data);
    console.log(
      phase,
      stage.requests,
      stage.images,
      stage.controls?.filter((c) =>
        (noise
          ? ["amount", "size", "chroma"]
          : ["textureMode", "texScale"]
        ).includes(c[0]),
      ),
    );
  };
  try {
    cdp.on("Network.requestWillBeSent", (e) => {
      const url = new URL(e.request.url);
      const row = {
        phase,
        type: e.type,
        scheme: url.protocol,
        initiator: e.initiator.type,
        firstParty: /(^|\.)effect\.app$/.test(url.hostname),
      };
      if (url.protocol === "https:") {
        const name = url.pathname.split("/").pop();
        if (
          /\.(jpe?g|webp|svg|avif|png|bmp|gif|ktx2?|dds|exr|hdr|bin|wasm|cube|tiff?)$/i.test(
            name,
          ) &&
          /^[a-z0-9._%-]{1,120}$/i.test(name)
        )
          row.asset = name;
      }
      requests.push(row);
      pending.set(e.requestId, row);
    });
    cdp.on("Network.requestServedFromCache", (e) => cache.add(e.requestId));
    cdp.on("Network.responseReceived", (e) => {
      const row = pending.get(e.requestId);
      if (!row) return;
      const r = e.response;
      Object.assign(row, {
        type: e.type,
        mime: r.mimeType,
        status: r.status,
        cache: cache.has(e.requestId) || !!r.fromDiskCache,
        sw: !!r.fromServiceWorker,
      });
    });
    cdp.on("Network.loadingFinished", (e) => {
      let row = pending.get(e.requestId);
      if (row) row.bytes = e.encodedDataLength;
    });
    cdp.on("Network.loadingFailed", (e) => {
      const r = pending.get(e.requestId);
      if (r) r.failed = true;
    });
    await cdp.send("Network.enable");
    await cdp.send("Network.setCacheDisabled", { cacheDisabled: disable });
    await openChart(page, bytes, "raster-chart-512.png", async () => {
      await checkpoint();
      phase = "upload";
    });
    await checkpoint();
    if (hover || noise || dither) {
      const card = page
        .locator(".card__name:visible")
        .filter({
          hasText: dither ? /^dither$/i : noise ? /^noise$/i : /^paper scan$/i,
        });
      phase = "scroll";
      await card.scrollIntoViewIfNeeded();
      await checkpoint();
      phase = "hover";
      await card.hover();
      await checkpoint();
    }
    phase = "add";
    if (dither) {
      await addDither(page);
      data.add = await snapshot(page);
      await checkpoint();
      data.palettes = [data.add];
      phase = "palettes";
      for (let i = 1; i <= 12; i++) {
        await selectDitherPalette(page, i);
        data.palettes.push(await snapshot(page));
      }
      await checkpoint();
      phase = "patterns";
      const pattern = page
        .locator(".aside_controls .param-control:visible")
        .nth(2)
        .locator("input[type=range]");
      data.patterns = [];
      for (let i = 0; i <= 22; i++) {
        if (i) await pattern.press("ArrowRight");
        await page.waitForTimeout(95);
        data.patterns.push(await pattern.inputValue());
      }
      await checkpoint();
      phase = "edit";
      const controls = page.locator(".aside_controls .param-control:visible");
      await controls.nth(5).locator("input[type=range]").press("Home");
      await controls.nth(4).locator("input[type=color]").nth(1).fill("#128d48");
      await selectDitherPalette(page, 0);
      data.edited = await snapshot(page);
      await checkpoint();
      return;
    }
    if (noise) {
      await addNoise(page);
      data.add = await snapshot(page);
    } else await paper(page);
    await checkpoint();
    if (hover) {
      await page.waitForTimeout(3500);
      write(file, data);
      return;
    }

    const steps = noise
      ? [
          ["amount", 1.25],
          ["size", 0.5],
          ["chroma", 0.46],
          ["size", 2],
          ["size", 1],
        ].map(([name, value]) => [
          data.add.controls.findIndex((c) => c.label.toLowerCase() === name),
          value,
        ])
      : [
          [2, 0],
          [4, 2],
          [2, 1],
          [4, 3],
          [4, 1],
          [2, 0],
        ];
    for (const [i, n] of steps) {
      if (i < 0) throw Error("BLOCKED_LAYOUT");
      phase = "step-" + stages.length;
      const box = page
        .locator(".aside_controls .param-control:visible")
        .nth(i)
        .locator("input[type=number]:visible");
      await box.fill(String(n));
      await box.press("Enter");
      await box.press("Tab");
      await checkpoint();
      if (
        !stages
          .at(-1)
          .controls[i].slice(1)
          .every((x) => Number(x) === n)
      )
        throw Error("BLOCKED_READBACK");
    }
  } finally {
    await page.close();
  }
}
await exclusive(home, async () => {
  const b = await attach();
  try {
    for (const disable of process.argv.includes("--hover")
      ? [true]
      : [true, false])
      await observe(b, disable);
  } finally {
    await b.close();
  }
});
