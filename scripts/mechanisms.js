import "./capture/preload.js";
import {
  root as resultsRoot,
  scratch,
  identity,
  artifact,
  hash,
} from "../scripts/case.js";
fs.mkdirSync(resultsRoot, { recursive: true });
import fs from "node:fs";
import { decode } from "fast-png";
import { gaussian } from "../app/src/blur.js";
import { render, coverage } from "../app/src/render.js";
import { graph } from "../app/src/graph.js";
import { recipes } from "../app/src/recipes.js";
import { sha } from "./lock.js";
import { privateChart } from "./inputs.js";
import { measure } from "./measure.js";
import assert from "node:assert/strict";
const results = [];
const appearances = Object.values(
  JSON.parse(fs.readFileSync(resultsRoot + "downloads.json")).cases,
);
for (let file of [privateChart, "samples/atlas3.png", "samples/orbital.png"]) {
  if (!fs.existsSync(file)) continue;
  const bytes = fs.readFileSync(file),
    src = decode(bytes);
  const { width: w, height: h } = src,
    chart = file === privateChart;
  for (let n of [1, 5, 6]) {
    let preset = recipes[n - 1],
      r = {
        id: preset.ref,
        input: sha(bytes),
        width: w,
        height: h,
        state: sha(JSON.stringify(graph([preset.node]))),
        repeat: 1,
        analysis: "RASTER_ONLY",
        prefix: [],
      };
    let stack = preset.node.layers,
      prior = src;
    for (let [j, l] of stack.entries()) {
      let step = render(src, graph(stack.slice(0, j + 1)));
      let changed = 0,
        dark = 0,
        inkRuns = 0;
      for (let y = 0, i = 0; y < h; y++) {
        let last = false;
        for (let x = 0; x < w; x++, i += 4) {
          if (
            Math.max(step.data[i], step.data[i + 1], step.data[i + 2]) < 64 &&
            step.data[i + 3] > 0
          ) {
            dark++;
            if (!last) inkRuns++;
            last = true;
          } else last = false;
          if (
            step.data.subarray(i, i + 4).some((v, k) => v !== prior.data[i + k])
          )
            changed++;
        }
      }
      let entry = { j, id: l.id, enabled: l.enabled, changed, dark, inkRuns };
      if (l.id === 35) {
        const clean = structuredClone(l);
        clean.params.UVx = clean.params.UVy = 0;
        const zero = render(prior, graph([clean]));
        let landmarks = [];
        const size = Math.min(w, h) / l.params.Density;
        for (let y = 0; y + size <= h; y += size)
          for (let x = 0; x + size <= w; x += size) {
            const ix = Math.floor(x + size / 2),
              iy = Math.floor(y + size / 2),
              at = (iy * w + ix) * 4;
            const rgba = (img) =>
              img.data[at + 3] ? [...img.data.slice(at, at + 4)] : [0, 0, 0, 0];
            assert.deepEqual(rgba(prior), rgba(zero));
            landmarks.push({
              x: ix,
              y: iy,
              zero: rgba(zero),
              shift: rgba(step),
            });
          }
        r.uv = landmarks;
        r.metrics = measure(step, preset.ref, [0, 0, 0, 0], chart);
      }
      if (l.id === 70) {
        // Echo's v2 Range uses the smoothed input to decide membership.
        // Build the expected selection independently of the composited pixels.
        const masks = l.masks.map((m) =>
          m.enabled &&
          m.maskVersion === 2 &&
          m.type === "Range" &&
          m.channel === "Luminance" &&
          m.feather
            ? {
                ...m,
                filtered: gaussian(
                  prior.data,
                  w,
                  h,
                  (m.feather * Math.min(w, h)) / 90,
                ),
              }
            : m,
        );
        let rawOnlyChanges = 0;
        let bands = [0, 0, 0],
          outsideChanges = 0;
        for (let i = 0; i < src.data.length; i += 4) {
          const m = coverage(masks, prior.data, i, w, h);
          bands[m === 0 ? 0 : m === 1 ? 2 : 1]++;
          if (
            step.data.subarray(i, i + 4).some((v, k) => v !== prior.data[i + k])
          ) {
            if (!m) outsideChanges++;
            else if (!coverage(l.masks, prior.data, i, w, h)) rawOnlyChanges++;
          }
        }
        assert.equal(outsideChanges, 0);
        assert.ok(bands[0] > 0 && bands[1] + bands[2] > 0);
        r.mask = { bands, outsideChanges, rawOnlyChanges };
      }
      r.prefix.push(entry);
      prior = step;
    }
    if (chart && n !== 6) {
      let a = appearances.find((x) => x.id === preset.ref);
      assert.equal(r.input, a.input);
      assert.equal(r.state, a.graph);
      r.landmarkDistances = a.native.landmarks.map((v, i) => {
        let q = a.local.landmarks[i].centroid;
        return q && v.centroid
          ? Math.hypot(q[0] - v.centroid[0], q[1] - v.centroid[1])
          : null;
      });
    }
    results.push(r);
  }
}
fs.writeFileSync(
  resultsRoot + "mechanisms.json",
  JSON.stringify(results, null, 2),
);
