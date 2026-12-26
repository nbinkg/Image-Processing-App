// Isolate renderer failures in Chrome, including offscreen canvas and texture cases.
import { createServer } from "vite";
import { chromium } from "playwright";
import assert from "node:assert/strict";
import { report } from "../scripts/case.js";
const server = await createServer({
  root: "app",
  server: { host: "127.0.0.1", hmr: false, watch: null },
});
let browser;
try {
  await server.listen();
  browser = await chromium.launch({ channel: process.env.CHANNEL || "chrome" });
  const p = await browser.newPage();
  await p.goto(server.resolvedUrls.local[0]);
  const rows = await p.evaluate(async () => {
    const { specs, visible, inactive } = await import("/src/spec.js");
    const { graph, layer } = await import("/src/graph.js");
    const { render } = await import("/src/render.js");
    const { pixels, output } = await import("/src/io.js");
    // This page has its own module cache, independent of the production worker.
    const { preparePaper, paperFiles } = await import("/src/paperStock.js");
    const { loadStock } = await import("/src/loadStock.js");
    await preparePaper(
      Object.keys(paperFiles).map((Mode) => layer(61, { Mode })),
      loadStock,
    );
    const { prepareRiso } = await import("/src/risoStock.js");
    await prepareRiso([layer(58)], loadStock);
    const { contracts } = await import("/src/inspector.js");
    const make = (c) => ({
      width: 41,
      height: 29,
      data: Uint8ClampedArray.from({ length: 41 * 29 * 4 }, (_, i) => {
        const j = i >> 2,
          k = i % 4;
        return j % 5 === 0
          ? k === 3
            ? 0
            : c
          : k === 3
            ? j % 3
              ? 255
              : 95
            : (j * (k * 43 + 79)) % 256;
      }),
    });
    const a = make(0),
      b = make(255),
      assets = { fixture: a };
    async function lossless(img) {
      const blob = await output(img, { format: "png" });
      const data = await new Promise((ok) => {
        const r = new FileReader();
        r.onload = () => ok(r.result);
        r.readAsDataURL(blob);
      });
      const png = await pixels({ data });
      if (png.data.some((v, i) => v !== img.data[i]))
        throw Error("PNG roundtrip");
      return png.data;
    }
    const rows = [];
    for (const spec of specs) {
      let node = layer(spec.id),
        g = graph([node]);
      const row = {
        id: spec.ref,
        errors: [],
        bounds: [],
        fixtures: {},
        contracts: contracts[spec.id].map((g) => g.role),
      };
      const verify = async (name, n) => {
        const G = graph([n]),
          A = await lossless(render(a, G, null, assets)),
          B = await lossless(render(b, G, null, assets));
        let delta = 0,
          black = 0,
          white = 0,
          alpha = 0;
        for (let j = 0; j < A.length; j += 4) {
          const x = A[j + 3],
            y = B[j + 3];
          alpha += x !== y;
          for (let k = j; k < j + 3; k++) {
            delta += !!(x || y) && A[k] !== B[k];
            black += A[k] * x !== B[k] * y;
            white += (255 - A[k]) * x !== (255 - B[k]) * y;
          }
        }
        row.fixtures[name] = { delta, alpha, black, white };
        if (delta || alpha || black || white) row.errors.push(name);
      };
      await verify("Add", node);
      const { mask, group } = await import("/src/graph.js");
      for (const outer of [false, true]) {
        const target = outer ? group("mask", [node]) : structuredClone(node);
        target.masks = [
          mask("Range"),
          mask("Color", { operation: "Subtract", color: "#ff3344" }),
          mask("Shape", { operation: "Intersect" }),
        ];
        await verify(outer ? "group" : "layer", target);
        const preview = (im) =>
          render(im, graph([target]), { path: "0", index: null }, assets);
        const p = await lossless(preview(a)),
          q = await lossless(preview(b));
        if (
          p.some(
            (v, i) =>
              v !== q[i] && (i % 4 === 3 || p[(i & ~3) + 3] || q[(i & ~3) + 3]),
          )
        )
          row.errors.push("mask preview");
      }
      if ([34, 44, 61, 40, 43].includes(spec.id))
        await verify(
          "conditional",
          layer(
            spec.id,
            {
              34: { Low: 0, High: 1, CellWidth: 3, CellSize: 2 },
              44: { Map: "Luma" },
              61: { Distortion: 5 },
              40: { RedX: 0.17 },
              43: { Scan: "fixture", Shape: "Sprite" },
            }[spec.id],
          ),
        );
      for (const wrap of [{ enabled: false }, { opacity: 0 }])
        if (
          (await lossless(render(b, graph([layer(spec.id, {}, wrap)])))).some(
            (v, i) => v !== b.data[i],
          )
        )
          row.errors.push("bypass");
      for (const [key, c] of Object.entries(spec.controls)) {
        const values =
          c.options ||
          (c.type === "number"
            ? [c.min, c.max]
            : c.type === "boolean"
              ? [!c.value]
              : c.type === "scan"
                ? ["fixture"]
                : []);
        for (const v of values) {
          let l = structuredClone(node),
            t = l.params;
          if (c.when) t[c.when[0]] = c.when[1];
          if (c.any) t[c.any[0][0]] = c.any[0][1];
          if ("Scan" in t) t.Scan = "fixture";
          if (c.type === "scan")
            t[l.id === 43 ? "Shape" : l.id === 75 ? "Source" : "Map"] =
              l.id === 43 ? "Sprite" : "Scan";
          t[key] = v;
          try {
            const img = render(a, graph([l]), null, assets);
            if (img.data.length !== a.data.length) throw Error("size");
            row.bounds.push([
              key,
              v,
              visible(c, t),
              inactive(spec.id, key, t) || null,
            ]);
          } catch (e) {
            row.errors.push(key + " " + v + " " + e.message);
          }
        }
      }
      rows.push(row);
    }
    return rows;
  });
  const zip = await p.evaluate(async () => {
    const w = new Worker("/src/worker.js", { type: "module" }),
      parts = [];
    const done = new Promise((ok, fail) => {
      w.onmessage = ({ data }) =>
        data.done
          ? ok()
          : data.error
            ? fail(Error(data.error))
            : parts.push(data.blob);
      w.onerror = fail;
    });
    for (const k of ["A", "D", "B"])
      w.postMessage({
        archive: { entry: [k + ".png", new Blob([k.repeat(5)])], limit: 10 },
      });
    w.postMessage({ archive: { end: true } });
    await done;
    w.terminate();
    return Promise.all(
      parts.map(async (b) => Array.from(new Uint8Array(await b.arrayBuffer()))),
    );
  });
  const { unzipSync } = await import("fflate");
  const ordered = zip.map((arr) =>
    Object.entries(unzipSync(Uint8Array.from(arr))).map(([k, d]) => [
      k,
      Buffer.from(d).toString(),
    ]),
  );
  assert.deepEqual(ordered, [
    [
      ["A.png", "AAAAA"],
      ["D.png", "DDDDD"],
    ],
    [["B.png", "BBBBB"]],
  ]);
  report("boundaries.json", {
    chrome: browser.version(),
    rows,
    multipart: ordered,
  });
  console.log(
    "browser",
    rows.length,
    "boundaries",
    rows.reduce((n, r) => n + r.bounds.length, 0),
  );
  assert.deepEqual(
    rows.flatMap((r) => r.errors.map((e) => [r.id, e])),
    [],
  );
} finally {
  await browser?.close();
  await server.close();
}
