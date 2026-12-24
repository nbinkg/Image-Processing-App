// Real file:// builds. No HTTP, no request to the reference service.
import { chromium } from "playwright";
import { decode } from "fast-png";
import { dir, hash, file, read, score, resize } from "./fixtures.js";
import assert from "node:assert/strict";
import fs from "node:fs";
const browser = await chromium.launch({ channel: "chrome" });
const results = [];
try {
  for (const tag of ["before", "after"]) {
    const page = await browser.newPage({
      viewport: { width: 1440, height: 1000 },
      acceptDownloads: true,
    });
    await page.context().setOffline(true);
    page.setDefaultTimeout(20000);
    const html = tag === "before" ? dir + "old/Raster.html" : "Raster.html";
    const build = hash(fs.readFileSync(html));
    const rows = JSON.parse(fs.readFileSync(dir + tag + ".json")).rows;
    const ready = async () =>
      page.waitForFunction(
        () =>
          document.querySelector("#activity").hidden &&
          document.querySelector("#frame").dataset.resolution === "full",
      );
    const click = (s) => page.locator(s).first().click();
    const upload = async (s, f) => {
      const p = page.waitForEvent("filechooser");
      await click(s);
      await (await p).setFiles(f);
    };
    const download = async (s) => {
      const p = page.waitForEvent("download");
      await click(s);
      return fs.readFileSync(await (await p).path());
    };
    await page.goto(new URL("../../" + html, import.meta.url).href);
    await ready();
    await upload("#replace", file(0));
    await page.waitForFunction(() =>
      document.querySelector("#filename").textContent.includes("Pasted"),
    );
    await ready();
    await click("#clear");
    await click("[data-tool=explore]");
    await click("[data-key=p6]");
    await page.waitForSelector('[data-path="0.0"]');
    await ready();
    const save = await download("#save");
    const doc = JSON.parse(save);
    assert.equal(doc.layers.at(-1).name, "Echo");
    const reference = read(dir + tag + "-full-size.png");
    for (let state of ["applied", "reopened"]) {
      if (state === "reopened") {
        await click("#clear");
        await upload("#open", {
          name: "echo.project.json",
          mimeType: "application/json",
          buffer: save,
        });
        await page.waitForSelector('[data-path="0.0"]');
        await ready();
      }
      const preview = await page.locator("#result").evaluate(async (canvas) => {
        const a = canvas
          .getContext("2d")
          .getImageData(0, 0, canvas.width, canvas.height);
        return Array.from(
          new Uint8Array(await crypto.subtle.digest("SHA-256", a.data)),
          (v) => v.toString(16).padStart(2, "0"),
        ).join("");
      });
      await page.selectOption("#quickFormat", "png");
      await click("#export");
      const png = await download("#go");
      const out = decode(png);
      fs.writeFileSync(dir + tag + "-download-" + state + ".png", png);
      assert.deepEqual([out.width, out.height], [1113, 1483]);
      const digest = hash(out.data);
      const channels = out.data.filter(
        (x, i) => x !== reference.data[i],
      ).length;
      const metric = score(resize(out, false), read(file(5)));
      const result = { tag, state, build, preview, digest, channels, metric };
      results.push(result);
      console.log(tag, state, digest, channels, metric.mae);
      assert.equal(preview, digest);
      if (state === "reopened") assert.equal(digest, results.at(-2).digest);
    }
    await page.evaluate(() => {
      window.echoJob = new Worker(window.__RASTER_OFFLINE__.worker);
    });
    for (const row of rows.filter((x) => x.mode === "small")) {
      const response = await page.evaluate(
        async ({ graph, source }) => {
          const job = window.echoJob;
          const run = (msg) =>
            new Promise((resolve, reject) => {
              job.onmessage = ({ data }) =>
                data.error ? reject(Error(data.error)) : resolve(data);
              job.postMessage(msg);
            });
          const { img } = await run({ source, graph });
          const { blob } = await run({ graph, options: { format: "png" } });
          return {
            png: Array.from(new Uint8Array(await blob.arrayBuffer())),
            preview: Array.from(
              new Uint8Array(await crypto.subtle.digest("SHA-256", img.data)),
              (v) => v.toString(16).padStart(2, "0"),
            ).join(""),
          };
        },
        {
          graph: row.g,
          source: {
            name: "source.png",
            data:
              "data:image/png;base64," +
              fs.readFileSync(dir + "bilinear.png").toString("base64"),
          },
        },
      );
      const digest = hash(decode(Uint8Array.from(response.png)).data);
      assert.equal(digest, response.preview);
      const actual = decode(Uint8Array.from(response.png)).data,
        expected = read(dir + tag + "-small-" + row.n + ".png").data;
      const channels = actual.filter((v, i) => v !== expected[i]).length;
      results.push({ tag, n: row.n, digest, channels });
      console.log(tag, row.n, channels);
    }
    await page.evaluate(() => window.echoJob.terminate());
    await page.close();
  }
} finally {
  fs.writeFileSync(
    dir + "offline.json",
    JSON.stringify({ chrome: browser.version(), results }, null, 1),
  );
  await browser.close();
}
