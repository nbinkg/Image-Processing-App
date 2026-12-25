// Screening only. A matched numeric readback does not establish the
// semantics of the remaining controls or equivalence of a renderer.
import fs from "node:fs";
import { specs } from "../../app/src/spec.js";
import { catalog } from "../../app/src/recipes.js";
import { layer, graph, valid } from "../../app/src/graph.js";
import { sha, chart, png, digest } from "./paper.js";
import { outcome } from "./evaluate.js";
export function roster() {
  return fs
    .readFileSync("qa/v101/ledger117.md", "utf8")
    .split("\n")
    .filter((l) => /^\| \d+ /.test(l))
    .map((line) => {
      const [
          ,
          n,
          ref,
          dispatch,
          ,
          counts,
          slots,
          assets,
          legacy,
          fixture,
          gap,
        ] = line.split("|").map((s) => s.trim()),
        id = Number(n);
      const consumers = catalog
        .filter((p) => p.node.layers.some((l) => l.id === id && l.enabled))
        .map((p) => p.ref);
      if (specs[id].ref !== ref || consumers.length !== +counts.split("/")[0])
        throw Error("BLOCKED_LEDGER " + id);
      return {
        id,
        ref,
        dispatch,
        consumers,
        slots: +slots,
        assets: +assets,
        legacy,
        fixture,
        gap,
      };
    });
}
const aliases = {
  0: "Exposure",
  4: "Hue",
  6: "RR",
  7: "Gamma",
  9: "DarkKelvin",
  11: "Shift",
  14: "Red",
  25: "Radius",
  30: "Colors",
  33: "Scale",
  35: "Density",
  42: "Scale",
  44: "Scale",
  46: "GridX",
  49: "Scale",
  51: "Pinch",
  58: "Grain",
  63: "Scale",
  65: "Strength",
  68: "Length",
  72: "Radius",
  75: "Mix",
};
const clean = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
export function mapping(id, { probe: p, add }, paired = false) {
  if (!p) return null;
  if (id === 2 && p.points?.length === 3)
    return {
      key: "Master",
      from: [
        [0, 0],
        [100, 100],
      ],
      to: p.points.map(([x, y]) => [parseFloat(x), 100 - parseFloat(y)]),
    };
  const controls = specs[id].controls;
  const key =
    (!paired && aliases[id]) ||
    Object.keys(controls).find((k) =>
      [k, controls[k].label || ""].some((s) => clean(s) === clean(p.label)),
    );
  const c = controls[key];
  if (!c || c.type !== "number" || !valid(c, p.from) || !valid(c, p.to))
    return null;
  const f = add.state.controls[p.order].inputs.find((x) => x.type === "number");
  return {
    key,
    from: p.from,
    to: p.to,
    localDefault: layer(id).params[key],
    unit: c.unit,
    sameBounds: c.min === +f.min && c.max === +f.max,
  };
}
export function region(img, x, y, width, height) {
  if (x < 0 || y < 0 || x + width > img.width || y + height > img.height)
    throw Error("BLOCKED_REGION");
  const data = new Uint8ClampedArray(width * height * 4);
  for (let j = 0; j < height; j++) {
    const k = ((j + y) * img.width + x) * 4;
    data.set(img.data.subarray(k, k + 4 * width), 4 * j * width);
  }
  return { data, width, height };
}
// Center only. The side panels cover both ends at QA window width.
// A fractional canvas origin produces 513 columns in the CSS screenshot.
export function screen(id, paired = false) {
  const path = ".private/cap118/" + (paired ? "paired/" : "preview/") + id;
  if (!fs.existsSync(path + ".json")) return null;
  const r = JSON.parse(fs.readFileSync(path + ".json"));
  if (r.source !== sha(chart()) || r.ref !== specs[id].ref)
    throw Error("BLOCKED_IDENTITY");
  if (r.edit && (!r.probe || !r.add)) throw Error("BLOCKED_PROBE " + id);
  if (r.edit && typeof r.probe.from === "number") {
    for (const [frame, value] of [
      [r.add, r.probe.from],
      [r.edit, r.probe.to],
    ]) {
      const c = frame.state.controls[r.probe.order];
      if (
        c?.label !== r.probe.label ||
        Number(c.inputs.find((i) => i.type === "number")?.value) !== value
      )
        throw Error("BLOCKED_READBACK " + id);
    }
  }
  const map = mapping(id, r, paired);
  const cases = [];
  for (const phase of ["add", "edit"]) {
    const t = r[phase];
    if (!t) continue;
    const bytes = fs.readFileSync(path + "-" + phase + ".png");
    if (
      t.hash !== sha(bytes) ||
      t.state.layerState.length !== 1 ||
      t.state.maskCount ||
      t.state.layerState[0].name !== specs[id].name.toLowerCase() ||
      t.state.controls[0]?.text !== "Blend\nNormal" ||
      Number(t.state.controls[1]?.inputs[0]?.value) !== 100 ||
      t.state.layerState[0].eye !== "Hide layer" ||
      t.box.width !== 512 ||
      t.box.height !== 512
    )
      throw Error("BLOCKED_SCREEN " + id);
    const ref = png(bytes, bytes.readUInt32BE(16), bytes.readUInt32BE(20));
    const params = map
      ? { [map.key]: phase === "add" ? map.from : map.to }
      : {};
    cases.push({
      phase,
      ref: region(ref, 120 + Math.round(t.box.x % 1), 8, 272, 400),
      g: phase === "edit" && !map ? null : graph([layer(id, params)]),
      hash: t.hash,
      state: digest(t.state),
      stable: t.stable,
    });
  }
  return { probe: r.probe, map, cases, block: r.block };
}
function edges({ width: w, height: h, data: d }) {
  const a = new Float32Array(w * h);
  const v = (i) => (d[i] * d[i - (i % 4) + 3]) / 255;
  for (let y = 1; y < h; y++)
    for (let x = 1; x < w; x++) {
      const i = y * w + x,
        k = 4 * i;
      for (let c = k; c < k + 3; c++)
        a[i] += (Math.abs(v(c) - v(c - 4)) + Math.abs(v(c) - v(c - 4 * w))) / 6;
    }
  return a;
}
export function score(family, a, b, cut = a.height) {
  const m = outcome(a, b, cut),
    [l, r] = m.texture;
  const texture = Math.abs(r.rms - l.rms),
    lag = Math.max(Math.abs(l.lagX - r.lagX), Math.abs(l.lagY - r.lagY));
  // Never let invisible RGB decide visual priority. Keep raw block
  // error for diagnosing the decoder, and premultiplied stats for display.
  let visible = m.block;
  if (m.mae !== m.black || m.alpha) {
    function matte(img, bg) {
      const data = img.data.slice();
      for (let i = 0; i < data.length; i += 4) {
        const alpha = data[i + 3] / 255;
        for (let k = i; k < i + 3; k++)
          data[k] = Math.round(data[k] * alpha + bg * (1 - alpha));
        data[i + 3] = 255;
      }
      return { ...img, data };
    }
    visible = Math.max(
      ...[0, 255].map((bg) => outcome(matte(a, bg), matte(b, bg), cut).block),
    );
  }
  m.visibleBlock = visible;
  let mechanism, ratio;
  if (family === "grid" || family === "xung + biên") {
    const u = edges(a),
      v = edges(b);
    let sum = 0;
    for (let i = 0; i < a.width * cut; i++) sum += Math.abs(u[i] - v[i]);
    m.edgeDelta = sum / (a.width * cut);
    mechanism = "edge field";
    ratio = Math.max(m.edgeDelta / 8, visible / 32);
  } else if (family === "vân + alpha" || family === "màu + ô") {
    mechanism = "texture / density";
    ratio = Math.max(visible / 12, texture / 9, lag / 0.4);
  } else if (family === "alpha") {
    mechanism = "matte";
    ratio = Math.max(m.black, m.white) / 10;
  } else {
    mechanism = "tone / color";
    ratio = visible / 8;
  }
  if (m.alpha && m.maxAlpha > 4) {
    mechanism = "alpha";
    ratio = Math.max(2, ratio);
  }
  return {
    metrics: m,
    mechanism,
    priority: +ratio.toFixed(3),
    severity: ratio >= 2 ? "HIGH" : ratio >= 1 ? "REVIEW" : "LOW",
  };
}
