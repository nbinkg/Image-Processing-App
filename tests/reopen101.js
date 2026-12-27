// Offline UI check for the graph-11 operator opt-in and explicit reset.
import fs from "node:fs";
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { encode, decode } from "fast-png";
import { graph, layer, pack } from "../app/src/graph.js";
const b = await chromium.launch({ channel: process.env.CHANNEL || "chrome" });
try {
  const p = await b.newPage({
    viewport: { width: 1440, height: 900 },
    acceptDownloads: true,
  });
  await p.context().setOffline(true);
  p.setDefaultTimeout(10000);
  p.on("dialog", (d) => d.accept());
  const ready = () =>
    p.waitForFunction(
      () =>
        document.querySelector("#activity").hidden &&
        document.querySelector("#frame").dataset.resolution === "full",
    );
  const open = async (buffer) => {
    await p.click("#clear");
    await p.waitForSelector(".layer.chosen", { state: "detached" });
    const f = p.waitForEvent("filechooser");
    await p.click("#open");
    await (
      await f
    ).setFiles({
      name: "test.project.json",
      mimeType: "application/json",
      buffer,
    });
    await p.waitForSelector(".layer.chosen");
    await ready();
  };
  const download = async (sel) => {
    const ev = p.waitForEvent("download");
    await p.click(sel);
    return fs.readFileSync(await (await ev).path());
  };
  const check = async (expected, width, height) => {
    await ready();
    const pixels = await p
      .locator("#result")
      .evaluate((c) => [
        ...c.getContext("2d").getImageData(0, 0, c.width, c.height).data,
      ]);
    assert.equal(pixels.length, width * height * 4);
    assert.equal(pixels[0], expected);
    await p.click("#export");
    const png = decode(await download("#go"));
    assert.equal(png.width, width);
    assert.equal(png.height, height);
    assert.deepEqual([...png.data], pixels);
    return pixels;
  };
  await p.goto(new URL("../Raster.html", import.meta.url).href);
  await ready();
  for (const [id, value, params, prior, now, priorVersion] of [
    [
      23,
      254,
      {
        Intensity: 4,
        Rays: 6,
        SampleDensity: 2,
        Colorize: false,
        HighlightBoost: 1,
      },
      0,
      255,
    ],
    [19, 250, { BackgroundGain: 1.5, Intensity: 4 }, 0, 255],
    [24, 250, { BackgroundGain: 1.5, Intensity: 4 }, 0, 255],
    [24, 250, { Tonemapper: "Soft shoulder", Intensity: 0.01 }, 230, 250],
    [
      30,
      0,
      { Colors: 2, Scale: 1, Distance: "RGB", Strength: 0, Gamma: 1 },
      43,
      64,
    ],
    [
      30,
      32,
      {
        Palette: "Custom",
        Colors: 4,
        Dark: "#000000",
        Light: "#ffffff",
        Scale: 1,
        Strength: 0,
        Gamma: 1,
        Distance: "OKLab",
      },
      0,
      85,
      2,
    ],
    [
      75,
      0,
      { Source: "Base", Mix: 1, Rotation: 180, Zoom: 0.5, Fit: "Tile" },
      108,
      108,
    ],
  ]) {
    const width = id === 30 ? 3 : 8,
      height = id === 30 ? 2 : 8;
    const data = Uint8Array.from({ length: width * height * 4 }, (_, i) =>
      i % 4 === 3
        ? 255
        : id === 75
          ? (i >> 2) * 4
          : id === 30 && !priorVersion
            ? [0, 128, 255][Math.floor(i / 4) % 3]
            : value,
    );
    const src = {
      name: id + ".png",
      data:
        "data:image/png;base64," +
        Buffer.from(encode({ width, height, data })).toString("base64"),
    };
    const doc = pack(graph([layer(id, params)]), src);
    const current = Buffer.from(JSON.stringify(doc));
    // 73269d2 saved the complete parameter block. Removing today's marker
    // alone would mix v4 Bloom defaults into the unmarked Screen path.
    if (id === 24) {
      doc.layers[0].params = {
        Threshold: 160,
        Radius: 12,
        Intensity: 1,
        Knee: 0,
        Boost: 1,
        BackgroundGain: 1,
        Spread: 0,
        Composite: "Screen",
        Tonemapper: "Clip",
        ...params,
      };
      // The original revised fixture was v3. Exercise it separately from
      // the current Add defaults used by the fresh project below.
      doc.layers[0].operatorVersion = 3;
      await open(Buffer.from(JSON.stringify(doc)));
      await check(now, width, height);
    }
    if (id === 30) doc.layers[0].params.Pattern = "Bayer";
    doc.layers[0].operatorVersion = priorVersion;
    await open(Buffer.from(JSON.stringify(doc)));
    const oldPixels = await check(prior, width, height);
    if (id === 24)
      assert.deepEqual(
        oldPixels,
        Array.from(data, (_, i) => (i % 4 === 3 ? 255 : prior)),
      );
    assert.equal(
      JSON.parse(await download("#save")).layers[0].operatorVersion,
      priorVersion,
    );
    await p.click("[data-op=reset]");
    await ready();
    assert.equal(
      JSON.parse(await download("#save")).layers[0].operatorVersion,
      layer(id).operatorVersion,
    );
    await p.click("#undo");
    assert.deepEqual(await check(prior, width, height), oldPixels);
    await open(current);
    const newPixels = await check(now, width, height);
    if (id === 75) assert.notDeepEqual(newPixels, oldPixels);
    const saved = await download("#save");
    assert.equal(
      JSON.parse(saved).layers[0].operatorVersion,
      layer(id).operatorVersion,
    );
    await open(saved);
    assert.deepEqual(await check(now, width, height), newPixels);
    console.log(
      id,
      "offline old/reset/undo + revised/reopen, preview and decoded PNG",
      prior,
      now,
    );
  }
} finally {
  await b.close();
}
