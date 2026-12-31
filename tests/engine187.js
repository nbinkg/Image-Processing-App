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
    const { PrefixCache } = await import("/src/accelerate.js");
    const cache = new PrefixCache();
    let checks = 0;
    function check(test, detail) {
      if (!test) throw Error(JSON.stringify(detail));
    }
    function compare(src, ls, active, executor = auto) {
      const layers = ls.map((l, i) => ({ ...l, uid: "p" + i })),
        g = graph(layers);
      const profile = [];
      const expected = render(src, g).data;
      const got = render(src, g, null, {}, null, {
        executor,
        profile,
        cache: active === undefined ? null : cache,
        active: layers[active]?.uid,
      }).data;
      const i = got.findIndex((v, i) => expected[i] !== v);
      check(i === -1 && got.length === expected.length, {
        i,
        expected: expected[i],
        actual: got[i],
        profile,
      });
      checks++;
      return profile;
    }
    const s = make(271, 137);
    const chain = (Gamma, Red = 1) => [
      layer(8, { Red }),
      layer(33),
      layer(47),
      layer(15, { Gamma }),
    ];
    const [cold] = compare(s, chain(1), 3);
    const [hot] = compare(s, chain(1.3), 3);
    check(
      cold.uploads === 1 &&
        cold.draws === 4 &&
        hot.resident &&
        hot.reusedDraws === 3 &&
        hot.draws === 1 &&
        !hot.uploads &&
        hot.reads === 1 &&
        hot.textureBytes === s.data.length * 2,
      { cold, hot },
    );
    const back = compare(s, chain(1), 3);
    check(
      back.some((v) => v.cache || v.hit || v.backend === undefined),
      back,
    );
    const [changed] = compare(s, chain(1.3, 0.8), 3);
    check(changed.uploads === 1, changed);
    const [early] = compare(s, chain(1.3, 0.7), 0);
    const [next] = compare(s, chain(1.3, 0.6), 0);
    check(
      early.textureBytes === s.data.length * 3 &&
        !next.uploads &&
        next.draws === 4,
      { early, next },
    );
    const folded = (Exposure) => [
      layer(8),
      layer(33),
      layer(3, { Exposure }),
      layer(5),
      layer(15),
    ];
    compare(s, folded(0.1), 2);
    const [fold] = compare(s, folded(0.4), 2);
    check(fold.reusedDraws === 2 && !fold.uploads && fold.draws === 1, fold);
    const alt = make(271, 137);
    alt.data.fill(192, 0, 3);
    for (const src of [alt, make(137, 271), s]) {
      const [v] = compare(src, folded(0.4), 2);
      check(v.uploads === 1, v);
    }
    const draw = Device.prototype.draw;
    let fallback;
    try {
      Device.prototype.draw = function () {
        throw Error("resident draw interrupted");
      };
      fallback = compare(s, folded(0.5), 2);
      check(
        fallback.some((v) => v.retry && v.backend === "WASM"),
        fallback,
      );
    } finally {
      Device.prototype.draw = draw;
    }
    const [again] = compare(s, folded(0.6), 2);
    check(again.uploads === 1 && again.backend === "WebGL2", again);
    cache.release();
    auto.releaseSource();
    check(
      !cache.bytes && !cache.base && !cache.src && !cache.session,
      "source release",
    );
    const [fresh] = compare(s, folded(0.7), 2);
    check(fresh.uploads === 1 && fresh.surfaceAllocations === 2, fresh);
    for (const src of [make(1, 41), make(25, 1), s]) {
      for (const [Strength, Radius] of [
        [-0.5, 0],
        [-0.375, 1],
        [-1, 2],
        [-0.57, 2],
        [-0.99, 1],
        [-0.01, 2],
        [-1, 1],
      ]) {
        const [q] = compare(src, [layer(71, { Strength, Radius })]);
        check(
          q.backend === "WebGL2" &&
            q.uploads === 1 &&
            q.reads === 1 &&
            q.draws === 1,
          q,
        );
      }
    }
    const alpha = make(51, 73);
    alpha.data[3] = 0;
    alpha.data[7] = 101;
    const nonOpaque = compare(
      alpha,
      [layer(71, { Strength: -0.57, Radius: 2 })],
      0,
    );
    check(!nonOpaque.some((v) => v.backend === "WebGL2"), nonOpaque);
    Object.defineProperty(navigator, "deviceMemory", {
      configurable: true,
      value: 0.5,
    });
    const low = pilot("auto");
    delete navigator.deviceMemory;
    const large = make(1500, 1200);
    compare(large, chain(1), 0, low);
    const [cap] = compare(large, chain(1, 0.93), 0, low);
    check(
      cap.budgetBytes === 33554432 &&
        cap.textureBytes === large.data.length * 2 &&
        cap.uploads === 1 &&
        cap.tiles === 1,
      cap,
    );
    const mixed = compare(s, [layer(8), layer(63), layer(44), layer(15)]);
    check(
      mixed.length === 1 &&
        mixed[0].backend === "WASM" &&
        mixed[0].id === "8/63/44/15",
      mixed,
    );
    return { checks, cold, hot, fold, next, cap, fallback, again, mixed };
  });
  console.log(JSON.stringify(result));
} finally {
  await browser.close();
  await server.close();
}
