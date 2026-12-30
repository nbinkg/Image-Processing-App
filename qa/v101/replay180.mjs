// Requires CAP180 private receipts and git archive 654bcac app/src in .private/cap180/.
import fs from "node:fs";
import assert from "node:assert/strict";
import { encode } from "fast-png";
import { decode } from "fast-png";
import { assertReceipt } from "../../scripts/capture/series.js";
import { sha } from "../../scripts/capture/paper.js";
import { graph, layer, validate } from "../../app/src/graph.js";
import { render } from "../../app/src/render.js";
import { layer as prior } from "../../.private/cap180/app/src/graph.js";
import { render as before } from "../../.private/cap180/app/src/render.js";
const dir = ".private/cap180/",
  results = [];

async function get(tag) {
  const batch = fs.existsSync(
    ".private/capture/archive180-" + tag + "/manifest.json",
  )
    ? "archive180-" + tag
    : (fs.existsSync(".private/capture/rgb180-" + tag) ? "rgb" : "camera") +
      "180-" +
      tag;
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
const frozen = JSON.parse(fs.readFileSync(dir + "frozen.json")).rows;
const tags = [
  "shift",
  "flat",
  "negative",
  "camera",
  "flatcam",
  "camZ",
  "camY",
  "depth",
  "combo",
  "depth2",
  "zoom",
  "near",
  "testPortrait",
  "centers",
  "axes",
  "axis3",
  "axis4",
  "alphaPortrait",
  "clear",
  "screen",
];
if (process.argv.includes("--photo"))
  tags.push("shiftPhoto", "camPhoto", "depthPhoto", "transPhoto", "axesPhoto");
for (const tag of tags) {
  let { batch, src, d, m, a } = await get(tag);
  assert.deepEqual(
    [src.width, src.height, src.data.length],
    [480, m.size.excludedXYXY[3], d.length],
  );
  assert.equal(m.readback.maskCount, 0);
  assert.equal(a.numbers[0], 100);
  assert.equal(a.controls[0].text, "Blend\nNormal");
  let n = a.numbers,
    id = m.target.ids[0] === 7 ? 49 : n.length === 8 ? 40 : 52,
    archived = id === 49;
  let p =
    id === 40
      ? {
          RedX: n[1],
          BlueX: n[2],
          Stretch: n[3],
          CenterX: (1 + n[4]) / 2,
          CenterY: (1 - n[5]) / 2,
        }
      : id === 52
        ? {
            CameraZoom: n[1],
            FOV: n[2],
            CameraX: n[3],
            CameraY: n[4],
            RotateX: n[5],
            RotateY: n[6],
            RotateZ: n[7],
            BackgroundAlpha: n[8],
            Background: a.controls[8].inputs[0].value,
            DepthKey: a.toggles[0],
            DepthValue: n[9],
            DepthRange: n[10],
            DepthInvert: a.toggles[1],
          }
        : {
            InputX: (1 + n[1]) / 2,
            InputY: (1 - n[2]) / 2,
            CenterX: (1 + n[3]) / 2,
            CenterY: (1 - n[4]) / 2,
            Scale: 2 ** n[5],
            Rotation: n[6] > 180 ? n[6] - 360 : n[6],
            Axes: n[7],
            AxisAngle: n[8],
            Background: a.controls[8].inputs[0].value,
            BackgroundAlpha: n[9],
            Sampling: "Bilinear",
          };
  let l = layer(id, p, archived ? { archived: true } : {}),
    o = prior(
      id,
      id === 52
        ? {
            ...p,
            DepthValue: Math.max(0, Math.min(1, p.DepthValue)),
            DepthRange: Math.min(1, p.DepthRange),
          }
        : p,
      archived ? { archived: true } : {},
    );
  const g = graph([l]);
  validate(g);
  let old = before(src, graph([o])).data,
    fresh = render(src, g).data,
    h = m.size.excludedXYXY[1];
  if (tag.endsWith("Photo")) {
    const prediction = frozen.find((r) => r.batch === batch);
    assert.equal(sha(fresh), prediction.rgba, tag);
    assert.equal(m.input.sha256, prediction.input);
  }
  let A = score(d, old, h),
    B = score(d, fresh, h);
  console.log(
    tag,
    A.visible,
    "->",
    B.visible,
    B.maxV,
    B.over2,
    B.over10,
    "α",
    B.alphaMAE,
    B.alphaMax,
  );
  let bytes = new Uint8Array(480 * 3 * h * 4);
  for (let [k, im] of [d, old, fresh].entries())
    for (let y = 0; y < h; y++)
      bytes.set(im.subarray(y * 1920, (y + 1) * 1920), y * 5760 + k * 1920);
  fs.writeFileSync(
    dir + tag + ".png",
    encode({ width: 1440, height: h, data: bytes }),
  );
  results.push({
    tag,
    batch,
    frame: m.readback.frame,
    id,
    version: l.operatorVersion,
    input: m.input.sha256,
    state: m.expectedState,
    native: m.output.sha256,
    width: 480,
    height: src.height,
    cut: h,
    raw: a.numbers,
    params: p,
    previous: A,
    current: B,
    rgba: sha(fresh),
  });
}
fs.writeFileSync(
  dir + (process.argv.includes("--photo") ? "results.json" : "charts.json"),
  JSON.stringify(results, null, 2),
);
