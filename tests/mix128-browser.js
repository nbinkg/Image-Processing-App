import { chromium } from "playwright";
import { encode, decode } from "fast-png";
import fs from "node:fs";
import assert from "node:assert/strict";
import { sha } from "../scripts/capture/paper.js";
import { scanKeys } from "../app/src/mixStock.js";
import { graph, layer, pack, unpack } from "../app/src/graph.js";
const dir = ".private/cap128/",
  bytes = fs.readFileSync(".private/capture/mix128-overlay/raster-holdout.png");
const browser = await chromium.launch({ channel: "chrome" });
const p = await browser.newPage({ viewport: { width: 1440, height: 920 } }),
  errors = [],
  rows = {};
p.on("pageerror", (e) => errors.push(e.message));
p.on("dialog", (d) => d.accept());
await p.context().setOffline(true);
p.setDefaultTimeout(8500);
const ready = () =>
  p.waitForFunction(
    () =>
      document.querySelector("#activity")?.hidden &&
      document.querySelector("#frame")?.dataset.resolution === "full",
  );
const load = async (selector, obj, name = "test.json") => {
  const [f] = await Promise.all([
    p.waitForEvent("filechooser"),
    p.click(selector),
  ]);
  await f.setFiles({
    name,
    mimeType: name.endsWith("json") ? "application/json" : "image/png",
    buffer: Buffer.isBuffer(obj) ? obj : Buffer.from(JSON.stringify(obj)),
  });
};
const download = async (selector) => {
  const [file] = await Promise.all([
    p.waitForEvent("download"),
    p.click(selector),
  ]);
  const raw = fs.readFileSync(await file.path());
  await file.delete();
  return raw;
};
const save = async () => JSON.parse(await download("#save"));
const cdp = await browser.newBrowserCDPSession();
const memory = async () => {
  const { processInfo } = await cdp.send("SystemInfo.getProcessInfo");
  const { execFileSync } = await import("node:child_process");
  return Math.round(
    execFileSync(
      "ps",
      ["-o", "rss=", "-p", processInfo.map((x) => x.id).join(",")],
      { encoding: "utf8" },
    )
      .trim()
      .split(/\s+/)
      .reduce((t, x) => t + Number(x), 0) / 1024,
  );
};
rows.memory = {};
const check = async (tag, expected) => {
  await ready();
  const raw = await p
    .locator("#result")
    .evaluate((c) => c.toDataURL().split(",")[1]);
  const hash = sha(decode(Buffer.from(raw, "base64")).data);
  await p.selectOption("#quickFormat", "png");
  await p.click("#export");
  const png = await download("#go");
  assert.equal(sha(decode(png).data), hash, tag);
  if (expected) assert.equal(hash, expected, tag);
  rows.memory[tag] = await memory();
  rows[tag] = hash;
  if (
    [
      "pair",
      "overlay",
      "multiply",
      "dot",
      "receipt",
      "contour",
      "bvel",
    ].includes(tag)
  ) {
    const root = ".private/capture/mix128-" + tag + "/";
    const m = JSON.parse(fs.readFileSync(root + "manifest.json"));
    assert.equal(sha(bytes), m.input.sha256);
    const target = m.cases.find((x) => x.id === "solo").output,
      buf = fs.readFileSync(root + target.file);
    assert.equal(sha(buf), target.sha256);
    const n = decode(buf),
      r = decode(png);
    assert.equal(n.width, r.width);
    assert.equal(n.height, r.height);
    let sum = 0,
      max = 0;
    const end = r.width * target.excludedXYXY[1];
    for (let i = 0; i < end; i++)
      for (let c = 0; c < 3; c++) {
        const v = Math.abs(
          n.data[i * n.channels + c] - r.data[i * r.channels + c],
        );
        sum += v;
        max = Math.max(max, v);
      }
    rows[tag + "Metric"] = { mae: sum / (end * 3), max };
    console.log(tag, rows[tag + "Metric"]);
    assert.ok(sum / (end * 3) < 1);
  }
  console.log(tag, hash.slice(0, 12));
  if (tag === "factory") fs.writeFileSync(dir + "local.png", png);
  return hash;
};
const open = async (doc) => {
  await load("#open", doc);
  await p.waitForFunction(
    (name) => document.querySelector("#filename").textContent === name,
    doc.source.name,
  );
  await ready();
};
try {
  await p.goto(
    new URL("../" + dir + "Raster.local.html", import.meta.url).href,
  );
  await ready();
  const source = {
    name: "chart128.png",
    data: "data:image/png;base64," + bytes.toString("base64"),
  };
  await open(pack(graph([]), source));
  const base = await check("base");
  await p.click("#presets");
  await p.fill("#query", "Paper towel print");
  await p.click('[data-key="p9"]');
  await p.waitForSelector("#layers [data-op=fold]");
  const result = await check("factory");
  assert.notEqual(result, base);
  const doc = await save(),
    g = unpack(doc).g;
  assert.equal(
    g.layers[0].layers.filter(
      (n) => n.params?.Source === "Scan" && n.operatorVersion === 3,
    ).length,
    2,
  );
  assert.equal(scanKeys(g, true).length, 1);
  assert.deepEqual(doc.assets, {});
  const preset = JSON.parse(await download("#savepreset"));
  assert.ok(!preset.assets);
  await p.click("#undo");
  await check("undo", base);
  await p.click("#redo");
  await check("redo", result);
  await p.reload();
  await ready();
  await open(doc);
  await check("reopen", result);
  await p.click("#clear");
  await load("#loadpreset", preset);
  await p.waitForSelector("#layers [data-op=fold]");
  await check("preset", result);
  const ops = g.layers[0].layers.filter((l) => l.id === 75);
  const op = ops[0];
  for (const [tag, layers] of [
    ["pair", ops],
    ["overlay", [op]],
    ["multiply", [ops[1]]],
  ]) {
    await open(pack(graph(layers), { ...source, name: tag + ".png" }));
    await check(tag);
  }
  const { resolveFactory } = await import("../app/src/recipes.js");
  const { mixFiles } = await import("../app/src/mixStock.js");
  globalThis.__RASTER_OFFLINE__ = { mixFiles };
  for (const [tag, ref] of [
    ["dot", "dot matrix"],
    ["receipt", "receipt"],
    ["contour", "contour lines"],
    ["bvel", "bvel wave"],
  ]) {
    const stock = resolveFactory("preset:" + ref).node.layers.find(
      (l) => l.id === 75 && l.operatorVersion === 3,
    );
    assert.ok(stock);
    await open(pack(graph([stock]), { ...source, name: tag + ".png" }));
    await check(tag);
  }

  await open(pack(graph([op]), { ...source, name: "single.png" }));
  const solo = await check("solo");
  await p.click("#layers [data-op=select]");
  await p.click("[data-op=reset]");
  await ready();
  const reset = unpack(await save()).g.layers[0];
  assert.equal(reset.params.Scan, op.params.Scan);
  assert.equal(reset.operatorVersion, 3);
  await check("reset");
  await p.click("#undo");
  await check("restore", solo);
  await p.click("#layers [data-op=select]");
  await p.keyboard.press("Delete");
  await check("delete", base);
  await p.click("#undo");
  await check("undelete", solo);
  const custom = pack(
    graph([layer(75, { Source: "Scan", Scan: "uuid-custom", Mix: 1 })]),
    { ...source, name: "custom.png" },
  );
  await load("#open", custom);
  const tile = Buffer.from(
    encode({
      width: 3,
      height: 1,
      data: new Uint8Array([
        30, 25, 250, 255, 180, 201, 13, 128, 252, 80, 10, 255,
      ]),
    }),
  );
  await load("#chooseScan", tile, "mine.png");
  await p.waitForFunction(
    () => document.querySelector("#filename").textContent === "custom.png",
  );
  await ready();
  const embedded = await save();
  assert.equal(
    embedded.assets["uuid-custom"].data,
    "data:image/png;base64," + tile.toString("base64"),
  );
  const customHash = await check("custom");
  assert.notEqual(customHash, base);
  embedded.source.name = "reopened.png";
  await open(embedded);
  await check("embedded", customHash);
  assert.deepEqual(errors, []);
  fs.writeFileSync(dir + "offline.json", JSON.stringify(rows, null, 2));
} catch (e) {
  console.log(
    errors,
    await p
      .locator("body")
      .innerText()
      .then((t) => t.slice(-440)),
  );
  throw e;
} finally {
  await browser.close();
}
