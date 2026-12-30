import assert from "node:assert/strict";
import { graph, group, layer, mask } from "../app/src/graph.js";

export function nested(opacity = 0.61) {
  return graph([
    layer(3, { Exposure: 0.45 }),
    {
      ...group("Screen inside", [layer(5), layer(6)]),
      blend: "Screen",
      opacity,
      masks: [mask()],
    },
    layer(7, { Gamma: 1.35, LumaOnly: true }),
  ]);
}
export const mixed = () =>
  graph([
    layer(2, {
      Master: [
        [0, 0],
        [50, 43],
        [100, 100],
      ],
    }),
    layer(4, { Hue: 27, Saturation: 1.09 }),
    layer(14, { Red: -0.245, Green: 0.278, Blue: -0.932, Tint: "#ff00e6" }),
    layer(11),
  ]);
export const chains = (paths) =>
  paths.filter((p) => p.backend).map((p) => p.backend + ":" + p.id);
export function transfers(paths) {
  for (const p of paths) {
    assert.ok(!p.hit && p.backend !== "fallback", JSON.stringify(p));
    if (p.backend === "WebGL2") {
      assert.equal(p.reads, 1);
      assert.equal(p.uploads, 1);
      assert.ok(!/unknown|software|swiftshader/i.test(p.renderer));
    }
    if (p.backend === "WASM") {
      assert.equal(p.reads, 0);
      assert.equal(p.uploads, 0);
      assert.equal(p.wasmFrameCopies, 2);
    }
  }
}

// Use the real stock-loading Worker so browser and JS share the decoder,
// canvas and fonts, even for graphs that include text or bitmap scans.
export async function workerUnion(page, refs, backends=["js","wasm","webgl2"]) {
  const rows = await page.evaluate(async ({refs,backends}) => {
    const { catalog } = await import("/src/recipes.js");
    const { graph, pack, unpack } = await import("/src/graph.js");
    const { scanKeys, resolveStock } = await import("/src/mixStock.js");
    const { bundledMix } = await import("/src/loadMix.js");
    const digest = async (bytes) =>
      Array.from(
        new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)),
        (x) => x.toString(16).padStart(2, "0"),
      ).join("");
    const canvas = document.createElement("canvas");
    canvas.width = 88;
    canvas.height = 67;
    const ctx = canvas.getContext("2d"),
      input = ctx.createImageData(canvas.width, canvas.height);
    for (let i = 0; i < input.data.length; i += 4)
      input.data.set(
        [i >> 2, i >> 6, (i >> 3) ^ 37, 255].map((x) => x & 255),
        i,
      );
    ctx.putImageData(input, 0, 0);
    const source = { name: "union.png", data: canvas.toDataURL() };
    const out = { input: await digest(input.data), rows: [] };
    for (const backend of backends) {
      const worker = new Worker("/src/worker.js", { type: "module" });
      try {
        for (const [i, ref] of refs.entries()) {
          const { node } = catalog.find((x) => x.ref === ref);
          const g = unpack(
            JSON.parse(JSON.stringify(pack(graph([node]), source))),
          ).g;
          const assets = {};
          for (const k of scanKeys(g))
            assets[k] = await resolveStock(k, null, bundledMix);
          const { img, profile } = await new Promise((ok, bad) => {
            const timer = setTimeout(() => bad(Error(ref + " timeout")), 30000);
            worker.onerror = (e) => bad(Error(e.message));
            worker.onmessage = ({ data }) => {
              if (data.token !== i || data.error) {
                bad(Error(ref + " " + data.error));
                return;
              }
              if (!data.img) return;
              clearTimeout(timer);
              ok(data);
            };
            // Replace source for each case to force a cold prefix cache.
            worker.postMessage({ source, graph: g, assets, backend, token: i });
          });
          const h = await digest(img.data);
          if (backend === "js") out.rows.push({ ref, hash: h });
          if (out.rows[i].hash !== h)
            throw Error(
              ref + " " + backend + " != JS " + h + " vs " + out.rows[i].hash,
            );
          out.rows[i][backend] = profile;
        }
      } finally {
        worker.terminate();
      }
    }
    return out;
  }, {refs,backends});
  for (const row of rows.rows)
    for (const backend of backends) {
      if (backend==="cpu184"||backend==="auto") {
        assert.ok(!row[backend].some(x=>x.backend==="fallback"),row.ref+JSON.stringify(row[backend]));
        transfers(row[backend].filter(x=>x.backend==="WebGL2"));
      } else transfers(row[backend]);
      row[backend] = chains(row[backend]);
    }
  for (const name of ["WASM", "WebGL2"])
    assert.ok(
      rows.rows.some((r) => r[backends.at(-1)].some((x) => x.startsWith(name + ":"))),
    );
  return rows;
}
