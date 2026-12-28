// CAP161. Freeze before reading native C/D. Apply the existing CAP151
// experimental hunks in memory, without enabling a production revision.
import fs from "node:fs";
import assert from "node:assert/strict";
import { sha, png } from "./paper.js";
import {
  read,
  json,
  save,
  dir,
  errors,
  sheet,
  receipt,
  triple,
  oklab,
  probe,
} from "./color161.js";
import { chart161, strips } from "./chart161.js";
import { layer, graph } from "../../app/src/graph.js";
import { render } from "../../app/src/render.js";
const start = performance.now();
const text = read("app/src/tone.js").toString();
const patch = read("qa/v101/hue151.patch")
  .toString()
  .split("+++ b/app/src/tone.js")[1];
let prior = text;
for (const hunk of patch
  .trimEnd()
  .split(/^@@ .*@@.*\n/m)
  .slice(1)) {
  const lines = hunk.trimEnd().split("\n");
  const part = (sign) =>
    lines
      .filter((s) => s.startsWith(" ") || s.startsWith(sign))
      .map((s) => s.slice(1))
      .join("\n");
  assert.equal(prior.split(part("-")).length, 2);
  prior = prior.replace(part("-"), part("+"));
}
const future = prior
  .replace("j = Math.round(h * 255)", "j = Math.round(((h-redAxis+1)%1)*255)")
  .replace("transfer(p.HueVsHue)", "lightGain(p.HueVsHue)")
  .replace("transfer(p.HueVsSaturation)", "lightGain(p.HueVsSaturation)");
assert.notEqual(prior, future);
const runs = await Promise.all([prior, future].map(probe));
function calculate(src, l) {
  const { params: p } = l;
  assert.ok(
    l.id === 1 &&
      p.Model === "OKLab" &&
      p.Light === 0 &&
      l.enabled &&
      l.blend === "Normal" &&
      l.opacity === 1 &&
      !l.masks.length,
  );
  return [
    render(src, graph([l])).data,
    ...runs.map(({ tone }) =>
      tone(1, src.data.slice(), src.width, src.height, {
        ...p,
        hueLightGain: true,
      }),
    ),
  ];
}
const old = json("qa/v101/ledger151.json").cases;
const chart = chart161(),
  src = png(chart, 480, 320),
  predictions = {};
const controls = (l) => [
  l.params.HueVsHue,
  l.params.HueVsSaturation,
  l.params.HueVsLight,
];
for (const key of ["C", "D"]) {
  const m = json(".private/capture/hue161/" + key + ".json"),
    index = key === "C" ? 0 : 1;
  assert.equal(m.input, sha(chart));
  const [HueVsHue, HueVsSaturation, HueVsLight] = m.all;
  const l = layer(1, {
    Model: "OKLab",
    HueSoftness: 0,
    LumaSoftness: 0,
    Amount: 1,
    HueVsHue,
    HueVsSaturation,
    HueVsLight,
  });
  const flat = [
    [0, 50],
    [100, 50],
  ];
  assert.deepEqual(m.all[2], flat);
  assert.deepEqual(m.all[1 - index], flat);
  assert.deepEqual(
    m.all[index].map(([x, y]) => [Math.round(x), y]),
    [0, 3, 6, 10, 90, 94, 97, 100].map((x, j) => [
      x,
      j < 2 || j >= 6 ? (index ? 65 : 60) : 50,
    ]),
  );
  predictions[key] = { layer: l, hashes: calculate(src, l).map((a) => sha(a)) };
}
const lock = {
  input: sha(chart),
  cap151: sha(prior),
  candidate: sha(future),
  predictions,
  mechanism:
    "Reference red axis, cyclic 256-entry lookup and shared seam tangent, rotation 360*(y/100-.5), chroma gain y/50, CAP151 light gain and softness mix unchanged",
};
const path = dir + "hue-freeze.json";
if (process.argv.includes("--freeze")) {
  fs.writeFileSync(
    path,
    JSON.stringify({ ...lock, time: new Date().toISOString() }, null, 2),
    { flag: "wx" },
  );
  console.log(sha(read(path)));
} else {
  const { time, ...cached } = json(path);
  assert.deepEqual(lock, cached);
  const rows = [],
    states = {};
  for (const [tag, name] of Object.entries({
    A: "hue151-A",
    B: "hue151-B",
    C: "hue161-C",
    D: "hue161-D",
    live: "gate149-torn",
  })) {
    const { src, native, meta, cut, panel, r } = await receipt(name);
    const l =
      predictions[tag]?.layer ??
      json(".private/cap151/cross.json").cases[tag].g.layers[0];
    const all = controls(l);
    assert.deepEqual(panel.radio, ["1"]);
    assert.deepEqual(panel.numbers.slice(0, 4), [
      100,
      l.params.HueSoftness,
      l.params.LumaSoftness,
      l.params.Amount,
    ]);
    const points = panel.points.map(([x, y]) => [
      parseFloat(x),
      +(100 - parseFloat(y)).toFixed(tag === "live" ? 2 : 3),
    ]);
    assert.deepEqual(points, all.flat(1));
    const images = calculate(src, l),
      hashes = images.map((a) => sha(a));
    if (predictions[tag]) {
      assert.equal(meta.input, lock.input);
      assert.deepEqual(hashes, lock.predictions[tag].hashes);
      assert.ok(Date.parse(time) < Date.parse(r.attempts[0].started));
    } else {
      const c = old[tag];
      assert.deepEqual(
        [meta.input, meta.output, meta.state, hashes[0], hashes[1]],
        [c.input, c.output, c.state, c.baseNode, c.trialNode],
      );
    }
    const scores = images.map((b) => errors(native, b, cut));
    states[tag] = { meta, params: l.params, hashes, scores };
    if (predictions[tag]) {
      const sample = [...strips].flatMap((colors, j) =>
        colors.map((color, k) => {
          const i = 1920 * (28 + j * 25) + 4 * (12 + 24 * k);
          const [, a, b] = oklab(color),
            start = Math.hypot(a, b);
          const get = (d) => {
            const rgb = triple(d, i),
              [, u, v] = oklab(rgb);
            return {
              rgb,
              turn: (Math.atan2(a * v - b * u, a * u + b * v) * 180) / Math.PI,
              scale: Math.hypot(u, v) / start,
            };
          };
          return {
            j,
            k,
            color,
            native: get(native),
            candidate: get(images[2]),
            before: get(images[0]),
          };
        }),
      );
      save("hue-" + tag + "-profile", sample);
      states[tag].axis = sample.filter(
        (r) => [1, 4].includes(r.j) && [5, 9, 13].includes(r.k),
      );
    }
    console.log(
      tag,
      scores.map((x) => [x.mae.toFixed(3), x.max]),
    );
    rows.push({ images: [native, ...images], cut });
  }
  sheet("hue-compare", rows);
  save("hue", {
    ms: performance.now() - start,
    freeze: sha(read(path)),
    states,
  });
}
