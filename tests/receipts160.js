// Local replay only. Read the selected, completed receipts, never the full archive.
import fs from "node:fs";
import assert from "node:assert/strict";
import path from "node:path";
import { createCanvas, ImageData } from "@napi-rs/canvas";
import { chromium } from "playwright";
import { createServer } from "vite";
import { sha, digest, png } from "../scripts/capture/paper.js";
import { identity } from "../scripts/capture/profiler.js";
import { measure } from "../scripts/capture/noise-metrics.js";
import { graph, layer } from "../app/src/graph.js";
import { catalog } from "../app/src/recipes.js";
import { render } from "../app/src/render.js";
import { pilot } from "../app/src/pilot.js";
import { ditherSettings } from "../app/src/dither.js";

const start = performance.now();
const history = JSON.parse(
  fs.readFileSync(".private/cap114/e752e23f15ccc5d6/results.json"),
);
const [header, ...lines] = fs
  .readFileSync("qa/v101/dither117.csv", "utf8")
  .trim()
  .split(/\r?\n/);
const field = (row, k) => row[header.split(",").indexOf(k)];
const selection = {
  "noise111-astro": ["base", "fine", "coarse", "strong"],
  "noise111-fresh": ["add"],
  "noise111-512": ["E", "mono"],
  "noise111-sweep": ["color", "high", "large"],
  "noise111-components": ["below", "above"],
  "dither115-screen": ["game"],
  "dither117-blind": ["game"],
};
const game = catalog
  .find((c) => c.ref === "preset:gameboy camera")
  .node.layers.find((l) => l.id === 30);
const rows = [],
  executor = pilot("wasm");
const canvas = createCanvas(720, 6 * 182),
  ctx = canvas.getContext("2d");
ctx.fillStyle = "#14171f";
ctx.fillRect(0, 0, 720, canvas.height);
ctx.fillStyle = "white";
ctx.font = "14px sans-serif";
let line = 0;
function compare(id, x, y, native, result) {
  for (const [n, img] of [native, result].entries()) {
    const { data, width: w, height: h } = img;
    assert.ok(y + 148 <= h && x + 360 <= w);
    ctx.fillText(
      (n ? "Raster" : "Effect.app") + "    " + id + "    1:1",
      n * 360 + 8,
      line * 182 + 21,
    );
    ctx.putImageData(
      new ImageData(new Uint8ClampedArray(data), w, h),
      n * 360 - x,
      line * 182 + 30 - y,
      x,
      y,
      360,
      148,
    );
  }
  line++;
}
const server = await createServer({
  root: new URL("../app", import.meta.url).pathname,
  server: { host: "127.0.0.1", port: 0 },
  optimizeDeps: { noDiscovery: true },
});
const browser = await chromium.launch({ channel: "chrome" });
try {
  await server.listen();
  const page = await browser.newPage();
  await page.goto(server.resolvedUrls.local[0] + "Fluxform.png");
  for (const [name, ids] of Object.entries(selection)) {
    const folder = ".private/capture/" + name + "/";
    const raw = fs.readFileSync(folder + "manifest.json"),
      m = JSON.parse(raw);
    const { width: w, height: h } = m.input;
    const load = (v) => {
      const b = fs.readFileSync(folder + v.file);
      assert.equal(sha(b), v.sha256);
      return png(b, w, h);
    };
    const source = load(m.input);
    for (const id of ids) {
      const c = m.cases.find((c) => c.id === id),
        ref = name + "-" + id;
      assert.equal(c?.status, "COMPLETE", ref);
      assert.deepEqual(c.input, m.input);
      assert.equal(c.input.crop, "full");
      assert.equal(c.readback.maskCount, 0);
      assert.equal(c.readback.format, "PNG");
      assert.equal(c.expectedState, digest(c.readback));
      const cut = c.size.excludedXYXY[1],
        end = 4 * w * cut;
      assert.deepEqual(c.size.excludedXYXY, [0, cut, w, h]);
      assert.deepEqual(c.output.excludedXYXY, c.size.excludedXYXY);
      assert.deepEqual([c.output.width, c.output.height], [w, h]);
      const native = load(c.output);
      assert.equal(sha(native.data), c.output.rgba);
      const rec = {
        ref,
        input: m.input.sha256,
        manifest: sha(raw),
        key: c.key,
        output: c.output.sha256,
        nativeRGBA: c.output.rgba,
        state: c.expectedState,
        roi: [0, 0, w, cut],
        frame: c.readback.frame,
        seed: c.readback.seed,
      };
      if (id === "base") {
        assert.equal(c.readback.layerState.length, 0);
        assert.equal(
          sha(native.data.subarray(0, end)),
          sha(source.data.subarray(0, end)),
        );
        rows.push({ ...rec, control: "ROI_EXACT" });
        continue;
      }
      const t = c.target,
        isGame = id === "game";
      assert.deepEqual(c.readback.layerState, [
        {
          name: isGame ? "dither" : "noise",
          eye: "Hide layer",
          group: false,
          masks: 0,
        },
      ]);
      let g, expected;
      if (isGame) {
        const row = lines.find((l) => l.startsWith(ref + ",")).split(",");
        assert.deepEqual(
          ["input", "state", "native", "dimensions", "roiCut"].map((k) =>
            field(row, k),
          ),
          [rec.input, identity(c), rec.output, w + "x" + h, String(cut)],
        );
        assert.deepEqual(
          [
            t.edit,
            t.colors,
            t.pattern,
            t.step,
            t.distance,
            t.gamma,
            t.strength,
          ],
          [true, 4, 5, 3, 1, 0.9, 2],
        );
        const params = ditherSettings(
          {
            Palette: "Custom",
            Swatches: t.swatches,
            Scale: t.step,
            Strength: t.strength,
            Colors: t.colors,
            Gamma: t.gamma,
          },
          t,
        );
        const solo = layer(30, params, { uid: "solo" });
        assert.deepEqual(solo.params, game.params);
        assert.equal(solo.operatorVersion, 6); // The Custom Bayer backend still takes v5.
        g = graph([solo]);
        expected = field(row, "after_rgba");
      } else {
        const old = history.rows[id];
        assert.deepEqual(
          [rec.output, rec.state, t.graph],
          [old.hash, old.state, old.graph],
        );
        // CAP114 recorded the capture descriptor before v4. Only the replay copy is v4.
        g = structuredClone(t.graph);
        g.layers[0].operatorVersion = 4;
        expected = old.versions[4].rgba;
      }
      const l = g.layers[0];
      assert.deepEqual(
        [g.crop, g.layers.length, l.enabled, l.blend, l.opacity, l.masks],
        [[0, 0, 1, 1], 1, true, "Normal", 1, []],
      );
      const out = render(source, g),
        rgba = sha(out.data);
      assert.equal(rgba, expected, ref + " historical JS");
      const profile = [],
        cpu = render(source, g, null, {}, null, { executor, profile });
      assert.equal(sha(cpu.data), rgba);
      assert.deepEqual(
        profile.filter((p) => p.backend).map((p) => p.backend + ":" + p.id),
        ["WASM:" + l.id],
      );
      const actual = await page.evaluate(
        async ({ g, w, h, bytes }) => {
          const { pilot } = await import("/src/pilot.js"),
            { render } = await import("/src/render.js");
          const executor = (window.runner ??= pilot("webgl2")),
            profile = [];
          const data = Uint8ClampedArray.from(atob(bytes), (v) =>
            v.charCodeAt(0),
          );
          const output = render(
            { width: w, height: h, data },
            g,
            null,
            {},
            null,
            { executor, profile },
          );
          const hash = Array.from(
            new Uint8Array(await crypto.subtle.digest("SHA-256", output.data)),
            (v) => v.toString(16).padStart(2, "0"),
          ).join("");
          return { hash, profile: profile.filter((p) => p.backend) };
        },
        { g, w, h, bytes: Buffer.from(source.data).toString("base64") },
      );
      assert.equal(actual.hash, rgba);
      assert.deepEqual(
        actual.profile.map((p) => p.backend + ":" + p.id),
        [isGame ? "WebGL2:30" : "WASM:76"],
      );
      const p = actual.profile[0];
      if (isGame) {
        assert.deepEqual([p.uploads, p.reads], [1, 1]);
        assert.equal(
          sha(native.data.subarray(0, end)),
          sha(cpu.data.subarray(0, end)),
        );
        rec.visual = "ROI_EXACT";
        compare(ref, 32, name.endsWith("blind") ? 125 : 95, native, cpu);
      } else {
        rec.visual = "CAP114 statistical replay";
        rec.stats = {};
        for (const area of history.rows[id].native.all
          ? ["all"]
          : ["gray", "color"]) {
          const old = history.rows[id],
            r = old.native[area],
            s = old.versions[4][area];
          const pick = ({ Y, RG, bias, lag }) => ({ Y, RG, bias, lag });
          const stats = [native, cpu].map((i) =>
            pick(measure(i, source, r.box)),
          );
          assert.deepEqual(stats, [pick(r), pick(s)]);
          rec.stats[area] = stats;
        }
        if (["add", "fine", "coarse", "high"].includes(id))
          compare(ref, 74, id === "high" ? 80 : 52, native, cpu);
      }
      rows.push({
        ...rec,
        graph: digest(g),
        params: l.params,
        revision: l.operatorVersion,
        rgba,
        backend: p.backend,
        transfers: [p.uploads, p.reads],
        ms: p.ms,
      });
      console.log(ref, rgba.slice(0, 10), p.backend, rec.visual);
    }
  }
} finally {
  await browser.close();
  await server.close();
}
assert.equal(line, 6);
if (process.env.RASTER_PROOF) {
  fs.writeFileSync(
    process.env.RASTER_PROOF,
    JSON.stringify({ rows, ms: performance.now() - start }, null, 2),
  );
  fs.writeFileSync(
    path.join(path.dirname(process.env.RASTER_PROOF), "proof.png"),
    canvas.toBuffer("image/png"),
  );
}
