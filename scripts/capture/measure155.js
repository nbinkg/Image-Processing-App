// Local solo replay, no network. Compare exact colors and channel decisions separately.
import fs from "node:fs";
import assert from "node:assert/strict";
import { createCanvas, ImageData } from "@napi-rs/canvas";
import { graph } from "../../app/src/graph.js";
import { render } from "../../app/src/render.js";
import { mixSampler } from "../../app/src/spatial.js";
import { decodeMix } from "./mixStock.js";
import { assertReceipt } from "./series.js";
import { sha, png } from "./paper.js";
import { chart155 } from "./hardMix155.js";
const start = performance.now(),
  d = ".private/cap155/",
  read = (f) => fs.readFileSync(f),
  json = (f) => JSON.parse(read(f));
assert.equal(
  sha(read(d + "freeze.json")),
  "744c95a772775a442d492da9b2ce2e55d6088e4f7a9f73c8f65873f3fa3c6deb",
);
const f = json(d + "freeze.json"),
  scan = await decodeMix(f.hash);
assert.equal(sha(scan.data), f.decoded);
const binary = (v) => v === 0 || v === 255;
function clusters(map, w) {
  let max = 0,
    count = 0,
    isolated = 0;
  for (let j = 0; j < map.length; j++)
    if (map[j]) {
      const stack = [j];
      map[j] = 0;
      let n = 0;
      while (stack.length) {
        const i = stack.pop();
        n++;
        for (let dy = -1; dy <= 1; dy++)
          for (let dx = -1; dx <= 1; dx++) {
            const z = i + dy * w + dx;
            if ((i % w) + dx >= 0 && (i % w) + dx < w && map[z]) {
              map[z] = 0;
              stack.push(z);
            }
          }
      }
      max = Math.max(max, n);
      count++;
      isolated += n === 1;
    }
  return { count, max, isolated };
}
function metrics(data, native, src, cut, sample) {
  const N = cut * 480,
    map = new Uint8Array(N);
  let sum = 0,
    changed = 0,
    flips = 0,
    other = 0,
    far = 0,
    landmarks = 0,
    nativeSoft = 0,
    soft = 0;
  const byField = {},
    signs = [0, 0],
    offsets = Array(9).fill(0);
  for (let j = 0; j < N; j++) {
    const i = 4 * j,
      x = j % 480,
      y = Math.floor(j / 480),
      tex = sample(x + 0.5, y + 0.5);
    let diff = false,
      flip = false,
      nonbinary = false,
      nonbinaryNative = false,
      dist = 0;
    assert.equal(data[i + 3], native[i + 3]);
    for (let k = 0; k < 3; k++) {
      const a = data[i + k],
        b = native[i + k];
      nonbinary ||= !binary(a);
      nonbinaryNative ||= !binary(b);
      sum += Math.abs(a - b);
      if (a !== b) {
        diff = true;
        if (binary(a) && binary(b)) {
          flip = true;
          signs[+(a > b)]++;
          dist = Math.max(dist, Math.abs(src[i + k] + tex[k] - 255));
        }
      }
    }
    soft += nonbinary;
    nativeSoft += nonbinaryNative;
    if (diff) {
      changed++;
      if (!flip) other++;
      if (flip) {
        map[j] = 1;
        flips++;
        far += dist > 1;
      }
    }
    if (cut === 216) {
      const v = src[i],
        group =
          src[i + 1] === v &&
          src[i + 2] === v &&
          [0, 255, 126, 127, 128, 129].includes(v)
            ? v
            : "color/ramp";
      const r = (byField[group] ??= { n: 0, changed: 0, flips: 0 });
      r.n++;
      r.changed += diff;
      r.flips += flip;
      if ((y < 130 && [0, 255].includes(v)) || (y >= 130 && y < 174))
        landmarks += diff;
    }
    if (x > 0 && x < 479 && y > 0 && y < cut - 1)
      for (let n = 0; n < 9; n++) {
        const z = i + 4 * ((Math.floor(n / 3) - 1) * 480 + (n % 3) - 1);
        offsets[n] += +(
          data[z] !== native[i] ||
          data[z + 1] !== native[i + 1] ||
          data[z + 2] !== native[i + 2]
        );
      }
  }
  return {
    N,
    mae: sum / (N * 3),
    changed,
    flips,
    signs,
    other,
    far,
    soft,
    nativeSoft,
    landmarks,
    offsets,
    clusters: clusters(map, 480),
    byField,
  };
}
for (const k of ["57", "91"]) {
  const { dir, check } = await import("./pink131.js?batch=hard155-" + k);
  const { i, before, candidate, flags } = f.cases[k];
  for (const r of json(dir + "/manifest.json").cases) {
    const h = r.input.height,
      tag = h === 320 ? "chart" : "photo",
      cut = h === 320 ? 216 : 500;
    if (process.argv[2] && process.argv[2] !== tag) continue;
    const file = (m) => {
      const b = read(dir + "/" + m.file);
      assert.equal(sha(b), m.sha256);
      return b;
    };
    const out = file(r.output),
      s = r.readback,
      a = s.panels[i],
      aba = json(dir + "/" + tag + "-aba.json");
    assertReceipt(r, out, check);
    assert.deepEqual(aba.probes[0], aba.probes[2]);
    for (const p of aba.probes) assert.equal(new Set(p.previews).size, 1);
    assert.equal(s.preview, aba.probes[0].previews[0]);
    assert.deepEqual(
      [
        s.assets[i].sha,
        a.image,
        s.maskCount,
        r.status,
        r.target.ids,
        r.input.crop,
        r.size.excludedXYXY,
      ],
      [f.hash, [1920, 1282], 0, "COMPLETE", [i], "full", [0, cut, 480, h]],
    );
    assert.deepEqual(
      [a.controls[0].text, a.controls[4].text, a.radio, a.numbers, a.toggles],
      [
        "Blend\nNormal",
        "Blend mode\nHard mix",
        [k === "57" ? "2" : "0"],
        [100, 1, k === "57" ? 1 : 5, 0, 0.05, 0.1, 1, 0, 0],
        [false, false],
      ],
    );
    assert.deepEqual(a.points, [
      ["0%", "100%"],
      ["100%", "0%"],
      ...Array(2)
        .fill([
          ["0%", "100%"],
          ["100%", "100%"],
        ])
        .flat(),
    ]);
    assert.equal(aba.extra.key, "#00c745");
    assert.match(aba.extra.sections[1][0], /Gray/);
    assert.match(aba.extra.sections[3][0], /None/);
    if (tag === "chart") assert.equal(r.input.sha256, sha(chart155()));
    const expected = f.cases[k][tag];
    assert.equal(r.input.sha256, expected.input);
    const src = png(file(r.input), 480, h),
      native = png(out, 480, h).data;
    assert.equal(sha(native), r.output.rgba);
    const run = (l) =>
      render(src, graph([l]), null, { [candidate.params.Scan]: scan }).data;
    const old = run(before),
      trial = run(candidate);
    assert.equal(sha(old), expected.before);
    assert.equal(sha(trial), expected.after);
    const sample = mixSampler(scan, 480, h, { ...candidate.params, ...flags });
    const result = {
      id: r.id,
      input: r.input.sha256,
      output: r.output.sha256,
      state: r.expectedState,
      preview: s.preview,
      frame: s.frame,
      seed: s.seed,
      old: metrics(old, native, src.data, cut, sample),
      trial: metrics(trial, native, src.data, cut, sample),
    };
    const sheet = createCanvas(1440, cut + 32),
      ctx = sheet.getContext("2d");
    ctx.fillStyle = "#15151a";
    ctx.fillRect(0, 0, 1440, cut + 32);
    ctx.fillStyle = "#fff";
    ctx.font = "15px sans-serif";
    for (const [j, data] of [native, old, trial].entries()) {
      ctx.fillText(
        [
          r.id + " / Effect.app",
          "Raster CAP154 / Dust",
          "Raster stock v4 / " +
            candidate.params.Fit +
            " x" +
            candidate.params.Zoom,
        ][j],
        j * 480 + 8,
        21,
      );
      ctx.putImageData(
        new ImageData(
          new Uint8ClampedArray(data.slice(0, cut * 480 * 4)),
          480,
          cut,
        ),
        j * 480,
        32,
      );
    }
    fs.writeFileSync(d + r.id + ".png", sheet.toBuffer("image/png"));
    fs.writeFileSync(d + r.id + ".json", JSON.stringify(result, null, 2));
    console.log(r.id, "prior", result.old.mae, result.old.flips, result.trial);
  }
}
console.log("ms", performance.now() - start);
