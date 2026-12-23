import { createCanvas, loadImage } from "@napi-rs/canvas";
import originals from "../app/src/originals.json" with { type: "json" };
import { catalog as recipes } from "../app/src/recipes.js";
import { graph, layer, pack, group, validate } from "../app/src/graph.js";
import { specs } from "../app/src/spec.js";
import { render } from "../app/src/render.js";
import fs from "node:fs";
globalThis.OffscreenCanvas = createCanvas;
const img = await loadImage("app/public/Fluxform.png"),
  w = 300,
  h = 300,
  ctx = createCanvas(w, h).getContext("2d");
ctx.drawImage(img, 20, 80, 920, 920, 0, 0, w, h);
let src = ctx.getImageData(0, 0, w, h);
const t = createCanvas(192, 156),
  c = t.getContext("2d");
for (let [name, node] of [
  ...recipes
    .filter((r) => originals.port[r.ref])
    .map((r) => ["o" + r.number, originals.port[r.ref]]),
  ...recipes.map((r) => ["p" + r.number, r.node]),
  ...specs.filter((s) => s.id !== 37).map((s) => ["e" + s.id, layer(s.id)]),
]) {
  if (
    process.argv.includes("--updated") &&
    !name.startsWith("e") &&
    !new Set(
      JSON.parse(fs.readFileSync("qa/v10/mapping.json"))
        .log.filter((i) => !i.held)
        .map((i) => "p" + recipes.find((r) => r.ref === i.ref).number),
    ).has(name)
  )
    continue;
  let o = render(src, graph([node])),
    buffer = ctx.createImageData(w, h);
  buffer.data.set(o.data);
  ctx.putImageData(buffer, 0, 0);
  c.fillStyle = "#29292e";
  c.fillRect(0, 0, 192, 156);
  c.drawImage(ctx.canvas, 0, -16, 192, 192);
  fs.writeFileSync(
    "app/public/thumbs/" + name + ".jpg",
    t.toBuffer("image/jpeg", 87),
  );
}
if (process.argv.includes("--samples")) {
  fs.writeFileSync(
    "samples/Shift.preset.json",
    JSON.stringify(pack(graph([recipes[0].node])), null, 2),
  );
  fs.writeFileSync(
    "samples/Fluxform.project.json",
    JSON.stringify(
      pack(graph([recipes[64].node]), {
        name: "Fluxform.jpg",
        data:
          "data:image/jpeg;base64," +
          fs.readFileSync("samples/Fluxform.jpg").toString("base64"),
      }),
    ),
  );
}
