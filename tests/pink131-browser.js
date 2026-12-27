// Compare CAP131 embedded QA projects and the CAP132 bundled stock path.
import { chromium } from "playwright";
import { preview } from "vite";
import fs from "node:fs";
import assert from "node:assert/strict";
import { decode } from "fast-png";
import { sha } from "../scripts/capture/paper.js";
import { pack, unpack } from "../app/src/graph.js";
const bloomOnly = process.argv.includes("--bloom133");
const integrated = bloomOnly || process.argv.includes("--integrated");
const baselineDir = integrated ? ".private/cap132/" : ".private/cap131/",
  dir = bloomOnly ? ".private/cap133/" : baselineDir,
  root = ".private/capture/pink131/";
const { summary, key: embeddedKey } = JSON.parse(
  fs.readFileSync(baselineDir + "results.json"),
);
const key = integrated
  ? summary
      .find((r) => r.tag === "Photo-Pink")
      .after.g.layers[0].layers[0].params.Scan.split(":")[2]
  : embeddedKey;
const tex = fs.readFileSync(
  integrated ? "app/src/mix/" + key + ".png" : ".private/cap128/assets/" + key,
);
assert.equal(sha(tex), key);
const url = (b) => "data:image/png;base64," + b.toString("base64");
const embedded = { name: "Brush " + key.slice(0, 12) + ".png", data: url(tex) };
const tests = bloomOnly
  ? [
      ["Photo", "Photo-Pink", "after"],
      ["Old MSX", "bloom132-mode7", "after"],
      ["Tone 7", "MSX", "after"],
    ]
  : [
      ["Chart", integrated ? "Pink" : "Pink-full", "after"],
      ["Photo", "Photo-Pink", "after"],
      ["Legacy", "Photo-Pink", "before"],
      ["Towel", integrated ? "Towel" : "Photo-Paper-Towel", "after"],
      ["Warp", "Photo-D", "after"],
      ["Blur", "Photo-DT", "after"],
      ...(integrated ? [["LED", "LED-BG", "after"]] : []),
    ];
if (bloomOnly) {
  const { resolveFactory } = await import("../app/src/recipes.js");
  const { graph } = await import("../app/src/graph.js");
  const n = resolveFactory("preset:msx ascii").node.layers.find(
    (l) => l.id === 24,
  );
  const held = JSON.parse(fs.readFileSync(dir + "results.json")).find(
    (r) => r.batch === "hold133",
  );
  const photo = summary.find((r) => r.tag === "Photo-Pink");
  const { approval } = JSON.parse(fs.readFileSync("qa/v101/ledger133.json"));
  assert.equal(photo.after.rgba, approval.rgba);
  assert.equal(held.input, approval.input.sha256);
  summary.push({
    tag: "MSX",
    input: photo.input,
    after: { g: graph([n]), rgba: held.after.rgba },
  });
}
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
        (tag === "Old MSX" ? ".private/capture/bloom132/" : root) +
          (["Chart", "LED", "Old MSX"].includes(tag)
            ? "raster-holdout.png"
            : "raster-photo118.png"),
      );
      assert.equal(sha(decode(b).data), r.input);
      const doc = pack(g, { name: tag + ".png", data: url(b) });
      if (JSON.stringify(g).includes('"' + key + '"'))
        doc.assets = { [key]: embedded };
      await load(doc);
      await check(tag, rgba);
      if (tag === "Photo") {
        const bytes = await download("#save");
        const reopened = JSON.parse(bytes);
        if (integrated) {
          assert.deepEqual(Object.keys(reopened.assets ?? {}), []);
          assert.equal(
            JSON.stringify(unpack(reopened).g).split("stock:sha256:" + key)
              .length - 1,
            3,
          );
        } else {
          assert.deepEqual(Object.keys(reopened.assets), [key]);
          assert.equal(
            sha(Buffer.from(reopened.assets[key].data.split(",")[1], "base64")),
            key,
          );
        }
        assert.deepEqual(
          unpack(reopened).g.layers[0].layers.map((l) => l.operatorVersion),
          g.layers[0].layers.map((l) => l.operatorVersion),
        );
        if (!web)
          fs.writeFileSync(
            dir +
              (bloomOnly
                ? "Pink-CAP133.project.json"
                : integrated
                  ? "Pink-CAP132.project.json"
                  : "Pink-CAP131.project.json"),
            bytes,
            {
              mode: 0o600,
            },
          );
        reopened.source.name = "Reopened.png";
        await load(reopened);
        await check("Reopened", rgba);
      }
    }
    if (integrated) {
      await page.click("#clear");
      await ready();
      await page.click("[data-tool=explore]");
      await page.click("#effects");
      await page.locator("[data-key=e24]").first().click();
      await ready();
      const saveGraph = async () =>
        unpack(JSON.parse(await download("#save"))).g;
      const added = await saveGraph();
      assert.equal(added.layers[0].operatorVersion, 4);
      const amount = page
        .locator('input[type=number][data-field="params.Intensity"]')
        .first();
      await amount.fill("0");
      await amount.press("Enter");
      await ready();
      assert.equal((await saveGraph()).layers[0].params.Intensity, 0);
      await page.click("[data-op=reset]");
      await ready();
      assert.deepEqual(
        (await saveGraph()).layers[0].params,
        added.layers[0].params,
      );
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
