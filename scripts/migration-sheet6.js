import { createCanvas, loadImage } from "@napi-rs/canvas";
import { decode, encode } from "fast-png";
import fs from "node:fs";
import { root, hash } from "./case.js";
import { unpack } from "../app/src/graph.js";
import { render } from "../app/src/render.js";
import assert from "node:assert/strict";
globalThis.OffscreenCanvas = createCanvas;
const src = decode(fs.readFileSync("samples/orbital.png"));
for (const v of [4, 5]) {
  const base = "../.private/base0" + v + "/app/src/";
  if (!fs.existsSync(new URL(base, import.meta.url))) continue;
  const { recipes } = await import(base + "recipes.js"),
    old = await import(base + "graph.js"),
    legacy = await import(base + "render.js");
  const rows = JSON.parse(
    fs.readFileSync(root + "migration-" + v + ".json"),
  ).rows;
  const cases =
    v === 4
      ? rows.filter((r) =>
          /screen dof|gritty risograph|bronze vessel|cotton halftone/.test(
            r.ref,
          ),
        )
      : rows
          .filter((r) => r.changed > 0)
          .sort((a, b) => b.changed - a.changed)
          .slice(0, 6);
  const canvas = createCanvas(796, 44 + cases.length * 111),
    ctx = canvas.getContext("2d");
  ctx.fillStyle = "#191919";
  ctx.fillRect(0, 0, 796, canvas.height);
  ctx.fillStyle = "#eee";
  ctx.font = "bold 16px sans-serif";
  ctx.fillText("ORBITAL    /    240 × 96", 15, 27);
  ctx.fillText("Raster 0." + v, 281, 27);
  ctx.fillText("Raster 0.6", 539, 27);
  for (const [i, test] of cases.entries()) {
    const { node } = recipes.find((r) => r.ref === test.ref),
      g = old.graph([node]),
      y = 44 + 111 * i;
    ctx.font = "bold 15px sans-serif";
    ctx.fillStyle = "#eee";
    ctx.fillText(node.name, 15, y + 44, 247);
    ctx.font = "14px monospace";
    ctx.fillStyle = "#dbfd78";
    ctx.fillText(test.changed + " px", 15, y + 68);
    for (const [x, img, key] of [
      [281, legacy.render(src, g), "original"],
      [539, render(src, unpack(old.pack(g)).g), "after"],
    ]) {
      assert.equal(hash(img.data), test[key]);
      ctx.drawImage(await loadImage(Buffer.from(encode(img))), x, y);
    }
  }
  fs.writeFileSync(
    root + "migration-" + v + ".png",
    canvas.toBuffer("image/png"),
  );
}
