// Native bytes remain local. These IDs are the recorded order of Export actions,
// never inferred from a preset name in a downloaded filename.
import assert from "node:assert/strict";
import fs from "node:fs";
import { chromium } from "playwright";
import { decode } from "fast-png";
import { graph, layer, unpack } from "../app/src/graph.js";
import { recipes } from "../app/src/recipes.js";
import { render } from "../app/src/render.js";
import { specs } from "../app/src/spec.js";
import { hash, identity } from "./case.js";
import { lum } from "../app/src/core.js";
import { adaptivePalette } from "../app/src/draw.js";
import { createCanvas } from "@napi-rs/canvas";
globalThis.OffscreenCanvas = createCanvas;
import { binding, atomic } from "./evidence101.js";
const path = "qa/v101/prism-reference.json";
const meta = binding();
const sheet = ".private/v101/Native-10-101.png";
function block(reason) {
  // Invalidate every downstream artifact before opening a new input. A
  // failed or partial run must never leave an old match report visible.
  for (const name of [
    "index.html",
    "matrix.csv",
    "fields.csv",
    "readback.json",
    "prefix.png",
  ])
    fs.rmSync("qa/v101/" + name, { force: true });
  for (const target of [
    path,
    "qa/v101/summary.json",
    "qa/v101/quality.json",
    "qa/v101/ledger.json",
  ])
    atomic(target, {
      status: "BLOCKED_REFERENCE",
      reason,
      binding: meta,
      observations: [],
    });
}
block("Reference run incomplete");
fs.rmSync(sheet, { force: true });
const input = "samples/prism8.png",
  bytes = fs.readFileSync(input),
  src = decode(bytes);
const { width, height } = src;
const refs = [
  "effect:curves",
  "effect:dither",
  "preset:teal and peach",
  "preset:faded copy",
  "preset:riso print",
  "preset:shift",
  "preset:abstract comics",
];

const manifest = JSON.parse(fs.readFileSync("qa/v8/prism-manifest.json"));
assert.equal(hash(bytes), manifest.source);
const stop = height - 21;
const roi = (d) => d.subarray(0, stop * width * 4);
const observations = [];
function metrics(d) {
  let dark = 0,
    horiz = 0,
    vert = 0,
    mean = [0, 0, 0],
    edges = 0,
    unique = new Set(),
    sat = 0;
  const size = d.length / 4;
  for (let i = 0; i < d.length; i += 4) {
    const y = lum(d, i);
    dark += Number(y < 64);
    unique.add(d[i] * 65536 + d[i + 1] * 256 + d[i + 2]);
    for (let k = 0; k < 3; k++) mean[k] += d[i + k] / size;
    sat +=
      (Math.max(d[i], d[i + 1], d[i + 2]) -
        Math.min(d[i], d[i + 1], d[i + 2])) /
      size;
    if (i % (4 * width)) {
      horiz += Number(y !== lum(d, i - 4));
      edges += Number(Math.abs(y - lum(d, i - 4)) > 45);
    }
    if (i >= width * 4) vert += Number(y !== lum(d, i - 4 * width));
  }
  return {
    dark,
    mean,
    meanChroma: sat,
    transitionsX: horiz,
    transitionsY: vert,
    edgesX: edges,
    uniqueRGB: unique.size,
  };
}
function diff(a, b) {
  const max = [0, 0, 0, 0],
    mae = [0, 0, 0, 0];
  let changed = 0;
  for (let i = 0; i < a.length; i += 4) {
    let different = false;
    for (let k = 0; k < 4; k++) {
      let err = Math.abs(a[i + k] - b[i + k]);
      max[k] = Math.max(err, max[k]);
      mae[k] += err / (a.length / 4);
      if (err) different = true;
    }
    changed += +different;
  }
  return { pixels: a.length / 4, changed, max, mae };
}
if (manifest.records.length !== refs.length * 2)
  throw Error("Incomplete PRISM manifest");
const native = manifest.records.map(({ file, sha256 }) => {
  const f = process.env.RASTER_PRISM_DIR || "DOTAudit";
  if (!fs.existsSync(f + "/" + file)) {
    console.log("BLOCKED_REFERENCE: " + file);
    block("Missing " + file);
    process.exit(2);
  }
  const b = fs.readFileSync(f + "/" + file);
  if (hash(b) !== sha256) {
    block("Hash mismatch " + file);
    throw Error("Hash mismatch " + file);
  }
  const d = decode(b);
  assert.deepEqual(
    [d.width, d.height, d.depth, d.channels],
    [width, height, 8, 4],
  );
  return d.data;
});
const b = await chromium.launch({ channel: process.env.CHANNEL || "chrome" });
try {
  const page = await b.newPage({ viewport: { width: 1440, height: 900 } });
  await page.context().setOffline(true);
  const click = (s) => page.click(s);
  const ready = () =>
    page.waitForFunction(
      () =>
        document.querySelector("#frame").dataset.resolution === "full" &&
        document.querySelector("#activity").hidden,
    );
  const download = async (s) => {
    const d = page.waitForEvent("download");
    await click(s);
    return fs.readFileSync(await (await d).path());
  };
  const prior = JSON.parse(fs.readFileSync("qa/v10/prism-reference.json"));
  const folder = ".private/v101/";
  fs.mkdirSync(folder, { recursive: true });
  const localOnly = [];
  for (const old of fs.existsSync(folder + "old/Raster.html")
    ? [true, false]
    : [false]) {
    const prefix = old ? "10" : "101";
    await page.goto(
      new URL(
        old ? "../.private/v101/old/Raster.html" : "../Raster.html",
        import.meta.url,
      ).href,
    );
    await ready();
    const event = page.waitForEvent("filechooser");
    await click("#replace");
    await (await event).setFiles(input);
    await page.waitForFunction(
      () => document.querySelector("#filename").textContent === "prism8.png",
    );
    await ready();
    for (const [j, ref] of [
      ...refs,
      recipes[5].ref,
      recipes[39].ref,
    ].entries()) {
      const r = [...recipes, ...specs].find((x) => x.ref === ref);
      await click("#clear");
      await click("[data-tool=explore]");
      await click(r.node ? "#presets" : "#effects");
      await click("[data-key=" + (r.node ? "p" + r.number : "e" + r.id) + "]");
      await ready();
      const g = graph([r.node ?? layer(r.id)]),
        project = unpack(JSON.parse(await download("#save"))).g;
      const expected = render(src, g).data;
      if (!old) assert.equal(hash(render(src, project).data), hash(expected));
      const canvas = await page.locator("#result").evaluate(async (c) =>
        Array.from(
          new Uint8Array(
            await crypto.subtle.digest(
              "SHA-256",
              c.getContext("2d").getImageData(0, 0, c.width, c.height).data,
            ),
          ),
        )
          .map((v) => v.toString(16).padStart(2, "0"))
          .join(""),
      );
      const runs = [];
      for (let i = 0; i < 2; i++) {
        await click("#export");
        const file = await download("#go"),
          local = decode(file).data,
          target = native[2 * j + i];
        if (!old) assert.equal(hash(local), hash(expected));
        if (i === 0) fs.writeFileSync(folder + prefix + "-" + j + ".png", file);
        if (old && target)
          assert.equal(hash(local), prior.observations[j].runs[i].localRGBA);
        if (!target) {
          assert.equal(hash(local), canvas);
          localOnly.push({
            ref,
            prefix,
            repeat: i + 1,
            rgba: hash(local),
            project,
          });
          continue;
        }
        assert.equal(hash(local), canvas);
        const m = manifest.records[2 * j + i];
        assert.equal(m.id, ref);
        runs.push({
          key: identity(ref, hash(bytes), g, width, height, {
            repeat: i + 1,
            runId: "prism101-" + meta.build.slice(0, 12),
          }).key,
          nativeFile: m.sha256,
          localFile: hash(file),
          nativeRGBA: hash(target),
          localRGBA: hash(local),
          canvas,
          roi: diff(roi(local), roi(target)),
        });
      }
      if (old || j >= refs.length) continue;
      const target = native[2 * j];
      console.log(
        ref,
        runs[0].roi.changed,
        runs[0].roi.max,
        runs[0].nativeRGBA === runs[1].nativeRGBA,
      );
      observations.push({
        ref,
        graph: g,
        runs,
        repeat: hash(target) === hash(native[2 * j + 1]),
        native: metrics(roi(target)),
        raster: metrics(roi(expected)),
        scope: r.node
          ? "APPEARANCE_ONLY"
          : j
            ? "OBSERVED_ADD_UNMAPPED_MODES"
            : "OBSERVED_ADD",
        firstNativeDelta: r.node ? "UNISOLATED_NO_PREFIX" : "operator",
      });
    }
  }
  const swatches = adaptivePalette(src.data, 18).map(
    (c) => "#" + Buffer.from(c).toString("hex"),
  );
  const signals = {
    raster: swatches,
    native: manifest.palette,
    intersection: [
      ...new Set(swatches.filter((s) => manifest.palette.includes(s))),
    ],
  };
  const report = {
    binding: meta,
    status: "MEASURED",
    session: manifest.session,
    width,
    height,
    stop,
    input: hash(bytes),
    browser: b.version(),
    signals,
    observations,
    localOnly,
  };
  atomic(path, report);
} finally {
  await b.close();
}

import { loadImage } from "@napi-rs/canvas";
const cn = createCanvas(580, 48 + 9 * 177),
  ctx = cn.getContext("2d");
ctx.fillStyle = "#202124";
ctx.fillRect(0, 0, cn.width, cn.height);
ctx.font = "bold 15px Arial";
ctx.fillStyle = "#fff";
for (const [j, label] of [
  "PRISM",
  "Native",
  "Raster 1.0",
  "Raster 1.01",
].entries())
  ctx.fillText(label, [12, 163, 308, 449][j], 27);
for (const [i, ref] of [...refs, recipes[5].ref, recipes[39].ref].entries()) {
  const y = 42 + i * 177;
  ctx.fillText(ref.split(":")[1], 10, y + 70);
  for (const [j, path] of [
    i < 7
      ? (process.env.RASTER_PRISM_DIR || "DOTAudit") +
        "/" +
        manifest.records[2 * i].file
      : null,
    ".private/v101/10-" + i + ".png",
    ".private/v101/101-" + i + ".png",
  ].entries()) {
    const x = 150 + j * 143;
    if (path && fs.existsSync(path)) ctx.drawImage(await loadImage(path), x, y);
    else ctx.fillText("Unavailable", x, y + 70);
  }
}
fs.writeFileSync(sheet, cn.toBuffer("image/png"));
