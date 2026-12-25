// Replay native PNGs only. No browser, new download or factory changes.
import fs from "node:fs";
import assert from "node:assert/strict";
import { encode } from "fast-png";
import { catalog } from "../../app/src/recipes.js";
import { render } from "../../app/src/render.js";
import { graph } from "../../app/src/graph.js";
import { lock } from "../lock.js";
import { sha, digest, png } from "./paper.js";
import { runPath } from "./session.js";
import { studySeries } from "./noise.js";
import { write } from "./store.js";
import { bands, measure } from "./noise-metrics.js";
import {
  A,
  D,
  files,
  scaled,
  src,
  resize,
} from "../../tests/white107/fixtures.js";

const slots = catalog.flatMap(({ ref, node }) =>
  node.layers
    .filter((l) => l.id === 76)
    .map((l) => ({
      ref,
      slot: l.slot,
      enabled: l.enabled && node.enabled,
      params: l.params,
      version: l.operatorVersion ?? 1,
    })),
);
const active = slots.filter((s) => s.enabled);
const describe = (m) =>
  [m.Y, m.RG, ...m.lag].map((x) => x.toFixed(2)).join("/");
const result = {
  slots,
  engine: digest(lock.engine),
  protocol: digest(
    ["measure112", "noise-metrics", "noise"].map((x) =>
      sha(fs.readFileSync(new URL(x + ".js", import.meta.url))),
    ),
  ),
  sources: {},
  rows: {},
};
const groups = {};
for (const tag of ["512", "256", "sweep", "photo"]) {
  const root = runPath("noise111-" + tag);
  const { data } = await studySeries(root, tag);
  assert.ok(data.cases.every((r) => r.status === "COMPLETE"));
  const { width, height } = data.input;
  const load = (file) => png(fs.readFileSync(root + "/" + file), width, height);
  result.sources[tag] = {
    hash: sha(fs.readFileSync(root + "/manifest.json")),
    input: data.input,
  };
  groups[tag] = {
    input: load(data.input.file),
    rows: data.cases.map((r) => ({ ...r, native: load(r.output.file) })),
  };
}
const dir =
  ".private/cap112/" +
  digest([result.sources, result.engine, result.protocol]).slice(0, 16) +
  "/";
fs.mkdirSync(dir, { recursive: true });
const anchor = groups["512"].rows[0];
assert.equal(groups.sweep.input.width, 512);
assert.equal(
  result.sources.sweep.input.sha256,
  result.sources["512"].input.sha256,
);
const asVersion = (r, v) => {
  const g = structuredClone(r.target.graph);
  if (v === 1) delete g.layers[0].operatorVersion;
  else g.layers[0].operatorVersion = v;
  return g;
};
function save(name, img) {
  const b = Buffer.from(encode(img));
  assert.equal(sha(png(b, img.width, img.height).data), sha(img.data));
  fs.writeFileSync(dir + name + ".png", b);
  return { sha: sha(b), rgba: sha(img.data) };
}
for (const r of groups.sweep.rows) {
  const { id, native, target, output, expectedState } = r;
  const p = target.graph.layers[0].params;
  const keys = Object.keys(p).filter(
    (k) => p[k] !== anchor.target.graph.layers[0].params[k],
  );
  assert.equal(keys.length, 1);
  const k = keys[0],
    value = p[k],
    affected = active.filter((l) => l.params[k] === value).map((l) => l.slot);
  const entry = (result.rows[id] = {
    k,
    value,
    affected,
    output,
    expectedState,
    native: bands(native, groups.sweep.input),
    variants: {},
  });
  for (const version of [1, 2, 3]) {
    const g = asVersion(r, version),
      im = render(groups.sweep.input, g);
    const m = bands(im, groups.sweep.input);
    const err = (field) => {
      const a = m[field],
        b = entry.native[field];
      return {
        y: Math.abs(a.Y - b.Y),
        rg: Math.abs(a.RG - b.RG),
        lag: Math.abs(a.lag[0] - b.lag[0]),
      };
    };
    const e = err("gray");
    entry.variants[version] = {
      ...m,
      ...save(id + "-v" + version, im),
      g,
      errorGray: e,
      errorColor: err("color"),
      withinGrayBounds: e.y < 0.8 && e.rg < 0.5 && e.lag < 0.1,
    };
  }
  console.log(
    k,
    value,
    affected.length,
    describe(entry.native.gray),
    describe(entry.variants[3].gray),
    entry.variants[3].withinGrayBounds,
  );
}
const photo = groups.photo.rows[0],
  roi = [0, 0, 576, 572];
assert.equal(photo.expectedState, anchor.expectedState);
assert.deepEqual(groups.photo.input.data, scaled.data);
function pair(a, b, c, d) {
  let diff = 0,
    exact = 0,
    max = 0,
    n = 0,
    dot = 0,
    aa = 0,
    bb = 0;
  for (let i = 0; i < 576 * 572 * 4; i++) {
    if (i % 4 === 3) continue;
    const x = a.data[i] - b.data[i],
      y = c.data[i] - d.data[i],
      e = Math.abs(x - y);
    diff += e;
    exact += +(e === 0);
    max = Math.max(max, e);
    n++;
    dot += x * y;
    aa += x * x;
    bb += y * y;
  }
  return {
    channels: n,
    exact,
    mae: diff / n,
    max,
    cosine: dot / Math.sqrt(aa * bb),
  };
}
const stats = (result.photo = {
  roi,
  hashes: [0, 1, 4].map((i) => files[i].sha),
  output: photo.output,
  expectedState: photo.expectedState,
  full: measure(D, A, roi),
  direct: measure(photo.native, scaled, roi),
  raw: pair(D, scaled, photo.native, scaled),
  residual: pair(D, A, photo.native, scaled),
  baseline: measure(A, scaled, roi),
  variants: {},
});
console.log(
  "photo",
  describe(stats.full),
  describe(stats.direct),
  stats.raw,
  stats.residual,
);
for (const v of [1, 2, 3]) {
  const g = asVersion(photo, v);
  const direct = render(scaled, g),
    full = resize(render(src, g));
  stats.variants[v] = {
    g,
    direct: {
      ...measure(direct, scaled, roi),
      ...save("direct-v" + v, direct),
    },
    full: { ...measure(full, scaled, roi), ...save("full-v" + v, full) },
    residual: pair(direct, scaled, full, scaled),
  };
}
console.log(
  "active",
  active.length,
  "offgrid",
  active.filter((s) => !Number.isInteger(s.params.Size * 2)).length,
);
write(dir + "results.json", result);
console.log(dir);
