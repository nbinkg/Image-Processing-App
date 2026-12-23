// Same baseline extraction as compare101.js. Alternate render order and discard the warm-up.
import { createHash } from "node:crypto";
const engines = [];
for (const base of ["../.private/fix101/", "../"]) {
  const { render } = await import(base + "app/src/render.js");
  const { graph, layer } = await import(base + "app/src/graph.js");
  engines.push((id, params, src) => {
    const g = graph([layer(id, params)]);
    return () => render(src, g).data;
  });
}
for (const [id, params, kind] of [
  [23, {}, "chart"],
  [
    23,
    { SampleDensity: 2, HighlightBoost: 1, Colorize: false, Intensity: 4 },
    "254",
  ],
  [23, { SampleDensity: 60, Rays: 12 }, "white"],
  [
    42,
    { Stone: "Ball", Quality: 32, Scale: 3, Clarity: 0.2, TiltX: 0, TiltY: 0 },
    "chart",
  ],
  [30, {}, "chart"],
]) {
  const n = 384,
    data = Uint8ClampedArray.from({ length: n * n * 4 }, (_, i) =>
      i % 4 === 3
        ? 255
        : kind === "254"
          ? 254
          : kind === "white"
            ? 255
            : (((i * 3) % 293) + Math.floor(i / (4 * n)) * 3) % 256,
    );
  const jobs = engines.map((fn) =>
      fn(id, params, { width: n, height: n, data }),
    ),
    timings = [[], []],
    hashes = [];
  for (let i = 0; i < 8; i++)
    for (const j of i % 2 ? [1, 0] : [0, 1]) {
      const t = performance.now();
      const result = jobs[j]();
      const ms = performance.now() - t;
      if (i) timings[j].push(+ms.toFixed(2));
      hashes[j] = createHash("sha256").update(result).digest("hex");
    }
  console.log(
    JSON.stringify({
      id,
      kind,
      n,
      params,
      runs: 7,
      median: timings.map((t) => t.toSorted((a, b) => a - b)[3]),
      same: hashes[0] === hashes[1],
      timings,
    }),
  );
}
