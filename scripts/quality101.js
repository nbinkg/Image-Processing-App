// Local diagnostics. This never reads editor screenshots or estimates settings
// from the PRISM exports. Leave the entire bottom watermark strip out.
import fs from "node:fs";
import { decode } from "fast-png";
import assert from "node:assert/strict";
import { createCanvas } from "@napi-rs/canvas";
import { render } from "../app/src/render.js";
import { lum } from "../app/src/core.js";
import { resolveFactory } from "../app/src/recipes.js";
import { graph } from "../app/src/graph.js";
import { sha } from "./lock.js";
import { rendererLock } from "./case.js";
globalThis.OffscreenCanvas = createCanvas;
const db = JSON.parse(fs.readFileSync("qa/v101/prism-reference.json"));
import { binding, requireFresh } from "./evidence101.js";
requireFresh(db);
const manifest = JSON.parse(fs.readFileSync("qa/v8/prism-manifest.json"));
const src = decode(fs.readFileSync("samples/prism8.png"));
const old = {};
for (const name of ["graph", "recipes", "render"])
  Object.assign(
    old,
    await import("../.private/v101/old/app/src/" + name + ".js"),
  );
const now = { graph, resolveFactory, render };
const results = {};
function signal(d, roi = () => true, target) {
  const w = src.width;
  let n = 0,
    chroma = 0,
    hi = 0,
    dark = 0,
    clip = 0,
    flat = 0,
    edge = 0,
    ok = 0,
    count = 0,
    residual = 0;
  const y = (i) => lum(d, i);
  let sum = [0, 0, 0],
    mae = [0, 0, 0];
  for (let row = 0; row < db.stop; row++)
    for (let x = 0; x < w; x++) {
      if (!roi(x, row)) continue;
      let i = (w * row + x) * 4;
      for (let k = 0; k < 3; k++) {
        sum[k] += d[i + k];
        if (target) mae[k] += Math.abs(d[i + k] - target[i + k]);
      }
      let max = Math.max(d[i], d[i + 1], d[i + 2]),
        min = Math.min(d[i], d[i + 1], d[i + 2]);
      chroma += max - min;
      hi += +(min === 255);
      dark += +(y(i) < 64);
      clip += +(min === 0 || max === 255);
      n++;
      if (x && roi(x - 1, row)) {
        let dx = Math.abs(y(i) - y(i - 4));
        edge += +(dx > 45);
        flat += +(dx === 0);
        count++;
        if (
          x < w - 1 &&
          row &&
          row < db.stop - 1 &&
          roi(x + 1, row) &&
          roi(x, row - 1) &&
          roi(x, row + 1)
        ) {
          residual += Math.abs(
            y(i) - (y(i - 4) + y(i + 4) + y(i - w * 4) + y(i + w * 4)) / 4,
          );
          ok++;
        }
      }
    }
  return {
    n,
    meanRGB: sum.map((v) => v / n),
    meanChroma: chroma / n,
    dark,
    clip,
    white: hi,
    edge,
    flat,
    pairs: count,
    detail: residual / ok,
    ...(target && { mae: mae.map((v) => v / n) }),
  };
}
const refs = [
  ...db.observations.map((r) => r.ref),
  "preset:echo",
  "preset:gameboy camera",
];
const folder = process.env.RASTER_PRISM_DIR || "DOTAudit";
for (const [j, ref] of refs.entries()) {
  const m = manifest.records.find((r) => r.id === ref);
  const file = m && fs.readFileSync(folder + "/" + m.file);
  if (m) assert.equal(sha(file), m.sha256);
  const target = m && decode(file).data;
  const zones = {
    all: () => true,
    border: (x, y) => x < 8 || x >= src.width - 8 || y < 10,
    interior: (x, y) => x >= 12 && x < src.width - 12 && y >= 17,
    neutralDark: (x, y) => {
      let i = (src.width * y + x) * 4;
      return src.data[i] + src.data[i + 1] + src.data[i + 2] < 130;
    },
  };
  const measure = (d) =>
    Object.fromEntries(
      Object.entries(zones).map(([k, f]) => [k, signal(d, f, target)]),
    );
  const r = (results[ref] = {
    native: target ? measure(target) : "BLOCKED_REFERENCE",
  });
  for (let [k, e] of [
    ["10", old],
    ["101", now],
  ]) {
    const { node, graph: g } = e.resolveFactory(ref);
    const stack = node.layers ?? [node];
    const out = decode(
      fs.readFileSync(".private/v101/" + k + "-" + j + ".png"),
    );
    assert.equal(sha(out.data), sha(e.render(src, g).data));
    const points = stack.map((l, i) => {
      const solo = e.render(
        src,
        e.graph([
          { ...l, enabled: true, opacity: 1, blend: "Normal", masks: [] },
        ]),
      ).data;
      const prefix = e.render(src, e.graph(stack.slice(0, i + 1))).data;
      const extra = {};
      if (l.id === 58)
        for (const Solo of ["A", "B", "C", "D"]) {
          const img = e.render(
            src,
            e.graph([{ ...l, params: { ...l.params, Solo } }]),
          ).data;
          extra[Solo] = signal(img);
        }
      if (l.id === 2) {
        const img = e.render(
          {
            width: 1,
            height: 1,
            data: Uint8ClampedArray.of(128, 128, 128, 255),
          },
          e.graph([l]),
        ).data;
        extra.gray128 = [...img.slice(0, 3)];
      }
      return {
        slot: l.slot,
        id: l.id,
        solo: signal(solo),
        prefix: signal(prefix),
        rgba: sha(prefix),
        ...extra,
      };
    });
    assert.equal(points.at(-1).rgba, sha(out.data));
    r[k] = {
      graph: sha(JSON.stringify(g)),
      file: sha(fs.readFileSync(".private/v101/" + k + "-" + j + ".png")),
      zones: measure(out.data),
      points,
    };
  }
  const changed = r["10"].points.findIndex(
    (p, i) => p.rgba !== r["101"].points[i].rgba,
  );
  r.firstLocalDelta = changed < 0 ? null : changed + 1;
  if (target)
    console.log(
      ref,
      r.firstLocalDelta,
      ["native", "10", "101"].map((k) => {
        const s = k === "native" ? r.native : r[k].zones;
        return [
          s.all.edge,
          +s.all.detail.toFixed(1),
          +(s.border.mae.reduce((a, b) => a + b) / 3).toFixed(2),
        ];
      }),
    );
}
fs.writeFileSync(
  "qa/v101/quality.json",
  JSON.stringify(
    {
      binding: binding(),
      rendererLock,
      input: db.input,
      width: src.width,
      height: src.height,
      stop: db.stop,
      results,
    },
    null,
    2,
  ),
);
