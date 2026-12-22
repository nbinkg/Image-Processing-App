// Local re-render of our own TIDAL artwork through both working trees.
import { createCanvas, loadImage } from "@napi-rs/canvas";
import { readFileSync, writeFileSync } from "node:fs";
import { root, artifact } from "./case.js";
import { render } from "../.private/v3-base/app/src/render.js";
import { graph } from "../.private/v3-base/app/src/graph.js";
import { recipes } from "../.private/v3-base/app/src/recipes.js";
import { decode, encode } from "fast-png";
globalThis.OffscreenCanvas = createCanvas;
const out = JSON.parse(readFileSync(root + "outcome.json")).filter(
    (r) => r.fixture === "tidal4.png" && r.repeat === 1,
  ),
  src = decode(readFileSync("samples/tidal4.png"));
for (let sheet = 0; sheet < 2; sheet++) {
  const c = createCanvas(1248, 733),
    ctx = c.getContext("2d");
  ctx.fillStyle = "#191919";
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.fillStyle = "#eee";
  for (const [i, o] of out.slice(sheet * 6, sheet * 6 + 6).entries()) {
    const x = (i % 3) * 416 + 9,
      y = Math.floor(i / 3) * 364 + 9;
    const old = render(src, graph([recipes.find((r) => r.ref === o.id).node]));
    ctx.font = "bold 16px sans-serif";
    ctx.fillText(o.id.slice(7).toUpperCase(), x, y + 16);
    ctx.font = "14px sans-serif";
    ctx.fillText("0.3", x, y + 37);
    ctx.fillText("0.4", x + 202, y + 37);
    ctx.drawImage(
      await loadImage(Buffer.from(encode(old))),
      x,
      y + 44,
      198,
      297,
    );
    ctx.drawImage(
      await loadImage(artifact(o, "local")),
      x + 202,
      y + 44,
      198,
      297,
    );
  }
  writeFileSync(
    root + "tidal-" + (sheet + 1) + ".png",
    c.toBuffer("image/png"),
  );
}
