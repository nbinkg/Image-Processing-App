import {
  root as resultsRoot,
  scratch,
  identity,
  artifact,
  hash,
} from "../scripts/case.js";
fs.mkdirSync(resultsRoot, { recursive: true });
import { chromium } from "playwright";
import { decode } from "fast-png";
import fs from "node:fs";
import { sha } from "../scripts/lock.js";
import { recipes } from "../app/src/recipes.js";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: process.env.CHANNEL || "chrome",
});
const expected = JSON.parse(fs.readFileSync(resultsRoot + "workers.json")).rows;
try {
  let page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  page.on("dialog", async (d) => {
    assert.match(d.message(), /converted copy/);
    await d.accept();
  });
  await page.context().setOffline(true);
  await page.goto(new URL("../Raster.html", import.meta.url).href);
  const click = (s) => page.locator(s).first().click();
  const upload = async (s, f) => {
    let chooser = page.waitForEvent("filechooser");
    await click(s);
    await (await chooser).setFiles("samples/" + f);
  };
  const ready = async () =>
    page.waitForFunction(
      () =>
        document.getElementById("size").textContent &&
        document.getElementById("activity").hidden,
    );
  await ready();
  fs.mkdirSync(scratch, { recursive: true });
  for (const [selector, sample, ref] of [
    ["#open", "Echo-v6.project.json", "preset:echo"],
    ["#loadpreset", "Shift-v6.preset.json", "preset:shift"],
  ]) {
    if (selector === "#loadpreset") await click("#clear");
    await upload(selector, sample);
    await page.waitForSelector('[data-path="0.0"]');
    await page.waitForFunction(
      () => document.getElementById("filename").textContent === "atlas3.png",
    );
    await ready();
    await click("#export");
    const req = page.waitForEvent("download");
    await click("#go");
    const file = await req;
    const img = decode(fs.readFileSync(await file.path()));
    assert.equal(sha(img.data), expected.atlas3.results[ref].hash);
    console.log("PASS sample", sample, sha(img.data));
  }
  for (let key of ["offset", "orbital", "atlas3"]) {
    let src = expected[key];
    if (key === "offset") {
      await upload("#open", "Echo-v2.project.json");
      await page.waitForSelector("[data-handle=Move]");
    } else {
      await upload("#replace", key + ".png");
    }
    await page.waitForFunction(
      (key) => document.getElementById("filename").textContent === key + ".png",
      key,
    );
    await ready();
    if (key === "offset") {
      // Validate legacy masks and scan conversion separately from today's factories.
      await click("#clear");
      await upload("#loadpreset", "Abstract-Comics-v2.preset.json");
      await page.waitForSelector('[data-path="0.0.4"]');
      await ready();
    }
    for (let i of [6, 1, 5, 2, 3, 4]) {
      let r = recipes[i - 1];
      await click("#clear");
      await click("[data-tool=explore]");
      await click("[data-key=p" + i + "]");
      await ready();
      await click("#export");
      const req = page.waitForEvent("download");
      await click("#go");
      const file = await req;
      const img = decode(fs.readFileSync(await file.path()));
      assert.equal(img.width, src.width);
      assert.equal(img.height, src.height);
      assert.equal(sha(img.data), src.results[r.ref].hash);
      artifact(
        identity(
          r.ref,
          src.source,
          {
            version: 6,
            renderer: "raster-6",
            layers: [r.node],
            crop: [0, 0, 1, 1],
          },
          src.width,
          src.height,
        ),
        "artwork",
        fs.readFileSync(await file.path()),
      );
      console.log(key, r.ref, sha(img.data));
    }
  }
} finally {
  await browser.close();
}
