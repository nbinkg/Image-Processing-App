import fs from "node:fs";
import assert from "node:assert/strict";
import { decodeMix as decode128 } from "./mixStock.js";
export { decode128 };
import { sha, png } from "./paper.js";
import { plan128 } from "./mix128.js";
import { factoryScan } from "../../app/src/mixStock.js";
import { graph, layer } from "../../app/src/graph.js";
import book from "../../app/src/recipe-settings.json" with { type: "json" };
import { outcome } from "./evaluate.js";
const dir = ".private/cap129/";
function original(slot) {
  for (const { slots } of Object.values(book.presets)) {
    const s = slots[slot];
    if (s)
      return layer(s.id, s.params, {
        ...s.wrapper,
        slot,
        material: s.material,
      });
  }
  throw Error("Missing slot " + slot);
}
export async function replayMix(e, run) {
  fs.mkdirSync(dir, { recursive: true });
  if (!fs.existsSync(".private/cap128/survey.json")) {
    e.missing.push("CAP128 local receipts");
    return;
  }
  const rows = [],
    sheet = [],
    width = 3 * 200,
    height = 108,
    groups = [
      "sample",
      "overlay",
      "overlayPhoto",
      "multiply",
      "multiplyGate",
      "multiplyPhoto",
      "pair",
      "contour",
      "contourGate",
      "contourPhoto",
      "dot",
      "dotPhoto",
      "receipt",
      "receiptPhoto",
      "bvel",
      "bvelPhoto",
    ];
  let asset,
    ms = 0;
  for (const name of groups) {
    if (!fs.existsSync(".private/capture/mix128-" + name + "/manifest.json")) {
      e.missing.push(name);
      continue;
    }
    const { root, data } = plan128(name),
      { width: w, height: h } = data.input;
    const read = (f) => png(fs.readFileSync(root + "/" + f.file), w, h);
    const src = read(data.input);
    const profile = data.profiles.at(-1);
    ms += profile.openMs + profile.addMs;
    if (data.aba) {
      for (const v of [data.aba.state, data.aba.preview]) {
        assert.equal(v[0], v[2]);
        assert.notEqual(v[0], v[1]);
      }
    }
    for (const row of data.cases) {
      if (row.status !== "COMPLETE") {
        e.missing.push(name + "/" + row.id);
        continue;
      }
      const t = row.target,
        native = read(row.output),
        cut = row.size.excludedXYXY[1],
        key = "mix128-" + name + "-" + row.id;
      ms += row.profile.totalMs;
      if (asset?.fileSHA !== t.sha) asset = await decode128(t.sha);
      const id = "stock:sha256:" + t.sha,
        assets = { [id]: asset };
      const slots = name === "pair" ? ["s35143f7801d4", t.slot] : [t.slot];
      const base = slots.map(original);
      const p = base.at(-1).params;
      if (name === "sample")
        Object.assign(p, {
          Mix: 1,
          InternalBlend: "Normal",
          Fit: ["Fill", "Stretch", "Tile"][t.fit],
        });
      if (row.id === "zoom" || row.id === "fraction") p.Zoom = t.numbers[2];
      assert.deepEqual(
        [p.Mix, p.Zoom, p.Rotation, p.InternalBlend, p.Fit],
        [...t.numbers.slice(1, 4), t.blend, ["Fill", "Stretch", "Tile"][t.fit]],
      );
      const fresh = base.map((l) => factoryScan(l));
      for (const l of fresh) assert.equal(l.params.Scan, id);
      const previous = fresh.map((l) => ({
        ...l,
        operatorVersion: 3,
        params: { ...l.params, Source: "Scan", Scan: id },
      }));
      const frames = [base, previous, fresh].map((layers, i) => {
        const { out } = run(
          e,
          key + ["-procedural", "-v3", ""][i],
          src,
          graph(layers),
          native,
          row.output.sha256,
          cut,
          i === 2 ? "NATIVE_ROI" : "HISTORICAL",
          {
            input: data.input.sha256,
            manifest: root.split("/").at(-1),
            receipt: row.key,
            state: row.expectedState,
            frame: row.readback.frame,
            asset: i ? t.sha : null,
          },
          i ? assets : {},
        );
        return out;
      });
      const metrics = frames.map((f) => outcome(native, f, cut));
      // A tiny mean can hide missed texture pixels at the white gate.
      let max = 0,
        over2 = 0,
        over10 = 0,
        xy = [];
      for (let i = 0; i < cut * w; i++) {
        let err = 0;
        for (let k = 4 * i; k < 4 * i + 3; k++)
          err = Math.max(err, Math.abs(native.data[k] - frames[2].data[k]));
        if (err > max) {
          max = err;
          xy = [i % w, Math.floor(i / w)];
        }
        if (err > 2) over2++;
        if (err > 10) over10++;
      }
      rows.push({
        key,
        metrics,
        peak: { max, xy, over2, over10 },
        slot: t.slot,
        frame: row.readback.frame,
      });
      console.log(key, ...metrics.map((m) => m.mae));
      if (
        (name === "sample" && row.id === "fraction") ||
        ([
          "receipt",
          "contour",
          "overlay",
          "pair",
          "dotPhoto",
          "receiptPhoto",
          "bvelPhoto",
        ].includes(name) &&
          row.id === "solo")
      ) {
        const x = name === "contour" ? 280 : name === "receiptPhoto" ? 0 : 120,
          y = h === 320 || name === "receiptPhoto" ? 0 : 220;
        const buf = new Uint8Array(width * height * 4);
        for (const [i, im] of [native, frames[1], frames[2]].entries())
          for (let j = 0; j < height; j++) {
            const start = 4 * ((y + j) * w + x);
            buf.set(
              im.data.subarray(start, start + 800),
              4 * (width * j + i * 200),
            );
          }
        sheet.push({ key, x, y, buf });
      }
    }
  }
  fs.writeFileSync(
    dir + "results.json",
    JSON.stringify(
      { ms, rows, crops: sheet.map(({ buf, ...crop }) => crop) },
      null,
      2,
    ),
  );
  if (sheet.length) {
    const { encode } = await import("fast-png");
    fs.writeFileSync(
      dir + "proof.png",
      encode({
        width,
        height: height * sheet.length,
        data: Buffer.concat(sheet.map((x) => x.buf)),
      }),
    );
  }
}
