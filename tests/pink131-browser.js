// Local QA only. The stock PNG lives in the private project, not the bundle.
import { chromium } from "playwright";
import { preview } from "vite";
import fs from "node:fs";
import assert from "node:assert/strict";
import { decode } from "fast-png";
import { sha } from "../scripts/capture/paper.js";
import { pack, unpack } from "../app/src/graph.js";
const dir = ".private/cap131/",
  root = ".private/capture/pink131/";
const { summary, key } = JSON.parse(fs.readFileSync(dir + "results.json"));
const tex = fs.readFileSync(".private/cap128/assets/" + key);
assert.equal(sha(tex), key);
const url = (b) => "data:image/png;base64," + b.toString("base64");
const embedded = { name: "Brush " + key.slice(0, 12) + ".png", data: url(tex) };
const tests = [
  ["Chart", "Pink-full", "after"],
  ["Photo", "Photo-Pink", "after"],
  ["Legacy", "Photo-Pink", "before"],
  ["Towel", "Photo-Paper-Towel", "after"],
  ["Warp", "Photo-D", "after"],
  ["Blur", "Photo-DT", "after"],
];
async function verify(web) {
  const server = web
    ? await preview({
        root: "app",
        build: { outDir: "../dist" },
        preview: { host: "127.0.0.1", port: 5366, strictPort: true },
      })
    : null;
  let browser;
  try {
    browser = await chromium.launch({ channel: "chrome" });
    const page = await browser.newPage({
      viewport: { width: 1440, height: 920 },
    });
    const errors = [],
      results = {};
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("dialog", (d) => d.accept());
    await page.context().setOffline(!web);
    page.setDefaultTimeout(20000);
    const ready = async () =>
      page.waitForFunction(
        () =>
          document.querySelector("#activity")?.hidden &&
          document.querySelector("#frame")?.dataset.resolution === "full",
      );
    await page.goto(
      web
        ? server.resolvedUrls.local[0]
        : new URL("../Raster.html", import.meta.url).href,
    );
    await ready();
    async function load(doc) {
      const [fc] = await Promise.all([
        page.waitForEvent("filechooser"),
        page.click("#open"),
      ]);
      await fc.setFiles({
        name: "local.project.json",
        mimeType: "application/json",
        buffer: Buffer.from(JSON.stringify(doc)),
      });
      await page.waitForFunction(
        (name) => document.querySelector("#filename").textContent === name,
        doc.source.name,
      );
      await ready();
    }
    async function download(selector) {
      const [f] = await Promise.all([
        page.waitForEvent("download"),
        page.click(selector),
      ]);
      const bytes = fs.readFileSync(await f.path());
      await f.delete();
      return bytes;
    }
    async function check(tag, expected) {
      const canvas = await page
        .locator("#result")
        .evaluate((c) => c.toDataURL().split(",")[1]);
      const data = decode(Buffer.from(canvas, "base64")).data;
      await page.selectOption("#quickFormat", "png");
      await page.click("#export");
      const bytes = await download("#go");
      const hash = sha(decode(bytes).data);
      results[tag] = { hash, preview: sha(data), expected };
      console.log(
        web ? "web" : "file",
        tag,
        hash.slice(0, 12),
        expected.slice(0, 12),
      );
      assert.equal(hash, sha(data), tag + " preview");
      assert.equal(hash, expected, tag + " node");
    }
    for (const [tag, name, state] of tests) {
      const r = summary.find((e) => e.tag === name),
        { g, rgba } = r[state];
      const b = fs.readFileSync(
        root + (tag === "Chart" ? "raster-holdout.png" : "raster-photo118.png"),
      );
      assert.equal(sha(decode(b).data), r.input);
      const doc = pack(g, { name: tag + ".png", data: url(b) });
      if (JSON.stringify(g).includes(key)) doc.assets = { [key]: embedded };
      await load(doc);
      await check(tag, rgba);
      if (tag === "Photo") {
        const bytes = await download("#save");
        const reopened = JSON.parse(bytes);
        assert.deepEqual(Object.keys(reopened.assets), [key]);
        assert.equal(
          sha(Buffer.from(reopened.assets[key].data.split(",")[1], "base64")),
          key,
        );
        assert.deepEqual(
          unpack(reopened).g.layers[0].layers.map((l) => l.operatorVersion),
          g.layers[0].layers.map((l) => l.operatorVersion),
        );
        if (!web)
          fs.writeFileSync(dir + "Pink-CAP131.project.json", bytes, {
            mode: 0o600,
          });
        reopened.source.name = "Reopened.png";
        await load(reopened);
        await check("Reopened", rgba);
      }
    }
    assert.deepEqual(errors, []);
    fs.writeFileSync(
      dir + (web ? "web" : "offline") + ".json",
      JSON.stringify(results, null, 2),
    );
    return results;
  } finally {
    await browser?.close();
    await server?.close();
  }
}
const a = await verify(false);
assert.deepEqual(await verify(true), a);
