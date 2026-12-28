import fs from "node:fs";
import { chromium } from "playwright";
import { preview } from "vite";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import assert from "node:assert/strict";
import { sha, png, digest } from "../scripts/capture/paper.js";
import { catalog } from "../app/src/recipes.js";
import { pack, graph, unpack } from "../app/src/graph.js";
import { file, read } from "./echo/fixtures.js";
const extended = process.argv.includes("--cap163");
const t = performance.now(),
  count = extended ? 6 : 4,
  dir = extended ? ".private/cap163/" : ".private/cap162/",
  rows = [];
const b = await chromium.launch({ channel: "chrome" }),
  s = await preview({
    root: "app",
    build: { outDir: "../dist" },
    preview: { host: "127.0.0.1" },
  });
try {
  for (const web of [true, false]) {
    const page = await b.newPage({ viewport: { width: 1440, height: 920 } });
    page.on("dialog", (d) => d.accept());
    await page.context().setOffline(!web);
    await page.goto(
      web
        ? s.resolvedUrls.local[0]
        : pathToFileURL(resolve("Raster.html")).href,
    );
    const ready = (name) =>
      page.waitForFunction(
        (n) =>
          (!n || document.querySelector("#filename").textContent === n) &&
          document.querySelector("#activity")?.hidden &&
          document.querySelector("#frame")?.dataset.resolution === "full",
        name,
      );
    await ready();
    const open = async (buf) => {
      const [f] = await Promise.all([
        page.waitForEvent("filechooser"),
        page.click("#open"),
      ]);
      await f.setFiles({
        name: "162.project.json",
        mimeType: "application/json",
        buffer: buf,
      });
      await ready(JSON.parse(buf).source.name);
    };
    const dl = async (sel) => {
      const [f] = await Promise.all([
        page.waitForEvent("download"),
        page.click(sel),
      ]);
      if (sel === "#go") {
        assert.match(f.suggestedFilename(), /\.png$/i);
        assert.equal(
          await page.evaluate(
            async (u) => (await fetch(u)).headers.get("content-type"),
            f.url(),
          ),
          "image/png",
        );
      }
      return fs.readFileSync(await f.path());
    };
    for (let i = 0; i < count; i++) {
      const f =
        i === 0
          ? file(0)
          : i === 3
            ? ".private/capture/dither117-blind/raster-blind117.png"
            : ".private/capture/game162/raster-photo118.png";
      const { width, height } = read(f),
        bytes = fs.readFileSync(f),
        name = "src" + i + ".png",
        n = structuredClone(
          catalog.find(
            (x) =>
              x.ref ===
              "preset:" +
                (i === 0
                  ? "echo"
                  : i >= 4
                    ? "receipt scans"
                    : "gameboy camera"),
          ).node,
        );
      let uid = 0;
      const ids = (l) => {
        l.uid = "qa-162-" + ++uid;
        l.layers?.forEach(ids);
        l.masks?.forEach(ids);
      };
      if (i === 4) {
        n.layers = n.layers.filter((l) => l.slot === "s4f5c52f94d06");
        assert.equal(n.layers.length, 1);
      }
      ids(n);
      if (i === 2) n.layers[0].enabled = false;
      const g = graph([n]),
        doc = pack(g, {
          name,
          data: "data:image/png;base64," + bytes.toString("base64"),
        });
      await open(Buffer.from(JSON.stringify(doc)));
      const saved = JSON.parse(await dl("#save"));
      assert.deepEqual(unpack(saved).g, g);
      saved.source.name = "reopened" + name;
      await open(Buffer.from(JSON.stringify(saved)));
      const data = await page.locator("#result").evaluate((c) => c.toDataURL());
      const paths = await page
        .locator("#frame")
        .evaluate((c) => c.dataset.passes);
      await page.selectOption("#quickFormat", "png");
      await page.click("#export");
      const buf = await dl("#go"),
        rgba = sha(png(buf, width, height).data);
      const visible = sha(
        png(Buffer.from(data.split(",")[1], "base64"), width, height).data,
      );
      assert.equal(visible, rgba);
      if (!web)
        assert.equal(rows.find((row) => row.web && row.i === i).rgba, rgba);
      fs.writeFileSync(dir + (web ? "web" : "offline") + i + ".png", buf);
      rows.push({
        web,
        i,
        input: sha(bytes),
        width,
        height,
        graph: digest(g),
        paths: JSON.parse(paths),
        png: sha(buf),
        rgba,
        visible,
      });
      console.log(web, i, rgba.slice(0, 12));
    }
    await page.close();
  }
} finally {
  await b.close();
  await s.close();
  fs.writeFileSync(
    dir + "downloads.json",
    JSON.stringify({ rows, ms: performance.now() - t }, null, 2),
  );
}
assert.equal(rows.length, count * 2);
for (const [i, web] of rows.slice(0, count).entries()) {
  const offline = rows[i + count];
  for (const k of ["input", "width", "height", "graph", "rgba", "visible"])
    assert.equal(web[k], offline[k]);
}
