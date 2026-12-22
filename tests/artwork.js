import { chromium } from "playwright";
import { decode } from "fast-png";
import fs from "node:fs";
import { sha } from "../scripts/lock.js";
import { recipes } from "../app/src/recipes.js";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: process.env.CHANNEL || "chrome",
});
const expected = JSON.parse(fs.readFileSync("qa/v2/workers.json")).rows;
try {
  let page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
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
  for (let key of ["offset", "orbital"]) {
    let src = expected[key];
    if (key === "offset") {
      await upload("#open", "Echo-v2.project.json");
      await page.waitForSelector("[data-handle=Move]");
    } else {
      await upload("#replace", "orbital.png");
    }
    await page.waitForFunction(
      (key) => document.getElementById("filename").textContent === key + ".png",
      key,
    );
    await ready();
    for (let i of [6, 1, 5]) {
      let r = recipes[i - 1];
      if (i !== 6 || key === "orbital") {
        await click("#clear");
        if (i === 5) {
          await upload("#loadpreset", "Abstract-Comics-v2.preset.json");
          await page.waitForSelector('[data-path="0.0.4"]');
        } else await click("[data-key=p" + i + "]");
      }
      await ready();
      await click("#export");
      const req = page.waitForEvent("download");
      await click("#go");
      const file = await req;
      const img = decode(fs.readFileSync(await file.path()));
      assert.equal(img.width, src.width);
      assert.equal(img.height, src.height);
      assert.equal(sha(img.data), src.results[r.ref].hash);
      await file.saveAs("qa/v2/" + key + "-" + i + ".png");
      console.log(key, r.ref, sha(img.data));
    }
  }
} finally {
  await browser.close();
}
