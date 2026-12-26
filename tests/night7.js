import "../scripts/capture/preload.js";
// Original post-lock print target. No third-party imagery.
import { createCanvas } from "@napi-rs/canvas";
import { chromium } from "playwright";
import { decode } from "fast-png";
import fs from "node:fs";
import assert from "node:assert/strict";
import { hash, identity, root, report } from "../scripts/case.js";
import { lock } from "../scripts/lock.js";
import { resolveFactory, recipes } from "../app/src/recipes.js";
import { unpack, graph } from "../app/src/graph.js";
import { render } from "../app/src/render.js";
const { frozenAt, ...expected } = JSON.parse(
  fs.readFileSync("qa/v101/lock.json"),
);
assert.deepEqual(lock, expected);
const file = "samples/night7.png",
  width = 257,
  height = 381;
if (!fs.existsSync(file)) {
  const board = createCanvas(width, height),
    c = board.getContext("2d");
  const grad = c.createLinearGradient(0, 0, 0, height);
  grad.addColorStop(0, "#171433");
  grad.addColorStop(0.58, "#345dc8");
  grad.addColorStop(1, "#fa6433");
  c.fillStyle = grad;
  c.fillRect(0, 0, width, height);
  const circle = (x, y, r, col) => {
    c.fillStyle = col;
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fill();
  };
  circle(176, 144, 65, "#f8d640");
  for (let j = 0; j < 32; j++) {
    c.fillStyle = "#171433";
    c.fillRect(0, 168 + j * 3, 257, 1);
  }
  for (let j = 0; j < 14; j++) {
    c.fillStyle = j % 2 ? "#f8c5ac" : "#ff5e52";
    const h = 30 + ((j * 83) % 135);
    c.fillRect(20 + j * 15, 308 - h, 10, h);
  }
  circle(72, 112, 30, "#c0ff5a");
  circle(78, 118, 27, "#192851");
  c.fillStyle = "#ffefda";
  c.font = "bold 40px sans-serif";
  c.fillText("NIGHT", 16, 48);
  c.font = "11px sans-serif";
  c.fillText("07    検   /   INK    ·    R G B    /   23:30", 18, 66);
  c.fillStyle = "#160944";
  c.font = "bold 24px sans-serif";
  c.fillText("EDITION    07", 18, 344);
  for (let x = 0; x < 220; x++) {
    c.fillStyle = "rgb(" + [x, x, x].join() + ")";
    c.fillRect(x + 18, 353, 1, 10);
  }
  fs.writeFileSync(file, board.toBuffer("image/png"));
}
const input = fs.readFileSync(file),
  src = decode(input);
const browser = await chromium.launch({
  channel: process.env.CHANNEL || "chrome",
});
try {
  const p = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await p.context().setOffline(true);
  const ready = () =>
    p.waitForFunction(
      () =>
        document.querySelector("#frame").dataset.resolution === "full" &&
        document.querySelector("#activity").hidden,
    );
  await p.goto(new URL("../Raster.html", import.meta.url).href);
  await ready();
  const upload = async (s, f) => {
    const d = p.waitForEvent("filechooser");
    await p.click(s);
    await (await d).setFiles(f);
  };
  await upload("#replace", file);
  await p.waitForFunction(
    () => document.querySelector("#filename").textContent === "night7.png",
  );
  await ready();
  const download = async (s) => {
    const d = p.waitForEvent("download");
    await p.click(s);
    return fs.readFileSync(await (await d).path());
  };
  const rows = [];
  for (const ref of [
    "preset:riso print",
    "preset:faded copy",
    "preset:teal and peach",
    "effect:instant film",
  ]) {
    await p.click("#clear");
    await p.click("[data-tool=explore]");
    const n = recipes.find((r) => r.ref === ref)?.number;
    await p.click(n ? "#presets" : "#effects");
    await p.click(n ? "[data-key=p" + n + "]" : "[data-key=e16]");
    await ready();
    const { graph: g, node } = resolveFactory(ref),
      prior = [];
    for (let j = 1; j <= (node.layers ?? [node]).length; j++)
      prior.push(
        hash(render(src, graph((node.layers ?? [node]).slice(0, j))).data),
      );
    const expected = hash(render(src, g).data);
    assert.equal(expected, prior.at(-1));
    for (let repeat = 1; repeat <= 2; repeat++) {
      const saved = await download("#save");
      assert.equal(
        hash(render(src, unpack(JSON.parse(saved)).g).data),
        expected,
      );
      const canvas = await p
        .locator("#result")
        .evaluate(async (c) =>
          [
            ...new Uint8Array(
              await crypto.subtle.digest(
                "SHA-256",
                c.getContext("2d").getImageData(0, 0, c.width, c.height).data,
              ),
            ),
          ]
            .map((x) => x.toString(16).padStart(2, "0"))
            .join(""),
        );
      await p.click("#export");
      const png = await download("#go"),
        rgba = hash(decode(png).data);
      assert.equal(canvas, rgba);
      assert.equal(expected, rgba);
      if (repeat === 1) {
        fs.writeFileSync(root + "night-" + (n || "instant") + ".png", png);
        await upload("#open", {
          name: "proof.json",
          mimeType: "application/json",
          buffer: saved,
        });
        await ready();
      }
      rows.push({
        ...identity(ref, hash(input), g, width, height, { repeat }),
        canvas,
        rgba,
        prefixes: prior,
        reference: "BLOCKED_REFERENCE",
      });
    }
  }
  report("night7.json", { frozenAt, chrome: browser.version(), rows });
  console.log(
    "PASS post-lock NIGHT, four factories, save/open and eight actual downloads",
  );
} finally {
  await browser.close();
}
