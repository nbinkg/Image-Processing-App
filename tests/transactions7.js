import { chromium } from "playwright";
import fs from "node:fs";
import { decode } from "fast-png";
import { unzipSync } from "fflate";
import assert from "node:assert/strict";
import { graph, mask, unpack, layer } from "../app/src/graph.js";
import { hash, report } from "../scripts/case.js";
import { render } from "../app/src/render.js";
const b = await chromium.launch({ channel: process.env.CHANNEL || "chrome" });
try {
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
  await p.context().setOffline(true);
  p.setDefaultTimeout(14000);
  const errors = [],
    results = [];
  p.on("pageerror", (e) => errors.push(e.message));
  await p.addInitScript(() => {
    const W = Worker;
    window.Worker = class extends W {
      constructor(url, ...rest) {
        super(url, ...rest);
        window.workerURL = url;
      }
      postMessage(m, ...args) {
        if (m.archive?.end && window.deferEnd) {
          window.deferEnd = false;
          window.finishZip = () => super.postMessage(m, ...args);
          return;
        }
        if (window.failOnce && m.options && m.source?.name === "offset.png") {
          window.failOnce = false;
          queueMicrotask(() =>
            this.onmessage({ data: { error: "Injected one failure" } }),
          );
          return;
        }
        super.postMessage(m, ...args);
      }
    };
  });
  const go = (s) => p.locator(s).first().click();
  const file = async (s, f) => {
    const q = p.waitForEvent("filechooser");
    await go(s);
    await (await q).setFiles(f);
  };
  const ready = () =>
    p.waitForFunction(
      () =>
        document.querySelector("#activity").hidden &&
        document.querySelector("#frame").dataset.resolution === "full",
    );
  const download = async (s) => {
    const q = p.waitForEvent("download");
    await go(s);
    return fs.readFileSync(await (await q).path());
  };
  const save = async () => JSON.parse(await download("#save"));
  const png = async () => {
    await ready();
    await go("#export");
    return hash(decode(await download("#go")).data);
  };
  const src = (name) => ({
    name,
    data:
      "data:image/" +
      (name.endsWith("jpg") ? "jpeg" : "png") +
      ";base64," +
      fs.readFileSync("samples/" + name, "base64"),
  });
  await p.goto(new URL("../Raster.html", import.meta.url).href);
  await ready();
  const jobs = await p.evaluate(
    async ({ a, b, g }) => {
      const worker = new Worker(workerURL),
        out = [];
      return new Promise((ok, fail) => {
        worker.onmessage = ({ data }) => {
          if (data.error) return fail(Error(data.error));
          out.push([data.token, data.img?.width ?? data.blob.size]);
          if (out.length === 5) {
            worker.terminate();
            ok(out);
          }
        };
        for (const [token, source] of [
          [11, a],
          [12, null],
          [13, null],
          [14, b],
          [15, null],
        ])
          worker.postMessage({
            source,
            token,
            draft: token === 11,
            options: token === 13 ? { format: "png" } : null,
            graph: g,
          });
      });
    },
    { a: src("Fluxform.jpg"), b: src("orbital.png"), g: graph([layer(3)]) },
  );
  assert.deepEqual(
    jobs.map((j) => j[0]),
    [11, 12, 13, 14, 15],
  );
  assert.equal(jobs[4][1], 240);
  assert.ok(jobs[1][1] > 240 && jobs[2][1] > 0);
  results.push({ jobs });
  await file("#replace", "samples/orbital.png");
  await ready();
  await go("#clear");
  await go("#effects");
  await go("[data-key=e3]");
  await go("#bookmark");
  await p.fill("#lookName", "Wrapped");
  await go("#storeLook");
  await go("#clear");
  await go("[data-key^=u]");
  const doc = await save();
  Object.assign(doc.layers[0], {
    opacity: 0.25,
    blend: "Multiply",
    masks: [{ ...mask(), uid: "m7" }],
  });
  doc.layers[0].layers[0].params.Exposure = -1;
  await file("#open", {
    name: "wrapped.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(doc)),
  });
  await go('[data-path="0"] [data-op=select]');
  const original = await png();
  await go("[data-tool=mine]");
  await go('[data-save="0"]');
  await go("#storeLook");
  await go("#clear");
  await go("[data-key^=u]");
  const applied = await save();
  assert.equal(applied.layers[0].opacity, 0.25);
  assert.equal(applied.layers[0].blend, "Multiply");
  assert.equal(applied.layers[0].masks.length, 1);
  assert.equal(original, await png());
  assert.equal(
    original,
    hash(
      render(decode(fs.readFileSync("samples/orbital.png")), unpack(applied).g)
        .data,
    ),
  );
  results.push({ wrapper: original });
  await go("#new");
  await go("#startNew");
  const names = ["orbital", "offset", "atlas3"];
  await file(
    "#import",
    names.map((n) => "samples/" + n + ".png"),
  );
  await p.waitForSelector('[data-i="2"]');
  const show = (i) => p.locator('[data-i="' + i + '"] [data-media=show]');
  await show(1).click();
  for (const i of [0, 2]) await show(i).click({ modifiers: ["ControlOrMeta"] });
  await show(0).click({ modifiers: ["Shift"] });
  const badges = await p.locator(".picked b").allTextContents();
  assert.deepEqual(
    badges,
    names.map((n, i) => "#" + (i + 1) + " · " + n + ".png"),
  );
  await go("#runSelected");
  await p.selectOption("#format", "jpg");
  await go("#cancel");
  assert.equal(await p.inputValue("#quickFormat"), "png");
  results.push({ badges });
  for (const early of [true, false]) {
    await p.evaluate((e) => {
      window.failOnce = true;
      window.deferEnd = e;
    }, early);
    const archives = [];
    const onFile = (d) => archives.push(d);
    p.on("download", onFile);
    await go("#runSelected");
    await go("#go");
    await p.waitForSelector("[data-retry]");
    if (!early)
      await p.waitForFunction(
        () => document.querySelector("#jobs").dataset.closed,
      );
    await go('[data-retry="1"]');
    if (early) await p.evaluate(() => finishZip());
    await p.waitForFunction(
      () => document.querySelectorAll("#jobs a").length === 3,
    );
    for (let j = 0; j < 100 && archives.length < 2; j++)
      await p.waitForTimeout(60);
    assert.equal(archives.length, 2);
    const all = [];
    for (const d of archives)
      for (const [entry, bytes] of Object.entries(
        unzipSync(fs.readFileSync(await d.path())),
      )) {
        const name = names[+entry[0] - 1];
        assert.equal(entry, entry[0] + "-" + name + "-raster.png");
        const actual = decode(bytes),
          expected = decode(fs.readFileSync("samples/" + name + ".png"));
        assert.deepEqual(
          [actual.width, actual.height, hash(actual.data)],
          [expected.width, expected.height, hash(expected.data)],
        );
        all.push([entry, actual.width, actual.height, hash(actual.data)]);
      }
    assert.equal(new Set(all.map((a) => a[0])).size, 3);
    assert.equal(all.length, 3);
    results.push({ early, all });
    p.off("download", onFile);
    await go("#cancel");
  }
  assert.deepEqual(errors, []);
  report("transactions7.json", { browser: b.version(), results });
  console.log(
    "PASS queued JPEG, source switch, wrapper, tray, cancel and both retry timings",
  );
} finally {
  await b.close();
}
