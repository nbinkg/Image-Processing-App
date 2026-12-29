// Strict opt-in gate. A CPU fallback never satisfies a required GPU case.
import { mixed, nested, workerUnion, chains, transfers } from "./tone157.js";
import { createServer } from "vite";
import { chromium } from "playwright";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import assert from "node:assert/strict";
import { sha } from "../scripts/capture/paper.js";
import { layer, graph, mask } from "../app/src/graph.js";
import { checks160 } from "./noise160.js";
import { scanChecks } from "./scans159.js";
import { catalog } from "../app/src/recipes.js";
import { supports, pilot, wasmChain } from "../app/src/pilot.js";
import { blur } from "../app/src/blur.js";
import { render, blend } from "../app/src/render.js";
import { core } from "../app/src/core.js";
import { tone } from "../app/src/tone.js";
import { operatorFlags } from "../app/src/graph.js";
import { reopen } from "./operators/contract.js";
import { reuse156 } from "../scripts/capture/reuse156.js";
const ids = [5, 6, 3, 7, 4, 14, 2, 11, 72, 71, 24],
  start = performance.now();
const report = { states: [], native: [], fallback: [], consumers: [], raw: 0 };
const file = process.env.RASTER_PROOF;
function source(w, h, alpha = false) {
  let seed = 1234;
  const data = new Uint8ClampedArray(w * h * 4);
  for (let j = 0; j < w * h; j++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    let v = j % 256,
      row = Math.floor(j / 256);
    const rgb = [
      [v, v, v],
      [v, 0, 0],
      [0, v, 0],
      [0, 0, v],
      [255, v, 255 - v],
      [255 - v, 255, v],
      [v, 255 - v, 255],
      [v, (v + 1) & 255, (v + 252) & 255],
    ][row] ?? [seed & 255, (seed >>> 8) & 255, (seed >>> 16) & 255];
    data.set([...rgb, alpha ? [0, 1, 128, 255][j % 4] : 255], 4 * j);
  }
  return { data, width: w, height: h };
}
const native = (data, ops) =>
  execFileSync(
    (process.env.CARGO_TARGET_DIR || "target") + "/release/examples/compare",
    ops.map((o) => [o.id, ...o.values].join(",")),
    {
      input: data,
      maxBuffer: 1 << 24,
      timeout: 10000,
      env: { ...process.env, RASTER_INPUT_BYTES: String(data.byteLength) },
    },
  );
const expected = (s, g) => render(s, g).data;
const browser = await chromium.launch({ channel: "chrome" });
const server = await createServer({
  root: "app",
  server: { host: "127.0.0.1" },
  optimizeDeps: { noDiscovery: true },
});
try {
  await server.listen();
  const page = await browser.newPage();
  page.on("console", (v) => {
    if (v.type() === "warning") console.log(v.text().slice(0, 180));
  });
  await page.goto(server.resolvedUrls.local[0] + "Fluxform.png");
  await page.evaluate(async () => {
    const { pilot } = await import("/src/pilot.js"),
      { render } = await import("/src/render.js");
    const { Device } = await import("/src/generated/raster_web.js");
    const { PrefixCache } = await import("/src/accelerate.js");
    const js = undefined,
      wasm = pilot("wasm"),
      gpu = pilot("webgl2");
    const input = ({ width, height, b64 }) => ({
      width,
      height,
      data: Uint8ClampedArray.from(atob(b64), (c) => c.charCodeAt(0)),
    });
    const run = async (s, g, mode = gpu, cache) => {
      const profile = [];
      const out = render(s, g, null, {}, null, {
        executor: mode,
        profile,
        cache,
      });
      const h = await crypto.subtle.digest("SHA-256", out.data);
      window.last = out.data;
      return {
        hash: Array.from(new Uint8Array(h), (b) =>
          b.toString(16).padStart(2, "0"),
        ).join(""),
        profile,
      };
    };
    window.test = { input, run, wasm, gpu, js, Device, PrefixCache };
  });
  const pack = (s) => ({
    width: s.width,
    height: s.height,
    b64: Buffer.from(s.data).toString("base64"),
  });
  const cap = (s) => ({ ...s, max: 16384 });
  const raw = pilot("wasm");
  assert.ok(!raw.error);
  async function check(tag, s, g, admit = true, expectedPaths) {
    const ref = expected(s, g),
      hash = sha(ref);
    const ops = g.layers.map((l) => supports(l, cap(s)));
    if (admit && ops.every(Boolean)) {
      assert.equal(sha(native(s.data, ops)), hash, "native " + tag);
      assert.equal(sha(wasmChain(s.data, ops)), hash, "wasm " + tag);
    }
    const v = await page.evaluate(
      async ({ s, g, hash }) => {
        const { run, input, gpu, wasm } = window.test;
        s = input(s);
        const traces = [];
        for (const mode of [null, wasm, gpu]) {
          const r = await run(s, g, mode);
          traces.push(r.profile);
          if (r.hash !== hash)
            return { traces, actual: Array.from(window.last) };
        }
        return { traces };
      },
      { s: pack(s), g, hash },
    );
    if (v.actual) {
      const j = v.actual.findIndex((a, i) => a !== ref[i]),
        i = j & ~3;
      throw Error(
        JSON.stringify({
          tag,
          profile: v.traces.at(-1),
          j,
          rgba: [...s.data.slice(i, i + 4)],
          ref: [...ref.slice(i, i + 4)],
          got: v.actual.slice(i, i + 4),
          g,
        }),
      );
    }
    for (const k of [1, 2]) {
      const passes = v.traces[k];
      const accelerated = passes.filter((p) =>
        ["WebGL2", "WASM"].includes(p.backend),
      );
      const target =
        k === 2 && !ops.some((o) => o?.wasmOnly) ? "WebGL2" : "WASM";
      const expected =
        expectedPaths?.[k - 1] ??
        (admit
          ? [
              target +
                ":" +
                ops
                  .filter(Boolean)
                  .map((o) => o.id)
                  .join("/"),
            ]
          : []);
      assert.deepEqual(
        accelerated.map((p) => p.backend + ":" + p.id),
        expected,
        tag + JSON.stringify(passes),
      );
      assert.ok(!passes.some((p) => p.hit || p.backend === "fallback"));
      for (const p of accelerated) {
        const gl = p.backend === "WebGL2";
        assert.equal(p.reads, +gl);
        assert.equal(p.uploads, +gl);
        if (gl) assert.ok(!/unknown|software|swiftshader/i.test(p.renderer));
      }
    }
    report[admit ? "states" : "fallback"].push({
      tag,
      hash,
      paths: v.traces.slice(1),
    });
  }
  const s = source(259, 87),
    five = layer(5),
    six = layer(6);
  const soft = layer(71, { Strength: -1 });
  const cases = [
    soft,
    layer(71, { Strength: -0.55, Radius: 1 }),
    layer(72, { Radius: 2.97 }),
    layer(24),
    layer(11),
    layer(11, { Shift: -0.19, Repeat: 2 }),
    layer(2),
    layer(4, { Hue: 20, PreserveLightness: false }),
    layer(4, { Hue: 0, Saturation: 1.4 }),
    layer(4, { Hue: -120, Saturation: 0 }),
    layer(4, { Hue: 27, Saturation: 5, InvertColors: true }),
    layer(14),
    layer(14, { Red: -1, Green: 0, Blue: 0.5, Tint: "#fa0082" }),
    layer(14, { Red: 1, Green: -0.5, Blue: 0.25 }),
    layer(14, { Red: 0.001 }),

    layer(7),
    layer(7, { Gamma: 4, LumaOnly: true }),
    layer(3),
    layer(3, { Exposure: 1.47, Gamma: 1 }),
    five,
    layer(5, { Red: -0.5, Gamma: 1 }),
    layer(5, { Red: -1, Blue: 1, Gamma: 0.2 }),
    layer(5, { Red: 1, Green: 0, Blue: 0.33, Gamma: 5 }),
    six,
    layer(6, { RR: 0.5, RG: 0, RB: 0, OffsetR: 0 }),
    layer(6, { RR: 0.06 }),
    six,
    ...catalog
      .flatMap((x) => x.node.layers)
      .filter((l) => ids.includes(l.id) && l.enabled && supports(l, cap(s))),
  ];
  for (const [i, l] of cases.entries()) {
    const alpha = source(259, 13, true),
      op = supports(l, cap(alpha));
    const buf = ([72, 71, 24].includes(l.id) ? blur : l.id === 2 ? core : tone)(
      l.id,
      alpha.data,
      alpha.width,
      alpha.height,
      {
        ...l.params,
        ...operatorFlags(l),
      },
      null,
      null,
      blend,
    );
    assert.equal(sha(native(alpha.data, [op])), sha(buf), "native raw " + i);
    assert.equal(sha(wasmChain(alpha.data, [op])), sha(buf));
    report.raw++;
    await check("ramp-" + i, s, graph([l]));
    await check("alpha-" + i, alpha, graph([l]), false);
  }
  for (const [i, p] of [
    [five, six],
    [six, five],
    [five, six, five],
  ].entries())
    await check("order-" + i, s, graph(p));
  for (const l of [
    layer(4, { PreserveLightness: false, InvertColors: true }),
    layer(14, { Normalize: false }),
    layer(14, { Red: 1, Green: -1, Blue: 0 }),
    ...[4, 14].map((id) => layer(id, {}, { archived: true })),
    layer(7, { Invert: true }),
    layer(3, { Reinhard: true }),
    layer(3, { GamutMapping: 0.2 }),
    layer(5, { Gamma: 0.1 }),
    layer(5, { Zone: "Shadows" }),
    layer(5, { KeepLuma: true }),
    layer(6, { RR: 0.001 }),
    layer(5, {}, { archived: true }),
    layer(6, {}, { legacy9: true }),
    layer(5, {}, { opacity: 0.5 }),
    layer(6, {}, { blend: "Screen" }),
    layer(5, {}, { masks: [mask()] }),
  ])
    await check("unsupported-" + report.fallback.length, s, graph([l]), false);
  for (const id of ids) {
    const unknown = { ...layer(id), operatorVersion: 99 };
    assert.equal(supports(unknown, cap(s)), null);
    assert.throws(() => expected(s, graph([unknown])), /unsupported layer/);
  }
  const old = structuredClone(five);
  delete old.operatorVersion;
  await check("old", s, reopen(graph([old])), false);
  for (const [i, ls] of [
    [five, six],
    [six, five],
  ].entries())
    await check("replace-" + i, source(59, 73), graph(ls));
  if (process.argv.includes("--native")) {
    for (const { source: s, g, stats } of await reuse156([...ids, 4, 14])) {
      await check(
        stats.name,
        s,
        g,
        ids.includes(stats.id) &&
          stats.name !== "gate141-A" &&
          !s.data.some((v, i) => i % 4 === 3 && v !== 255),
      );
      report.native.push(stats);
    }
  }
  for (const { ref, node } of catalog) {
    const layers = node.layers.filter(
      (l) => [...ids, 4, 14].includes(l.id) && l.enabled,
    );
    for (const l of layers) {
      const g = reopen(graph([l]));
      assert.deepEqual(g.layers, [l]);
      if (!supports(l, cap(s))) await check("excluded-" + l.slot, s, g, false);
      const historical = structuredClone(l);
      delete historical.operatorVersion;
      // ToneIndex is part of v4 only. Exercise the unmarked graph and
      // separately check the unresolved v4 state (CAP132).
      if (historical.id === 24 && historical.params.ToneIndex === 7) {
        assert.throws(() => reopen(graph([historical])), /control ToneIndex/);
        delete historical.params.ToneIndex;
        const unresolved = layer(24, {
          ...historical.params,
          UnresolvedTone: 7,
        });
        await check("unresolved-tone", s, reopen(graph([unresolved])), false);
      }
      const saved = graph([historical]);
      assert.deepEqual(reopen(saved), saved);
      assert.equal(sha(expected(s, saved)), sha(expected(s, reopen(saved))));
      report.consumers.push({
        ref,
        slot: l.slot,
        id: l.id,
        eligible: !!supports(l, cap(s)),
        gpu: !!supports(l, cap(s)) && !supports(l, cap(s)).wasmOnly,
        saved: sha(expected(s, saved)),
      });
    }
  }
  for (const [i, [l, rgb]] of [
    [layer(4, { Hue: 0, Saturation: 1.4 }), [211, 61, 161]],
    [
      layer(14, {
        Red: 0.3,
        Green: 0.59,
        Blue: 0.11,
        Tint: "#ffffff",
        Normalize: true,
      }),
      [200, 55, 255],
    ],
  ].entries())
    await check(
      "half-tie-" + i,
      { width: 1, height: 1, data: new Uint8ClampedArray([...rgb, 255]) },
      graph([l]),
      true,
    );
  const mid = layer(4, { Saturation: 1.4 });
  const branch = [
    five,
    soft,
    six,
    layer(72, { Radius: 2.97 }),
    layer(4, { Hue: 27, Saturation: 1.09 }),
    layer(24),
    layer(71),
    six,
  ];
  for (const [w, h] of [
    [1, 73],
    [107, 1],
    [259, 87],
    [113, 161],
  ]) {
    await check("neighborhood-" + w, source(w, h), graph(branch), true, [
      ["WASM:5/71/6/72/4/24", "WASM:6"],
      ["WebGL2:5/71/6", "WASM:72/4/24", "WebGL2:6"],
    ]);
  }
  const nestedBlur = nested();
  nestedBlur.layers[1].layers = [soft, layer(72), layer(24)];
  await check("group-blur", s, nestedBlur, true, [
    ["WASM:3", "WASM:71/72/24", "WASM:7"],
    ["WebGL2:3", "WebGL2:71", "WASM:72/24", "WebGL2:7"],
  ]);
  await check("gpu-wasm-gpu", s, mixed(), true, [
    ["WASM:2/4/14/11"],
    ["WebGL2:2", "WASM:4", "WebGL2:14/11"],
  ]);
  for (const l of [
    layer(71, { Strength: -1 }, { archived: true }),
    layer(72, {}, { masks: [mask()] }),
    layer(24, {}, { opacity: 0.7 }),
    layer(72, {}, { blend: "Screen" }),
    layer(14, { Normalize: false }),
    layer(4, {}, { opacity: 0.55 }),
    layer(4, {}, { archived: true }),
    layer(2, { ApplyMode: "Color" }),
    layer(11, { Interpolation: "sRGB" }),
  ]) {
    await check("cpu-split-" + l.id, s, graph([five, l, six]), true, [
      ["WASM:5", "WASM:6"],
      ["WebGL2:5", "WebGL2:6"],
    ]);
  }
  for (const id of [2, 4, 11, 14]) {
    const old = layer(id);
    delete old.operatorVersion;
    await check("unmarked-" + id, s, reopen(graph([old])), false);
  }
  const a = nested(),
    b = nested(0.24);
  await check("nested", s, a, true, [
    ["WASM:3", "WASM:5/6", "WASM:7"],
    ["WebGL2:3", "WebGL2:5/6", "WebGL2:7"],
  ]);
  const checks = await page.evaluate(
    async ({ s, a, b, g }) => {
      const { run, input, gpu, PrefixCache } = window.test;
      const x = input(s),
        cache = new PrefixCache();
      const series = [];
      for (const q of [a, b, a, a]) series.push(await run(x, q, gpu, cache));
      const epoch = gpu.namespace;
      const before = await run(x, g, gpu);
      const split = structuredClone(g);
      split.layers[1].params.Saturation = 0.86;
      const edit = await run(x, split, gpu);
      const after = await run(x, g, gpu);
      return { series, before, edit, after, same: epoch === gpu.namespace };
    },
    { s: pack(s), a, b, g: graph([five, mid, six]) },
  );
  assert.notEqual(checks.series[0].hash, checks.series[1].hash);
  for (const [i, g] of [a, b, a, a].entries()) {
    const result = checks.series[i];
    assert.equal(result.hash, sha(expected(s, g)));
    if (i) assert.ok(result.profile.some((p) => p.hit));
  }
  assert.ok(checks.series[1].profile.filter((p) => p.hit).length >= 2);
  assert.deepEqual(chains(checks.series[1].profile), ["WebGL2:7"]);
  assert.deepEqual(chains(checks.series[3].profile), []);
  assert.ok(checks.same);
  assert.equal(checks.before.hash, checks.after.hash);
  assert.notEqual(checks.before.hash, checks.edit.hash);
  for (const r of [checks.before, checks.edit, checks.after]) {
    transfers(r.profile);
    assert.deepEqual(chains(r.profile), ["WebGL2:5", "WASM:4", "WebGL2:6"]);
    assert.ok(r.profile.every((p) => !p.compiles));
  }
  report.nested = checks;
  for (const [key, layers] of [
    ["recovery", [five, six]],
    ["blurRecovery", [five, soft, six, layer(72), layer(24)]],
  ]) {
    const paths = await page.evaluate(
      async ({ s, g }) => {
        const { run, input, gpu, wasm, Device, PrefixCache } = window.test;
        s = input(s);
        const a = await run(s, g);
        const edit = structuredClone(g);
        edit.layers[0].params.Red = -0.3;
        const b = await run(s, edit),
          restore = await run(s, g);
        const c = new PrefixCache(),
          cached = await run(s, g, gpu, c),
          hit = await run(s, g, gpu, c),
          other = await run(s, g, wasm, c);
        const draw = Device.prototype.draw;
        let n = 0;
        Device.prototype.draw = function (...args) {
          if (++n === 2) gpu.gl.enable(0xffffffff);
          return draw.apply(this, args);
        };
        let fail;
        try {
          fail = await run(s, g);
        } finally {
          Device.prototype.draw = draw;
        }
        const restart = await run(s, g, gpu, c);
        const gl = gpu.gl,
          ext = gl.getExtension("WEBGL_lose_context");
        const event = (name) =>
          new Promise((res, rej) => {
            const timer = setTimeout(() => rej(Error(name)), 4000);
            gl.canvas.addEventListener(
              name,
              () => {
                clearTimeout(timer);
                res();
              },
              { once: true },
            );
          });
        const lost = event("webglcontextlost");
        ext.loseContext();
        await lost;
        const cpu = await run(s, g, gpu, c);
        await new Promise((resolve) => setTimeout(resolve, 150));
        const ok = event("webglcontextrestored");
        ext.restoreContext();
        await ok;
        const recovered = await run(s, g, gpu, c);
        return {
          a,
          b,
          restore,
          cached,
          hit,
          other,
          fail,
          restart,
          cpu,
          recovered,
        };
      },
      { s: pack(s), g: graph(layers) },
    );
    for (const [k, v] of Object.entries(paths))
      if (k !== "b") assert.equal(v.hash, paths.a.hash, k);
    assert.notEqual(paths.b.hash, paths.a.hash);
    for (const k of ["b", "restore"])
      assert.equal(paths[k].profile[0].compiles, 0);
    for (const k of ["cpu", "fail"])
      assert.ok(paths[k].profile.some((x) => x.backend === "fallback"));
    for (const k of ["restart", "recovered"])
      assert.equal(paths[k].profile[0].backend, "WebGL2");
    assert.equal(paths.hit.profile[0].hit, true);
    assert.equal(paths.other.profile[0].backend, "WASM");
    assert.equal(paths.a.hash, sha(expected(s, graph(layers))));
    report[key] = paths;
  }
  if (process.argv.includes("--fields")) {
    report.fields = await page.evaluate(checks160, "webgl2");
    const at = performance.now();
    const refs = catalog
      .filter(({ node }) =>
        node.layers.some((l) => l.enabled && [30, 76].includes(l.id)),
      )
      .map((c) => c.ref);
    report.fields.union = await workerUnion(page, refs);
    report.fields.union.ms = performance.now() - at;
  }
  if (process.argv.includes("--union")) {
    const at = performance.now();
    report.scans = await page.evaluate(scanChecks, "webgl2");
    const refs = new Set(report.consumers.map((c) => c.ref));
    for (const { ref, node } of catalog)
      if (node.layers.some((l) => l.enabled && (l.id === 44 || l.id === 75)))
        refs.add(ref);
    report.union = await workerUnion(page, [...refs]);
    report.union.ms = performance.now() - at;
  }
  report.ms = performance.now() - start;
  if (file) fs.writeFileSync(file, JSON.stringify(report, null, 2));
  console.log({
    raw: report.raw,
    admitted: report.states.length,
    fallback: report.fallback.length,
    native: report.native.length,
    ms: report.ms,
    renderer: report.recovery.a.profile[0].renderer,
  });
} finally {
  await browser.close();
  await server.close();
}
