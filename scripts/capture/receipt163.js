// Local replay only. Freeze the same #75 state for both aspect ratios.
// Run with --chart first. No downloads and no changes to earlier manifests.
import fs from "node:fs";
import assert from "node:assert/strict";
import { createCanvas, ImageData } from "@napi-rs/canvas";
import { sha, png, digest } from "./paper.js";
import { assertReceipt } from "./series.js";
import { decodeMix } from "./mixStock.js";
import { graph, layer } from "../../app/src/graph.js";
import { render } from "../../app/src/render.js";
import { resolveFactory } from "../../app/src/recipes.js";
const root = ".private/cap163/",
  read = (f) => fs.readFileSync(f),
  load = (f) => JSON.parse(read(f));
const slot = "s4f5c52f94d06",
  hash = "8b6557e2c4897ff90a744125f91c6e9e6afd9fa2e5de9996907fc9748790c845";
const scan = await decodeMix(hash),
  key = "stock:sha256:" + hash;
const base =
  await import("../../.private/cap163/3fa1386c250c9117ae25bdcd4ba74012cf45c64f/app/src/recipes.js");
const mix = (fn) =>
  fn("preset:receipt scans").node.layers.find((x) => x.slot === slot);
const prior = mix(base.resolveFactory);
const frozen = layer(
  75,
  {
    Source: "Scan",
    Scan: key,
    Fit: "Tile",
    Zoom: 1.92,
    Mix: 0.52,
    Rotation: 0,
    InternalBlend: "Screen",
    High: 0.7009,
    Shoulder: 0.42855,
    UnderShoulder: 0,
    Key: "#00c745",
    Tolerance: 0.05,
    Softness: 0.1,
    Despill: 1,
  },
  { operatorVersion: 6, slot },
);
const fresh = mix(resolveFactory);
if (process.argv.includes("--factory"))
  assert.deepEqual(fresh, {
    ...frozen,
    params: { ...frozen.params, Zoom: 1.46 },
  });
else assert.deepEqual(fresh, prior);
const locked = { hash, decoded: sha(scan.data), prior, candidate: frozen };
const file = root + "receipt-freeze.json";
if (fs.existsSync(file)) assert.deepEqual(load(file), locked);
else
  fs.writeFileSync(file, JSON.stringify(locked, null, 2) + "\n", {
    flag: "wx",
  });
const list = ["mix142-12"];
if (!process.argv.includes("--chart"))
  list.push("receipt163", "receipt163still");
for (const batch of list) {
  const { dir, check } = await import("./pink131.js?batch=" + batch);
  const m = load(dir + "/manifest.json");
  const still = batch === "receipt163still",
    zoom = still ? 1.46 : 1.92;
  const candidate = { ...frozen, params: { ...frozen.params, Zoom: zoom } };
  assert.deepEqual(
    m.cases.map((c) => c.input.height),
    still ? [320, 640] : batch === "mix142-12" ? [320] : [640],
  );
  for (const r of m.cases) {
    const h = r.input.height,
      cut = h === 320 ? 216 : 500;
    assert.equal(r.status, "COMPLETE");
    const bytes = (f) => {
      const b = read(dir + "/" + f.file);
      assert.equal(sha(b), f.sha256);
      return b;
    };
    const raw = bytes(r.output),
      src = png(bytes(r.input), 480, h),
      native = png(raw, 480, h);
    assertReceipt(r, raw, check);
    assert.equal(r.input.crop, "full");
    assert.deepEqual(r.target.ids, [10]);
    assert.deepEqual(r.output.excludedXYXY, [0, cut, 480, h]);
    assert.equal(sha(native.data), r.output.rgba);
    const s = r.readback,
      p = s.panels[10],
      a = s.assets[10];
    assert.deepEqual([a.sha, a.image, a.url], [hash, [1920, 1254], p.file]);
    assert.equal(s.layerState[10].name, "layer mix");
    assert.equal(s.frame, still ? "0:02.1" : "0:00.2");
    assert.deepEqual(p.numbers, [100, 0.52, zoom, 0, 0.05, 0.1, 1, 0, 0]);
    assert.deepEqual(p.radio, ["2"]);
    assert.deepEqual(p.toggles, [false, false]);
    assert.equal(p.controls[0].text, "Blend\nNormal");
    assert.equal(p.controls[4].text, "Blend mode\nScreen");
    assert.deepEqual(p.points.flat(), [
      "0%",
      "100%",
      "100%",
      "0%",
      "0%",
      "100%",
      "100%",
      "100%",
      "0%",
      "100%",
      "70.09%",
      "14.29%",
    ]);
    assert.match(p.details[1], /ChannelGray/);
    assert.match(p.details[3], /MatteNone/);
    if (batch === "mix142-12") {
      const [a, b, c] = load(dir + "/one.json");
      assert.deepEqual(a, c);
      assert.equal(a.preview, s.preview);
      assert.notEqual(a.preview, b.preview);
      assert.equal(load(dir + "/chart-extras10.json").key, "#00c745");
    } else {
      const { extra, probes } = load(
        dir + (h === 320 ? "/chart-aba.json" : "/photo-aba.json"),
      );
      assert.deepEqual(probes[0], probes[2]);
      assert.equal(probes[0].previews[0], s.preview);
      assert.notEqual(probes[0].previews[0], probes[1].previews[0]);
      assert.equal(extra.key, "#00c745");
      const panel = load(".private/capture/mix142-12/pink.json").panels[10];
      panel.numbers[2] = zoom;
      assert.deepEqual(p, panel);
    }
    const images = [native],
      result = {
        id: r.id,
        source: r.input.sha256,
        native: r.output.sha256,
        frame: s.frame,
        state: r.expectedState,
        cut,
        scan: hash,
        graph: digest(candidate),
      };
    for (const [k, l] of Object.entries({
      old: prior,
      v4: { ...candidate, operatorVersion: 4 },
      v6: candidate,
    })) {
      const im = render(src, graph([l]), null, { [key]: scan });
      let error = 0,
        max = 0,
        overOne = 0,
        above = 0;
      for (let i = 0; i < 480 * cut * 4; i += 4) {
        const y =
          0.299 * src.data[i] +
          0.587 * src.data[i + 1] +
          0.114 * src.data[i + 2];
        let d = 0;
        for (let j = i; j < i + 3; j++) {
          const e = Math.abs(im.data[j] - native.data[j]);
          error += e;
          d = Math.max(d, e);
        }
        assert.equal(im.data[i + 3], native.data[i + 3]);
        max = Math.max(max, d);
        if (d > 1) {
          overOne++;
          if (y >= 0.7009 * 255) above++;
        }
      }
      result[k] = {
        rgba: sha(im.data),
        mae: error / (480 * cut * 3),
        max,
        overOne,
        above,
      };
      if (k !== "v4") images.push(im);
    }
    const c = createCanvas(1440, cut + 24),
      ctx = c.getContext("2d");
    ctx.fillStyle = "#19191c";
    ctx.fillRect(0, 0, 1440, 24);
    ctx.font = "15px sans-serif";
    ctx.fillStyle = "white";
    images.forEach(({ data }, i) => {
      ctx.fillText(
        ["Effect.app", "CAP162 Dust", "Scan v6"][i],
        i * 480 + 10,
        17,
      );
      ctx.putImageData(
        new ImageData(new Uint8ClampedArray(data), 480, h),
        i * 480,
        24,
      );
    });
    fs.writeFileSync(root + r.id + ".png", c.toBuffer("image/png"));
    fs.writeFileSync(root + r.id + ".json", JSON.stringify(result, null, 2));
    console.log(r.id, result.old.mae, result.v4, result.v6);
  }
}
