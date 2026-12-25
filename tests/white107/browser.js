// User-supplied local images, offline only. Never upload or embed in reports.
import fs from "node:fs";
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { encode, decode } from "fast-png";
import { hash } from "../echo/fixtures.js";
import { src, scaled, op, run, dir, source, names } from "./fixtures.js";
import { graph, pack, unpack, resetOperator } from "../../app/src/graph.js";
const noise = process.argv.includes("--noise111");
const output = noise ? ".private/cap111/" : dir;
fs.mkdirSync(output, { recursive: true });
const b = await chromium.launch({ channel: process.env.CHANNEL || "chrome" });
const proof = [];
try {
  const p = await b.newPage({
    viewport: { width: 1440, height: 920 },
    acceptDownloads: true,
  });
  await p.context().setOffline(true);
  p.setDefaultTimeout(20000);
  p.on("dialog", (d) => d.accept());
  const ready = () =>
    p.waitForFunction(
      () =>
        document.querySelector("#activity")?.hidden &&
        document.querySelector("#frame")?.dataset.resolution === "full",
    );
  const click = async (selector) => {
    const ev = p.waitForEvent("download");
    await p.click(selector);
    const d = await ev,
      bytes = fs.readFileSync(await d.path());
    await d.delete();
    return bytes;
  };
  await p.goto(new URL("../../Raster.html", import.meta.url).href);
  await ready();
  for (const [key, id, v, params] of noise
    ? [
        ["D", 76, 2, {}],
        ["D", 76, 3, {}],
        ["S", 76, 3, { Size: 2 }],
      ]
    : [
        ["B", 61, 3, {}],
        ["C", 61, 3, { Contrast: 0 }],
        ["D", 76, 2, {}],
        ["B", 61, 2, {}],
        ["C", 61, 2, { Contrast: 0 }],
      ]) {
    for (const [mode, input] of [
      ["full", src],
      ["direct", scaled],
    ]) {
      const tag = key + v + "-" + mode;
      const l = { ...op(id, v, params), uid: "white-" + tag };
      const bytes =
        input === src ? fs.readFileSync(source + names[0]) : encode(input);
      const doc = pack(graph([l]), {
        name: tag + ".png",
        data: "data:image/png;base64," + Buffer.from(bytes).toString("base64"),
      });
      const event = p.waitForEvent("filechooser");
      await p.click("#open");
      await (
        await event
      ).setFiles({
        name: "test.project.json",
        mimeType: "application/json",
        buffer: Buffer.from(JSON.stringify(doc)),
      });
      await p.waitForFunction(
        (name) => document.querySelector("#filename").textContent === name,
        doc.source.name,
      );
      await ready();
      const verify = async (layer, suffix) => {
        await ready();
        const saved = JSON.parse(await click("#save"));
        assert.deepEqual(unpack(saved).g, graph([layer]));
        const preview = await p.locator("#result").evaluate(async (c) => {
          const im = c.getContext("2d").getImageData(0, 0, c.width, c.height);
          return Array.from(
            new Uint8Array(await crypto.subtle.digest("SHA-256", im.data)),
            (v) => v.toString(16).padStart(2, "0"),
          ).join("");
        });
        await p.click("#export");
        const bytes = await click("#go"),
          png = decode(bytes);
        assert.equal(hash(png.data), preview, tag + suffix);
        assert.equal(hash(run(input, layer).data), preview, tag + suffix);
        assert.deepEqual([png.width, png.height], [input.width, input.height]);
        if (!suffix) fs.writeFileSync(output + tag + "-download.png", bytes);
        proof.push({
          tag: tag + suffix,
          revision: layer.operatorVersion ?? 1,
          width: png.width,
          height: png.height,
          rgba: preview,
          png: hash(bytes),
        });
      };
      await verify(l, "");
      if (mode === "direct" && ((v === 3 && key === "C") || key === "D")) {
        await p.click("[data-op=reset]");
        await verify(resetOperator(structuredClone(l)), "-reset");
        await p.click("#undo");
        await verify(l, "-undo");
      }
      console.log(tag, proof.at(-1).rgba);
    }
  }
  fs.writeFileSync(
    noise ? output + "browser.json" : "qa/v101/white107/browser.json",
    JSON.stringify(
      {
        browser: b.version(),
        build: hash(fs.readFileSync("Raster.html")),
        proof,
      },
      null,
      1,
    ) + "\n",
  );
} finally {
  await b.close();
}
