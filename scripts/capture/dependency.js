// Temporary local DevTools request blocking, only in the study tab.
// Measure the visible chart without persisting preview pixels.
import { decode } from "fast-png";
import { chart, sha } from "./paper.js";
import { attach, exclusive, home } from "./session.js";
import { openChart, paper, addNoise, snapshot } from "./ui.js";
import { write } from "./store.js";
import fs from "node:fs";
const noise = process.argv.includes("--noise");
const folder = noise ? ".private/cap111" : ".private/cap110";
const cards = ["noise.jpg", "noise-orig.jpg"];
fs.mkdirSync(folder, { recursive: true });
async function trial(browser, blocked) {
  const p = await browser.contexts()[0].newPage(),
    net = await p.context().newCDPSession(p);
  const hits = [],
    source = chart();
  const result = {
    browser: browser.version(),
    input: sha(source),
    blocked,
    hits,
    readbacks: [],
    preview: [],
  };
  try {
    await net.send("Network.enable");
    if (blocked)
      await net.send("Network.setBlockedURLs", {
        urls: noise
          ? cards.map((name) => "*/" + name)
          : ["*/" + blocked + "-paper-texture.jpg"],
      });
    const ids = new Map();
    net.on("Network.requestWillBeSent", (e) => {
      const file = new URL(e.request.url).pathname.split("/").pop();
      if (
        noise
          ? cards.includes(file)
          : /^(white|black)-paper-texture\.jpg$/.test(file)
      )
        ids.set(e.requestId, file);
    });
    net.on("Network.loadingFailed", (e) => {
      if (ids.has(e.requestId))
        hits.push({
          file: ids.get(e.requestId),
          blocked: e.blockedReason ?? "failed",
        });
    });
    net.on("Network.responseReceived", (e) => {
      if (ids.has(e.requestId))
        hits.push({ file: ids.get(e.requestId), status: e.response.status });
    });
    await openChart(p, source, "raster-chart-512.png");
    const canvas = p.locator(".canvas-container canvas:visible");
    const sample = async () => {
      await p.waitForTimeout(1100);
      const { data, width, height } = decode(
        await canvas.screenshot({ timeout: 5000 }),
      );
      result.preview.push({ width, height, hash: sha(data) });
    };
    await sample();
    await (noise ? addNoise(p) : paper(p));
    for (const mode of noise ? [1.25, 0, 1.25] : [0, 1, 0]) {
      const input = p
        .locator(".aside_controls .param-control:visible")
        .nth(2)
        .locator("input[type=number]:visible");
      if (Number(await input.inputValue()) !== mode) {
        await input.fill(String(mode));
        await input.press("Enter");
        await input.press("Tab");
      }
      await sample();
      const state = await snapshot(p);
      result.readbacks.push(
        state.controls.map((c) => [c.label, ...c.inputs.map((i) => i.value)]),
      );
      if (state.controls[2].inputs.some((i) => Number(i.value) !== mode))
        throw Error("MODE");
    }
  } catch (e) {
    result.blockedUI = e.name;
  } finally {
    await p.close();
  }
  return result;
}
await exclusive(home, async () => {
  const b = await attach(),
    evidence = [],
    file = folder + "/" + Date.now() + "-preview-dependency.json";
  try {
    for (const blocked of noise
      ? [null, "cards", null]
      : [null, "white", "black", null]) {
      const r = await trial(b, blocked);
      console.log(
        r.hits,
        r.blockedUI,
        r.preview.map((o) => [o.width, o.height, o.hash.slice(0, 10)]),
      );
      evidence.push(r);
      write(file, evidence);
    }
  } finally {
    await b.close();
  }
});
