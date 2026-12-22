import {
  root as resultsRoot,
  scratch,
  identity,
  artifact,
  hash,
} from "../scripts/case.js";
fs.mkdirSync(resultsRoot, { recursive: true });
import { chromium } from "playwright";
import { specs } from "../app/src/spec.js";
import fs from "node:fs";
import { decode } from "fast-png";
import assert from "node:assert/strict";
import { sha } from "../scripts/lock.js";

const file = "samples/orbital.png",
  source = sha(fs.readFileSync(file));
const browser = await chromium.launch({
  channel: process.env.CHANNEL || "chrome",
});
try {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 900 },
  });
  const errors = [],
    rows = {};
  page.on("pageerror", (e) => errors.push(e.message));
  await page.context().setOffline(true);
  await page.goto(new URL("../Raster.html", import.meta.url).href);
  const ready = () =>
    page.waitForFunction(
      () =>
        document.querySelector("#activity").hidden &&
        document.querySelector("#frame").dataset.resolution === "full" &&
        document.querySelector("#size").textContent,
    );
  const snap = async () => {
    await ready();
    return page.evaluate(async () => {
      const c = document.querySelector("#result");
      const data = c
        .getContext("2d")
        .getImageData(0, 0, c.width, c.height).data;
      return {
        contracts: Array.from(
          document.querySelectorAll("[data-contract]"),
          (e) => e.dataset.contract,
        ),
        fields: [
          ...document.querySelectorAll('[data-field^="params."],[data-point]'),
        ].map((f) => [
          f.dataset.field || f.dataset.point,
          f.type === "checkbox" ? f.checked : f.value,
        ]),
        hash: Array.from(
          new Uint8Array(await crypto.subtle.digest("SHA-256", data)),
          (b) => b.toString(16).padStart(2, "0"),
        ).join(""),
      };
    });
  };
  await ready();
  let req = page.waitForEvent("filechooser");
  await page.click("#import");
  await (await req).setFiles(file);
  await page.waitForFunction(
    () => document.querySelector("#filename").textContent === "orbital.png",
  );
  await ready();
  const original = decode(fs.readFileSync(file)).data;
  const canvas = () =>
    page.evaluate(() => {
      const c = document.getElementById("result");
      return Array.from(
        c.getContext("2d").getImageData(0, 0, c.width, c.height).data,
      );
    });
  const delta = (data) => {
    let diff = [0, 0, 0, 0],
      max = [0, 0, 0, 0],
      opaque = 0,
      translucent = 0,
      clear = 0;
    assert.equal(data.length, original.length);
    for (let i = 0; i < data.length; i++)
      if (data[i] !== original[i]) {
        diff[i % 4]++;
        max[i % 4] = Math.max(max[i % 4], Math.abs(data[i] - original[i]));
        let a = original[i - (i % 4) + 3];
        if (!a) clear++;
        else if (a === 255) opaque++;
        else translucent++;
      }
    return { diff, max, opaque, translucent, clear };
  };
  const initial = delta(await canvas());
  console.log("initial", JSON.stringify(initial));
  await page.click("#export");
  const reqPNG = page.waitForEvent("download");
  await page.click("#go");
  let downloaded = decode(fs.readFileSync(await (await reqPNG).path())).data;
  assert.equal(sha(downloaded), sha(original));
  await page.locator("#clear").evaluate((b) => b.click());
  const raw = (await snap()).hash;
  const repainted = delta(await canvas());
  console.log("repainted", JSON.stringify(repainted));
  const blank = {
    initial,
    repainted,
    decodedPNG: sha(downloaded),
    inputRGBA: sha(original),
  };
  await page.click("[data-tool=explore]");
  await page.click("#effects");
  for (const r of specs) {
    const key = "[data-key=e" + r.id + "]";
    if (r.id === 37) {
      assert.ok(await page.isDisabled(key));
      continue;
    }
    await page.locator("#clear").evaluate((b) => b.click());
    await page.locator(key).first().click();
    const first = await snap();
    const selector =
      r.id === 2
        ? '[data-point="params.Master:1:1"]'
        : 'input[type=number][data-field^="params."]:enabled:visible';
    let num = page.locator(selector).first();
    let edit = null;
    if (await num.count()) {
      let [k, a, b] = await num.evaluate((el) => [
        el.dataset.field || el.dataset.point,
        el.valueAsNumber,
        el.valueAsNumber === +el.max ? +el.min : +el.max,
      ]);
      if (k === "params.Exposure" && r.id === 3) {
        assert.equal(a, 0);
        b = 0.55;
        assert.equal(first.hash, raw);
      }
      if (k === "params.Hue") b = 120;
      if (
        k === "params.Threshold" &&
        ["Halation", "Star glow", "Bloom"].includes(r.name)
      )
        b = 5;
      if (r.id === 2) b = 75;
      await num.fill(String(b));
      await num.press("Enter");
      const second = await snap();
      edit = {
        key: k,
        a,
        requested: b,
        read: second.fields.find((f) => f[0] === k)?.[1],
        visibleResponse: first.hash !== second.hash,
        fieldsChanged:
          JSON.stringify(first.fields) !== JSON.stringify(second.fields),
      };
    }
    await page.click("[data-op=reset]");
    const reset = await snap();
    assert.deepEqual(reset, first, r.ref);
    rows[r.ref] = {
      edit,
      contracts: first.contracts,
      fields: first.fields.length,
      addAndResetCanvas: first.hash,
    };
    console.log(r.ref, edit?.key, edit?.fieldsChanged, edit?.visibleResponse);
  }
  assert.deepEqual(errors, []);
  assert.equal(Object.keys(rows).length, 76);
  fs.writeFileSync(
    resultsRoot + "reset.json",
    JSON.stringify({ source, chrome: browser.version(), blank, rows }, null, 2),
  );
  console.log("PASS Add and Reset panels and canvas", Object.keys(rows).length);
} finally {
  await browser.close();
}
