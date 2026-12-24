// Local QA preset only. Never added to the shipped factory.
import fs from "node:fs";
import { chromium } from "playwright";
import assert from "node:assert/strict";
import { decode } from "fast-png";
import { op, source, names, dir } from "./fixtures.js";
import { hash } from "../echo/fixtures.js";
import { graph, pack } from "../../app/src/graph.js";
const l = op(61, 3);
delete l.slot;
const path = dir + "White-v3-test.preset.json";
fs.writeFileSync(path, JSON.stringify(pack(graph([l])), null, 2) + "\n");
const b = await chromium.launch({ channel: "chrome" });
try {
  const p = await b.newPage({
    viewport: { width: 1440, height: 900 },
    acceptDownloads: true,
  });
  await p.context().setOffline(true);
  p.setDefaultTimeout(15000);
  p.on("dialog", (d) => d.accept());
  await p.goto(new URL("../../Raster.html", import.meta.url).href);
  const ready = () =>
    p.waitForFunction(
      () =>
        document.querySelector("#activity")?.hidden &&
        document.querySelector("#frame")?.dataset.resolution === "full",
    );
  const load = async (id, f) => {
    const ev = p.waitForEvent("filechooser");
    await p.click(id);
    await (await ev).setFiles(f);
  };
  await ready();
  await p.click("#clear");
  await load("#open", source + names[0]);
  await p.waitForFunction(
    (n) => document.querySelector("#filename").textContent === n,
    names[0],
  );
  await ready();
  await p.click('[data-tool="explore"]');
  await p.click("#presets");
  await load("#loadpreset", path);
  await p.waitForSelector('[data-path="0.0"]');
  await ready();
  await p.click("#export");
  const pending = p.waitForEvent("download");
  await p.click("#go");
  const png = decode(fs.readFileSync(await (await pending).path()));
  assert.equal(
    hash(png.data),
    hash(decode(fs.readFileSync(dir + "B3-full-download.png")).data),
  );
  console.log("Preset import PNG", hash(png.data));
  await p.goto(new URL("../../" + dir + "compare.html", import.meta.url).href);
  for (const id of ["#full", "#direct"]) {
    await p.check(id);
    await p.check("#one");
    assert.equal(await p.locator("img:visible").count(), 12);
    assert.ok(
      await p
        .locator("img")
        .evaluateAll((list) =>
          list.every((x) => x.naturalWidth === 576 && x.naturalHeight === 720),
        ),
    );
  }
  console.log("Gallery: both routes verified");
} finally {
  await b.close();
}
