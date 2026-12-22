// Original post-freeze test poster. No vendor images, textures or fonts.
import { createCanvas } from "@napi-rs/canvas";
import { lock } from "./lock.js";
import fs from "node:fs";
import assert from "node:assert/strict";
const { frozenAt, ...expected } = JSON.parse(
  fs.readFileSync("qa/v4/lock.json"),
);
assert.deepEqual(lock, expected);
const c = createCanvas(320, 480),
  ctx = c.getContext("2d");
let grad = ctx.createLinearGradient(20, 10, 280, 470);
grad.addColorStop(0, "#fff1cc");
grad.addColorStop(0.5, "#ffc388");
grad.addColorStop(1, "#ed4350");
ctx.fillStyle = grad;
ctx.fillRect(0, 0, 320, 480);
ctx.fillStyle = "#102e46";
ctx.font = "bold 57px sans-serif";
ctx.fillText("TIDAL", 14, 64);
ctx.font = "14px monospace";
ctx.fillText("SEASONS    04    /    DECEMBER", 18, 87);
ctx.save();
ctx.translate(165, 244);
ctx.rotate(-0.45);
for (let j = 0; j < 39; j++) {
  ctx.strokeStyle = j % 3 ? "#033b6f" : "#f8f3de";
  ctx.lineWidth = j % 3 ? 2 : 1;
  ctx.beginPath();
  ctx.ellipse(
    0,
    j * 3 - 54,
    117 - j * 1.25,
    106 - j * 1.7,
    j * 0.045,
    0,
    2 * Math.PI,
  );
  ctx.stroke();
}
ctx.restore();
for (let j = 0; j < 8; j++) {
  ctx.fillStyle = [
    "#0a2d58",
    "#207873",
    "#85cfbd",
    "#fff6cc",
    "#f8a631",
    "#de283e",
    "#464280",
    "#22122f",
  ][j];
  ctx.fillRect(16 + j * 36, 402, 36, 36);
}
ctx.fillStyle = "#fff4dd";
ctx.fillText("01     W A V E S   +   C O L O R", 16, 460);
fs.writeFileSync("samples/tidal4.png", c.toBuffer("image/png"));
