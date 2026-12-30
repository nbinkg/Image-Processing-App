// Local hardware test. Software/fallback output must not pass as WebGL.
import { createServer } from "vite";
import { chromium } from "playwright";
const server = await createServer({
  root: "app",
  server: { host: "127.0.0.1", watch: null },
  optimizeDeps: { noDiscovery: true },
});
const browser = await chromium.launch({ channel: "chrome" });
try {
  await server.listen();
  const page = await browser.newPage();
  await page.goto(server.resolvedUrls.local[0] + "Fluxform.png");
  const result = await page.evaluate(async () => {
    const { pilot } = await import("/src/pilot.js"),
      { Device } = await import("/src/generated/raster_web.js"),
      { graph, layer } = await import("/src/graph.js"),
      { render } = await import("/src/render.js");
    const auto = pilot("auto");
    const make = (width, height) => {
      const data = new Uint8ClampedArray(width * height * 4);
      for (let j = 0; j < data.length; j += 4) {
        const x = Math.imul(j >> 2, 0x9e3779b1);
        data[j] = x & 255;
        data[j + 1] = (x >>> 13) & 255;
        data[j + 2] = x >>> 24;
        data[j + 3] = 255;
      }
      return { data, width, height };
    };
    let count = 0;
    function equal(src, layers, executor = auto, requireGL = true) {
      const g = graph(layers),
        profile = [],
        a = render(src, g).data,
        b = render(src, g, null, {}, null, { executor, profile }).data;
      const i = b.findIndex((v, i) => a[i] !== v);
      if (
        i !== -1 ||
        (requireGL &&
          (profile.length !== 1 ||
            profile[0].backend !== "WebGL2" ||
            profile[0].uploads !== profile[0].tiles ||
            profile[0].reads !== profile[0].tiles))
      )
        throw Error(JSON.stringify({ i, a: a[i], b: b[i], profile }));
      count++;
      return profile;
    }
    for (const [w, h, Density] of [
      [53, 36, 12],
      [160, 212, 8],
      [133, 152, 7],
    ]) {
      const s = make(w, h);
      for (const [i, InkBlend] of [
        "1 · Multiply",
        "2 · Screen",
        "3 · Overlay",
        "4 · Soft light",
        "5 · Ink",
        "6 · Divide",
      ].entries()) {
        const m = layer(35, {
          Layout: "Mapped",
          StretchX: 1,
          StretchY: 1,
          Variation: 0,
          Marker: "Off",
          ShowVisible: true,
          Density,
          UVx: 0.7,
          UVy: -0.6,
          Stroke: [0, 1, 1.5, 2, 3.6, 5][i],
          Offsets: "5,0 -2,3 1,-4",
        });
        equal(s, [
          layer(8),
          m,
          layer(13, {
            InkBlend,
            Threshold: i * 51,
            Ink: "#abc123",
            Paper: "#efdc72",
            BlendStrength: 0.45,
          }),
          layer(15),
        ]);
      }
    }
    const [fused] = equal(make(512, 257), [
      layer(8),
      { ...layer(15), opacity: 0.61, blend: "Multiply" },
      layer(7, { LumaOnly: false }),
      layer(3, { Exposure: -1 }),
      layer(8),
    ]);
    if (fused.draws !== 1) throw Error(JSON.stringify(fused));
    Object.defineProperty(navigator, "deviceMemory", {
      configurable: true,
      value: 0.5,
    });
    const low = pilot("auto");
    delete navigator.deviceMemory;
    const s = make(1811, 1202),
      layers = [layer(8), layer(13), layer(15)];
    const [tiles] = equal(s, layers, low);
    if (tiles.tiles <= 1 || tiles.budgetBytes !== 32 * 1024 ** 2)
      throw Error(JSON.stringify(tiles));
    let calls = 0,
      failed;
    const draw = Device.prototype.draw;
    try {
      Device.prototype.draw = function (...p) {
        if (++calls === 4) throw Error("second slab allocation");
        return draw.apply(this, p);
      };
      failed = equal(s, layers, low, false);
      if (failed[0].reads !== 1 || failed[1]?.backend !== "WASM")
        throw Error(JSON.stringify(failed));
    } finally {
      Device.prototype.draw = draw;
    }
    const [recover] = equal(s, layers, low);
    const [whole] = equal(s, layers);
    const [repeat] = equal(s, layers);
    if (
      whole.tiles !== 1 ||
      repeat.surfaceAllocations !== 0 ||
      tiles.surfaceAllocations !== 2
    )
      throw Error(JSON.stringify({ tiles, whole, repeat }));
    const [spatial] = equal(s, [layer(47)], low, false);
    if (spatial.backend !== "WASM" || spatial.uploads)
      throw Error(JSON.stringify(spatial));
    // Fault injection only. Do not count this as a hardware benchmark.
    const getContext = OffscreenCanvas.prototype.getContext;
    let unavailable;
    try {
      OffscreenCanvas.prototype.getContext = function (type, ...args) {
        if (type === "webgl2") return null;
        return getContext.call(this, type, ...args);
      };
      unavailable = equal(make(257, 177), layers, pilot("auto"), false);
      if (!unavailable.some((row) => row.backend === "WASM") ||
          unavailable.some((row) => row.uploads || row.backend === "WebGL2"))
        throw Error(JSON.stringify(unavailable));
    } finally {
      OffscreenCanvas.prototype.getContext = getContext;
    }
    return { count, fused, tiles, failed, recover, whole, spatial, unavailable };
  });
  console.log(JSON.stringify(result));
} finally {
  await browser.close();
  await server.close();
}
