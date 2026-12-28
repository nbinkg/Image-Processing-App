// The same immutable input objects and assertions run in Node and in Chrome.
export async function scanChecks(mode) {
  const root = typeof document === "undefined" ? "../app/src/" : "/src/";
  const { graph, layer, mask, group } = await import(root + "graph.js");
  const { catalog } = await import(root + "recipes.js");
  const { scanKeys } = await import(root + "mixStock.js");
  const { pilot, supports } = await import(root + "pilot.js");
  const { render } = await import(root + "render.js");
  const { PrefixCache } = await import(root + "accelerate.js");
  const gl = mode === "webgl2",
    executor = pilot(mode);
  function ok(value, msg) {
    if (!value) throw Error(mode + " " + msg);
  }
  ok(!executor.error, executor.error);
  const base = catalog.flatMap((p) => p.node.layers);
  const [ptp, crease, tile, fill] = [
    "se085599ffd45",
    "sa7e8409e4a14",
    "sf3ae420ea708",
    "s073191f6c9ff",
  ].map((s) => base.find((l) => l.slot === s));
  function image(width, height, s = 0) {
    const data = Uint8ClampedArray.from(
      { length: width * height * 4 },
      (_, i) =>
        i % 4 === 3 ? 255 : (i * 73 + (i >> 3) * 37 + (i >> 6) + s) & 255,
    );
    return { width, height, data };
  }
  const src = image(37, 23),
    a = image(5, 3),
    b = image(5, 3, 93),
    reshape = { width: 3, height: 5, data: a.data };
  let checks = 0;
  const run = (g, assets, source = src, options = {}) => {
    const profile = [],
      expected = render(source, g, null, assets, null, {
        ratio: options.ratio,
      }),
      actual = render(source, g, null, assets, null, {
        executor,
        profile,
        ...options,
      });
    const i = expected.data.findIndex((v, i) => actual.data[i] !== v);
    ok(
      i < 0 && actual.data.length === expected.data.length,
      `byte ${i} expected ${expected.data[i]}, got ${actual.data[i]} ${JSON.stringify(profile)}`,
    );
    for (const p of profile)
      if (p.backend === "WebGL2")
        ok(p.uploads === 1 && p.reads === 1, "frame transfers");
    checks++;
    return { data: actual.data, profile };
  };
  const expect = (t, id, backend) => {
    const x = t.profile.find((p) => p.id === id && p.backend === backend);
    ok(x, JSON.stringify({ id, backend, trace: t.profile }));
    return x;
  };
  const change = (l, params) => ({ ...l, params: { ...l.params, ...params } });
  const asset = (l, m) => ({ [l.params.Scan]: m });
  const same = (x, y) => x.every((v, i) => v === y[i]);
  for (const l of [ptp, crease, tile, fill]) {
    const g = graph([l, layer(71, { Strength: 1 })]),
      cache = new PrefixCache(),
      backend = gl && l.id === 75 ? "WebGL2" : "WASM";
    let first;
    for (const scan of [a, b, a, reshape, a]) {
      const t = run(g, asset(l, scan), src, { cache });
      if (!first) first = t.data;
      ok(same(first, t.data) === (scan === a), l.slot + " asset swap/reshape");
      if (!t.profile.some((x) => x.hit)) expect(t, String(l.id), backend);
    }
    const warm = run(g, asset(l, a), src, { cache });
    ok(warm.profile[0].hit && !warm.profile.some((x) => x.backend), "cache");
    const edited = graph([l, layer(71, { Strength: 2 })]);
    ok(
      run(edited, asset(l, a), src, { cache }).profile[0].depth === 1,
      "prefix",
    );
    let missing = false;
    try {
      render(src, g, null, {}, null, { cache, executor });
    } catch (e) {
      missing = /Relink scan/.test(e.message);
    }
    ok(missing, "missing asset");
    run(g, asset(l, b), src, { cache });
    const opts = { width: 37, height: 23, max: 16384, assets: asset(l, a) };
    for (const mod of [
      { archived: true },
      { legacy10: true },
      { opacity: 0.71 },
      { masks: [mask()] },
      { blend: "Multiply" },
      { operatorVersion: 99 },
    ]) {
      ok(!supports({ ...l, ...mod }, opts), "wrapper/unknown version");
    }
    for (const mod of [
      { opacity: 0.71 },
      { masks: [mask()] },
      { blend: "Screen" },
    ])
      run(graph([{ ...l, ...mod }]), asset(l, b));
    const alpha = image(37, 23);
    alpha.data[3] = 0;
    alpha.data[7] = 128;
    const transparent = image(5, 3);
    transparent.data[3] = 0;
    transparent.data[7] = 91;
    for (const t of [
      run(g, asset(l, a), alpha),
      run(g, asset(l, transparent)),
      run(g, asset(l, a), src, { ratio: 0.5 }),
    ])
      ok(!t.profile.some((x) => x.mapBytes), "alpha/proxy");
    const custom = change(l, { Scan: "local-scan" });
    ok(!supports(custom, { ...opts, assets: asset(custom, a) }), "custom");
    run(graph([custom]), asset(custom, a));
    const impulse = image(23, 37);
    for (let i = 0; i < impulse.data.length; i += 4)
      impulse.data.fill(i === 4 * 24 ? 255 : 0, i, i + 3);
    expect(run(graph([l]), asset(l, b), impulse), String(l.id), backend);
  }
  // A 5x3 scan and a minified 25x15 scan hit the non-power-of-two mip path.
  for (const l of [tile, fill]) {
    const assets = asset(l, image(25, 15));
    expect(run(graph([l]), assets, image(2, 1)), "75", gl ? "WebGL2" : "WASM");
    const ctx = { assets, width: 3840, height: 2160, max: 16384 };
    ok(supports(l, ctx).wasmOnly, "4K scan budget");
    for (const p of [
      { Mix: 0.8 },
      { Rotation: 1 },
      { UnderLow: 0.1 },
      { Zoom: 1.01 },
      { KeyEnabled: true },
      { High: 0.9 },
      {
        MixCurve: [
          [0, 0],
          [100, 98],
        ],
      },
    ])
      ok(!supports(change(l, p), ctx), "held controls");
  }
  // The opaque #44 field depends on the curve and filtering, never on Amount.
  for (const l of [ptp, crease]) {
    const assets = asset(l, image(61, 47)),
      g = graph([l]);
    const cold = expect(run(g, assets), "44", "WASM");
    ok(!cold.mapHit, "cold field");
    const warm = expect(
      run(graph([change(l, { Amount: 0 })]), assets),
      "44",
      "WASM",
    );
    ok(warm.mapHit, "Amount reuses map");
    const curve = change(l, {
      MapCurve: [
        [0, 0],
        [50, 76],
        [100, 100],
      ],
    });
    ok(
      !expect(run(graph([curve]), assets), "44", "WASM").mapHit,
      "changed curve",
    );
    if (l === crease)
      ok(
        !expect(
          run(graph([change(curve, { MapBlur: 0 })]), assets),
          "44",
          "WASM",
        ).mapHit,
        "changed blur",
      );
  }
  const codes = (...v) => ({
    width: v.length,
    height: 1,
    data: new Uint8ClampedArray(v.flatMap((n) => [n, n, n, 255])),
  });
  const ties = run(
    graph([tile]),
    asset(tile, codes(127, 127, 127)),
    codes(127, 128, 129),
  );
  ok(same(ties.data, codes(0, 255, 255).data), "threshold ties");
  // Fill x5 at 1x1 from 10x10 selects exactly the 5x5 mip. The
  // centre texel uses a half tie, rounded *toward* mid-gray in v4.
  for (const [v, code, target] of [
    [[0, 1, 1, 0], 254, 255],
    [[254, 253, 255, 252], 1, 0],
  ]) {
    const tex = image(10, 10);
    for (const [k, idx] of [44, 45, 54, 55].entries())
      tex.data.fill(v[k], 4 * idx, 4 * idx + 3);
    const t = run(graph([fill]), asset(fill, tex), codes(code));
    expect(t, "75", gl ? "WebGL2" : "WASM");
    ok(t.data[0] === target, "mip half tie");
  }
  const white = image(5, 3);
  white.data.fill(255);
  white.data[0] = 253;
  white.data[1] = 254;
  const near = image(41, 27);
  for (let i = 0; i < near.data.length; i += 4)
    near.data.set(
      [255 - ((i / 4) % 4), 255 - ((i >> 4) % 2), 255 - ((i >> 5) % 9)],
      i,
    );
  expect(
    run(graph([tile]), asset(tile, white), near),
    "75",
    gl ? "WebGL2" : "WASM",
  );
  // More than 255 distinct partial white gates exercise the high row bits.
  const ramp = image(17, 13);
  for (let k = 0; k < ramp.data.length; k += 4)
    ramp.data.set([255 - ((k / 4) % 3), 255, 255 - ((k >> 3) % 9)], k);
  const gateCase = expect(
    run(graph([fill]), asset(fill, ramp), near),
    "75",
    gl ? "WebGL2" : "WASM",
  );
  ok(gateCase.mapBytes > 256 * 1024 + near.data.length, "16-bit rows");
  const paper = catalog.find((r) => r.node.layers.includes(ptp)).node;
  const seq = paper.layers.filter((l) => l.params.Scan === ptp.params.Scan);
  ok(
    seq.map((x) => x.params.InternalBlend || x.id).join("/") ===
      "44/Overlay/Multiply" && [...scanKeys(graph(seq))].length === 1,
    "paper stack",
  );
  const stack = run(graph(seq), asset(ptp, a));
  expect(stack, "44", "WASM");
  ok(
    stack.profile.filter((x) => x.id === 75 && x.backend === "CPU").length ===
      2,
    "both blend siblings stay on JS",
  );
  const assets = { ...asset(ptp, a), ...asset(tile, b) };
  const mixed = graph([
    layer(5),
    tile,
    layer(6),
    ptp,
    layer(4, { Hue: 27, Saturation: 1.09 }),
    layer(72),
    layer(71, { Strength: 1 }),
    layer(6),
  ]);
  const test = run(mixed, assets);
  const grouped = graph([
    layer(5),
    {
      ...group("inner", [tile, ptp]),
      opacity: 0.54,
      blend: "Screen",
      masks: [mask()],
    },
    layer(6),
  ]);
  run(grouped, assets);
  if (gl) {
    expect(test, "5/75/6", "WebGL2");
    expect(test, "44/4/72", "WASM");
    expect(test, "6", "WebGL2");
    const g = graph([layer(5), tile, layer(6)]),
      id = "5/75/6";
    const pass = () => expect(run(g, assets), id, "WebGL2");
    pass();
    const warm = pass();
    ok(warm.mapHit && warm.mapUploads === 0, "resident");
    const { Device } = await import(root + "generated/raster_web.js");
    const draw = Device.prototype.draw;
    let calls = 0;
    try {
      Device.prototype.draw = function (...args) {
        if (++calls === 2) throw Error("injected draw");
        return draw.apply(this, args);
      };
      expect(run(g, assets), id, "fallback");
    } finally {
      Device.prototype.draw = draw;
    }
    ok(pass().mapUploads === 2, "atomic recovery");
    const ext = executor.gl.getExtension("WEBGL_lose_context");
    if (ext) {
      const event = (name) =>
        new Promise((resolve, reject) => {
          const timeout = setTimeout(() => reject(Error(name)), 5000);
          executor.gl.canvas.addEventListener(
            name,
            () => {
              clearTimeout(timeout);
              resolve();
            },
            { once: true },
          );
        });
      const lost = event("webglcontextlost");
      ext.loseContext();
      await lost;
      ok(
        !run(g, assets).profile.some((x) => x.backend === "WebGL2"),
        "lost context",
      );
      await new Promise((resolve) => setTimeout(resolve, 100));
      const restored = event("webglcontextrestored");
      ext.restoreContext();
      await restored;
      ok(pass().mapUploads === 2, "restore");
    }
  }
  return { mode, checks, trace: test.profile };
}
