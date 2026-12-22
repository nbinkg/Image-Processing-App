import fs from "node:fs";
import { createCanvas } from "@napi-rs/canvas";
import { lock } from "./lock.js";
import assert from "node:assert/strict";
const { frozenAt, ...expected } = JSON.parse(
  fs.readFileSync("qa/v3/lock.json"),
);
assert.deepEqual(lock, expected);
const canvas = createCanvas(360, 560),
  ctx = canvas.getContext("2d");
let g = ctx.createLinearGradient(0, 0, 330, 560);
g.addColorStop(0, "#f5dfd2");
g.addColorStop(0.6, "#67748b");
g.addColorStop(1, "#101633");
ctx.fillStyle = g;
ctx.fillRect(0, 0, 360, 560);
ctx.fillStyle = "#eb4730";
ctx.beginPath();
ctx.arc(230, 191, 103, 0, Math.PI * 2);
ctx.fill();
ctx.lineWidth = 1.15;
for (let i = 0; i < 23; i++) {
  ctx.strokeStyle = i % 4 ? "#fffbed" : "#111121";
  ctx.beginPath();
  ctx.moveTo(0, i * 3 + 102);
  ctx.bezierCurveTo(214, 60 + i * 5, 41, 365 + i * 8, 360, 310 + i * 4);
  ctx.stroke();
}
ctx.fillStyle = "#0c202b";
ctx.font = "bold 48px sans-serif";
ctx.fillText("ATLAS / 03", 16, 59);
ctx.fillStyle = "#faf6de";
ctx.font = "14px monospace";
ctx.fillText("FIELD STUDIES     21° N     03 / 12", 19, 497);
for (let x = 0; x < 8; x++) ctx.fillRect(20 + x * 40, 516, 1 + x, 18);
fs.writeFileSync("samples/atlas3.png", canvas.toBuffer("image/png"));
