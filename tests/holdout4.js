// Visible, opaque post-freeze artwork. Compare full canvas and real downloads.
// Also report differences between the native Canvas implementation and Chrome.
import fs from "node:fs";
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { decode } from "fast-png";
import { recipes } from "../app/src/recipes.js";
import { graph } from "../app/src/graph.js";
import { identity, root, artifact, hash, report } from "../scripts/case.js";
const fresh = process.argv.includes("--new"),
  file = fresh ? "samples/kite6.png" : "samples/tidal4.png",
  input = hash(fs.readFileSync(file)),
  rows = [];
const cases = JSON.parse(fs.readFileSync(root + "outcome.json")).filter(
  (c) => c.input === input && c.repeat === 1,
);
assert.equal(cases.length, 17);
const browser = await chromium.launch({
  channel: process.env.CHANNEL || "chrome",
});
try {
  const p = await browser.newPage({
    acceptDownloads: true,
    viewport: { width: 1440, height: 900 },
  });
  const click = (s) => p.locator(s).first().click();
  await p.context().setOffline(true);
  await p.goto(new URL("../Raster.html", import.meta.url).href);
  const ready = () =>
    p.waitForFunction(
      () =>
        document.querySelector("#activity").hidden &&
        document.querySelector("#frame").dataset.resolution === "full" &&
        document.querySelector("#size").textContent,
    );
  await ready();
  const chooser = p.waitForEvent("filechooser");
  await click("#replace");
  await (await chooser).setFiles(file);
  await p.waitForFunction(
    (name) => document.getElementById("filename").textContent === name,
    file.split("/").pop(),
  );
  await ready();
  for (const row of cases) {
    const r = recipes.find((r) => r.ref === row.id);
    const meta = identity(r.ref, input, graph([r.node]), 320, 480);
    assert.equal(meta.key, row.key);
    await click("#clear");
    await click("[data-tool=explore]");
    await click("[data-key=p" + r.number + "]");
    await p.waitForSelector('[data-path="0.0"]');
    await ready();
    const canvas = await p.locator("#result").evaluate(async (c) => {
      const rgba = c
        .getContext("2d")
        .getImageData(0, 0, c.width, c.height).data;
      return [...new Uint8Array(await crypto.subtle.digest("SHA-256", rgba))]
        .map((x) => x.toString(16).padStart(2, "0"))
        .join("");
    });
    await click("#export");
    const wait = p.waitForEvent("download");
    await click("#go");
    const bytes = fs.readFileSync(await (await wait).path());
    const png = decode(bytes);
    assert.deepEqual([png.width, png.height, png.channels], [320, 480, 4]);
    const rgba = hash(png.data);
    artifact(meta, "offline", bytes);
    const same = rgba === canvas;
    rows.push({
      ...meta,
      rgba,
      canvas,
      previewEqual: same,
      nodeEqual: row.hash === rgba,
      reference: "BLOCKED_REFERENCE",
    });
    console.log(r.ref, "full canvas", same, "Node", row.hash === rgba);
  }
  report(fresh ? "kite-ui.json" : "tidal-ui.json", {
    browser: browser.version(),
    rows,
  });
  assert.ok(rows.every((c) => c.previewEqual));
} finally {
  await browser.close();
}
