// Run after build. Exercise actual offline Add, Reset, canvas, save and downloaded PNG.
import fs from "node:fs";
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { graph, layer, pack, unpack } from "../app/src/graph.js";
import { render } from "../app/src/render.js";
import { specs } from "../app/src/spec.js";
import { ramp } from "../scripts/capture/solo119.js";
import { sha, png } from "../scripts/capture/paper.js";
const paper = process.argv.slice(2).includes("61");
if (paper) await (await import("../scripts/capture/stock121.js")).stocks();
const grain = process.argv.includes("--grain");
if (grain || process.argv.includes("58") || process.argv.length === 2) {
  const { prepareRiso } = await import("../app/src/risoStock.js");
  await prepareRiso(
    [layer(58, {}, { operatorVersion: 3 })],
    (await import("../scripts/capture/stock121.js")).decodeStock,
  );
}
const photo =
  paper && process.argv.includes("--photo")
    ? (await import("../scripts/capture/paper121.js")).paper121(true)
    : null;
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
  const bytes = photo
      ? fs.readFileSync(photo.root + "/" + photo.data.input.file)
      : ramp(),
    src = photo
      ? png(bytes, photo.data.input.width, photo.data.input.height)
      : png(bytes);
  const decoded = (data) => png(data, src.width, src.height);
  for (const [id, params] of [
    ...(photo
      ? photo.data.cases
          .slice(1)
          .map((r) => [61, r.target.graph.layers[0].params])
      : paper
        ? [
            [
              61,
              {
                Mode: "White",
                Brightness: 0.09,
                TextureScale: 1.62,
                Contrast: 1.56,
              },
            ],
            [
              61,
              {
                Mode: "Black",
                Brightness: -0.09,
                TextureScale: 3,
                Distortion: 0.5,
              },
            ],
          ]
        : []),
    ...(process.argv.includes("76") ? [[76, { Amount: 0.6 }]] : []),
    ...(process.argv.includes("25") ? [[25, { Radius: 0.45 }]] : []),
    [58, { Grain: 0.71 }],
    [60, { Frequency: 121 }],
    [6, { RR: 0.06 }],
    [11, { Repeat: 3, Shift: 0.28 }],
    [13, { Mode: "Source Edge", Outline: 3, Offset: 1, Distance: 16 }],
  ]) {
    if (process.argv.length > 2 && !process.argv.slice(2).includes(String(id)))
      continue;
    const op = layer(id, params, {
      uid: "wave-" + id,
      ...(id === 25 ? { operatorVersion: undefined } : {}),
    });
    if (id === 25) delete op.operatorVersion;
    if (id === 61) assert.equal(op.operatorVersion, 6);
    if ([58, 60].includes(id)) op.operatorVersion = id === 58 && grain ? 3 : 2;
    const doc = pack(graph([op]), {
      name: id + (id === 61 ? params.Mode : "") + ".png",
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
      assert.equal(sha(decoded(Buffer.from(canvas, "base64")).data), hash);
      await p.selectOption("#quickFormat", "png");
      await p.click("#export");
      assert.equal(sha(decoded(await download("#go")).data), hash);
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
    if ([25, 61, 58, 76].includes(id)) {
      const [key, value] =
        id === 25
          ? ["Transparency", 0.3]
          : id === 61
            ? ["Distortion", 12]
            : id === 58
              ? ["GrainScale", 1.09]
              : ["Amount", 1.7];
      const field = p.locator(`input[type=number][data-field="params.${key}"]`);
      if (!(await field.isVisible()))
        await p
          .locator("details:not([open])")
          .filter({ has: field })
          .first()
          .locator("summary")
          .first()
          .click();
      await field.fill(String(value));
      await field.press("Enter");
      await check("edit", layer(id, { [key]: value }));
      await p.click("[data-op=reset]");
      await check("explicit reset", layer(id));
      const buffer = await download("#save");
      await p.reload();
      await ready();
      const [open] = await Promise.all([
        p.waitForEvent("filechooser"),
        p.click("#open"),
      ]);
      await open.setFiles({
        name: "reload.project.json",
        mimeType: "application/json",
        buffer: Buffer.from(buffer),
      });
      await p.waitForFunction(
        (s) => document.querySelector("#filename").textContent === s,
        doc.source.name,
      );
      await check("fresh worker reopen", layer(id));
    }
  }
} finally {
  await b.close();
}
