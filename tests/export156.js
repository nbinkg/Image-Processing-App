import fs from "node:fs";
import assert from "node:assert/strict";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { preview } from "vite";
import { chromium } from "playwright";
import { sha, png } from "../scripts/capture/paper.js";
import { graph, layer, pack, unpack } from "../app/src/graph.js";
import { render } from "../app/src/render.js";
import { mixed, nested, chains, transfers } from "./tone157.js";
import { chart } from "../scripts/capture/contract141.js";
import { catalog } from "../app/src/recipes.js";
import { decodeMix } from "../scripts/capture/mixStock.js";
const t = performance.now(),
  image = chart(),
  source = png(image, 480, 320),
  b = await chromium.launch({ channel: "chrome" }),
  server = await preview({
    root: "app",
    build: { outDir: "../dist" },
    preview: { host: "127.0.0.1" },
  });
const scan = (slot) =>
  structuredClone(
    catalog.flatMap((p) => p.node.layers).find((l) => l.slot === slot),
  );
const ptp = scan("se085599ffd45"),
  tile = scan("sf3ae420ea708"),
  fill = scan("s073191f6c9ff"),
  crease = scan("sa7e8409e4a14"),
  stretch = scan("s9a1bf33b0ea6");
const assets = {};
for (const {
  params: { Scan },
} of [ptp, crease, tile, fill, stretch])
  assets[Scan] ??= await decodeMix(Scan.slice(13));
const game = () => scan("s6cf12846455e");
const second = game();
second.params.Swatches[1] = "#128d48";
const cases = [
  [layer(5), layer(6)],
  [layer(6), layer(5)],
  [layer(5, {}, { archived: true })],
  [
    layer(3, { Exposure: 1.47 }),
    layer(7, { LumaOnly: true, Gamma: 4 }),
    layer(5),
    layer(6),
  ],
  nested().layers,
  mixed().layers,
  [
    layer(14),
    layer(4, { Saturation: 1.4 }),
    layer(11, { Shift: 0.28, Repeat: 3 }),
    layer(6),
  ],
  [
    layer(3),
    layer(71, { Strength: -1 }),
    layer(5),
    layer(72, { Radius: 2.97, Aspect: -0.3 }),
    layer(4, { Hue: 27, Saturation: 1.09 }),
    layer(24),
    layer(71),
    layer(6),
  ],
  [
    layer(5),
    tile,
    layer(6),
    ptp,
    layer(4, { Hue: 27, Saturation: 1.09 }),
    layer(6),
  ],
  [layer(5), fill, crease, layer(6)],
  [layer(5), game(), layer(6)],
  [layer(5), layer(76), layer(6)],
  [
    layer(5),
    game(),
    second,
    layer(76, { Size: 0.57, Seed: 9999, Chroma: 0.46 }),
    layer(6),
  ],
  [layer(5), stretch, layer(6)],
];
const rows = [];
try {
  for (const web of [true, false])
    for (const backend of ["webgl2", "wasm", undefined]) {
      const errors = [];
      const session = async () => {
        const page = await b.newPage({
          viewport: { width: 1440, height: 920 },
        });
        page.setDefaultTimeout(8000);
        page.on("pageerror", (e) => errors.push(e.message));
        page.on("dialog", (e) => e.accept());
        await page.context().setOffline(!web);
        return page;
      };
      let page = await session();
      const ready = async (name) =>
        page.waitForFunction(
          (n) =>
            (!n || document.querySelector("#filename").textContent === n) &&
            document.querySelector("#activity")?.hidden &&
            document.querySelector("#frame")?.dataset.resolution === "full",
          name,
        );
      const click = (s) => page.locator(s).first().click();
      // Avoid bursts of identical project downloads in Chrome. Every
      // click still has to deliver its own Playwright download event.
      let lastDownload = 0;
      const dl = async (s) => {
        const pause = 200 - (performance.now() - lastDownload);
        if (pause > 0)
          await new Promise((resolve) => setTimeout(resolve, pause));
        lastDownload = performance.now();
        const [f] = await Promise.all([
          page.waitForEvent("download"),
          click(s),
        ]);
        if (s === "#go") {
          assert.match(f.suggestedFilename(), /\.png$/i);
          const mime = await page.evaluate(async (url) => {
            const response = await fetch(url);
            return response.headers.get("content-type");
          }, f.url());
          assert.equal(mime, "image/png");
        }
        return fs.readFileSync(await f.path());
      };
      const read = async () => unpack(JSON.parse(await dl("#save"))).g;
      const open = async (buf, name) => {
        const [fc] = await Promise.all([
          page.waitForEvent("filechooser"),
          click("#open"),
        ]);
        await fc.setFiles({
          name: "project.json",
          mimeType: "application/json",
          buffer: buf,
        });
        await ready(name);
      };
      const url =
        (web
          ? server.resolvedUrls.local[0]
          : pathToFileURL(resolve("Raster.html")).href) +
        (backend ? "?rasterBackend=" + backend : "");
      await page.goto(url);
      await ready();
      let lastProject;
      for (const [i, layers] of cases.entries()) {
        function setIds(nodes, base) {
          nodes.forEach((l, j) => {
            l.uid = base + "-" + j;
            if (l.layers) setIds(l.layers, l.uid);
            if (l.masks) setIds(l.masks, l.uid + "-mask");
          });
        }
        setIds(layers, "case-" + i);
        const name = "order" + i + ".png",
          g = graph(layers);
        await open(
          Buffer.from(
            JSON.stringify(
              pack(g, {
                name,
                data: "data:image/png;base64," + image.toString("base64"),
              }),
            ),
          ),
          name,
        );
        const paths = await page
          .locator("#frame")
          .evaluate((n) => JSON.parse(n.dataset.passes));
        const expected =
          backend && i !== 2
            ? backend === "webgl2"
              ? "WebGL2"
              : "WASM"
            : "CPU";
        assert.equal(paths[0].backend, expected, JSON.stringify(paths));
        transfers(paths);
        if (backend === "webgl2" && i >= 4) {
          assert.deepEqual(
            chains(paths),
            [
              ["WebGL2:3", "WebGL2:5/6", "WebGL2:7"],
              ["WebGL2:2", "WASM:4", "WebGL2:14/11"],
              ["WebGL2:14", "WASM:4/11", "WebGL2:6"],
              ["WebGL2:3/71/5", "WASM:72/4/24", "CPU:71", "WebGL2:6"],
              ["WebGL2:5/75/6", "WASM:44/4", "WebGL2:6"],
              ["WebGL2:5/75", "WASM:44", "WebGL2:6"],
              ["WebGL2:5/30/6"],
              ["WebGL2:5", "WASM:76", "WebGL2:6"],
              ["WebGL2:5/30/30", "WASM:76", "WebGL2:6"],
              ["WebGL2:5", "CPU:75", "WebGL2:6"],
            ][i - 4],
          );
        }
        if (i >= 10) {
          const palette = () =>
            page
              .locator("[data-swatch]")
              .evaluateAll((a) => a.map((x) => x.value));
          for (const [index, l] of layers.entries())
            if (l.id === 30) {
              await click('.layer[data-path="' + index + '"] [data-op=select]');
              assert.deepEqual(await palette(), l.params.Swatches);
              if (i === 10) {
                await page.locator("[data-swatch]").nth(1).fill("#128d48");
                await ready();
                assert.deepEqual(await palette(), second.params.Swatches);
                assert.deepEqual(
                  (await read()).layers[index].params.Swatches,
                  second.params.Swatches,
                );
                await click("#undo");
                await ready();
                assert.deepEqual(await palette(), l.params.Swatches);
              }
            }
        }
        const saved = JSON.parse(await dl("#save"));
        saved.source.name = "saved" + i + ".png";
        await open(Buffer.from(JSON.stringify(saved)), saved.source.name);
        lastProject = await dl("#save");
        assert.deepEqual(unpack(JSON.parse(lastProject)).g.layers, layers);
        const visible = await page
          .locator("#result")
          .evaluate((c) => c.toDataURL());
        await page.selectOption("#quickFormat", "png");
        await click("#export");
        const bytes = await dl("#go");
        assert.ok(visible.startsWith("data:image/png;base64,"));
        const hash = sha(png(bytes, 480, 320).data);
        assert.equal(
          hash,
          sha(png(Buffer.from(visible.split(",")[1], "base64"), 480, 320).data),
        );
        assert.equal(hash, sha(render(source, g, null, assets).data));
        rows.push({ web, i, expected, hash, paths });
      }
      // Separate the sequential download and editor workflows. Start a
      // clean browser context from the last file actually saved by Raster.
      await page.close();
      page = await session();
      await page.goto(url);
      await ready();
      await open(lastProject, "saved" + (cases.length - 1) + ".png");
      await click("[data-tool=explore]");
      await click("#effects");
      for (const [id, key, value] of [
        [5, "Red", -0.5],
        [4, "Saturation", 1.4],
        [14, "Red", -0.245],
        [11, "Shift", 0.28],
        [2, null, null],
        [72, "Radius", 2.97],
        [71, "Strength", -1],
        [24, "Intensity", 1.08],
        [44, "Amount", 7],
        [75, "Mix", 0.65],
        [30, "Strength", 1.57],
        [76, "Amount", 1.91],
      ]) {
        console.log({ web, backend, id });
        await click("[data-key=e" + id + "]");
        await ready();
        assert.deepEqual((await read()).layers.at(-1).params, layer(id).params);
        if (!key) continue;
        const field = page
          .locator('input[type=number][data-field="params.' + key + '"]')
          .first();
        await field.fill(String(value));
        await field.press("Enter");
        await ready();
        assert.equal((await read()).layers.at(-1).params[key], value);
        await click("[data-op=reset]");
        await ready();
        assert.deepEqual((await read()).layers.at(-1).params, layer(id).params);
        await click("#undo");
        await ready();
        assert.equal((await read()).layers.at(-1).params[key], value);
      }
      assert.deepEqual(errors, []);
      console.log(web ? "web" : "offline", backend, rows.length);
      await page.close();
    }
} finally {
  await b.close();
  await server.close();
}
const ms = performance.now() - t;
if (process.env.RASTER_PROOF)
  fs.writeFileSync(
    process.env.RASTER_PROOF,
    JSON.stringify({ rows, ms }, null, 2),
  );
console.log(ms);
