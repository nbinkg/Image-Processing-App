// Run after build. Exercise actual offline Add, Reset, canvas, save and downloaded PNG.
import fs from "node:fs";
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { graph, layer, pack, unpack } from "../app/src/graph.js";
import { render } from "../app/src/render.js";
import { specs } from "../app/src/spec.js";
import { ramp } from "../scripts/capture/solo119.js";
import { sha, png } from "../scripts/capture/paper.js";
const b = await chromium.launch({ channel: "chrome" });
try {
  const p = await b.newPage({
    viewport: { width: 1440, height: 920 },
    acceptDownloads: true,
  });
  await p.context().setOffline(true);
  p.on("dialog", (d) => d.accept());
  p.setDefaultTimeout(8000);
  const ready = () =>
    p.waitForFunction(
      () =>
        document.querySelector("#activity")?.hidden &&
        document.querySelector("#frame")?.dataset.resolution === "full",
    );
  const download = async (s) => {
    const [dl] = await Promise.all([p.waitForEvent("download"), p.click(s)]);
    const bytes = fs.readFileSync(await dl.path());
    await dl.delete();
    return bytes;
  };
  await p.goto(new URL("../Raster.html", import.meta.url).href);
  await ready();
  const bytes = ramp(),
    src = png(bytes);
  for (const [id, params] of [
    [58, { Grain: 0.71 }],
    [60, { Frequency: 121 }],
    [6, { RR: 0.06 }],
    [11, { Repeat: 3, Shift: 0.28 }],
    [13, { Mode: "Source Edge", Outline: 3, Offset: 1, Distance: 16 }],
  ]) {
    if (process.argv.length > 2 && !process.argv.slice(2).includes(String(id)))
      continue;
    const op = layer(id, params, { uid: "wave-" + id });
    if ([58, 60].includes(id)) op.operatorVersion = 2;
    const doc = pack(graph([op]), {
      name: id + ".png",
      data: "data:image/png;base64," + bytes.toString("base64"),
    });
    const [picker] = await Promise.all([
      p.waitForEvent("filechooser"),
      p.click("#open"),
    ]);
    await picker.setFiles({
      name: "wave.project.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(doc)),
    });
    await p.waitForFunction(
      (name) => document.querySelector("#filename").textContent === name,
      doc.source.name,
    );
    const check = async (tag, expected) => {
      await ready();
      const saved = unpack(JSON.parse(await download("#save"))).g;
      assert.equal(saved.layers.length, 1);
      const l = saved.layers[0];
      assert.equal(l.id, id);
      assert.equal(l.operatorVersion, expected.operatorVersion);
      assert.deepEqual(l.params, expected.params);
      const hash = sha(render(src, saved).data);
      const canvas = await p
        .locator("#result")
        .evaluate((c) => c.toDataURL().split(",")[1]);
      assert.equal(sha(png(Buffer.from(canvas, "base64")).data), hash);
      await p.selectOption("#quickFormat", "png");
      await p.click("#export");
      assert.equal(sha(png(await download("#go")).data), hash);
      console.log(id, tag, hash);
    };
    await check("open", op);
    await p.click("[data-op=reset]");
    await check("reset", layer(id));
    await p.click("#undo");
    await check("undo", op);
    await p.click("#clear");
    await ready();
    await p.click("#effects");
    await p.fill("#query", specs[id].name);
    await p.click("[data-key=e" + id + "]");
    await check("add", layer(id));
  }
} finally {
  await b.close();
}
