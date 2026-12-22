// Original geometric artwork for the blind check. Run after the renderer freeze.
import fs from "node:fs";
import { createCanvas } from "@napi-rs/canvas";
import { lock } from "./lock.js";
import assert from "node:assert/strict";
const { frozenAt, ...expected } = JSON.parse(
  fs.readFileSync("qa/v2/lock.json"),
);
assert.deepEqual(lock, expected);
for (let logo of [false, true]) {
  const w = logo ? 240 : 288,
    h = logo ? 96 : 432,
    canvas = createCanvas(w, h),
    c = canvas.getContext("2d");
  if (!logo) {
    let grad = c.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, "#12194A");
    grad.addColorStop(1, "#8C3359");
    c.fillStyle = grad;
    c.fillRect(0, 0, w, h);
    c.fillStyle = "#ff5333";
    c.beginPath();
    c.arc(144, 196, 105, 0, 7);
    c.fill();
    c.save();
    c.translate(144, 220);
    for (let i = 0; i < 46; i++) {
      c.rotate(0.048);
      c.strokeStyle = i % 4 ? "#fff1cb" : "#00e1fc";
      c.lineWidth = i % 4 ? 1.25 : 3;
      c.beginPath();
      c.ellipse(0, 0, 135 - i * 0.8, 25 + i, 0, 0, Math.PI * 2);
      c.stroke();
    }
    c.restore();
    c.fillStyle = "#fff1cb";
    c.font = "bold 51px sans-serif";
    c.fillText("OFFSET", 16, 58);
    c.font = "11px monospace";
    c.fillText("21 / 12       STUDY  -  042", 18, 80);
    c.fillRect(18, 374, 251, 1);
    c.font = "18px monospace";
    c.fillText("HORIZON      03 : 17", 20, 406);
  } else {
    c.strokeStyle = "#2e59ff";
    c.lineWidth = 1.2;
    for (let j = 0; j < 6; j++) {
      c.beginPath();
      c.ellipse(44, 48, 30, 10, (j * Math.PI) / 6, 0, 7);
      c.stroke();
    }
    c.fillStyle = "#fb5b29";
    c.font = "26px sans-serif";
    c.fillText("ORBITAL", 85, 50);
    c.font = "11px monospace";
    c.fillText("LIGHT  /  01", 86, 66);
  }
  fs.writeFileSync(
    "samples/" + (logo ? "orbital" : "offset") + ".png",
    canvas.toBuffer("image/png"),
  );
}
