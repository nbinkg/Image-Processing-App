// CAP164 offline solo replay. Use the git archive of CAP163 app/src in .private/cap164/head.
import fs from "node:fs";
import assert from "node:assert/strict";
import { createCanvas, ImageData } from "@napi-rs/canvas";
import { resolveFactory } from "../../app/src/recipes.js";
import { graph } from "../../app/src/graph.js";
import { render } from "../../app/src/render.js";
import { decodeMix } from "./mixStock.js";
import { png, digest, sha } from "./paper.js";
import { assertReceipt } from "./series.js";
const { resolveFactory: historical } =
  await import("../../.private/cap164/head/app/src/recipes.js");
const { render: prior } =
  await import("../../.private/cap164/head/app/src/render.js");
const hash = "23a2c73bdf10b1d0b0cac948d925bbc5f85577f3724d1b15caf1d63bcde99562";
const scan = await decodeMix(hash),
  key = "stock:sha256:" + hash,
  root = ".private/cap164/";
assert.equal(
  sha(scan.data),
  "adf6b3b643969456aa94bcabf4b511f8e0ac54fdc065a6f3254dd9e1dd39fdaf",
);
const rows = [];
const chart = process.argv.includes("--chart");
for (const [k, name, indices] of [
  [25, "pencil drawing", [3]],
  [29, "scribble", [1, 3, 2]],
]) {
  const { dir, check } = await import("./pink131.js?batch=stock164-" + k);
  const read = (f) => fs.readFileSync(dir + "/" + f),
    json = (f) => JSON.parse(read(f + ".json"));
  const ref = "preset:" + name,
    prev = historical(ref).node,
    fresh = resolveFactory(ref).node;
  const { cases } = json("manifest");
  for (const i of indices)
    for (const tag of chart ? ["chart"] : ["chart", "photo"]) {
      const id = k + "-ui" + i + "-" + tag,
        r = cases.find((x) => x.id === id);
      assert.equal(r.status, "COMPLETE");
      const raw = read(r.output.file),
        bytes = read(r.input.file);
      assertReceipt(r, raw, check);
      const rb = r.readback,
        p = rb.panels[i],
        a = rb.assets[i];
      const { probes, extra, input } = json(id + "-aba");
      assert.deepEqual(probes[0], probes[2]);
      assert.deepEqual(input, r.input);
      for (const probe of probes) assert.equal(new Set(probe.previews).size, 1);
      assert.equal(probes[0].previews[0], rb.preview);
      assert.notEqual(probes[1].previews[0], rb.preview);
      assert.deepEqual(r.target.ids, [i]);
      assert.equal(rb.layerState[0].name, name);
      assert.equal(rb.frame, "0:00.0");
      assert.equal(rb.maskCount, 0);
      assert.deepEqual(
        [a.sha, a.image, a.bytes, a.url],
        [hash, [4240, 3480], 2864765, p.file],
      );
      assert.equal(p.controls[0].text, "Blend\nNormal");
      const op = fresh.layers.at(-i),
        old = prev.layers.at(-i),
        v = op.params;
      assert.equal(v.Scan, key);
      assert.equal(old.slot, op.slot);
      assert.deepEqual(
        [op.blend, op.opacity, op.masks, op.enabled],
        ["Normal", 1, [], true],
      );
      const points = p.points.map(([x, y]) => [
        parseFloat(x),
        +(100 - parseFloat(y)).toFixed(4),
      ]);
      if (op.id === 75) {
        assert.equal(rb.layerState[i].name, "layer mix");
        assert.deepEqual(extra.checked, [v.Fit]);
        assert.equal(extra.key, v.Key);
        assert.deepEqual(p.numbers, [
          100,
          v.Mix,
          v.Zoom,
          v.Rotation,
          v.Tolerance,
          v.Softness,
          v.Despill,
          0,
          0,
        ]);
        assert.equal(p.controls[4].text, "Blend mode\nHard light");
        assert.equal(v.InternalBlend, "Hard Light");
        assert.deepEqual(p.toggles, [false, false]);
        assert.match(p.details[1], /ChannelGray/);
        assert.match(p.details[3], /MatteNone/);
        assert.deepEqual(points.slice(0, 2), v.MixCurve);
        const gate = ([x, y]) => [x / 100, y / 200];
        const [low, high] = points.slice(4).map(gate),
          [under, top] = points.slice(2, 4).map(gate);
        assert.deepEqual(
          [
            v.Low,
            v.High,
            v.Shoulder,
            v.UnderLow,
            v.UnderHigh,
            v.UnderShoulder ?? 0,
          ].map((x) => +x.toFixed(6)),
          [low[0], high[0], low[1], under[0], top[0], under[1]].map(
            (x) => +x.toFixed(6),
          ),
        );
        assert.equal(low[1], high[1]);
        assert.equal(top[1], 0);
      } else {
        assert.equal(rb.layerState[i].name, "displacement");
        assert.deepEqual(extra.checked, [v.Fit, v.MapAxis]);
        assert.deepEqual(points, v.MapCurve);
        assert.deepEqual(p.numbers, [100, v.Zoom, v.MapBlur, v.Amount, 0, 0]);
        assert.deepEqual(p.toggles, [false]);
      }
      const h = tag === "chart" ? 320 : 640,
        cut = h === 320 ? 216 : 500;
      assert.deepEqual(r.output.excludedXYXY, [0, cut, 480, h]);
      assert.deepEqual(
        [sha(bytes), sha(raw), r.input.crop],
        [r.input.sha256, r.output.sha256, "full"],
      );
      const src = png(bytes, 480, h),
        native = png(raw, 480, h);
      assert.equal(sha(native.data), r.output.rgba);
      const before = prior(src, graph([old])),
        after = render(src, graph([op]), null, { [key]: scan });
      const metric = (im) => {
        let sum = 0,
          max = 0,
          over1 = 0,
          over5 = 0;
        for (let j = 0; j < 480 * cut * 4; j += 4) {
          let d = 0;
          for (let x = j; x < j + 3; x++) {
            let e = Math.abs(im.data[x] - native.data[x]);
            sum += e;
            d = Math.max(d, e);
          }
          max = Math.max(max, d);
          if (d > 1) over1++;
          if (d > 5) over5++;
          assert.equal(im.data[j + 3], native.data[j + 3]);
        }
        return {
          rgba: sha(im.data),
          mae: sum / (480 * cut * 3),
          max,
          over1,
          over5,
        };
      };
      const item = {
        id,
        slot: op.slot,
        input: r.input.sha256,
        native: r.output.sha256,
        state: r.expectedState,
        roi: [0, 0, 480, cut],
        graph: digest(op),
        before: metric(before),
        after: metric(after),
      };
      console.log(id, item.before.mae, item.after);
      rows.push(item);
      const canvas = createCanvas(1440, cut + 24),
        c = canvas.getContext("2d");
      c.fillStyle = "#222";
      c.fillRect(0, 0, 1440, 24);
      c.fillStyle = "#fff";
      c.font = "14px sans-serif";
      [native, before, after].forEach((im, n) => {
        c.fillText(
          [
            id + "   Effect.app",
            "CAP163   Fibres",
            "CAP164   Scan v" +
              op.operatorVersion +
              "   " +
              extra.checked.join(" "),
          ][n],
          480 * n + 10,
          17,
        );
        c.putImageData(
          new ImageData(new Uint8ClampedArray(im.data), 480, h),
          480 * n,
          24,
        );
      });
      fs.writeFileSync(root + id + ".png", canvas.toBuffer("image/png"));
    }
}
fs.writeFileSync(
  root + (chart ? "chart" : "results") + ".json",
  JSON.stringify(rows, null, 2) + "\n",
);
