import "../../scripts/capture/preload.js";
import {
  read,
  file,
  states,
  resize,
  score,
  hat,
  sky,
  graphFor,
} from "./fixtures.js";
import { render } from "../../app/src/render.js";
import { catalog } from "../../app/src/recipes.js";
import { graph } from "../../app/src/graph.js";
import { createCanvas, ImageData } from "@napi-rs/canvas";
import { sha, digest } from "../../scripts/capture/paper.js";
import assert from "node:assert/strict";
import fs from "node:fs";
const start = performance.now(),
  dir = ".private/cap162/";
const raw = read(file(0)),
  src = resize(raw, false),
  now = catalog.find((x) => x.ref === "preset:echo").node;
const historical = JSON.parse(
  fs.readFileSync(".private/cap123/results.json"),
).rows;
const actual = read(dir + "802a3b8_echo_preset-echo.png"),
  full = resize(actual, false);
const results = [];
for (const n of states) {
  const ref = read(file(n)),
    node = graphFor(now, n),
    g = graph(n === 12 ? [] : [node]);
  const a = render(src, g);
  const row = {
    n,
    graph: digest(g),
    rgba: sha(a.data),
    native: sha(ref.data),
    sameSize: score(a, ref).mae,
    cap123: historical["echo" + n].results.at(-1).mae,
    hat: [a, ref].map((x) => score(x, src, hat).mean),
    sky: [a, ref].map((x) => score(x, src, sky).luma),
  };
  assert.equal(row.native, historical["echo" + n].native);
  if (n === 5) {
    row.full = score(full, ref).mae;
    row.browser = sha(actual.data);
    const c = createCanvas(1620, 600),
      ctx = c.getContext("2d");
    ctx.fillStyle = "#15171c";
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.fillStyle = "#fff";
    ctx.font = "14px sans-serif";
    [ref, full, a].forEach((v, i) => {
      ctx.fillText(
        [
          "Effect.app #5",
          "Raster 1113 x 1483 then resize",
          "Raster at 540 x 720",
        ][i],
        i * 540 + 7,
        19,
      );
      ctx.putImageData(
        new ImageData(new Uint8ClampedArray(v.data), 540, 720),
        i * 540,
        28,
      );
    });
    fs.writeFileSync(dir + "echo-size.png", c.toBuffer("image/png"));
  }
  results.push(row);
  console.log(
    n,
    row.cap123.toFixed(3),
    row.sameSize.toFixed(3),
    row.sky.map((x) => x.toFixed(2)),
  );
}
fs.writeFileSync(
  dir + "scale.json",
  JSON.stringify(
    { input: sha(src.data), results, elapsed: performance.now() - start },
    null,
    2,
  ),
);
