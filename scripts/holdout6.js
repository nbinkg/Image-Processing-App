// Original, reproducible calibration artwork. Generate only after freezing the renderer.
import { createCanvas } from "@napi-rs/canvas";
import fs from "node:fs";
import { lock } from "./lock.js";
import assert from "node:assert/strict";
const { frozenAt, ...expected } = JSON.parse(
  fs.readFileSync("qa/v101/lock.json"),
);
assert.deepEqual(lock, expected);
const c = createCanvas(320, 480),
  p = c.getContext("2d");
p.fillStyle = "#ebe8dc";
p.fillRect(0, 0, 320, 480);
p.fillStyle = "#0a1537";
p.font = "bold 122px sans-serif";
p.fillText("KITE", 6, 110, 305);
p.translate(147, 278);
for (let i = 0; i < 26; i++) {
  p.rotate(Math.PI / 13);
  p.fillStyle = ["#cf2638", "#1b37b5", "#f69d18", "#161322"][i % 4];
  p.beginPath();
  p.moveTo(0, 0);
  p.lineTo(110, -60);
  p.lineTo(130 + i * 1.3, 1);
  p.closePath();
  p.fill();
  p.strokeStyle = "#f2f0ec";
  p.lineWidth = 0.55;
  p.stroke();
}
p.resetTransform();
p.fillStyle = "#121513";
p.font = "14px monospace";
p.fillText("06  /  WIND STUDIES      2026", 12, 467);
fs.writeFileSync("samples/kite6.png", c.toBuffer("image/png"));
