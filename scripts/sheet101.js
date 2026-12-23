// New Add outputs and downstream presets on the same independent artwork.
// No editor screenshot is substituted for a native export.
import { createCanvas, ImageData } from "@napi-rs/canvas";
import { decode } from "fast-png";
import fs from "node:fs";
import { render } from "../app/src/render.js";
import { resolveFactory } from "../app/src/recipes.js";
import { hash } from "./case.js";
import { root, read, requireFresh } from "./evidence101.js";
globalThis.OffscreenCanvas = createCanvas;
const base = read(root + "ledger.json");
requireFresh(base);
const old = {};
for (const f of ["recipes", "render"])
  Object.assign(old, await import("../.private/v101/old/app/src/" + f + ".js"));
const refs = [
  "effect:crystal prism",
  "effect:risograph",
  "effect:dither",
  "effect:rgb shift",
  "preset:kaleidoscope",
  "preset:prism streak",
  "preset:riso print",
  "preset:gameboy camera",
  "preset:receipt",
  "preset:photo booth",
  "preset:fight club",
  "preset:echo",
];
const canvas = createCanvas(4 * 188, 6 * 284 + 40),
  ctx = canvas.getContext("2d");
ctx.fillStyle = "#171719";
ctx.fillRect(0, 0, canvas.width, canvas.height);
ctx.font = "bold 14px Arial";
ctx.fillStyle = "#dbfd78";
for (let j = 0; j < 4; j++)
  ctx.fillText(j % 2 ? "Raster 1.01" : "Raster 1.0", j * 188 + 6, 21);
const src = decode(fs.readFileSync("samples/portrait7.png"));
if (hash(src.data) !== base.inputs["samples/portrait7.png"].rgba)
  throw Error("source mismatch");
const records = {};
for (let [j, ref] of refs.entries()) {
  records[ref] = {};
  const y = 36 + Math.floor(j / 2) * 284;
  for (let [i, engine] of [old, { render, resolveFactory }].entries()) {
    const x = 4 + (2 * (j % 2) + i) * 188;
    const q = engine.resolveFactory(ref);
    const out = engine.render(src, q.graph);
    ctx.putImageData(
      new ImageData(new Uint8ClampedArray(out.data), out.width, out.height),
      x,
      y,
    );
    ctx.fillStyle = "#eeeeef";
    ctx.fillText(base.cases[ref].name, x, y + 267);
    records[ref][i ? "current" : "previous"] = {
      graph: hash(JSON.stringify(q.graph)),
      rgba: hash(out.data),
    };
  }
}
fs.writeFileSync(root + "priority.png", canvas.toBuffer("image/png"));
console.log(
  JSON.stringify(
    { build: base.binding.build, source: hash(src.data), records },
    null,
    2,
  ),
);
