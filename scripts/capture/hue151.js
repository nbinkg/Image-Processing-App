// CAP151. Local diagnostic only, no native requests. Run from repo root.
import fs from "node:fs";
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { createServer } from "vite";
import { encode } from "fast-png";
import { sha } from "./paper.js";
import { patches as old } from "./chart147.js";
import { resolve } from "node:path";
const trial = process.argv.includes("--trial");
const root = resolve(
  trial ? process.argv[process.argv.indexOf("--trial") + 1] : ".",
  "app",
);
const { graph, layer } = await import(root + "/src/graph.js");
const { render } = await import(root + "/src/render.js");
import ledger from "../../qa/v101/ledger149.json" with { type: "json" };
const start = performance.now();
const path = ".private/cap151/" + (trial ? "v2/" : "");
fs.mkdirSync(path, { recursive: true });
const ramp = Array.from({ length: 256 }, (_, n) => [n, n, n]);
const near = [1, 4, 16].flatMap((d) =>
  [-1, 1].flatMap((sign) =>
    [1, 2, 4, 3, 5, 6].map((mask) =>
      [1, 2, 4].map((b) => 128 + (b & mask ? d * sign : 0)),
    ),
  ),
);
const colors = [
  [160, 150, 105],
  [90, 130, 160],
  [200, 180, 50],
  ...old.slice(10),
];
const patches = [
  ...[32, 64, 128, 192, 222].map((x) => ramp[x]),
  ...near,
  ...colors,
];
const width = 480,
  height = 320,
  cut = 216;
const data = new Uint8ClampedArray(width * height * 4);
for (let y = 0; y < height; y++)
  for (let x = 0; x < width; x++) {
    const rgb =
      y < 32
        ? ramp[x % 256]
        : (patches[Math.floor((y - 32) / 24) * 12 + Math.floor(x / 40)] ??
          ramp[128]);
    data.set([...rgb, 255], 4 * (x + width * y));
  }
assert.ok(32 + Math.ceil(patches.length / 12) * 24 <= cut);
const png = Buffer.from(encode({ width, height, data }));
fs.writeFileSync(path + "chart.png", png);
const { resolveFactory } = await import(root + "/src/recipes.js");
const stored = resolveFactory("preset:torn photo").node.layers.find(
  (l) => l.slot === ledger.gateA.readback[0].slot,
);
stored.params.Model = "OKLab";
const archive = ".private/cap149/OKLab-state.json";
if (fs.existsSync(archive)) {
  const [{ uid, ...saved }] = JSON.parse(fs.readFileSync(archive));
  assert.deepEqual(stored, saved);
  stored.uid = uid;
}
const live = structuredClone(stored);
let i = 0;
for (const k of ["HueVsHue", "HueVsSaturation", "HueVsLight"])
  live.params[k] = live.params[k].map(
    () => ledger.gateA.readback[0].knots[i++],
  );
const flat = (y) => [
  [0, y],
  [100, y],
];
const solo = (HueVsLight) =>
  layer(1, {
    Model: "OKLab",
    HueVsHue: flat(50),
    HueVsSaturation: flat(50),
    HueVsLight,
    Amount: 1,
    HueSoftness: 0,
    LumaSoftness: 0,
  });
const states = {
  stored,
  live,
  A: solo(flat(60)),
  B: solo([
    [0, 65],
    [50, 35],
    [100, 65],
  ]),
};
const samples = [...ramp, ...near, ...colors];
function probe(samples) {
  return samples.map(([r, g, b]) => {
    const lin = (i) =>
      i / 255 <= 0.04045 ? i / 3294.6 : ((i / 255 + 0.055) / 1.055) ** 2.4;
    r = lin(r);
    g = lin(g);
    b = lin(b);
    const l = Math.cbrt(0.41222147 * r + 0.53633254 * g + 0.05144599 * b),
      m = Math.cbrt(0.2119035 * r + 0.68069955 * g + 0.10739695 * b),
      s = Math.cbrt(0.08830246 * r + 0.28171884 * g + 0.6299787 * b),
      A = 1.9779985 * l - 2.4285922 * m + 0.4505937 * s,
      B = 0.025904 * l + 0.7827718 * m - 0.8086758 * s;
    return {
      A,
      B,
      bin: Math.round(((Math.atan2(B, A) / (2 * Math.PI) + 1) % 1) * 255),
    };
  });
}
const source = { data, width, height };
const server = await createServer({
  root,
  server: { host: "127.0.0.1", hmr: false, watch: null },
  logLevel: "error",
});
await server.listen();
let b;
try {
  b = await chromium.launch({ channel: "chrome" });
  const page = await b.newPage();
  await page.goto(server.resolvedUrls.local[0]);
  const bins = probe(samples);
  const chromeBins = await page.evaluate(probe, samples);
  const diffBins = bins.flatMap((v, j) =>
    v.bin === chromeBins[j].bin
      ? []
      : [{ rgb: samples[j], node: v, chrome: chromeBins[j] }],
  );
  const results = {
    input: sha(png),
    width,
    height,
    cut,
    patches,
    browser: b.version(),
    node: process.version,
    diffBins,
    cases: {},
  };
  console.log(
    "bins",
    diffBins.length,
    "222",
    diffBins.find((x) => x.rgb[0] === 222),
  );
  for (const [tag, l] of Object.entries(states)) {
    const g = graph([trial ? { ...l, operatorVersion: 2 } : l]);
    const node = render(source, g).data;
    assert.deepEqual(render(source, structuredClone(g)).data, node);
    const chrome = await page
      .evaluate(
        async ({ g, width, height, url }) => {
          const { render } = await import("/src/render.js");
          const data = Uint8ClampedArray.from(atob(url), (c) =>
            c.charCodeAt(0),
          );
          const out = () => render({ width, height, data }, g).data;
          const a = out(),
            b = out();
          if (!a.every((v, j) => v === b[j])) throw Error("Chrome repeat");
          let s = "";
          for (let i = 0; i < a.length; i += 8192)
            s += String.fromCharCode(...a.subarray(i, i + 8192));
          return btoa(s);
        },
        { g, width, height, url: Buffer.from(data).toString("base64") },
      )
      .then((s) => Buffer.from(s, "base64"));
    if (trial) assert.equal(sha(node), sha(chrome), tag);
    const diffs = [];
    for (let j = 0; j < samples.length; j++) {
      const k = j - 256 + 5,
        at =
          j < 256
            ? j
            : width * (44 + Math.floor(k / 12) * 24) + (k % 12) * 40 + 20;
      const read = (d) => Array.from(d.slice(at * 4, at * 4 + 4));
      if (read(node).join() !== read(chrome).join())
        diffs.push({
          j,
          rgb: samples[j],
          node: read(node),
          chrome: read(chrome),
          bin: [bins[j].bin, chromeBins[j].bin],
        });
    }
    const groups = [0, 256, 292].map(
      (n, k) =>
        diffs.filter((d) => d.j >= n && d.j < [256, 292, Infinity][k]).length,
    );
    results.cases[tag] = {
      g,
      node: sha(node),
      chrome: sha(chrome),
      groups,
      diffs,
    };
    for (const [runtime, data] of Object.entries({ node, chrome }))
      fs.writeFileSync(
        path + tag + "-" + runtime + ".png",
        encode({ width, height, data }),
      );
    assert.ok(
      diffs.every((x) => x.j < 256 && x.bin[0] !== x.bin[1]),
      tag,
    );
    console.log(
      tag,
      groups,
      "diffs without bin shift",
      diffs.filter((x) => x.bin[0] === x.bin[1]).length,
    );
  }
  results.ms = performance.now() - start;
  fs.writeFileSync(path + "cross.json", JSON.stringify(results, null, 2));
  console.log(results.input, results.ms);
} finally {
  await b?.close();
  await server.close();
}
