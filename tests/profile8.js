import { chromium } from "playwright";
import fs from "node:fs";
import assert from "node:assert/strict";
import { decode } from "fast-png";
import { hash } from "../scripts/case.js";
import { privateChart } from "../scripts/inputs.js";
import { render } from "../app/src/render.js";
import { unpack } from "../app/src/graph.js";
import originals from "../app/src/originals.json" with { type: "json" };
import { graph } from "../app/src/graph.js";
import knots from "../app/src/observed-knots.json" with { type: "json" };
const b = await chromium.launch({ channel: process.env.CHANNEL || "chrome" });
const rows = [];
try {
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
  await p.context().setOffline(true);
  const ready = () =>
    p.waitForFunction(
      () =>
        document.querySelector("#frame").dataset.resolution === "full" &&
        document.querySelector("#activity").hidden,
    );
  const click = (s) => p.click(s, { timeout: 10000 });
  const upload = async (s, f) => {
    const d = p.waitForEvent("filechooser");
    await click(s);
    await (await d).setFiles(f);
  };
  const save = async (s) => {
    const d = p.waitForEvent("download");
    await click(s);
    return fs.readFileSync(await (await d).path());
  };
  const project = async () => JSON.parse(await save("#save"));
  const png = async (test, expected) => {
    await ready();
    const canvas = await p.locator("#result").evaluate(async (c) =>
      Array.from(
        new Uint8Array(
          await crypto.subtle.digest(
            "SHA-256",
            c.getContext("2d").getImageData(0, 0, c.width, c.height).data,
          ),
        ),
      )
        .map((v) => v.toString(16).padStart(2, "0"))
        .join(""),
    );
    await click("#export");
    const raw = await save("#go"),
      img = decode(raw);
    assert.equal(hash(img.data), expected, test);
    const display = await p.evaluate(
      ({ width, height, data }) => {
        const d = document
          .querySelector("#result")
          .getContext("2d")
          .getImageData(0, 0, width, height).data;
        let alpha = 0,
          opaque = 0,
          premultiplied = 0;
        for (let i = 0; i < d.length; i += 4) {
          alpha = Math.max(alpha, Math.abs(data[i + 3] - d[i + 3]));
          for (let k = i; k < i + 3; k++) {
            const diff = Math.abs(d[k] - data[k]);
            if (data[i + 3] === 255) opaque = Math.max(opaque, diff);
            premultiplied = Math.max(premultiplied, (diff * data[i + 3]) / 255);
          }
        }
        return { alpha, opaque, premultiplied };
      },
      { width: img.width, height: img.height, data: Array.from(img.data) },
    );
    assert.ok(
      display.alpha === 0 && display.opaque === 0 && display.premultiplied <= 1,
      JSON.stringify(display),
    );
    rows.push({
      display,
      test,
      width: img.width,
      height: img.height,
      png: hash(raw),
      rgba: hash(img.data),
      canvas,
    });
    console.log(test, canvas);
  };
  await p.goto(new URL("../Raster.html", import.meta.url).href);
  await ready();
  const file = "samples/portrait7.png",
    src = decode(fs.readFileSync(file));
  await upload("#replace", file);
  await p.waitForFunction(
    () => document.querySelector("#filename").textContent === "portrait7.png",
  );
  await ready();
  await click("#clear");
  await click("[data-tool=explore]");
  await click("#presets");
  await p.selectOption("#profile", "original");
  assert.equal(await p.locator("[data-key^=o]").count(), 142);
  await click("[data-key=o65]");
  const original = hash(
    render(src, graph([originals.port["preset:teal and peach"]])).data,
  );
  await png("v1 Teal", original);
  const saved = await save("#save");
  await click("#clear");
  await upload("#open", {
    name: "original.project.json",
    mimeType: "application/json",
    buffer: saved,
  });
  await p.waitForSelector('[data-path="0"]');
  await png("v1 Teal reopen", original);
  await click("#clear");
  await click("[data-tool=explore]");
  await click("#presets");
  await p.selectOption("#profile", "match");
  await click("[data-key=p1]");
  await ready();
  const a = await project();
  const index = a.layers[0].layers.findIndex((l) => l.id === 2);
  await click('[data-path="0.' + index + '"] [data-op=select]');
  await click("[data-op=observedKnots]");
  const trial = await project(),
    l = trial.layers[0].layers[index];
  assert.deepEqual(l.params, {
    ...knots[l.slot],
    ApplyMode: a.layers[0].layers[index].params.ApplyMode,
  });
  await png("Shift observed geometry", hash(render(src, unpack(trial).g).data));
  await click("#undo");
  assert.deepEqual((await project()).layers, a.layers);
  await click("#clear");
  await click("[data-key=p40]");
  await ready();
  const initial = await project();
  await click('[data-path="0.1"] [data-op=select]');
  assert.equal(initial.layers[0].layers[1].params.Scale, 4);
  const applied = await project();
  assert.equal(applied.layers[0].layers[1].params.Scale, 4);
  await png(
    "Gameboy camera pixelStep 3 maps to 4 px",
    hash(render(src, unpack(applied).g).data),
  );
  assert.deepEqual((await project()).layers, initial.layers);
  await click("#clear");
  await click("[data-tool=explore]");
  await click("#effects");
  await click("[data-key=e30]");
  await ready();
  const adaptive = await project();
  const resolved = async () =>
    p.locator("[data-swatch]").evaluateAll((els) => els.map((el) => el.value));
  const colors = await resolved();
  const palettes = {};
  const adaptiveImage = render(src, unpack(adaptive).g, null, {}, null, {
    palettes,
  });
  assert.equal(colors.length, 18);
  assert.deepEqual(colors, Object.values(palettes)[0]);
  await png("Adaptive actual palette", hash(adaptiveImage.data));
  // An adaptive swatch can receive zero pixels. Exercise one with real
  // coverage so that a successful edit must change the downloaded image.
  const freq = new Map();
  for (let j = 0; j < adaptiveImage.data.length; j += 4) {
    const rgb =
      "#" + Buffer.from(adaptiveImage.data.subarray(j, j + 3)).toString("hex");
    if (adaptiveImage.data[j + 3] === 255)
      freq.set(rgb, (freq.get(rgb) || 0) + 1);
  }
  const used = colors.indexOf([...freq].sort((a, b) => b[1] - a[1])[0][0]);
  assert.ok(used >= 0);
  const code = async (v) => {
    await p.fill("[data-swatch-code]", v);
    await p.keyboard.press("Tab");
    await ready();
  };
  await p.focus('[data-swatch="' + used + '"]');
  await code("rgb(3, 42, 255)");
  const expected = colors.slice();
  expected[used] = "#032aff";
  assert.deepEqual(await resolved(), expected);
  await click("#undo");
  await ready();
  assert.deepEqual((await project()).layers, adaptive.layers);
  await p.focus('[data-swatch="' + used + '"]');
  await code("#032aff");
  const custom = await project();
  assert.equal(custom.layers[0].params.Palette, "Custom");
  assert.deepEqual(custom.layers[0].params.Swatches, expected);
  const edited = hash(render(src, unpack(custom).g).data);
  assert.notEqual(edited, hash(adaptiveImage.data));
  await png("Edited palette", edited);
  await click("#clear");
  await upload("#open", {
    name: "palette.project.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(custom)),
  });
  await p.waitForSelector('[data-path="0"]');
  await click('[data-path="0"] [data-op=select]');
  await ready();
  assert.deepEqual(await resolved(), expected);
  await png("Edited palette reopened", edited);
  await click("[data-op=reset]");
  await ready();
  assert.deepEqual(await resolved(), colors);
  await png("Adaptive reset", hash(adaptiveImage.data));
  await click("#clear");
  const testFile = fs.existsSync(privateChart) ? privateChart : file;
  const input = decode(fs.readFileSync(testFile));
  if (testFile !== file) {
    await upload("#replace", testFile);
    await p.waitForFunction(() =>
      document
        .querySelector("#filename")
        .textContent.includes("effect-calibration"),
    );
  }
  await ready();
  await click("[data-tool=explore]");
  await click("#effects");
  await click("[data-key=e2]");
  await png("identity", hash(input.data));
  for (const [key, v] of [
    ["Master", 75],
    ["Red", 25],
  ]) {
    await click("[data-tab=" + key + "]");
    await click('[data-op="point:params.' + key + '"]');
    await p.fill('[data-point="params.' + key + ':1:1"]', String(v));
    await p.keyboard.press("Tab");
  }
  const final = unpack(await project()).g;
  for (const [k, v] of [
    ["Master", 75],
    ["Red", 25],
  ])
    assert.deepEqual(final.layers[0].params[k], [
      [0, 0],
      [50, v],
      [100, 100],
    ]);
  await png("combined", hash(render(input, final).data));
  await click("[data-op=reset]");
  await png("reset", hash(input.data));
  fs.writeFileSync(
    "qa/v101/offline8.json",
    JSON.stringify({ browser: b.version(), rows }, null, 2),
  );
} finally {
  await b.close();
}
