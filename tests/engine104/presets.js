import fs from "node:fs";
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { decode } from "fast-png";
import { graph } from "../../app/src/graph.js";
import { catalog } from "../../app/src/recipes.js";
import { sha } from "../../scripts/lock.js";
import { compare } from "../../scripts/measure.js";
import manifest from "../../qa/v8/prism-manifest.json" with { type: "json" };
const dir = ".private/r104/",
  tag = process.argv[2] || "after";
const old = tag === "before",
  html = old ? dir + "old/Raster.html" : "Raster.html";
const evidence = ".private/r103/",
  reports = fs.existsSync(evidence + "outcome.json")
    ? JSON.parse(fs.readFileSync(evidence + "outcome.json")).cases
    : [];
const recipes = old
  ? (await import("../../.private/r104/old/app/src/recipes.js")).catalog
  : catalog;
const input = fs.readFileSync("samples/prism8.png");
assert.equal(sha(input), manifest.source);
const rows = [],
  refs = manifest.records
    .filter((r) => r.id === "preset:faded copy")
    .flatMap((r) => {
      const file = "DOTAudit/" + r.file;
      if (!fs.existsSync(file)) return [];
      const bytes = fs.readFileSync(file);
      assert.equal(sha(bytes), r.sha256);
      return [{ ...r, img: decode(bytes) }];
    });
// Local window SSIM on encoded luma. Ignore incomplete blocks, all inside ROI.
function ssim(a, b) {
  const Y = (img, i) =>
    0.2126 * img.data[i] + 0.7152 * img.data[i + 1] + 0.0722 * img.data[i + 2];
  const scores = [];
  for (let y = 0; y + 8 <= 130; y += 8)
    for (let x = 0; x + 8 <= 107; x += 8) {
      let m = 0,
        n = 0,
        s = 0,
        t = 0,
        c = 0;
      for (let j = 0; j < 64; j++) {
        const i = 4 * (x + (j % 8) + 107 * (y + (j >> 3))),
          u = Y(a, i),
          v = Y(b, i);
        m += u / 64;
        n += v / 64;
        s += (u * u) / 64;
        t += (v * v) / 64;
        c += (u * v) / 64;
      }
      const C = 2.55 ** 2,
        D = 7.65 ** 2;
      scores.push(
        ((2 * m * n + C) * (2 * (c - m * n) + D)) /
          ((m * m + n * n + C) * (s - m * m + t - n * n + D)),
      );
    }
  return scores.reduce((s, t) => s + t) / scores.length;
}
// Directional high-frequency RMS in encoded luma. Non-overlapping
// 32px lines stay inside the watermark-free rectangle. Mean subtract
// before the Hann window so flat fills contribute zero.
function highFrequency({ data, width }) {
  return [false, true].map((vertical) => {
    let energy = 0,
      count = 0;
    const win = Array.from(
      { length: 32 },
      (_, j) => 0.5 - 0.5 * Math.cos((2 * Math.PI * j) / 31),
    );
    const norm = win.reduce((s, x) => s + x * x, 0) * 32;
    for (let row = 0; row < (vertical ? 107 : 130); row++)
      for (let start = 0; start + 32 <= (vertical ? 130 : 107); start += 32) {
        const line = win.map((_, j) => {
          const i =
            4 *
            (vertical ? row + width * (start + j) : start + j + width * row);
          return 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
        });
        const mean = line.reduce((s, x) => s + x, 0) / 32;
        for (let k = 8; k <= 16; k++) {
          let c = 0,
            s = 0;
          for (let j = 0; j < 32; j++) {
            const amp = win[j] * (line[j] - mean),
              ph = (2 * Math.PI * k * j) / 32;
            c += amp * Math.cos(ph);
            s += amp * Math.sin(ph);
          }
          energy += (k === 16 ? 1 : 2) * (c * c + s * s);
        }
        count++;
      }
    return Math.sqrt(energy / (count * norm));
  });
}
const browser = await chromium.launch({ channel: "chrome" });
try {
  const p = await browser.newPage();
  await p.context().setOffline(true);
  await p.goto(new URL("../../" + html, import.meta.url).href);
  await p.waitForFunction(() => document.querySelector("#activity").hidden);
  await p.evaluate(
    () => (window.testWorker = new Worker(window.__RASTER_OFFLINE__.worker)),
  );
  for (let number of [3, 11, 13]) {
    const r = recipes.find((q) => q.number === number);
    assert.equal(
      r.ref,
      ["preset:chromatic light streaks", "preset:faded copy", "preset:receipt"][
        [3, 11, 13].indexOf(number)
      ],
    );
    const ls = r.node.layers;
    const obs = reports.find((t) => t.slug === r.name.split(" ")[0]);
    const cases = [];
    for (let [i, l] of ls.entries()) {
      cases.push(["solo" + i, [l]], ["prefix" + (i + 1), ls.slice(0, i + 1)]);
    }
    cases.push(["full", [r.node]]);
    if (number === 3 && obs?.trial)
      cases.push(["frame-subset", obs.trial.layers]);
    if (number === 11) {
      for (let i of [1, 3]) {
        // Separate generator changes from geometry. Fit/Zoom alone are
        // inert for the original procedural sampler in legacy9.
        for (let k of [
          "bypass",
          "normal",
          "geometry",
          "modern",
          "legacyFit",
          "material",
        ]) {
          let copy = structuredClone(ls);
          if (k === "bypass") copy[i].enabled = false;
          if (k === "normal") copy[i].params.InternalBlend = "Normal";
          if (k === "material")
            copy[i].params.Source = i === 1 ? "Specks" : "Dust";
          if (k === "geometry" || k === "modern") {
            delete copy[i].legacy9;
            delete copy[i].legacy10;
          }
          if (k === "geometry" || k === "legacyFit") {
            if (i === 1) copy[i].params.Fit = "Tile";
            else copy[i].params.Zoom = 1.4;
          }
          cases.push([k + i, copy]);
        }
      }
      let d = structuredClone(ls);
      d[2].enabled = false;
      cases.push(["noDither", d]);
    }
    if (number === 13)
      for (let i of [0, 1, 2, 3, 4, 5, 6, 7, 8]) {
        let copy = structuredClone(ls);
        copy[i].enabled = false;
        cases.push(["bypass" + i, copy]);
      }
    let full;
    for (let [name, layers] of cases) {
      let doc = graph(layers),
        file = number + "-" + name + ".png";
      let encoded = await p.evaluate(
        async ({ doc, source }) => {
          const w = window.testWorker;
          const run = (msg) =>
            new Promise((res, rej) => {
              w.onmessage = ({ data }) =>
                data.error ? rej(Error(data.error)) : res(data);
              w.postMessage(msg);
            });
          const { img } = await run({ source, graph: doc });
          const { blob } = await run({
            options: { format: "png" },
            graph: doc,
          });
          const hash = Array.from(
            new Uint8Array(await crypto.subtle.digest("SHA-256", img.data)),
            (x) => x.toString(16).padStart(2, "0"),
          ).join("");
          return [hash, Array.from(new Uint8Array(await blob.arrayBuffer()))];
        },
        {
          doc,
          source: {
            name: "prism8.png",
            data: "data:image/png;base64," + input.toString("base64"),
          },
        },
      );
      const bytes = Buffer.from(encoded[1]),
        out = decode(bytes);
      assert.equal(sha(out.data), encoded[0]);
      fs.writeFileSync(dir + tag + "-" + file, bytes);
      const row = { number, ref: r.ref, name, doc, rgba: encoded[0], file };
      if (!old) {
        const before = decode(fs.readFileSync(dir + "before-" + file));
        row.changed = out.data.filter((v, i) => v !== before.data[i]).length;
      }
      if (name === "full") full = out;
      else if (full)
        row.localAblation = compare(full, out, r.ref, [0, 0, 0, 0]);
      if (number === 11 && full)
        row.native = refs.map((ref) => ({
          sha: ref.sha256,
          ssim: ssim(ref.img, out),
          highFrequency: [highFrequency(ref.img), highFrequency(out)],
          ...compare(ref.img, out, r.ref, [0, 130, 107, 151]),
        }));
      if (name === "full" || row.changed)
        console.log(
          r.ref,
          name,
          row.changed,
          row.native?.[0]?.mae,
          row.native?.[0]?.ssim,
        );
      rows.push(row);
    }
  }
  fs.writeFileSync(
    dir + tag + "-presets.json",
    JSON.stringify({
      html: sha(fs.readFileSync(html)),
      input: sha(input),
      rows,
    }),
  );
  console.log(
    rows.length,
    "cases",
    rows.filter((r) => r.changed).length,
    "changed",
  );
} finally {
  await browser.close();
}
