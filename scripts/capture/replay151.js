// Replay three existing receipts. No new Effect.app requests.
import fs from "node:fs";
import assert from "node:assert/strict";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { preview } from "vite";
import { chromium } from "playwright";
import { decode } from "fast-png";
import { createCanvas, ImageData } from "@napi-rs/canvas";
import { sha, png } from "./paper.js";
import { assertReceipt } from "./series.js";
import cap149 from "../../qa/v101/ledger149.json" with { type: "json" };
const t = performance.now(),
  d = ".private/cap151/",
  trial = resolve(process.argv[2]);
const read = (f) => JSON.parse(fs.readFileSync(f));
const cross = read(d + "cross.json");
const cases = {};
for (const [tag, batch] of Object.entries({
  A: "hue151-A",
  B: "hue151-B",
  live: "gate149-torn",
})) {
  const { dir, check } = await import("./pink131.js?batch=" + batch);
  const r = read(dir + "/manifest.json").cases[0];
  const load = (record) => {
    const bytes = fs.readFileSync(dir + "/" + record.file);
    assert.equal(sha(bytes), record.sha256);
    return bytes;
  };
  const raw = load(r.output),
    bytes = load(r.input);
  assertReceipt(r, raw, check);
  assert.equal(r.status, "COMPLETE");
  assert.deepEqual(r.size.excludedXYXY, [0, 216, 480, 320]);
  assert.deepEqual(
    [r.size.width, r.size.height, r.input.crop, r.readback.maskCount],
    [480, 320, "full", 0],
  );
  const l = cross.cases[tag].g.layers[0],
    p = l.params,
    ui = r.readback.panels[r.target.ids[0]];
  assert.deepEqual(ui.radio, ["1"]);
  assert.equal(l.params.Model, "OKLab");
  assert.deepEqual(ui.numbers.slice(0, 4), [
    100,
    p.HueSoftness,
    p.LumaSoftness,
    p.Amount,
  ]);
  assert.deepEqual(
    ui.points.map(([x, y]) => [
      parseFloat(x),
      +(100 - parseFloat(y)).toFixed(2),
    ]),
    [...p.HueVsHue, ...p.HueVsSaturation, ...p.HueVsLight],
  );
  assert.match(ui.controls[0].text, /Normal/);
  assert.equal(
    r.input.sha256,
    tag === "live" ? cap149.gateA.chart.input : cross.input,
  );
  if (tag === "live") assert.equal(r.output.sha256, cap149.gateA.chart.png);
  const native = png(raw, 480, 320).data;
  assert.equal(sha(native), r.output.rgba);
  cases[tag] = {
    native,
    bytes,
    l,
    input: r.input.sha256,
    output: r.output.sha256,
    state: r.expectedState,
  };
}
const b = await chromium.launch({ channel: "chrome" });
try {
  for (const [id, root] of [
    ["base", process.cwd()],
    ["trial", trial],
  ]) {
    const { pack, graph, unpack } = await import(root + "/app/src/graph.js");
    const { render } = await import(root + "/app/src/render.js");
    for (const mode of ["offline", "web"]) {
      const start = performance.now(),
        web = mode === "web";
      const server = web
        ? await preview({ root, preview: { host: "127.0.0.1", port: 5358 } })
        : null;
      const page = await b.newPage({ viewport: { width: 1440, height: 920 } });
      const errors = [];
      page.on("pageerror", (e) => errors.push(e.message));
      page.on("dialog", (e) => e.accept());
      const ready = async (name) =>
        page.waitForFunction(
          (n) =>
            (!n || document.querySelector("#filename").textContent === n) &&
            document.querySelector("#activity")?.hidden &&
            document.querySelector("#frame")?.dataset.resolution === "full",
          name,
        );
      const click = (s) => page.locator(s).first().click();
      const download = async (s) => {
        const [f] = await Promise.all([
          page.waitForEvent("download"),
          click(s),
        ]);
        return fs.readFileSync(await f.path());
      };
      try {
        await page.context().setOffline(!web);
        await page.goto(
          web
            ? server.resolvedUrls.local[0]
            : pathToFileURL(root + "/Raster.html").href,
        );
        await ready();
        for (const [tag, v] of Object.entries(cases)) {
          const l = structuredClone(v.l);
          if (id === "trial") l.operatorVersion = 2;
          const name = tag + ".png",
            g = graph([l]);
          const doc = pack(g, {
            name,
            data: "data:image/png;base64," + v.bytes.toString("base64"),
          });
          const [file] = await Promise.all([
            page.waitForEvent("filechooser"),
            click("#open"),
          ]);
          await file.setFiles({
            name: tag + ".json",
            mimeType: "application/json",
            buffer: Buffer.from(JSON.stringify(doc)),
          });
          await ready(name);
          const loaded = unpack(JSON.parse(await download("#save"))).g
            .layers[0];
          assert.equal(loaded.operatorVersion, l.operatorVersion);
          assert.deepEqual(loaded.params, l.params);
          const hash = sha(
            decode(
              Buffer.from(
                await page
                  .locator("#result")
                  .evaluate((c) => c.toDataURL().split(",")[1]),
                "base64",
              ),
            ).data,
          );
          await page.selectOption("#quickFormat", "png");
          await click("#export");
          const buf = await download("#go"),
            actual = png(buf, 480, 320).data;
          fs.writeFileSync(d + [tag, id, mode].join("-") + ".png", buf);
          assert.equal(hash, sha(actual));
          if (web) assert.equal(hash, sha(v[id]));
          v[id] = actual;
          const node = render(decode(v.bytes), g).data;
          v[id + "Node"] = sha(node);
          if (id === "trial") assert.equal(sha(node), hash);
          console.log(id, mode, tag, hash.slice(0, 10));
        }
        assert.deepEqual(errors, []);
        console.log("ms", performance.now() - start);
      } finally {
        await page.close();
        await server?.close();
      }
    }
  }
} finally {
  await b.close();
}
const sheet = createCanvas(1440, 3 * 250),
  ctx = sheet.getContext("2d");
ctx.fillStyle = "#141619";
ctx.fillRect(0, 0, sheet.width, sheet.height);
ctx.fillStyle = "white";
ctx.font = "15px sans-serif";
const metrics = {};
for (const [i, [tag, v]] of Object.entries(Object.entries(cases))) {
  const { input, output, state, baseNode, trialNode } = v;
  const row = (metrics[tag] = { input, output, state, baseNode, trialNode });
  for (const [j, id] of ["native", "base", "trial"].entries()) {
    const rgba = v[id],
      roi = rgba.subarray(0, 480 * 216 * 4);
    let max = 0,
      total = 0,
      count = 0,
      gt5 = 0;
    for (let k = 0; k < roi.length; k += 4) {
      let m = 0;
      for (let c = 0; c < 3; c++) {
        const e = Math.abs(roi[k + c] - v.native[k + c]);
        total += e;
        m = Math.max(m, e);
      }
      assert.equal(roi[k + 3], 255);
      count += m > 0;
      gt5 += m > 5;
      max = Math.max(max, m);
    }
    row[id] = {
      rgba: sha(rgba),
      roi: sha(roi),
      mae: total / (480 * 216 * 3),
      max,
      count,
      gt5,
    };
    const y = 250 * i;
    ctx.fillText(
      [
        tag === "live" ? "Torn Photo / panel knots" : tag + " / Light",
        ["Effect.app", "Raster CAP150 / OKLab", "Raster trial v2"][j],
      ].join("    ·    "),
      j * 480 + 10,
      y + 22,
    );
    ctx.putImageData(
      new ImageData(new Uint8ClampedArray(roi), 480, 216),
      j * 480,
      y + 34,
    );
  }
  console.log(tag, row.base.mae, row.trial.mae, row.trial.max, row.trial.gt5);
}
fs.writeFileSync(d + "compare.png", sheet.toBuffer("image/png"));
fs.writeFileSync(d + "metrics.json", JSON.stringify(metrics, null, 2));
console.log("total ms", performance.now() - t);
