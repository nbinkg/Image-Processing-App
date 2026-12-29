// CAP173 diagnostic. Same dimensions, frame, wrapper and safe area as disc170.
import { encode } from "fast-png";
export function sparse() {
  const data = new Uint8Array(480 * 320 * 4),
    marks = [];
  for (let i = 3; i < data.length; i += 4) data[i] = 255;
  // One-pixel translations on both axes, plus nonlocal repetitions. Each
  // 19x19 cell has an identical background well beyond the sampling radius.
  for (let j = 0; j < 9; j++)
    for (let i = 0; i < 20; i++) {
      const x = 12 + 24 * i + (i % 4),
        y = 11 + 23 * j + ((i + j) % 4);
      const kind = [
        "point",
        "vertical",
        "horizontal",
        "stepX",
        "stepY",
        "darkPoint",
        "diag",
        "anti",
        "midPoint",
      ][j];
      marks.push({ x, y, kind });
      for (let b = -9; b <= 9; b++)
        for (let a = -9; a <= 9; a++) {
          const on = [
            !a && !b,
            !a,
            !b,
            a >= 0,
            b >= 0,
            a || b,
            a === b,
            a === -b,
            !a && !b,
          ][j];
          const ix = ((b + y) * 480 + x + a) * 4;
          data.fill(on ? (j === 8 ? 160 : 255) : j === 8 ? 48 : 0, ix, ix + 3);
        }
    }
  return { marks, raw: encode({ width: 480, height: 320, data }) };
}
// Expand the footprint at a legal slider endpoint to separate samples
// which overlap at 2.4px. Repeat every probe away from image boundaries.
export function wide() {
  const data = new Uint8Array(480 * 640 * 4);
  for (let i = 3; i < data.length; i += 4) data[i] = 255;
  for (let j = 0; j < 4; j++)
    for (let i = 0; i < 4; i++) {
      const x = 57 + 120 * i + j,
        y = 58 + 120 * j + i;
      for (let b = -3; b <= 3; b++)
        for (let a = -3; a <= 3; a++) {
          if (a >= 0 && a <= j && b >= 0 && b <= j) {
            const ix = ((b + y) * 480 + x + a) * 4;
            data.fill(255, ix, ix + 3);
          }
        }
    }
  return encode({ width: 480, height: 640, data });
}

import assert from "node:assert/strict";
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { get, aba } from "./closure170.js";
import { sha } from "./paper.js";
import { decodeMix } from "./mixStock.js";
import { resolveFactory } from "../../app/src/recipes.js";
import { graph, layer } from "../../app/src/graph.js";
import { render } from "../../app/src/render.js";
const dir = ".private/cap173/",
  hash = "d0328a92cba2820c79ec091e91068a8123f28020e4b3b477984dc9e1432fa4e0";
function peaks(d) {
  const rows = [];
  for (let group = 0; group < 4; group++) {
    const at = (x, y) => d[((58 + group + y) * 480 + 57 + 120 * group + x) * 4];
    const pts = [];
    for (let j = -46; j <= 46; j++)
      for (let i = -46; i <= 46; i++) {
        let peak = at(i, j) > 0;
        for (let y = -1; y <= 1; y++)
          for (let x = -1; x <= 1; x++)
            if (
              y < 0 || (!y && x < 0)
                ? at(i + x, j + y) >= at(i, j)
                : at(i + x, j + y) > at(i, j)
            )
              peak = false;
        if (peak) pts.push([i, j]);
      }
    rows.push(pts);
  }
  for (const row of rows) assert.equal(row.length, 300);
  const diffs = [];
  for (let i = 1; i < 4; i++)
    for (let y = -46; y <= 46; y++)
      for (let x = -46; x <= 46; x++) {
        const j = ((58 + y) * 480 + 57 + x) * 4;
        if (d[j] !== d[j + i * 2400])
          diffs.push([i, x, y, d[j], d[j + i * 2400]]);
      }
  assert.deepEqual(diffs, [[3, -2, -8, 2, 1]]);
  const points = rows[0],
    n = points.length;
  assert.equal(n, 300);
  const used = new Set();
  let z = 1,
    sr = 0,
    rr = 0;
  const e = Array.from({ length: n }, (_, i) => {
    z += 1 / z;
    const r = z - 1,
      a = i * Math.PI * (3 - Math.sqrt(5)),
      u = -Math.cos(a),
      v = -Math.sin(a);
    const match = (R) =>
      points
        .map(([x, y], index) => ({
          x,
          y,
          index,
          error: Math.hypot(x - u * R, y - v * R),
        }))
        .sort((a, b) => a.error - b.error)[0];
    const ref = match(((640 * 50) / 720) * Math.sqrt((i + 0.5) / n));
    const { x, y, index, error } = match(r * 0.006 * 320);
    used.add(index);
    sr += r * (x * u + y * v);
    rr += r * r;
    return { error, previous: ref.error };
  });
  assert.equal(used.size, n);
  return {
    n,
    diffs,
    repetitions: rows.length,
    scale: sr / rr / 320,
    maxDistance: Math.max(...e.map((p) => p.error)),
    maxSqrtDistance: Math.max(...e.map((p) => p.previous)),
  };
}
function metrics(n, d, cut) {
  let sum = 0,
    max = 0,
    over20 = 0,
    changed = 0,
    x = 0,
    y = 0;
  for (let i = 0; i < cut * 1920; i += 4) {
    let m = 0;
    for (let j = 0; j < 3; j++) {
      const diff = Math.abs(d[i + j] - n[i + j]);
      sum += diff;
      m = Math.max(m, diff);
    }
    assert.equal(n[i + 3], d[i + 3]);
    if (m > max) {
      max = m;
      x = (i / 4) % 480;
      y = Math.floor(i / 1920);
    }
    changed += m > 0;
    over20 += m > 20;
  }
  return {
    mae: sum / (cut * 480 * 3),
    max,
    over20,
    changed,
    x,
    y,
    rgba: sha(d),
  };
}
function profiles(n, b, a) {
  const groups = {};
  for (const { x, y, kind } of sparse().marks) {
    const values = (data, area = false) =>
      Array.from({ length: area ? 49 : 7 }, (_, k) => {
        let dx = area ? (k % 7) - 3 : k - 3,
          dy = area ? Math.floor(k / 7) - 3 : 0;
        if (!area && (kind === "horizontal" || kind === "stepY"))
          [dx, dy] = [dy, dx];
        return data[((y + dy) * 480 + x + dx) * 4];
      });
    const ns = values(n),
      bs = values(b),
      as = values(a);
    const row = {
      ns,
      bs,
      as,
      beforeSigned: bs.map((v, j) => v - ns[j]),
      afterSigned: as.map((v, j) => v - ns[j]),
      native7x7: values(n, true),
    };
    if (groups[kind]) assert.deepEqual(row, groups[kind]);
    else groups[kind] = row;
  }
  return groups;
}
function sheet(id, cut, ...panels) {
  const width = panels.length * 480,
    data = new Uint8Array(width * cut * 4);
  for (let y = 0; y < cut; y++)
    panels.forEach((d, i) =>
      data.set(d.subarray(y * 1920, (y + 1) * 1920), 4 * (width * y + i * 480)),
    );
  fs.writeFileSync(dir + id + ".png", encode({ width, height: cut, data }));
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const start = performance.now(),
    receipts = [],
    cases = {};
  const factory = resolveFactory("preset:pastel").node.layers[0];
  assert.equal(factory.operatorVersion, 6);
  const scan = await decodeMix(hash),
    assets = { [factory.params.Scan]: scan };
  assert.equal(
    sha(scan.data),
    "53ba3db0256c2a54c53b3d9c7c3812e57cdfc541b17f9909705e519c917d39fa",
  );
  for (const [batch, id, key] of [
    ["disc173", "zero", "point0"],
    ["disc173-boost", "boost", "point60"],
    ["disc173-wide", "zero", "wide"],
    ["disc170", "zero", "zero"],
    ["disc169-30", "uniform", "boost"],
    ["disc169-30", "original", "line"],
    ["stock167-30", "30-ui4-probe", "probe"],
    ["stock167-30", "30-ui4-chart", "chart"],
    ["stock168-30", "30-ui4-photo", "photo"],
    ["blind173-30", "original", "holdout"],
  ]) {
    const { r, src, native, cut } = await get(batch, id, receipts);
    assert.deepEqual(r.target.ids, [4]);
    assert.equal(r.readback.frame, "0:00.0");
    const p = r.readback.panels[4];
    assert.equal(r.readback.assets[4].sha, hash);
    assert.deepEqual(p.radio, ["2"]);
    assert.deepEqual(p.points, [
      ["59.38%", "98.21%"],
      ["67.41%", "0%"],
    ]);
    assert.equal(p.controls[0].text, "Blend\nNormal");
    const factoryCase = ["line", "chart", "photo", "holdout"].includes(key);
    const a = structuredClone(factory);
    if (!factoryCase)
      Object.assign(a.params, {
        Strength: key === "wide" ? 0.5 : 0.054,
        TextureInfluence: key === "probe" ? 0.9 : 0,
        HighlightBoost: ["point60", "boost"].includes(key) ? 0.6 : 0,
      });
    assert.deepEqual(p.numbers, [
      100,
      1,
      a.params.Strength,
      a.params.HighlightBoost,
      a.params.TextureInfluence,
      0,
      0,
    ]);
    if (batch.includes("173")) {
      const hs = aba(
        JSON.parse(fs.readFileSync(".private/capture/" + batch + "/aba.json")),
      );
      assert.equal(
        hs[["point0", "wide"].includes(key) ? 1 : 0],
        r.readback.preview,
      );
    }
    if (key.startsWith("point"))
      assert.equal(sha(sparse().raw), r.input.sha256);
    if (key === "wide") assert.equal(sha(wide()), r.input.sha256);
    const run = (l) => render(src, graph([l]), null, assets).data;
    const before = run({ ...a, operatorVersion: 5 }),
      after = run(a);
    const row = (cases[key] = {
      v5: metrics(native, before, cut),
      v6: metrics(native, after, cut),
    });
    if (key.startsWith("point")) row.profiles = profiles(native, before, after);
    if (key === "wide") row.peaks = peaks(native);
    if (factoryCase) {
      const old = run(
        layer(
          65,
          { Map: "Scratches", Scale: 36, Seed: 8028 },
          { slot: factory.slot, material: "ma9d80abc5712" },
        ),
      );
      row.legacy = metrics(native, old, cut);
      sheet(key + "-factory", cut, native, old, after);
    }
    sheet(key + "-disc", cut, native, before, after);
    console.log(key, row.v5.max, row.v6.max, row.v6.mae, row.v6.over20);
  }
  fs.writeFileSync(
    dir + "replay.json",
    JSON.stringify({ receipts, cases, ms: performance.now() - start }, null, 2),
  );
}
