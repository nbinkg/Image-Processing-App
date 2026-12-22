import { chromium } from "playwright";
import fs from "node:fs";
import { decode } from "fast-png";
import { recipes } from "../app/src/recipes.js";
import { specs } from "../app/src/spec.js";
import { layer, unpack } from "../app/src/graph.js";
import assert from "node:assert/strict";
import { sha } from "../scripts/lock.js";
const browser = await chromium.launch({
  channel: process.env.CHANNEL || "chrome",
});
try {
  const fixture = "samples/orbital.png";
  const { source, results } = JSON.parse(fs.readFileSync("qa/v2/workers.json"))
    .rows.orbital;
  assert.equal(source, sha(fs.readFileSync(fixture)));
  let checks = {},
    items = [...recipes, ...specs];
  for (let start = 0; start < items.length; start += 40) {
    const p = await browser.newPage({ viewport: { width: 1400, height: 850 } });
    await p.context().setOffline(true);
    let errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    await p.goto(new URL("../Raster.html", import.meta.url).href);
    const click = (s) =>
      p
        .locator(s)
        .first()
        .evaluate((el) => el.click());
    // Capture each final Blob at the offline download boundary. Separate
    // Playwright suites verify actual filesystem downloads and media ZIPs.
    await p.evaluate(() => {
      HTMLAnchorElement.prototype.click = function () {
        if (!this.download) throw Error("Unexpected navigation");
        window.pendingOutput = fetch(this.href)
          .then((r) => r.blob())
          .then(
            (blob) =>
              new Promise((resolve) => {
                let reader = new FileReader();
                reader.onload = () => resolve(reader.result);
                reader.readAsDataURL(blob);
              }),
          );
      };
    });
    const download = async (selector) => {
      await p.evaluate(() => (window.pendingOutput = null));
      await click(selector);
      await p.waitForFunction(() => !!window.pendingOutput, null, {
        timeout: 8000,
      });
      const result = await p.evaluate(() => window.pendingOutput);
      return Buffer.from(result.split(",")[1], "base64");
    };
    const wait = () =>
      p.waitForFunction(
        () =>
          document.querySelector("#activity").hidden &&
          document.querySelector("#size").textContent,
      );
    await wait();
    let request = p.waitForEvent("filechooser");
    await click("#import");
    await (await request).setFiles(fixture);
    await p.waitForFunction(
      () => document.querySelector("#filename").textContent === "orbital.png",
    );
    await wait();
    await click("[data-tool=explore]");
    for (let r of items.slice(start, start + 40)) {
      if (Object.keys(checks).length % 10 === 0) console.log("checking", r.ref);
      if (r.id === 0 || (start >= recipes.length && r === items[start]))
        await click("#effects");
      const selector =
        '[data-key="' + (r.node ? "p" + r.number : "e" + r.id) + '"]';
      if (r.id === 37) {
        assert.ok(await p.locator(selector).isDisabled());
        checks[r.ref] = { status: "motion-only" };
        continue;
      }
      await click("#clear");
      await click(selector);
      await wait();
      let project = JSON.parse(await download("#save"));
      let { g } = unpack(project);
      let nodes = g.layers,
        ids = new Set();
      function strip(list) {
        for (let l of list) {
          assert.ok(l.uid && !ids.has(l.uid), r.ref);
          ids.add(l.uid);
          delete l.uid;
          if (l.layers) strip(l.layers);
        }
      }
      strip(nodes);
      assert.deepEqual(nodes, [r.node || layer(r.id)], r.ref);
      await click("#export");
      let img = decode(await download("#go"));
      assert.equal(img.width, 240);
      assert.equal(img.height, 96);
      assert.equal(sha(img.data), results[r.ref].hash, r.ref);
      checks[r.ref] = {
        instances: ids.size,
        stack: sha(JSON.stringify(nodes)),
        rgba: sha(img.data),
      };
      if (ids.size > 10 || Object.keys(checks).length % 25 === 0)
        console.log(Object.keys(checks).length, r.ref);
    }
    assert.deepEqual(errors, []);
    await p.close();
  }
  fs.writeFileSync(
    "qa/v2/catalog.json",
    JSON.stringify({ chrome: browser.version(), source, checks }, null, 2),
  );
  console.log("PASS 218 project blobs, 218 PNG blobs, 1 motion-only disabled");
} finally {
  await browser.close();
}
