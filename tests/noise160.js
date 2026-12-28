export async function checks160(mode) {
  // Fixtures also run against the frozen JS snapshot from CAP159.
  function numerical160(layer, game) {
    const out = [];
    const add = (node, w, h) => out.push({ node, w, h });
    for (const [i, p] of [
      {},
      { Amount: 0 },
      { Chroma: 1 },
      { Chroma: 0 },
      { Floor: 0.24, Amount: 3 },
      { Floor: 0.26, Amount: 3 },
      {
        Seed: 0,
        Amount: 3,
        Floor: 0.3,
        Shadows: 0,
        Mids: 3,
        Highlights: 1.5,
        Chroma: 1,
      },
      { Seed: 9999, Amount: 0.01, Shadows: 3, Mids: 0, Highlights: 0 },
    ].entries())
      add(layer(76, p), [33, 1, 257, 63, 17, 93, 127, 29][i], i === 4 ? 1 : 49);
    for (const Size of [0.5, 0.56, 0.57, 0.68, 1, 1.49, 2.7, 3])
      for (const Seed of [0, 27, 9999])
        for (const Chroma of [0, 0.46, 1]) {
          add(
            layer(76, { Size, Seed, Chroma, Amount: 1.91, Floor: 0.02 }),
            41,
            33,
          );
        }
    for (const [w, h] of [
      [1, 1],
      [1, 9],
      [7, 1],
      [2, 3],
      [5, 8],
      [37, 23],
      [64, 66],
      [307, 251],
      [521, 259],
    ])
      add(game, w, h);
    // Exact weighted tie between the first two inks at input code 1.
    for (const params of [
      {
        Strength: 0,
        Gamma: 1,
        Swatches: ["#000000", "#020202", "#ffffff", "#ffffff"],
      },
      { Strength: 1.1, Gamma: 0.95 },
      { Swatches: ["#fffffe", "#abcd01", "#ff00ee", "#000000"] },
    ])
      add({ ...game, params: { ...game.params, ...params } }, 65, 35);
    return out;
  }
  function pixels160(width, height) {
    let seed = 0xdeadbeef;
    const data = new Uint8ClampedArray(width * height * 4);
    for (let i = 0; i < data.length; i += 4) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      data[i] = seed & 255;
      data[i + 1] = (seed >>> 8) & 255;
      data[i + 2] = seed >>> 24;
      data[i + 3] = 255;
    }
    for (let y = 0; y < Math.min(4, height); y++)
      for (let x = 0; x < Math.min(4, width); x++)
        data.fill(1, 4 * (y * width + x), 4 * (y * width + x) + 3);
    return { width, height, data };
  }
  // Reuse the same byte generator in the standalone, non-admitted FP32 probe.
  if (mode === "fp32-probe") return pixels160(503, 257);
  const root = typeof document === "undefined" ? "../app/src/" : "/src/";
  const { layer, graph, group, mask, operatorFlags, pack, unpack } =
    await import(root + "graph.js");
  const { catalog } = await import(root + "recipes.js");
  const { render } = await import(root + "render.js");
  const { pilot, supports } = await import(root + "pilot.js");
  const { PrefixCache } = await import(root + "accelerate.js");
  const { staticPalette } = await import(root + "draw.js");
  const { noiseParameters } = await import(root + "tone.js");
  const executor = pilot(mode),
    gl = mode === "webgl2",
    hw = gl ? "WebGL2" : "WASM";
  function ok(v, why) {
    if (!v) throw Error(mode + " " + why);
  }
  ok(!executor.error, executor.error);
  const digest = async (b) =>
    Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", b)), (v) =>
      v.toString(16).padStart(2, "0"),
    ).join("");
  const game = {
    ...catalog
      .flatMap((c) => c.node.layers)
      .find((l) => l.slot === "s6cf12846455e"),
    uid: "game",
  };
  const noise = layer(76),
    source = pixels160(101, 77);
  const ink = (l) => staticPalette({ ...l.params, ...operatorFlags(l) });
  const mod = (l, p) => ({ ...l, params: { ...l.params, ...p } });
  const alternate = {
    ...mod(game, { Swatches: ["#070501", "#8630f4", "#f85ac2", "#efebe3"] }),
    uid: "other",
  };
  const key = (p) =>
    p.map((x) => (x.hit ? "hit" : x.backend) + ":" + x.id).join(" ");
  let total = 0;
  const run = (s, g, opts = {}) => {
    const expected = {},
      profile = [],
      palettes = {},
      js = render(s, g, null, {}, null, {
        palettes: expected,
        ratio: opts.ratio,
      });
    const trial = render(s, g, null, {}, null, {
      executor,
      profile,
      palettes,
      ...opts,
    });
    const i = trial.data.findIndex((x, i) => x !== js.data[i]);
    ok(
      i === -1 && trial.data.length === js.data.length,
      "byte " +
        i +
        " " +
        js.data[i] +
        " vs " +
        trial.data[i] +
        " " +
        key(profile),
    );
    const meta = opts.palettes ?? palettes;
    for (const [uid, swatches] of Object.entries(expected))
      ok(
        JSON.stringify(swatches) === JSON.stringify(meta[uid]),
        "palette " + uid + " " + key(profile),
      );
    for (const p of profile)
      if (p.backend === "WebGL2")
        ok(p.uploads === 1 && p.reads === 1, "extra frame transfers");
    total++;
    return { data: trial.data, profile, meta, path: key(profile) };
  };
  const hashes = [];
  for (const { w, h, node } of numerical160(layer, game)) {
    const s = pixels160(w, h),
      a = run(s, graph([node]));
    ok(
      a.path === (node.id === 76 ? "WASM:76" : hw + ":30"),
      JSON.stringify(a.profile),
    );
    hashes.push([node.id, await digest(a.data)]);
  }
  const frozen = await digest(new TextEncoder().encode(JSON.stringify(hashes)));
  ok(
    frozen ===
      "e496205ffe699060d2f431ecdc35097c358d96470372f3968b5846ea6dfb5c6a",
    "CAP159 reference " + frozen,
  );
  for (const [Size, r] of [
    [0.56, 1],
    [0.57, 2],
  ])
    ok(
      noiseParameters({ ...noise.params, Size }, 1, 1).length === 1803 + 2 * r,
      "radius",
    );
  const opt = { width: 101, height: 77, max: 16384 };
  for (const l of [noise, game]) {
    for (const patch of [
      { legacy9: true },
      { archived: true },
      { operatorVersion: 99 },
      { operatorVersion: undefined },
      { operatorVersion: 2 },
      { enabled: false },
      { masks: [mask()] },
      { opacity: 0.42 },
      { blend: "Screen" },
    ])
      ok(!supports({ ...l, ...patch }, opt), "preflight");
    for (const patch of [
      { archived: true },
      { operatorVersion: 2 },
      { operatorVersion: undefined },
      { masks: [mask()] },
      { opacity: 0.42 },
      { blend: "Screen" },
    ])
      ok(
        run(source, graph([{ ...l, ...patch }])).path === "CPU:" + l.id,
        "fallback " + l.id,
      );
    const alpha = pixels160(101, 77);
    alpha.data[3] = 0;
    alpha.data[7] = 99;
    ok(run(alpha, graph([l])).path === "CPU:" + l.id, "alpha");
    ok(run(source, graph([l]), { ratio: 0.5 }).path === "CPU:" + l.id, "draft");
  }
  for (const p of [
    { Scale: 3 },
    { Invert: true },
    { Pattern: "Random" },
    { Distance: "Luma" },
    { Distance: "Indexed" },
    { Palette: "Adaptive" },
    { Pattern: "Staggered dots" },
    { Colors: 3 },
    { Swatches: [] },
  ])
    ok(!supports(mod(game, p), opt), "scope");
  ok(!supports(mod(noise, { Size: 4 }), opt), "legacy size");
  ok(
    supports(game, { ...opt, width: 3840, height: 2160 }).wasmOnly,
    "4K budget",
  );
  const chain = (l) => graph([layer(5), l, layer(6)]),
    a = chain(game),
    b = chain(mod(alternate, { Gamma: 1.2 }));
  const cache = new PrefixCache();
  const cold = run(source, a, { cache }),
    edit = run(source, b, { cache }),
    restore = run(source, a, { cache });
  ok(
    cold.path === hw + ":5/30/6" &&
      edit.path === cold.path &&
      restore.path === "hit:6",
    "warm A/B/A",
  );
  ok(
    cold.data.some((x, i) => x !== edit.data[i]) &&
      restore.data.every((x, i) => x === cold.data[i]),
    "palette swap",
  );
  ok(
    JSON.stringify(restore.meta.game) === JSON.stringify(ink(game)) &&
      cache.palettes.size === 2,
    "cached palette keys",
  );
  const twice = graph([layer(5), game, alternate, layer(6)]);
  const both = run(source, twice, { cache });
  ok(
    both.path === hw + ":5/30/30/6" && Object.keys(both.meta).length === 2,
    "two instances",
  );
  const alias = structuredClone(twice);
  alias.layers[1].uid = "alias";
  const hits = run(source, alias, { cache });
  ok(
    hits.path === "hit:6" &&
      hits.meta.alias &&
      !hits.meta.game &&
      hits.meta.other,
    "uid alias cache",
  );
  cache.palettes.clear();
  ok(
    run(source, twice, { cache }).path === both.path,
    "evicted palette must be re-published",
  );
  const nc = new PrefixCache();
  for (const [i, p] of [
    { Size: 0.56 },
    { Size: 0.57 },
    { Chroma: 1, Seed: 9999 },
    { Floor: 0.26 },
    { Size: 0.56 },
  ].entries()) {
    const t = run(source, chain(mod(noise, p)), { cache: nc });
    ok(
      i === 4 ? t.path === "hit:6" : t.path.includes("WASM:"),
      "noise edits " + t.path,
    );
  }
  const mixed = graph([
    layer(5),
    game,
    noise,
    layer(4, { Hue: 27, Saturation: 1.09 }),
    layer(72),
    layer(71, { Strength: 1 }),
    alternate,
    layer(6),
  ]);
  const trace = run(source, mixed);
  ok(
    trace.path ===
      (gl
        ? "WebGL2:5/30 WASM:76/4/72 CPU:71 WebGL2:30/6"
        : "WASM:5/30/76/4/72 CPU:71 WASM:30/6"),
    trace.path,
  );
  run(
    source,
    graph([
      {
        ...group("ordered", [game, noise]),
        opacity: 0.45,
        blend: "Screen",
        masks: [mask()],
      },
    ]),
    { cache },
  );
  const saved = unpack(
    JSON.parse(JSON.stringify(pack(twice, { name: "restore.png" }))),
  ).g;
  run(source, saved);
  let failure,
    context = false;
  if (gl) {
    const { Device } = await import(root + "generated/raster_web.js");
    const draw = Device.prototype.draw,
      local = new PrefixCache(),
      pending = {},
      order = [];
    const trap = new Proxy(pending, {
      set: (o, k, v) => {
        order.push(k);
        o[k] = v;
        return true;
      },
    });
    try {
      Device.prototype.draw = function (id, ...args) {
        if (id === 6) {
          ok(
            order.length === 0 && local.palettes.size === 0,
            "premature publication",
          );
          throw Error("injected after Dither");
        }
        return draw.call(this, id, ...args);
      };
      const f = run(source, twice, { cache: local, palettes: trap });
      failure = f.profile[0];
      ok(
        failure.backend === "fallback" &&
          failure.reason.includes("injected after Dither") &&
          order.join() === "game,other" &&
          local.palettes.size === 2,
        "rollback",
      );
    } finally {
      Device.prototype.draw = draw;
    }
    ok(run(source, twice, { cache: local }).path === both.path, "recovery");
    const ext = executor.gl.getExtension("WEBGL_lose_context");
    if (ext) {
      const event = (name) =>
        new Promise((resolve, reject) => {
          const t = setTimeout(() => reject(Error(name)), 5000);
          executor.gl.canvas.addEventListener(
            name,
            () => {
              clearTimeout(t);
              resolve();
            },
            { once: true },
          );
        });
      const lost = event("webglcontextlost");
      ext.loseContext();
      await lost;
      ok(!run(source, a, { cache: local }).path.includes("WebGL2"), "loss");
      await new Promise((resolve) => setTimeout(resolve, 100));
      const resumed = event("webglcontextrestored");
      ext.restoreContext();
      await resumed;
      ok(run(source, a, { cache: local }).path === cold.path, "restore");
      context = true;
    }
  }
  return {
    mode,
    total,
    frozen,
    synthetic: hashes.length,
    first: cold.profile,
    warm: restore.path,
    double: both.profile,
    mixed: trace.profile,
    failure,
    context,
  };
}
