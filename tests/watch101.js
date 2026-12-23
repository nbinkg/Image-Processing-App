// Faults are injected in the browser test only. The shipping watchdog
// receives the same timer events, but waits 30s idle / 180s absolute.
import { chromium } from "playwright";
import { decode } from "fast-png";
import fs from "node:fs";
import assert from "node:assert/strict";
import { graph, unpack } from "../app/src/graph.js";
import { render } from "../app/src/render.js";
import { rasterOriginal } from "../app/src/recipes.js";
import { hash } from "../scripts/case.js";
const b = await chromium.launch({ channel: process.env.CHANNEL || "chrome" });
try {
  const p = await b.newPage({
    viewport: { width: 1440, height: 900 },
    acceptDownloads: true,
  });
  await p.context().setOffline(true);
  p.setDefaultTimeout(8000);
  const errors = [];
  p.on("pageerror", (e) => errors.push(String(e)));
  p.on("dialog", (d) => d.accept());
  await p.addInitScript(() => {
    window.killed = 0;
    window.late = 0;
    const later = window.setTimeout.bind(window);
    window.setTimeout = (cb, ms, ...args) =>
      later(
        cb,
        window.fast && ms === 30000
          ? 300
          : window.fast && ms === 180000
            ? 850
            : ms,
        ...args,
      );
    window.Worker = class extends Worker {
      postMessage(msg, ...args) {
        if (
          msg.graph &&
          window.fault &&
          Boolean(msg.options) === (window.fault !== "preview") &&
          --window.n === 0
        ) {
          this.muted = true;
          window.blocked = true;
          const notify = this.onmessage,
            token = msg.token;
          if (window.fault === "pulse")
            this.pulse = setInterval(
              () => notify({ data: { progress: 5, token } }),
              60,
            );
          window.fault = null;
          later(() => {
            window.late++;
            notify({ data: { error: "stale worker result", token } });
          }, 1050);
          return;
        }
        return super.postMessage(msg, ...args);
      }
      terminate() {
        if (this.muted) {
          window.killed++;
          this.muted = false;
        }
        clearInterval(this.pulse);
        return super.terminate();
      }
    };
  });
  const click = (s) => p.locator(s).first().click();
  const ready = () =>
    p.waitForFunction(
      () =>
        document.querySelector("#activity").hidden &&
        document.querySelector("#frame").dataset.resolution === "full",
    );
  const start = async (s, v) => {
    const f = p.waitForEvent("filechooser");
    await click(s);
    await (await f).setFiles(v);
  };
  const download = async (s) => {
    const ev = p.waitForEvent("download", {
      predicate: (d) => !d.suggestedFilename().endsWith(".zip"),
    });
    await click(s);
    return fs.readFileSync(await (await ev).path());
  };
  const fault = (fault, n = 1) =>
    p.evaluate(
      ({ fault, n }) =>
        Object.assign(window, { fault, n, blocked: false, fast: n === 1 }) &&
        true,
      { fault, n },
    );
  const card = async (key) => {
    await click("[data-tool=explore]");
    await click(key.startsWith("p") ? "#presets" : "#effects");
    await click("[data-key=" + key + "]");
  };
  await p.goto(new URL("../Raster.html", import.meta.url).href);
  await ready();
  await click("#clear");
  const file = "samples/hold101.png",
    src = decode(fs.readFileSync(file)),
    expected = hash(render(src, graph([rasterOriginal.node])).data);
  await start("#replace", file);
  await p.waitForFunction(
    () => document.querySelector("#filename").textContent === "hold101.png",
  );
  await ready();
  await card("p144");
  await ready();
  const saved = await download("#save");
  const doc = unpack(JSON.parse(saved)).g;
  assert.equal(doc.layers[0].name, "BridglandDamnman");
  assert.equal(hash(render(src, doc).data), expected);
  await click("#clear");
  await start("#open", {
    name: "fresh.project.json",
    mimeType: "application/json",
    buffer: saved,
  });
  await p.waitForSelector(".layer.chosen");
  await ready();
  console.log("BridglandDamnman in Library, save and reopen", expected);
  // Releasing inside the eye after moving a few pixels must still click.
  // Test the child while a different preview is blocked, too.
  async function toggle(path, enabled, drift = 6) {
    const row = p.locator('[data-path="' + path + '"]');
    const uid = await row.getAttribute("data-uid");
    const { x, y, width, height } = await row
      .locator("[data-op=eye]")
      .boundingBox();
    await p.mouse.move(x + width / 2, y + height / 2);
    await p.mouse.down();
    await p.mouse.move(x + width / 2 + drift, y + height / 2, { steps: 4 });
    await p.mouse.up();
    assert.equal(await row.getAttribute("data-uid"), uid);
    assert.equal(
      await row.evaluate((e) => !e.classList.contains("muted")),
      enabled,
    );
  }
  await toggle("0", false);
  await ready();
  await click("#undo");
  await ready();
  await click("#redo");
  await ready();
  assert.equal(
    (await p.locator('[data-path="0"]').getAttribute("class")).includes(
      "muted",
    ),
    true,
  );
  await toggle("0", true, 8);
  await ready();
  await fault("preview");
  await toggle("0.0", false);
  await p.waitForFunction(() => window.blocked);
  await toggle("0.0", true);
  await toggle("0.0", false);
  await ready();
  await p.waitForFunction(() => window.late === 1);
  const edited = unpack(JSON.parse(await download("#save"))).g;
  assert.equal(edited.layers[0].enabled, true);
  assert.equal(edited.layers[0].layers[0].enabled, false);
  const resultHash = () =>
    p
      .locator("#result")
      .evaluate((c) =>
        Array.from(
          c.getContext("2d").getImageData(0, 0, c.width, c.height).data,
        ),
      )
      .then((a) => hash(Uint8Array.from(a)));
  const modified = hash(render(src, edited).data);
  assert.notEqual(modified, expected);
  assert.equal(await resultHash(), modified);
  await click("#undo");
  await ready();
  assert.equal(await resultHash(), expected);
  await p.evaluate(() => {
    window.fast = false;
    window.late = window.killed = 0;
  });
  console.log(
    "group + child visibility, drift, Undo/Redo, late preview and graph match",
  );
  await fault("preview");
  await card("e3");
  await p.waitForFunction(
    () => window.killed === 1 && document.querySelector("#activity").hidden,
  );
  await p.evaluate(() => (window.fast = false));
  await click("#undo");
  await ready();
  console.log("silent preview expired and Undo recovered");
  for (let kind of ["encode", "pulse"]) {
    await click("#export");
    await fault(kind);
    await click("#go");
    await p.waitForSelector("#jobs [data-retry]");
    assert.match(await p.innerText("#job0"), /timed out/);
    await p.evaluate(() => (window.fast = false));
    const out = decode(await download("#jobs [data-retry]"));
    assert.equal(hash(out.data), expected);
    console.log(kind, "timeout and retry PNG", expected);
  }
  await click("#batch");
  await fault("render", 2);
  await start("#go", [file, "samples/prism8.png", "samples/lab101.png"]);
  await p.waitForFunction(() => window.blocked);
  await p.waitForSelector("#job0 a");
  await click("#forceStop");
  await p.waitForSelector('[data-retry="1"]');
  assert.match(await p.innerText("#job2"), /Canceled/);
  assert.equal(hash(decode(await download("#job0 a")).data), expected);
  await click('[data-retry="1"]');
  await p.waitForSelector("#job1 a");
  await p.waitForFunction(() => window.late === 4);
  assert.equal(await p.evaluate(() => window.killed), 4);
  assert.equal(await p.locator("#jobs .error").count(), 0);
  assert.equal(await p.locator("#jobs a[download$='.png']").count(), 2);
  assert.deepEqual(errors, []);
  console.log(
    "force stop preserved first PNG, skipped last, successful retry, four stale messages ignored",
  );
} finally {
  await b.close();
}
