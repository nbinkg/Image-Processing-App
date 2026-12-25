import assert from "node:assert/strict";
import fs from "node:fs";
import { chromium } from "playwright";
import { layer, graph, pack, unpack } from "../app/src/graph.js";
import { render } from "../app/src/render.js";
import { catalog } from "../app/src/recipes.js";
import { fixture } from "../scripts/capture/fixtures117.js";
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
  const check = async (name, image = src) => {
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
        sha(render(image, g, null, {}, null, { palettes }).data),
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
  const count = async (n) => {
    const box = p.locator('input[type=number][data-field="params.Colors"]');
    await box.fill(String(n));
    await box.press("Enter");
    await p.waitForFunction(
      (k) => document.querySelectorAll("[data-swatch]").length === k,
      n,
    );
    await ready();
  };
  for (const n of [2, 8, 18, 4]) {
    await count(n);
    await check("Colors " + n);
  }
  const first = await palette();
  const change = async (buffer, name) => {
    const [file] = await Promise.all([
      p.waitForEvent("filechooser"),
      p.click("#replace"),
    ]);
    await file.setFiles({ buffer, name, mimeType: "image/png" });
    await p.waitForFunction(
      (n) => document.querySelector("#filename").textContent === n,
      name,
    );
    await ready();
  };
  const b = fixture("colors", 512);
  await change(b, "bands117.png");
  await check("source B", png(b));
  assert.notDeepEqual(await palette(), first);
  await change(input, "chart117.png");
  await check("source A");
  assert.deepEqual(await palette(), first);
  const edited = first.slice();
  for (let i = 0; i < first.length; i++) {
    edited[i] = "#01234" + i;
    await p.locator("[data-swatch]").nth(i).fill(edited[i]);
    await ready();
    assert.deepEqual(await palette(), edited);
    await check("swatch " + i);
  }
  const document4 = await save();
  await click("#undo");
  assert.deepEqual(await palette(), [...edited.slice(0, 3), first[3]]);
  await click("#redo");
  assert.deepEqual(await palette(), edited);
  await open(document4);
  await check("reopened custom 4");
  assert.deepEqual(await palette(), edited);
  for (const Pattern of [
    "XOR 256",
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
  // Canvas may round unpremultiplied RGB. Compare its display on both
  // mattes separately from the byte-exact worker PNG.
  const transparent = fixture("alpha", 319, 321);
  const sourceAlpha = {
    name: "edge.png",
    data: "data:image/png;base64," + transparent.toString("base64"),
  };
  const edge = png(transparent, 319, 321, true);
  for (const Scale of [2, 4, 8]) {
    const g = graph([
      layer(
        30,
        {
          Palette: "Custom",
          Colors: 4,
          Swatches: ["#0f0f0f", "#465d84", "#93ca61", "#f0f0f0"],
          Strength: 0,
          Gamma: 0.9,
          Distance: "Perceptual",
          Pattern: "Bayer",
          Scale,
        },
        { uid: "edge" },
      ),
    ]);
    await open(pack(g, sourceAlpha));
    const expected = render(edge, g).data;
    const url = await p.locator("#result").evaluate((c) => c.toDataURL());
    const preview = png(
      Buffer.from(url.split(",")[1], "base64"),
      319,
      321,
      true,
    ).data;
    let max = 0;
    for (let i = 0; i < expected.length; i += 4) {
      assert.equal(expected[i + 3], preview[i + 3]);
      for (let k = i; k < i + 3; k++)
        max = Math.max(
          max,
          (Math.abs(preview[k] - expected[k]) * preview[i + 3]) / 255,
        );
    }
    assert(max <= 1);
    await p.click("#export");
    const actual = png(await download("#go"), 319, 321, true);
    assert.equal(sha(actual.data), sha(expected));
    console.log(
      "edge",
      Scale,
      "max matte error",
      max,
      sha(expected).slice(0, 12),
    );
  }
  assert.deepEqual(errors, []);
  console.log(browser.version(), sha(fs.readFileSync("Raster.html")));
} finally {
  await browser.close();
}
