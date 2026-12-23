// Diagnostic only. Native swatches stay in QA and are not shipped as recipes.
import fs from "node:fs";
import assert from "node:assert/strict";
import { render } from "../app/src/render.js";
import { graph, layer } from "../app/src/graph.js";
import { adaptivePalette } from "../app/src/draw.js";
import { decode } from "fast-png";
import { read, requireFresh, root } from "./evidence101.js";
import { hash } from "./case.js";
const proof = read(root + "prism-reference.json");
requireFresh(proof);
const m = read("qa/v8/prism-manifest.json");
const record = m.records.find((x) => x.id === "effect:dither");
const input = fs.readFileSync("samples/prism8.png");
const ref = fs.readFileSync(
  (process.env.RASTER_PRISM_DIR || "DOTAudit") + "/" + record.file,
);
assert.equal(hash(input), proof.input);
assert.equal(hash(ref), record.sha256);
const s = decode(input),
  native = decode(ref);
assert.deepEqual(
  [s.width, s.height, s.channels],
  [native.width, native.height, 4],
);
assert.equal(native.channels, 4);
const pixels = s.width * proof.stop;
console.log(
  adaptivePalette(s.data, 18)
    .map((c) => Buffer.from(c).toString("hex"))
    .join(" "),
);
for (let Distance of ["OKLab", "Perceptual", "RGB", "Luma"])
  for (let Palette of ["Adaptive", "Custom"]) {
    const im = render(
      s,
      graph([
        layer(30, {
          Distance,
          Palette,
          Swatches: Palette === "Custom" ? m.palette : [],
        }),
      ]),
    ).data;
    let z = 0,
      e = 0;
    for (let i = 0; i < pixels * 4; i += 4) {
      let t = 0;
      for (let j = 0; j < 3; j++) t += Math.abs(im[i + j] - native.data[i + j]);
      if (!t && im[i + 3] === native.data[i + 3]) z++;
      e += t;
    }
    console.log(Distance, Palette, z, (e / (pixels * 3)).toFixed(2));
  }
