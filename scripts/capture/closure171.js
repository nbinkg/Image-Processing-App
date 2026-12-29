// CAP171, private offline replay. Read immutable receipts, never capture or change Raster.
import fs from "node:fs";
import assert from "node:assert/strict";
import { createCanvas, ImageData } from "@napi-rs/canvas";
import { decode } from "fast-png";
import { png, sha } from "./paper.js";
import { get, aba, matte, matteStats } from "./closure170.js";
import { read, json, triple } from "./color161.js";
import { chart147 } from "./chart147.js";
import { graph, layer } from "../../app/src/graph.js";
import { render } from "../../app/src/render.js";

const dir = ".private/cap171/",
  root = ".private/capture/",
  refs = [];
const old = json("qa/v101/ledger170.json");
const start = performance.now();
fs.mkdirSync(dir, { recursive: true });
function board(file, cut, tiles) {
  const canvas = createCanvas(480 * tiles.length, cut + 24),
    ctx = canvas.getContext("2d");
  ctx.fillStyle = "#1c1c1c";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.font = "13px sans-serif";
  ctx.fillStyle = "#fff";
  for (const [j, [label, pixels]] of tiles.entries()) {
    ctx.fillText(label, j * 480 + 8, 17);
    ctx.putImageData(
      new ImageData(
        new Uint8ClampedArray(pixels.slice(0, cut * 1920)),
        480,
        cut,
      ),
      480 * j,
      24,
    );
  }
  fs.writeFileSync(dir + file + ".png", canvas.toBuffer("image/png"));
}
async function load(batch, id) {
  const data = await get(batch, id, refs),
    { r, cut } = data;
  assert.equal(r.status, "COMPLETE");
  assert.equal(cut, r.input.height === 640 ? 500 : 216);
  assert.equal(r.readback.maskCount, 0);
  const pin = old.native.receipts.find((x) => x.batch === batch && x.id === id);
  if (pin) {
    const { fresh, ...meta } = pin;
    assert.deepEqual(refs.at(-1), meta);
  }
  return data;
}
const delta = (a, b) => Math.max(...a.map((x, i) => Math.abs(x - b[i])));
function coverage(s, off, d) {
  let sum = 0,
    n = 0;
  for (let j = 0; j < 3; j++) {
    const v = off[j] - s[j];
    sum += v * (d[j] - s[j]);
    n += v * v;
  }
  return n < 400 ? null : sum / n;
}
// Only compare like-sized CSS previews to one another. They are not PNG export receipts.
function keyPreview() {
  const pairs = {};
  for (const folder of ["relative170-zero", "relative170"]) {
    const entries = json(root + folder + "/aba.json");
    aba(entries);
    for (const item of entries.slice(0, 2)) {
      assert.deepEqual(item.s.numbers, [
        100,
        1,
        0.78,
        0,
        0.27,
        0.09,
        folder.endsWith("zero") ? 0 : 0.5,
        0,
        0,
      ]);
      const bytes = read(root + folder + "/" + item.color.slice(1) + ".png");
      assert.equal(sha(bytes), item.hashes[0]);
      (pairs[item.color] ??= []).push(png(bytes, 481, 320, true).data);
    }
  }
  const factory = read(root + "half170/preview.png");
  assert.equal(
    sha(factory),
    json(root + "half170/manifest.json").cases[0].readback.preview,
  );
  const fromFactory = png(factory, 481, 320, true).data;
  const [zero, half] = pairs["#73ff00"],
    [otherZero, otherHalf] = pairs["#00ff00"];
  let typedChanged = 0,
    sameZero = 0,
    differentDeltas = 0,
    peak = 0;
  for (let i = 0; i < 481 * 216 * 4; i += 4) {
    const diff = (a, b) => delta(triple(a, i), triple(b, i));
    typedChanged += diff(half, fromFactory) > 0;
    if (diff(zero, otherZero)) continue;
    sameZero++;
    const d = diff(half, otherHalf);
    differentDeltas += d > 1;
    peak = Math.max(peak, d);
  }
  const prior = old.states["75-ui1"].preview;
  assert.deepEqual(
    [sameZero, differentDeltas, peak],
    [prior.sameZero, prior.differentDeltas, prior.peak],
  );
  return { typedChanged, sameZero, differentDeltas, peak };
}
async function polaroid() {
  const zero = await load("key171-75", "despill0"),
    one = await load("blind170-75", "photo");
  const { src, cut, r } = zero,
    scanSHA = r.readback.assets[1].sha;
  const raw = read(".private/cap128/assets/" + scanSHA),
    scan = decode(raw);
  assert.equal(sha(raw), scanSHA);
  assert.equal(sha(scan.data), old.states["75-ui1"].validation.decoded);
  const prior = one.r.readback;
  assert.equal(sha(src.data), sha(one.src.data));
  assert.deepEqual(r.readback.panels[1].points.slice(0, 3), [
    ["0%", "100%"],
    ["58.88%", "54.21%"],
    ["100%", "0%"],
  ]);
  assert.deepEqual(r.input, one.r.input);
  assert.deepEqual(r.target.ids, [1]);
  assert.deepEqual(r.readback.layerState, prior.layerState);
  assert.deepEqual(r.readback.assets, prior.assets);
  assert.equal(r.readback.frame, prior.frame);
  assert.deepEqual(
    prior.panels[1].numbers,
    [100, 1, 0.78, 0, 0.27, 0.09, 1, 0, 0],
  );
  assert.deepEqual(r.readback.panels[1], {
    ...prior.panels[1],
    numbers: [100, 1, 0.78, 0, 0.27, 0.09, 0, 0, 0],
  });
  const snap = json(root + "key171-75/aba.json");
  assert.deepEqual(snap.slice(0, 3), json(root + "blind170-75/aba.json"));
  assert(snap.every((p) => p.color === "#73ff00"));
  assert.deepEqual(aba(snap), [
    prior.preview,
    r.readback.preview,
    prior.preview,
    r.readback.preview,
  ]);
  const disabled = json(root + "key171-75/off.json");
  assert.deepEqual(disabled[0].s, { ...snap[1].s, toggles: [false, false] });
  assert.deepEqual(disabled[1].s, snap[1].s);
  assert.deepEqual(disabled[1].hashes, snap[1].hashes);
  for (const [name, hash] of [
    ["0", snap[1].hashes[0]],
    ["1", snap[0].hashes[0]],
    ["OFF", disabled[0].hashes[0]],
  ]) {
    const bytes = read(root + "key171-75/preview" + name + ".png");
    assert.equal(sha(bytes), hash);
  }
  // OFF on this photo is a sampled control, not a native export. No CSS to PNG substitution.
  const off = matte(src, scan, [0.27, 0.09, 0], "off"),
    stats = {},
    cases = [];
  for (const [batch, z] of [
    ["photoD0", zero],
    ["photoD1", one],
    ["off", await load("stock168-75", "75-ui1-keyoff")],
    ["base", await load("key169", "despill0")],
    ["cross", await load("key170", "cross")],
    ["half", await load("half170", "half")],
    ["fullDose", await load("stock168-75", "75-ui1-chart")],
  ]) {
    const p = z.r.readback.panels[1],
      args = p.numbers.slice(4, 7);
    assert.deepEqual(p, {
      ...prior.panels[1],
      numbers: [100, 1, 0.78, 0, ...args, 0, 0],
      toggles: [batch !== "off", false],
    });
    assert.equal(z.r.readback.assets[1].sha, scanSHA);
    const before = matte(z.src, scan, args, batch === "off" ? "off" : "chroma");
    const trial = matte(
      z.src,
      scan,
      args,
      batch === "off" ? "off" : "beforeCurve",
    );
    const a = matteStats(z.native, before, z.cut),
      b = matteStats(z.native, trial, z.cut);
    stats[batch] = {
      before: a.stats,
      trial: b.stats,
      beforeSHA: sha(before),
      trialSHA: sha(trial),
    };
    if (batch.startsWith("photo")) {
      cases.push({ before, trial });
      board(
        batch,
        cut,
        [
          ["Effect.app " + batch, z.native],
          ["CAP170 post-curve gate", before],
          ["CAP171 pre-curve gate", trial],
        ].map(([n, data]) => [n, matteStats(z.native, data, z.cut).black]),
      );
    }
  }
  const columns = {},
    samples = [];
  let alphaChanges = 0;
  for (let i = 0; i < 1920 * cut; i += 4) {
    const x = (i / 4) % 480,
      y = Math.floor(i / 1920);
    alphaChanges += zero.native[i + 3] !== one.native[i + 3];
    if (zero.native[i + 3] !== 255 || off[i + 3] !== 255) continue;
    const [source, control, d0, d1, post, pre] = [
      src.data,
      off,
      zero.native,
      one.native,
      cases[0].before,
      cases[0].trial,
    ].map((d) => triple(d, i));
    if (![84, 85, 200, 393, 394, 395, 396, 397, 401].includes(x)) continue;
    const row = (columns[x] ??= {
      n: 0,
      post20: 0,
      pre20: 0,
      sameOff: 0,
      maxOff: 0,
      maxPost: 0,
      maxPre: 0,
    });
    row.n++;
    row.post20 += delta(d0, post) > 20;
    row.pre20 += delta(d0, pre) > 20;
    row.maxPost = Math.max(row.maxPost, delta(d0, post));
    row.maxPre = Math.max(row.maxPre, delta(d0, pre));
    row.maxOff = Math.max(row.maxOff, delta(d0, control));
    row.sameOff += delta(d0, control) <= 2;
    if (y === 172)
      samples.push({
        x,
        y,
        source,
        control,
        d0,
        d1,
        post,
        pre,
        projected: coverage(source, control, d0),
      });
  }
  return {
    scanSHA,
    offSHA: sha(off),
    stats,
    alphaChanges,
    columns,
    samples,
    disabledPreview: disabled[0].hashes[0],
    relativePreview: keyPreview(),
  };
}

async function exposure() {
  const oldGamma = await load("tone147-old", "B"),
    pair = await load("precision171", "pair");
  const { native, r, src, cut } = pair,
    live = r.readback;
  assert.deepEqual(r.input, oldGamma.r.input);
  assert.equal(sha(chart147()), r.input.sha256);
  assert.deepEqual(r.target.ids, [1, 0]);
  assert.deepEqual(
    live.layerState,
    Array(2).fill({
      name: "exposure",
      eye: "Hide layer",
      group: false,
      masks: 0,
    }),
  );
  assert.equal(
    oldGamma.r.output.sha256,
    "98728940a873e8f63700f96d580f54a4b40c71f791373420e93103fde1c57d8b",
  );
  const probes = json(root + "precision171/aba.json");
  for (const [tag, key] of Object.entries({
    base: "source",
    zero: "zero",
    minus: "minus",
    combined: "stack",
    control: "control",
    restored: "restore",
  }))
    assert.equal(
      sha(read(root + "precision171/" + tag + ".png")),
      probes[key][0],
    );
  const standard = oldGamma.r.readback.panels[1];
  function normalize(panel) {
    const o = structuredClone(panel);
    assert.deepEqual(o.numbers, [100, o.numbers[1], 1, 0, 0, 0]);
    assert.deepEqual(o.checks, [false, false]);
    for (const c of o.controls)
      for (const f of c.inputs)
        if (["number", "range"].includes(f.type)) {
          if (c.label === "exposure") {
            assert.equal(+f.value, o.numbers[1]);
            f.value = 0;
          } else f.value = +f.value;
        }
    o.numbers[1] = 0;
    return o;
  }
  for (const [p, v] of [
    [probes.zeroPanel, 0],
    [live.panels[1], -1],
    [live.panels[0], 1],
  ]) {
    assert.equal(p.numbers[1], v);
    assert.deepEqual(normalize(p), normalize(standard));
  }
  assert.deepEqual(probes.minus, probes.control);
  assert.deepEqual(probes.source, probes.zero);
  assert.deepEqual(probes.stack, probes.restore);
  assert.equal(probes.restore[0], live.preview);
  for (const h of [
    probes.source,
    probes.zero,
    probes.minus,
    probes.stack,
    probes.restore,
    probes.control,
  ])
    assert.equal(new Set(h).size, 1);
  const js = (...stops) =>
    render(
      src,
      graph(
        stops.map((Exposure) =>
          layer(3, {
            Exposure,
            Gamma: 1,
            GamutMapping: 0,
            Reinhard: false,
            ShowClipping: false,
          }),
        ),
      ),
    ).data;
  assert.equal(sha(js(0)), sha(src.data));
  assert.equal(standard.numbers[1], 1.47);
  assert.equal(
    sha(js(1.47).subarray(0, cut * 1920)),
    sha(oldGamma.native.subarray(0, cut * 1920)),
  );
  const even = Uint8ClampedArray.from(src.data, (v, i) =>
    i % 4 === 3 ? v : v / 2,
  );
  const model = {
    retained: src.data,
    even: even.map((x, i) => (i % 4 === 3 ? x : 2 * x)),
    up: Uint8ClampedArray.from(src.data, (x, i) =>
      i % 4 === 3 ? x : 2 * Math.round(x / 2),
    ),
    js: js(-1, 1),
  };
  const stats = {};
  for (const [id, buf] of Object.entries(model)) {
    const row = (stats[id] = {
      rampMismatch: 0,
      oddMismatch: 0,
      evenMismatch: 0,
      unclipped: 0,
      bad: 0,
      allBad: 0,
      max: 0,
    });
    for (let i = 0; i < 1920 * cut; i += 4) {
      assert.equal(native[i + 3], 255);
      assert.equal(src.data[i + 3], 255);
      const err = delta(triple(native, i), triple(buf, i));
      row.max = Math.max(row.max, err);
      row.allBad += err !== 0;
      if (Math.max(...triple(src.data, i)) <= 253) {
        row.unclipped++;
        row.bad += err !== 0;
      }
    }
    for (let x = 1; x <= 253; x++) {
      const i = (160 * 480 + x) * 4;
      assert(triple(src.data, i).every((c) => c === x));
      if (delta(triple(native, i), triple(buf, i))) {
        row.rampMismatch++;
        row[x % 2 ? "oddMismatch" : "evenMismatch"]++;
      }
    }
  }
  board("precision", cut, [
    ["Native -1 then +1 EV", native],
    ["Raster JS", model.js],
    ["8-bit half-up model", model.up],
  ]);
  return {
    stats,
    sourcePreview: probes.source[0],
    zeroPreview: probes.zero[0],
    jsSHA: sha(model.js),
    codes: Array.from({ length: 256 }, (_, x) => native[(160 * 480 + x) * 4]),
  };
}
const key = await polaroid(),
  middle = performance.now(),
  ev = await exposure(),
  end = performance.now();
const result = {
  refs,
  key,
  ev,
  ms: { polaroid: middle - start, exposure: end - middle },
};
console.log(
  JSON.stringify({
    key: key.columns[395],
    y172: key.samples.find((s) => s.x === 395),
    ev: ev.stats,
    ms: result.ms,
  }),
);
fs.writeFileSync(dir + "results.json", JSON.stringify(result, null, 2));
