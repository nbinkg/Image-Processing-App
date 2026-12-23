import {
  root as resultsRoot,
  scratch,
  identity,
  artifact,
  hash,
} from "../scripts/case.js";
fs.mkdirSync(resultsRoot, { recursive: true });
import { chromium } from "playwright";
import fs from "node:fs";
import { decode } from "fast-png";
import { catalog as recipes } from "../app/src/recipes.js";
import { specs } from "../app/src/spec.js";
import { layer, unpack } from "../app/src/graph.js";
import assert from "node:assert/strict";
import { sha } from "../scripts/lock.js";
let browser = await chromium.launch({
  channel: process.env.CHANNEL || "chrome",
});
try {
  const fixture = "samples/orbital.png";
  const { source, results } = JSON.parse(
    fs.readFileSync(resultsRoot + "workers.json"),
  ).rows.orbital;
  assert.equal(source, sha(fs.readFileSync(fixture)));
  const checkpoint = resultsRoot + "catalog.partial.json";
  const build = sha(fs.readFileSync("Raster.html"));
  const workers = sha(fs.readFileSync(resultsRoot + "workers.json"));
  const stamp = { build, workers, source, chrome: browser.version() };
  let checks = {},
    items = [...recipes, ...specs];
  if (process.argv.includes("--resume") && fs.existsSync(checkpoint)) {
    const partial = JSON.parse(fs.readFileSync(checkpoint));
    assert.deepEqual(partial.stamp, stamp);
    checks = partial.checks;
  }
  for (let start = 0; start < items.length; start += 12) {
    if (items.slice(start, start + 12).every((r) => checks[r.ref])) continue;
    if (start && start % 36 === 0) {
      await browser.close();
      browser = await chromium.launch({
        channel: process.env.CHANNEL || "chrome",
      });
    }
    const p = await browser.newPage({
      acceptDownloads: true,
      viewport: { width: 1400, height: 850 },
    });
    await p.context().setOffline(true);
    let errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    await p.goto(new URL("../Raster.html", import.meta.url).href);
    const click = (s) =>
      p
        .locator(s)
        .first()
        .evaluate((el) => el.click());
    // Exercise the browser download, including the object URL and file bytes.
    const download = async (selector) => {
      let file;
      for (let attempt = 0; attempt < 3 && !file; attempt++) {
        let event = p
          .waitForEvent("download", { timeout: 5000 })
          .catch(() => null);
        await p.locator(selector).first().click();
        file = await event;
        if (!file) {
          console.log("retry", selector, attempt);
          if (selector === "#go" && !(await p.locator("#modal").isVisible()))
            await click("#export");
        }
      }
      assert.ok(file, "Missing download " + selector);
      const result = fs.readFileSync(await file.path());
      await file.delete();
      return result;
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
    for (let r of items.slice(start, start + 12)) {
      console.log("checking", r.ref);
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
      await p.locator(selector).first().click();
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
          delete l.look;
          for (const m of l.masks) {
            assert.ok(m.uid);
            delete m.uid;
          }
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
    fs.writeFileSync(checkpoint + ".tmp", JSON.stringify({ stamp, checks }));
    fs.renameSync(checkpoint + ".tmp", checkpoint);
  }
  assert.equal(Object.keys(checks).length, 221);
  fs.writeFileSync(
    resultsRoot + "catalog.json",
    JSON.stringify({ downloads: true, ...stamp, checks }, null, 2),
  );
  fs.rmSync(checkpoint, { force: true });
  console.log(
    "PASS 220 project downloads, 220 PNG downloads, 1 motion-only disabled",
  );
} finally {
  await browser.close();
}
