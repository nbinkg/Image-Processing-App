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
    const { group, mask } = await import("/src/graph.js");
    const proof = { checks: 0 };
    function compare(s, ls, pos, cache = new PrefixCache()) {
      const g = graph(ls.map((l, i) => ({ ...l, uid: "n" + i })));
      const profile = [];
      const ref = render(s, g).data;
      const data = render(s, g, null, {}, null, {
        executor: auto,
        cache,
        active: pos !== null ? "n" + pos : null,
        profile,
      }).data;
      const i = data.findIndex((b, j) => ref[j] !== b);
      if (i !== -1 || data.length !== ref.length)
        throw Error(JSON.stringify({ i, a: ref[i], b: data[i], profile }));
      proof.checks++;
      return profile;
    }
    const s = make(479, 313);
    const mk = (
      blend = "Screen",
      opacity = 0.58,
      masks = [mask("Gradient")],
      Gamma = 1.1,
    ) => [
      layer(33),
      {
        ...group("panel", [layer(8, { Red: 1.24 }), layer(15)]),
        blend,
        opacity,
        masks,
      },
      layer(47),
      layer(15, { Gamma }),
    ];
    const requireOne = (p, uploads = 1) => {
      if (
        p.length !== 1 ||
        p[0].backend !== "WebGL2" ||
        p[0].uploads !== uploads ||
        (uploads === 0 && !p[0].resident) ||
        p[0].reads !== 1
      )
        throw Error(JSON.stringify(p));
    };
    const cache = new PrefixCache();
    proof.cold = compare(s, mk(), 3, cache);
    requireOne(proof.cold);
    proof.warm = compare(s, mk("Screen", 0.58, undefined, 1.2), 3, cache);
    requireOne(proof.warm, 0);
    if (proof.warm[0].draws !== 1) throw Error("suffix was not resident");
    const wrapped = compare(s, mk("Multiply", 0.41, undefined, 1.3), 3, cache);
    requireOne(wrapped);
    const draw = Device.prototype.draw;
    try {
      Device.prototype.draw = function (...args) {
        const result = draw.apply(this, args);
        if (args[0] === 101) throw Error("forced after gradient");
        return result;
      };
      proof.retry = compare(s, mk(), 1);
      if (!proof.retry.some((x) => x.retry && x.backend === "WASM"))
        throw Error("no retry");
    } finally {
      Device.prototype.draw = draw;
    }
    proof.recovery = compare(s, mk(), 1);
    requireOne(proof.recovery);
    const two = [
      mask("Gradient", { feather: 0.37, curve: "Smooth", invert: true }),
      mask("Gradient", {
        operation: "Subtract",
        opacity: 0.74,
        x: 0.37,
        ramp: "Reflected",
      }),
    ];
    for (const size of [
      [479, 313],
      [517, 310],
      [263, 731],
    ]) {
      const t = make(...size);
      for (const mode of [
        "Normal",
        "Multiply",
        "Screen",
        "Linear Burn",
        "Overlay",
        "Soft light",
      ]) {
        for (const masks of [[], two])
          requireOne(
            compare(t, mk(mode, 0.31, masks), 1),
            mode === "Normal" && !masks.length ? 1 : 0,
          );
      }
      const nested = [
        layer(8),
        group("nested", [
          layer(33),
          group("bypass", [{ ...layer(5), enabled: false }]),
          group("in", [layer(47)]),
        ]),
        layer(15),
      ];
      requireOne(compare(t, nested, 3));
      requireOne(
        compare(
          t,
          [
            layer(8),
            { ...layer(15), masks: two, blend: "Screen", opacity: 0.71 },
            layer(47),
          ],
          1,
        ),
      );
      for (const maskStack of [
        [mask("Shape")],
        [mask("Gradient", { angle: 17 })],
        [mask("Range")],
      ]) {
        const other = compare(t, mk("Screen", 0.57, maskStack), 1);
        if (!other.some((v) => v.stage === "composite"))
          throw Error("uncertified coverage");
      }
      const alpha = structuredClone(t);
      alpha.data[3] = 0;
      alpha.data[43] = 133;
      compare(alpha, mk(), 1);
      compare(alpha, nested, 3);
    }
    for (const [w, h] of [
      [1, 13],
      [19, 1],
      [33, 75],
      [183, 109],
    ]) {
      for (const alpha of [255, 0, 194]) {
        const t = make(w, h);
        t.data[3] = alpha;
        for (const Aspect of [-1.2, 0, 0.7]) {
          for (const Radius of [0, 0.27, 2.7, 10.7])
            compare(t, [layer(72, { Radius, Aspect })], 0);
        }
      }
    }
    return proof;
  });
  console.log(JSON.stringify(result));
} finally {
  await browser.close();
  await server.close();
}
