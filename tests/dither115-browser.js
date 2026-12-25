import assert from "node:assert/strict";
import fs from "node:fs";
import { chromium } from "playwright";
import { layer, graph, pack, unpack } from "../app/src/graph.js";
import { render } from "../app/src/render.js";
import { catalog } from "../app/src/recipes.js";
import { chart, sha, png } from "../scripts/capture/paper.js";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const p = await browser.newPage({ viewport: { width: 1440, height: 960 } });
  p.setDefaultTimeout(9000);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("dialog", (d) => d.accept());
  await p.context().setOffline(true);
  const ready = () =>
    p.waitForFunction(
      () =>
        document.querySelector("#activity")?.hidden &&
        document.querySelector("#frame")?.dataset.resolution === "full",
    );
  const click = async (s) => {
    await p.click(s);
    await ready();
  };
  const download = async (s) => {
    const [d] = await Promise.all([p.waitForEvent("download"), p.click(s)]);
    const bytes = fs.readFileSync(await d.path());
    await d.delete();
    return bytes;
  };
  const save = async () => JSON.parse(await download("#save"));
  const input = chart(),
    src = png(input),
    source = {
      name: "chart.png",
      data: "data:image/png;base64," + input.toString("base64"),
    };
  let serial = 0;
  const open = async (doc) => {
    doc = structuredClone(doc);
    doc.source.name = "chart-" + ++serial + ".png";
    const [f] = await Promise.all([
      p.waitForEvent("filechooser"),
      p.click("#open"),
    ]);
    await f.setFiles({
      name: "chart.project.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(doc)),
    });
    await p.waitForFunction(
      (name) => document.querySelector("#filename").textContent === name,
      doc.source.name,
    );
    await ready();
  };
  const palette = () =>
    p.locator("[data-swatch]").evaluateAll((a) => a.map((e) => e.value));
  const check = async (name) => {
    await ready();
    const g = unpack(await save()).g;
    // Canvas Text depends on the browser's font rasterizer. Compare its
    // settled canvas with the actual download on the same engine.
    const palettes = {},
      text = g.layers.some((l) =>
        l.layers?.some((n) => [73, 74].includes(n.id)),
      );
    const canvas = await p.locator("#result").evaluate((c) => c.toDataURL());
    const expected = sha(png(Buffer.from(canvas.split(",")[1], "base64")).data);
    if (!text)
      assert.equal(
        sha(render(src, g, null, {}, null, { palettes }).data),
        expected,
        name + " canvas",
      );
    if (g.layers[0].id === 30)
      assert.deepEqual(await palette(), palettes[g.layers[0].uid]);
    await p.click("#export");
    assert.equal(sha(png(await download("#go")).data), expected, name + " PNG");
    console.log(name, expected.slice(0, 12));
    return expected;
  };
  const choose = async (name) => {
    const gallery = p.locator(".gallery:has([data-choice=Palette])");
    if (!(await gallery.evaluate((e) => e.open)))
      await gallery.locator("summary").click();
    await gallery
      .locator("[data-choice=Palette]")
      .filter({ hasText: new RegExp("^" + name + "$") })
      .click();
    await p.mouse.move(4, 4);
    await ready();
  };
  await p.goto(new URL("../Raster.html", import.meta.url).href);
  await ready();
  await open(
    pack(
      graph([
        layer(30, { Palette: "Primaries" }, { uid: "qa", operatorVersion: 3 }),
      ]),
      source,
    ),
  );
  const legacy = await check("legacy");
  await click('[data-op="reset"]');
  const add = await check("reset");
  const inks = await palette();
  await click("#undo");
  assert.equal(await check("undo"), legacy);
  await click("#redo");
  assert.equal(await check("redo"), add);
  await choose("Custom");
  assert.equal(await check("adaptive freeze"), add);
  assert.deepEqual(await palette(), inks);
  await choose("Primaries");
  const builtin = await check("Primaries");
  const colors = await palette();
  assert.deepEqual(colors.slice(0, 4), [
    "#000000",
    "#ffffff",
    "#c40000",
    "#000075",
  ]);
  await p.locator("[data-swatch]").nth(1).fill("#128d48");
  await ready();
  const edit = await check("edit");
  assert.notEqual(builtin, edit);
  colors[1] = "#128d48";
  assert.deepEqual(await palette(), colors);
  const saved = await save();
  assert.equal(saved.layers[0].params.Palette, "Custom");
  await click("#undo");
  assert.equal(await check("restore named"), builtin);
  await open(saved);
  assert.equal(await check("reopened"), edit);
  await choose("Adaptive");
  assert.equal(await check("Adaptive"), add);
  await click("#clear");
  await click("#effects");
  await click("[data-key=e30]");
  assert.equal(await check("Add"), add);
  for (const Pattern of [
    "Oblique",
    "Oblique 256",
    "Staggered dots",
    "Clustered print",
  ]) {
    await open(
      pack(
        graph([
          layer(
            30,
            {
              Pattern,
              Palette: "Monochrome",
              Colors: 2,
              Scale: 1,
              Gamma: 1,
              Distance: "Perceptual",
            },
            { uid: "cap116" },
          ),
        ]),
        source,
      ),
    );
    await check(Pattern);
  }
  for (const name of ["gameboy camera", "faded copy", "receipt"]) {
    const group = structuredClone(
      catalog.find((r) => r.ref === "preset:" + name).node,
    );
    group.uid = "group";
    group.layers.forEach((l, i) => (l.uid = "slot" + i));
    await open(pack(graph([group]), source));
    await check(name);
  }
  assert.deepEqual(errors, []);
  console.log(browser.version(), sha(fs.readFileSync("Raster.html")));
} finally {
  await browser.close();
}
