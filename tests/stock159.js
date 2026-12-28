// Private receipt replay. No network or capture. Run at repository root.
import { readFileSync, writeFileSync } from "node:fs";
import assert from "node:assert/strict";
import { graph } from "../app/src/graph.js";
import { catalog } from "../app/src/recipes.js";
import { sha, png } from "../scripts/capture/paper.js";
import { decodeMix } from "../scripts/capture/mixStock.js";
import { render } from "../app/src/render.js";
import { pilot } from "../app/src/pilot.js";
import { scanPass, fieldCache } from "../app/src/scanPass.js";
import { reopen } from "./operators/contract.js";
const json = (f) => JSON.parse(readFileSync(f));
const disp = json(".private/cap130/results.json"),
  creases = json(".private/cap134/results.json"),
  flecks = json("qa/v101/ledger155.json");
const all = catalog.flatMap((r) => r.node.layers);
const stock = {},
  rows = [],
  executor = pilot("wasm");
assert.ok(!executor.error, executor.error);
const start = performance.now();
const browserCases = [];

for (const name of [
  "disp130-grid",
  "disp130-small",
  "disp130-portrait",
  "disp130-photo",
  "crumpled134",
  "hard155-57",
  "hard155-91",
]) {
  const root = ".private/capture/" + name + "/";
  for (const c of json(root + "manifest.json").cases) {
    const { width: w, height: h } = c.input,
      cut = c.size.excludedXYXY[1];
    assert.equal(c.status, "COMPLETE");
    assert.equal(c.input.crop, "full");
    assert.deepEqual(c.output.excludedXYXY, [0, cut, w, h]);
    function decode(item) {
      const raw = readFileSync(root + item.file);
      assert.equal(sha(raw), item.sha256);
      return png(raw, w, h);
    }
    const source = decode(c.input),
      native = decode(c.output);
    assert.equal(sha(native.data), c.output.rgba);
    let g, frozen;
    if (name.startsWith("disp")) {
      const row = disp.find((r) => r.tag === name.slice(8) + "-" + c.id);
      assert.deepEqual(
        [row.input, row.native, row.cut],
        [sha(source.data), c.output.rgba, cut],
      );
      g = row.after.graph;
      const p = g.layers[0].params;
      assert.deepEqual(
        [p.Scan, p.Fit, p.Zoom, p.Amount, p.Angle],
        [
          "stock:sha256:" + c.target.hash,
          c.target.fit,
          c.target.zoom,
          c.target.amount,
          0,
        ],
      );
      frozen = row.after.rgba;
    } else if (name === "crumpled134") {
      const solo = c.id.endsWith("A");
      const row = creases.metrics.find(
        (r) => r.tag === c.id.slice(0, -1) && r.key === (solo ? "44" : "full"),
      );
      assert.deepEqual(
        [row.input, row.native, row.cut],
        [sha(source.data), c.output.rgba, cut],
      );
      g = graph([solo ? creases.fresh.layers[0] : creases.fresh]);
      frozen = row.after.rgba;
    } else {
      const r = flecks.cases.find((x) => x.id === c.id);
      assert.deepEqual(
        [
          r.sourceSHA256,
          r.nativePNG,
          r.nativeRGBA,
          r.stateSHA256,
          r.excludedXYXY,
        ],
        [
          c.input.sha256,
          c.output.sha256,
          c.output.rgba,
          c.expectedState,
          c.output.excludedXYXY,
        ],
      );
      g = graph([all.find((l) => l.slot === r.slot)]);
      frozen = r.stockRGBA;
    }
    const l = g.layers[0].layers?.[0] ?? g.layers[0],
      key = l.params.Scan;
    const a = (stock[key] ??= await decodeMix(key.slice(13)));
    const assets = { [key]: a },
      decoded = sha(a.data);
    if (l.id === 75) assert.equal(decoded, flecks.stock.rgba);
    const ref = render(source, g, null, assets);
    assert.equal(sha(ref.data), frozen, c.id);
    const profile = [];
    const result = render(source, reopen(g), null, assets, null, {
      executor,
      profile,
    });
    assert.equal(sha(result.data), frozen, name + c.id);
    assert.ok(
      profile.some((p) => p.backend === "WASM" && p.id === String(l.id)),
    );
    const op = scanPass(l, w, h, assets);
    assert.ok(fieldCache()(op));
    let flips = 0,
      sum = 0;
    for (let i = 0; i < w * cut * 4; i += 4) {
      let flip = false;
      for (let k = i; k < i + 3; k++) {
        const delta = Math.abs(result.data[k] - native.data[k]);
        flip ||= delta === 255;
        sum += delta;
      }
      if (flip) flips++;
    }
    if (l.id === 75)
      assert.equal(flips, flecks.cases.find((x) => x.id === c.id).stock.flips);
    if (process.argv.includes("--browser"))
      browserCases.push({
        key,
        g,
        src: readFileSync(root + c.input.file).toString("base64"),
        expected: sha(source.data),
      });
    rows.push({
      name,
      id: c.id,
      width: w,
      height: h,
      cut,
      source: c.input.sha256,
      native: c.output.sha256,
      state: c.expectedState,
      operator: l.id,
      revision: l.operatorVersion,
      params: l.params,
      stock: key,
      decoded,
      shape: [a.width, a.height],
      field: sha(op.field),
      lut: op.gates && sha(op.gates),
      rgba: frozen,
      mae: sum / (3 * w * cut),
      flips,
      profile,
    });
    console.log(c.id, l.id, sha(op.field).slice(0, 10), flips);
  }
}
if (browserCases.length) {
  const { chromium } = await import("playwright"),
    { createServer } = await import("vite");
  const server = await createServer({
    root: new URL("../app", import.meta.url).pathname,
    server: { host: "127.0.0.1" },
    optimizeDeps: { noDiscovery: true },
  });
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    await server.listen();
    const page = await browser.newPage();
    await page.goto(server.resolvedUrls.local[0] + "Fluxform.png");
    for (const [idx, c] of browserCases.entries()) {
      const row = rows[idx];
      const real = await page.evaluate(async ({ key, g, src }) => {
        const { pixels } = await import("/src/io.js"),
          { resolveStock } = await import("/src/mixStock.js"),
          { bundledMix } = await import("/src/loadMix.js");
        const { pilot } = await import("/src/pilot.js"),
          { render } = await import("/src/render.js");
        const digest = async (data) =>
          Array.from(
            new Uint8Array(await crypto.subtle.digest("SHA-256", data)),
            (n) => n.toString(16).padStart(2, "0"),
          ).join("");
        const cache = (window.decodeCache ??= {});
        const scan = (cache[key] ??= await pixels(
          await resolveStock(key, null, bundledMix),
        ));
        const input = await pixels({
          name: "chart.png",
          data: "data:image/png;base64," + src,
        });
        const profiles = {},
          hashes = {};
        for (const mode of ["js", "wasm", "webgl2"]) {
          const executor = (window[mode + "Runner"] ??= pilot(mode));
          const result = render(input, g, null, { [key]: scan }, null, {
            executor,
            profile: (profiles[mode] = []),
          });
          hashes[mode] = await digest(result.data);
        }
        return {
          decoded: await digest(scan.data),
          input: await digest(input.data),
          hashes,
          profiles,
        };
      }, c);
      assert.equal(real.input, c.expected, row.id);
      assert.equal(real.decoded, row.decoded, row.id);
      for (const h of Object.values(real.hashes))
        assert.equal(h, row.rgba, row.id);
      for (const mode of ["wasm", "webgl2"]) {
        const p = real.profiles[mode].find(
          (p) => p.id === String(row.operator),
        );
        assert.equal(
          p?.backend,
          mode === "webgl2" && row.operator === 75 ? "WebGL2" : "WASM",
          JSON.stringify(real),
        );
        assert.ok(!real.profiles[mode].some((p) => p.backend === "fallback"));
        if (p.backend === "WebGL2")
          assert.deepEqual([p.uploads, p.reads], [1, 1]);
      }
      row.browser = real;
      console.log(
        "browser",
        row.id,
        real.profiles.webgl2.map((p) => p.backend + ":" + p.id),
      );
    }
  } finally {
    await browser.close();
    await server.close();
  }
}
if (process.env.RASTER_PROOF)
  writeFileSync(
    process.env.RASTER_PROOF,
    JSON.stringify({ rows, ms: performance.now() - start }, null, 2),
  );
