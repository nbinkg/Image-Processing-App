// Contrast the raw swatches with a bounded pre-resize hypothesis. Never
// train on the photo or infer the viewport of an old receipt from its PNG.
import fs from "node:fs";
import { fixture } from "./fixtures117.js";
import { sha, png } from "./paper.js";
import { sampledPalette } from "../../app/src/dither.js";
import { paletteHex } from "../../app/src/draw.js";
import { createCanvas, ImageData } from "@napi-rs/canvas";
export function selection() {
  const rows = [];
  for (const kind of ["comb", "permute", "colors", "gray", "step"]) {
    const bytes = fixture(kind, 512);
    const src = png(bytes);
    const canvas = createCanvas(512, 512);
    canvas
      .getContext("2d")
      .putImageData(new ImageData(src.data, 512, 512), 0, 0);
    for (const which of ["capture/swatches117", "cap118/swatches"]) {
      const file = ".private/" + which + "/" + kind + "512.json";
      if (!fs.existsSync(file)) continue;
      const r = JSON.parse(fs.readFileSync(file));
      if (r.sha !== sha(bytes) || !r.complete)
        throw Error("BLOCKED_SWATCH_INPUT");
      for (const n of [512, 431, 382]) {
        const ctx = createCanvas(n, n).getContext("2d");
        ctx.imageSmoothingQuality = "low";
        ctx.drawImage(canvas, 0, 0, n, n);
        const data = n === 512 ? src.data : ctx.getImageData(0, 0, n, n).data;
        for (const o of r.observations) {
          const count = o.target.colors;
          const model = sampledPalette(data, n, n, count);
          if (
            count !== o.swatches.length ||
            String(o.swatches) !==
              String(
                o.state.controls[4].inputs.slice(0, count).map((x) => x.value),
              )
          )
            throw Error("BLOCKED_READBACK");
          const sums = model.map((c, i) =>
            c.reduce(
              (s, a, j) =>
                s +
                Math.abs(
                  a - parseInt(o.swatches[i].slice(1 + 2 * j, 3 + 2 * j), 16),
                ),
              0,
            ),
          );
          rows.push({
            kind,
            input: r.sha,
            count,
            initial: r.dims?.[0] ?? null,
            n,
            observed: o.swatches,
            model: paletteHex({}, model),
            mae: sums.reduce((a, b) => a + b, 0) / (count * 3),
            experimentOnly: count === 8,
          });
        }
      }
    }
  }
  return rows;
}
