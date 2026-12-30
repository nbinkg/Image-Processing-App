// Requires CAP181 private receipts and git archive 5e32b88 app/src in .private/cap181/.
import fs from "node:fs";
import assert from "node:assert/strict";
import { encode } from "fast-png";
import { decode } from "fast-png";
import { assertReceipt } from "../../scripts/capture/series.js";
import { sha } from "../../scripts/capture/paper.js";
import { graph, layer, validate } from "../../app/src/graph.js";
import { render } from "../../app/src/render.js";
import { layer as prior } from "../../.private/cap181/app/src/graph.js";
import { render as before } from "../../.private/cap181/app/src/render.js";
const dir = ".private/cap181/",
  results = [];

async function get(tag) {
  const batch = "group181-" + tag;
  const { dir, check } = await import(
    "../../scripts/capture/pink131.js?batch=" + batch
  );
  const m = JSON.parse(fs.readFileSync(dir + "/manifest.json")).cases[0],
    read = (f) => fs.readFileSync(dir + "/" + f),
    out = read(m.output.file),
    input = read(m.input.file);
  assertReceipt(m, out, check);
  assert.equal(m.status, "COMPLETE");
  assert.equal(sha(input), m.input.sha256);
  assert.equal(sha(out), m.output.sha256);
  const src = decode(input),
    native = decode(out);
  assert.equal(sha(native.data), m.output.rgba);
  return {
    batch,
    src: { ...src, data: new Uint8ClampedArray(src.data) },
    d: native.data,
    m,
    a: m.readback.panels[m.target.ids[0]],
  };
}

function score(d, o, h) {
  let ec = 0,
    ea = 0,
    m = 0,
    a = 0,
    b = 0,
    n = 0,
    v = 0,
    maxV = 0;
  for (let i = 0; i < 480 * h * 4; i += 4) {
    let e = 0;
    for (let k = 0; k < 3; k++) {
      let diff = Math.abs(d[i + k] - o[i + k]);
      ec += diff;
      m = Math.max(m, diff);
      for (let c of [0, 255]) {
        let t =
          Math.abs((d[i + k] - c) * d[i + 3] - (o[i + k] - c) * o[i + 3]) / 255;
        v += t;
        e = Math.max(e, t);
      }
    }
    let q = Math.abs(d[i + 3] - o[i + 3]);
    ea += q;
    a = Math.max(a, q);
    maxV = Math.max(maxV, e);
    if (e > 2) b++;
    if (e > 10) n++;
  }
  let f = 480 * h;
  return {
    mae: +(ec / f / 3).toFixed(4),
    max: m,
    alphaMAE: +(ea / f).toFixed(4),
    alphaMax: a,
    visible: +(v / f / 6).toFixed(4),
    maxV: +maxV.toFixed(2),
    over2: b,
    over10: n,
  };
}
const start = performance.now();
const tags =
  "axis mask maskrev ell iris pupil dof realBokeh pt pt6 slit few pent donut ptmask pointTallPhoto maskTallPhoto hole annulusTest grid straight flat guide aspect mesh uv zoom vertical shift spin affine random luma meshPhoto affinePhoto gridPhoto dofPhoto lensPhoto lockPhoto annulusPhoto pupilPhoto".split(
    " ",
  );
for (const tag of tags) {
  const { batch, src, d, m, a } = await get(tag);
  const [, , w, h] = m.size.excludedXYXY,
    H = m.size.excludedXYXY[1];
  assert.equal(m.readback.maskCount, 0);
  assert.deepEqual([w, h], [src.width, src.height]);
  assert.equal(a.controls[0].text, "Blend\nNormal");
  const n = a.numbers,
    b = a.toggles;
  assert.equal(n[0], 100);
  const id = n.length === 17 ? 66 : 35;
  const params =
    id === 66
      ? {
          CenterX: n[1],
          CenterY: -n[2],
          Radius: n[3],
          Aspect: n[4],
          Rotation: n[5],
          Feather: n[6],
          Strength: n[7],
          Samples: n[8],
          Blades: n[9],
          Roundness: n[10],
          BladeRotation: n[11],
          ApertureFeather: n[12],
          Anamorphic: n[13],
          Catadioptric: n[14],
          InvertMask: b[0],
        }
      : {
          Density: n[1],
          Aspect: n[2],
          Seed: n[3],
          UVx: n[13],
          UVy: n[14],
          StretchX: 2 ** n[15],
          StretchY: 2 ** -n[16],
          Rotate: n[17],
          Variation: n[18],
          Stroke: n[22],
          Gap: n[23],
          MarkerSize: n[24],
          MarkerStroke: n[25],
          Color: a.controls[28].inputs[0].value,
          MarkerColor: a.controls[32].inputs[0].value,
          ShowHidden: b[2],
          ShowVisible: b[3],
        };
  if (id === 35) {
    assert.equal(a.controls[26].text, "Stroke mode\nLattice");
    assert.equal(a.controls[30].text, "Marker shape\nPlus");
    assert.deepEqual([n[4], n[5], n[11], n[26], n[30]], [0, 0, 0, 0, 0]);
  }
  const node = layer(id, params, { uid: "probe" }),
    g = graph([node]);
  validate(g);
  const debug =
    id === 66 && (b[1] || b[2])
      ? { uid: "probe", key: b[1] ? "PreviewFocus" : "PreviewAperture" }
      : null;
  const tick = performance.now(),
    after = render(src, g, null, {}, debug).data;
  const took = performance.now() - tick;
  // The old Add is a reference look only. Several native controls had no old unit.
  const old = before(
    src,
    graph([prior(id, {}, { uid: "probe" })]),
    null,
    {},
    debug,
  ).data;
  const now = score(d, after, H);
  if (id === 66 && !debug && tag !== "annulusPhoto" && tag !== "pupilPhoto")
    assert.ok(now.max <= 4, tag + JSON.stringify(now));
  const path = dir + tag + ".png",
    width = 3 * w;
  const data = new Uint8Array(width * H * 4);
  for (let y = 0; y < H; y++)
    for (const [j, im] of [d, old, after].entries())
      data.set(
        im.subarray(y * w * 4, (y + 1) * w * 4),
        (y * width + j * w) * 4,
      );
  fs.writeFileSync(path, encode({ width, height: H, data }));
  results.push({
    tag,
    id,
    source: sha(src.data),
    native: m.output.sha256,
    params,
    debug,
    height: H,
    beforeAdd: score(d, old, H),
    now,
    rgba: sha(after),
    ms: took,
  });
  console.log(tag, now.mae, now.max, now.over10, Math.round(took));
}
fs.writeFileSync(
  dir + "groupB.json",
  JSON.stringify({ ms: performance.now() - start, results }, null, 2),
);
