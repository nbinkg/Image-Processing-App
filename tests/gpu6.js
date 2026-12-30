import { chromium } from "playwright";
import { createServer } from "vite";
import fs from "node:fs";
import assert from "node:assert/strict";
const server = await createServer({
  root: "app",
  server: { host: "127.0.0.1", watch: null, hmr: false },
});
const b = await chromium.launch({
  channel: process.env.CHANNEL || "chrome",
  args: [],
});
try {
  await server.listen();
  const p = await b.newPage();
  p.on("console", (m) => console.log(m.text().slice(0, 100)));
  await p.goto(server.resolvedUrls.local[0]);
  const rows = await p.evaluate(async () => {
    const { draftGPU } = await import("/src/gpu.js"),
      { layer, graph } = await import("/src/graph.js"),
      { render } = await import("/src/render.js"),
      { recipes } = await import("/src/recipes.js");
    const gpu = draftGPU();
    const probe = new OffscreenCanvas(1, 1).getContext("webgl2");
    if (!probe) return [];
    const fixture = {
      width: 41,
      height: 36,
      data: Uint8ClampedArray.from({ length: 41 * 36 * 4 }, (_, i) =>
        i % 4 === 3 ? 255 : i % 254,
      ),
    };
    // This draft shader predates tile-space Grid Split and iris DOF.
    // Exercise its historical defaults and check modern fallback separately.
    const legacy = (id, params) => layer(id, params, { operatorVersion: undefined });
    const gridParams = {
      Density: 12,
      Layout: "Mapped",
      Offsets: "5,0",
      UVx: 0.7,
      UVy: 0,
      Wrap: false,
      Stroke: 0,
    };
    const grid = legacy(35, gridParams);
    const check = (backend, l = grid) => {
      const profile = [],
        g = graph([l]),
        cpu = render(fixture, g),
        out = render(fixture, g, null, {}, null, { gpu: backend, profile });
      if (
        out.data.some(
          (v, i) => Math.abs(v - cpu.data[i]) > (l.id === 35 ? 0 : 1),
        )
      )
        throw Error("wrong fallback pixels");
      return profile.at(-1).backend;
    };
    for (const current of [layer(35, gridParams), layer(66)]) {
      if (check(gpu, current) !== "CPU")
        throw Error("legacy draft shader admitted modern defaults " + current.id);
    }
    const ctx = OffscreenCanvas.prototype.getContext;
    let captured;
    OffscreenCanvas.prototype.getContext = function (...args) {
      return (captured = ctx.apply(this, args));
    };
    const isolated = draftGPU(),
      progress = [check(isolated)];
    if (!captured) throw Error("mapped grid did not initialize WebGL2");
    const link = captured.getProgramParameter;
    captured.getProgramParameter = () => false;
    progress.push(check(isolated, legacy(66)));
    captured.getProgramParameter = link;
    progress.push(check(isolated));
    const loss = captured.getExtension("WEBGL_lose_context");
    if (loss) {
      loss.loseContext();
      progress.push(check(isolated));
      progress.push(check(isolated));
    }
    OffscreenCanvas.prototype.getContext = () => null;
    progress.push(check(draftGPU()));
    OffscreenCanvas.prototype.getContext = ctx;
    if (
      progress.join() !==
      [
        "WebGL2",
        "CPU",
        "WebGL2",
        ...(loss ? ["CPU", "WebGL2"] : []),
        "CPU",
      ].join()
    )
      throw Error("backend " + progress);
    console.log("program isolation, loss and forced fallback", progress.join());
    let rows = [];
    for (const l of [
      recipes[0].node.layers[3],
      legacy(66),
      ...[0.7, 0.71, 0.74, 0.75, 0.76, 0.94].map((Catadioptric) =>
        legacy(66, { Strength: 2, Catadioptric, Blades: 4 }),
      ),
      legacy(66, { Catadioptric: 0.95, Strength: 4, Blades: 3 }),
    ]) {
      const w = 320,
        h = 240,
        src = {
          width: w,
          height: h,
          data: Uint8ClampedArray.from({ length: 4 * w * h }, (_, i) =>
            i % 4 === 3
              ? i % 7 === 0
                ? 0
                : i % 11 === 0
                  ? 93
                  : 255
              : (i * 37) % 255,
          ),
        };
      const g = graph([l]),
        cpu = render(src, g),
        profile = [],
        out = render(src, g, null, {}, null, { gpu, profile });
      let delta = 0,
        alpha = 0,
        max = 0;
      for (let i = 0; i < src.data.length; i++) {
        const d = Math.abs(cpu.data[i] - out.data[i]);
        if (d) {
          delta++;
          if (i % 4 === 3) alpha++;
          max = Math.max(max, d);
        }
      }
      rows.push({ id: l.id, profile, delta, alpha, max });
    }
    return rows;
  });
  if (!rows.length) console.log("SKIP WebGL2 unavailable");
  else assert.ok(rows.every((r) => r.profile.at(-1)?.backend === "WebGL2"));
  console.log(rows);
  assert.ok(rows.every((r) => r.max <= 1 && !r.alpha));
  fs.writeFileSync("qa/v101/gpu.json", JSON.stringify(rows, null, 2));
} finally {
  await b.close();
  await server.close();
}
