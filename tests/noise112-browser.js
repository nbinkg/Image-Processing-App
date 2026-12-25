// Offline QA only. Project values beyond the native slider's travel must survive.
import fs from "node:fs";
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { decode } from "fast-png";
import { graph, layer, pack, unpack } from "../app/src/graph.js";
import { render } from "../app/src/render.js";
import { sha, chart, png } from "../scripts/capture/paper.js";
const before = process.argv.includes("--before");
const v4 = process.argv.includes("--cap113");
const rollout = process.argv.includes("--cap114");
const dir = rollout
  ? ".private/cap114/"
  : v4
    ? ".private/cap113/"
    : ".private/cap112/";
fs.mkdirSync(dir, { recursive: true });
const browser = await chromium.launch({ channel: "chrome" });
try {
  const p = await browser.newPage({
    viewport: { width: 1440, height: 920 },
    acceptDownloads: true,
  });
  await p.context().setOffline(true);
  p.on("dialog", (d) => d.accept());
  p.setDefaultTimeout(9000);
  const ready = () =>
    p.waitForFunction(
      () =>
        document.querySelector("#activity")?.hidden &&
        document.querySelector("#frame")?.dataset.resolution === "full",
    );
  const save = async (selector) => {
    const [dl] = await Promise.all([
      p.waitForEvent("download"),
      p.click(selector),
    ]);
    const b = fs.readFileSync(await dl.path());
    await dl.delete();
    return b;
  };
  await p.goto(new URL("../Raster.html", import.meta.url).href);
  await ready();
  const bytes = rollout
      ? fs.readFileSync(".private/capture/noise111-astro/astro114.png")
      : chart(),
    src = png(bytes);
  const range = p.locator('input[type=range][data-field="params.Size"]'),
    number = p.locator('input[type=number][data-field="params.Size"]');
  const proof = {
    build: sha(fs.readFileSync("Raster.html")),
    browser: browser.version(),
    rows: [],
  };
  for (const size of rollout
    ? [0.68, 1, 3, 12]
    : v4
      ? [0.5, 0.68, 3]
      : [0.68, 1.49, 3, 9.5, 12]) {
    const l = { ...layer(76, { Size: size }), uid: "noise-size" };
    if (rollout && size === 12) {
      delete l.operatorVersion;
      Object.assign(l.params, {
        Amount: 0.35,
        Floor: 0,
        Chroma: 0.2,
        Shadows: 2,
        Mids: 1,
        Highlights: 1,
      });
    }
    if (v4) {
      l.operatorVersion = 4;
      Object.assign(l.params, { Amount: 2.17, Floor: 0.02 });
    }
    const doc = pack(graph([l]), {
      name: "noise" + size + ".png",
      data: "data:image/png;base64," + bytes.toString("base64"),
    });
    const [picker] = await Promise.all([
      p.waitForEvent("filechooser"),
      p.click("#open"),
    ]);
    await picker.setFiles({
      name: "size.project.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(doc)),
    });
    await p.waitForFunction(
      (name) => document.querySelector("#filename").textContent === name,
      doc.source.name,
    );
    await ready();
    const state = await range.evaluate((e) => [
      +e.min,
      +e.max,
      +e.step,
      +e.value,
    ]);
    const value = Number(await number.inputValue());
    const saved = unpack(JSON.parse(await save("#save"))).g;
    assert.deepEqual(saved, graph([l]));
    console.log(size, state, value);
    proof.rows.push({ size, state, value });
    if (before) continue;
    assert.deepEqual(state, [0.5, size > 3 ? 12 : 3, 0.01, size]);
    assert.equal(value, size);
    if (size === 0.68 || size > 3) {
      await range.press(size === 12 ? "ArrowLeft" : "ArrowRight");
      await ready();
      const after = Number(await number.inputValue());
      assert.equal(
        after,
        Number((size + (size === 12 ? -0.01 : 0.01)).toFixed(2)),
      );
      await p.click("#undo");
      await ready();
      assert.deepEqual(unpack(JSON.parse(await save("#save"))).g, graph([l]));
    }
    await p.click("#export");
    const exported = decode(await save("#go"));
    assert.equal(sha(exported.data), sha(render(src, graph([l])).data));
    if (rollout && size === 12) {
      const saveGraph = async () => unpack(JSON.parse(await save("#save"))).g;
      await p.click('[data-op="reset"]');
      await ready();
      const upgraded = await saveGraph();
      assert.deepEqual(upgraded.layers[0], { ...layer(76), uid: l.uid });
      await p.click("#undo");
      await ready();
      assert.deepEqual(await saveGraph(), graph([l]));
      await p.click("#clear");
      await ready();
      await p.click("#effects");
      await p.fill("#query", "Noise");
      await p.click("[data-key=e76]");
      await ready();
      const fresh = await saveGraph();
      assert.equal(fresh.layers.length, 1);
      assert.deepEqual(fresh.layers[0], {
        ...layer(76),
        uid: fresh.layers[0].uid,
        look: "e76",
      });
      for (const [key, min, max] of [
        ["Size", 0.5, 3],
        ["Amount", 0, 3],
        ["Floor", 0, 0.3],
        ["Chroma", 0, 1],
        ["Shadows", 0, 1],
        ["Mids", 0, 1],
        ["Highlights", 0, 1],
      ]) {
        const info = await p
          .locator('input[type=range][data-field="params.' + key + '"]')
          .evaluate((e) => [+e.min, +e.max, +e.step, +e.value]);
        assert.deepEqual(info, [min, max, 0.01, fresh.layers[0].params[key]]);
      }
      await p.click("#export");
      const file = await save("#go");
      proof.add = { graph: fresh, rgba: sha(decode(file).data) };
      assert.equal(proof.add.rgba, sha(render(src, fresh).data));
      fs.writeFileSync(dir + "add-export.png", file);
    }
  }
  fs.writeFileSync(
    dir + (before ? "before" : "after") + "-slider.json",
    JSON.stringify(proof, null, 2),
  );
} finally {
  await browser.close();
}
