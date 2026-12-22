// Original, reproducible calibration artwork. Generate only after freezing the renderer.
import { createCanvas } from "@napi-rs/canvas";
import fs from "node:fs";
import { lock } from "./lock.js";
import assert from "node:assert/strict";
const { frozenAt, ...expected } = JSON.parse(
  fs.readFileSync("qa/v5/lock.json"),
);
assert.deepEqual(lock, expected);
const c = createCanvas(320, 480),
  p = c.getContext("2d");
p.fillStyle = "#efe8da";
p.fillRect(0, 0, 320, 480);
p.fillStyle = "#161b24";
p.font = "bold 98px sans-serif";
p.fillText("ARC", 12, 90);
p.font = "12px monospace";
p.fillText("VOLUME   05     /     FIELD RECORDINGS", 19, 112);
const g = p.createLinearGradient(14, 440, 300, 120);
g.addColorStop(0, "#112147");
g.addColorStop(0.45, "#3351e6");
g.addColorStop(1, "#f27342");
p.fillStyle = g;
p.fillRect(18, 125, 284, 310);
p.save();
p.beginPath();
p.rect(18, 125, 284, 310);
p.clip();
p.translate(193, 302);
p.rotate(-0.41);
for (let i = 0; i < 42; i++) {
  p.strokeStyle = i % 5 ? "#f4ebc5" : "#fd4e31";
  p.lineWidth = 0.55 + i * 0.05;
  p.beginPath();
  p.ellipse(0, 0, 28 + i * 3, 140 - i * 2, i * 0.064, 0, Math.PI * 2);
  p.stroke();
}
p.restore();
p.fillStyle = "#fd4e31";
p.fillRect(18, 372, 63, 63);
p.fillStyle = "#171e2b";
p.fillText("A – 01                        32° 48′", 18, 460);
fs.writeFileSync("samples/arc5.png", c.toBuffer("image/png"), { flag: "wx" });
