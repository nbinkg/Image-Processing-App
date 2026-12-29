// git archive 4c1071b app/src | tar x -C .private/cap179
import fs from "node:fs";
import assert from "node:assert/strict";
import { encode } from "fast-png";
import { receipt } from "../../scripts/capture/color161.js";
import { sha } from "../../scripts/capture/paper.js";
import { get } from "../../scripts/capture/closure170.js";
import { graph, layer } from "../../app/src/graph.js";
import { render } from "../../app/src/render.js";
import { wheelHex } from "../../app/src/tone.js";
import { layer as prior } from "../../.private/cap179/app/src/graph.js";
import { render as before } from "../../.private/cap179/app/src/render.js";
const dir = ".private/cap179/",
  rows = [],
  refs = [],
  start = performance.now();
function read(id, panel, raw = false) {
  const n = panel.numbers;
  assert.equal(n[0], 100);
  if (id === 0) {
    const params = {
      BlackShadow: n[25],
      ShadowLight: n[26],
      LightHighlight: n[27],
      HighlightSpecular: n[28],
      Falloff: n[29],
      Strength: n[30],
    };
    assert.deepEqual(panel.checks, [false]);
    for (const [i, key] of [
      "Tint",
      "Blacks",
      "Shadows",
      "Mids",
      "Highlights",
      "Specular",
    ].entries()) {
      const j = 4 * i + 1;
      params[key] = wheelHex(n[j + 1], n[j]);
      if (raw) (params.Wheels ??= {})[key] = [n[j + 1], n[j]];
      params[i ? key + "EV" : "Exposure"] = n[j + 2];
      params[i ? key + "Sat" : "Saturation"] = n[j + 3];
    }
    return params;
  }
  assert.ok(["0", "1"].includes(panel.radio[0]));
  const params = {
    Model: panel.radio[0] === "0" ? "HSV" : "OKLab",
    HueSoftness: n[1],
    LumaSoftness: n[2],
    Amount: n[3],
  };
  const pts = panel.points.map(([x, y]) => [
    parseFloat(x),
    +(100 - parseFloat(y)).toFixed(5),
  ]);
  for (const k of ["HueVsHue", "HueVsSaturation", "HueVsLight"]) {
    const end = pts.findIndex((p) => p[0] === 100);
    assert.ok(end > 0);
    params[k] = pts.splice(0, end + 1);
  }
  assert.equal(pts.length, 0);
  return params;
}
function metrics(native, data, cut) {
  let sum = 0,
    max = 0,
    over2 = 0,
    over5 = 0;
  for (let i = 0; i < cut * 1920; i += 4) {
    assert.equal(native[i + 3], data[i + 3]);
    let peak = 0;
    for (let j = i; j < i + 3; j++) {
      let e = Math.abs(native[j] - data[j]);
      sum += e;
      peak = Math.max(peak, e);
    }
    max = Math.max(peak, max);
    over2 += peak > 2;
    over5 += peak > 5;
  }
  return { mae: +(sum / cut / 1440).toFixed(5), max, over2, over5 };
}
function check(batch, { src, native, panel, cut }) {
  const id = batch.startsWith("grade") ? 0 : 1,
    params = read(id, panel, true);
  const old = before(src, graph([prior(id, read(id, panel))])).data;
  const current = render(src, graph([layer(id, params)])).data;
  const fresh = metrics(native, current, cut),
    previous = metrics(native, old, cut);
  console.log(
    batch,
    previous.mae,
    fresh.mae,
    fresh.max,
    fresh.over2,
    fresh.over5,
  );
  rows.push({ batch, params, previous, fresh, hash: sha(current) });
  const width = 1440,
    data = new Uint8Array(cut * width * 4);
  [native, old, current].forEach((a, j) => {
    for (let y = 0; y < cut; y++)
      data.set(a.subarray(1920 * y, 1920 * (y + 1)), (width * y + 480 * j) * 4);
  });
  fs.writeFileSync(dir + batch + ".png", encode({ width, height: cut, data }));
}
const list = [
  "grade139-heat",
  "grade139-sat0",
  "grade139-satPhoto",
  "grade139-fight",
  "grade140-full",
  "grade140-half",
  "grade169-shadow",
  "grade170-shadow",
  "grade170-blind",
  "grade174-shadow",
  "grade177-shadow",
  "grade178-global",
  "grade178-highlight",
  "grade178-photo",
  "grade179-cross",
  "hue151-A",
  "hue151-B",
  "hue161-C",
  "hue161-D",
  "hue169-C",
  "hue169-D",
  "hue174-hsv100",
  "hue174-hsv50",
  "hue174-oklab50",
  "hue177-oklab100",
  "hue178-chart",
  "hue178-photo",
  "gate149-torn",
  ...["base", "hsv", "lsoft", "rotate", "rotateSoft", "rotateHSV"].map(
    (s) => "hue179-" + s,
  ),
];
if (process.argv.includes("--photos"))
  list.push("grade179-photo", "hue179-HSVWheelPhoto", "hue179-OKLABPhoto");
for (const batch of list) {
  const entry = await receipt(batch);
  refs.push(entry.meta);
  check(batch, entry);
  if (/179-.*photo$/i.test(batch)) {
    const lock = JSON.parse(fs.readFileSync(dir + "frozen.json")).rows.find(
      (r) => r.batch === batch,
    );
    assert.equal(
      sha(
        fs.readFileSync(".private/capture/" + batch + "/" + entry.r.input.file),
      ),
      lock.input,
    );
    assert.deepEqual(
      layer(lock.operator, rows.at(-1).params).params,
      lock.params,
    );
    assert.equal(rows.at(-1).hash, lock.rgba);
  }
}
const [a, b] = await Promise.all(
  [6, 7].map((i) => get("stock167-full-15", "15-prefix" + i + "-photo", refs)),
);
assert.deepEqual(a.r.input, b.r.input);
assert.deepEqual(b.r.target.ids, [...a.r.target.ids, 4]);
for (const i of a.r.target.ids)
  assert.deepEqual(a.r.readback.panels[i], b.r.readback.panels[i]);
check("riso-prefix", {
  src: { ...a.src, data: a.native },
  native: b.native,
  panel: b.r.readback.panels[4],
  cut: 400,
});
fs.writeFileSync(
  dir + "results.json",
  JSON.stringify({ rows, refs, ms: performance.now() - start }, null, 2),
);
