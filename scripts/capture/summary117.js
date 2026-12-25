// Public summary. Only Raster outputs from a generated fixture may enter the example.
import fs from "node:fs";
import assert from "node:assert/strict";
import { createCanvas, ImageData } from "@napi-rs/canvas";
import { fixture } from "./fixtures117.js";
import { png, sha, digest } from "./paper.js";
import { lock } from "../lock.js";
import { layer, graph } from "../../app/src/graph.js";
import { render } from "../../app/src/render.js";
const from = (path) => JSON.parse(fs.readFileSync(path));
const proof = from(".private/cap117/proof/metrics.json");
assert.equal(proof.engine, digest(lock.engine));
assert.equal(proof.rows.length, 91);
const entries = proof.rows.map((r) => {
  const item = {
    case: r.key,
    input: r.source.sha256,
    dimensions: r.source.width + "x" + r.source.height,
    roiCut: r.output.excludedXYXY[1],
    state: r.state,
    native: r.output.sha256,
    pattern: r.target.pattern,
    mode: r.target.palette,
    colors: r.target.colors,
    strength: r.target.strength,
    distance: r.target.distance,
    gamma: r.target.gamma,
    step: r.target.step,
  };
  for (const v of ["before", "after", "fixed"]) {
    const m = r[v];
    for (const k of [
      "rgba",
      "mae",
      "block",
      "black",
      "white",
      "miss",
      "alpha",
      "maxAlpha",
    ])
      item[v + "_" + k] = m?.[k];
  }
  item.provenance = r.key.includes("-blind-")
    ? "holdout"
    : r.key.endsWith("-repeat")
      ? "repeat"
      : r.source.allowAlpha
        ? "check"
        : "reference";
  item.pixel = r.after ? (r.after.miss === 0 ? "ROI_EXACT" : "DIFF") : "BASE";
  return item;
});
const cols = Object.keys(entries[0]);
fs.writeFileSync(
  "qa/v101/dither117.csv",
  [cols.join(","), ...entries.map((e) => cols.map((k) => e[k]).join(","))].join(
    "\n",
  ) + "\n",
);
const patterns = Array.from({ length: 23 }, (_, pattern) =>
  proof.rows.find(
    (r) =>
      r.target.pattern === pattern &&
      r.target.palette === "Monochrome" &&
      r.target.strength === 2 &&
      r.key.endsWith("-p" + pattern),
  ),
);
assert(patterns.every(Boolean));
console.log(
  patterns
    .map((r) =>
      [
        r.target.pattern,
        r.after.graph.layers[0].params.Pattern,
        r.after.miss,
      ].join(" "),
    )
    .join("\n"),
);
const width = 319,
  height = 321,
  src = png(fixture("alpha", width, height), width, height, true);
const canvas = createCanvas(2 * width, 192 * 2),
  c = canvas.getContext("2d");
for (const [row, Scale] of [2, 8].entries()) {
  for (const [col, operatorVersion] of [4, 5].entries()) {
    const g = graph([
      layer(
        30,
        {
          Palette: "Custom",
          Colors: 4,
          Swatches: ["#0f0f0f", "#465d84", "#93ca61", "#f0f0f0"],
          Gamma: 0.9,
          Distance: "Perceptual",
          Strength: 0,
          Pattern: "Bayer",
          Scale,
        },
        { operatorVersion },
      ),
    ]);
    const result = render(src, g);
    const match = proof.rows.find(
      (r) => r.key === "dither117-alpha-s" + (row ? 4 : 2),
    );
    assert.equal(sha(result.data), match[col ? "after" : "before"].rgba);
    const d = result.data;
    for (let i = 0; i < d.length; i += 4) {
      const a = d[i + 3] / 255,
        matte = (i / 4) % width < width / 2 ? 0 : 255;
      for (let k = i; k < i + 3; k++) d[k] = a * d[k] + (1 - a) * matte;
      d[i + 3] = 255;
    }
    c.putImageData(
      new ImageData(d, width, height),
      col * width,
      row * 192,
      0,
      0,
      width,
      192,
    );
  }
}
fs.writeFileSync("qa/v101/dither117.png", canvas.toBuffer("image/png"));
