import { createCanvas } from "@napi-rs/canvas";
import fs from "node:fs";
import { rand, clamp } from "../app/src/core.js";
const w = 960,
  h = 1200,
  canvas = createCanvas(w, h),
  c = canvas.getContext("2d");
let bg = c.createLinearGradient(0, 0, 120, h);
bg.addColorStop(0, "#ece6e3");
bg.addColorStop(0.56, "#f4e8de");
bg.addColorStop(1, "#e3def4");
c.fillStyle = bg;
c.fillRect(0, 0, w, h);
c.fillStyle = "#141318";
function text(s, x, y, size, weight = "normal", family = "Helvetica Neue") {
  c.font = weight + " " + size + 'px "' + family + '"';
  c.fillText(s, x, y);
}
text("FORMA", 44, 83, 55, "bold");
text("®", 252, 59, 21, "bold");
text("SURFACE RESEARCH", 415, 60, 18, "bold");
text("STUDIES IN LIGHT", 415, 84, 18);
text("001 / 024", 821, 78, 23, "bold");
c.fillRect(48, 108, 866, 2);
for (let x of [55, 905])
  for (let y of [155, 861]) {
    c.fillRect(x - 10, y, 21, 2);
    c.fillRect(x, y - 10, 2, 21);
  }
let img = c.getImageData(0, 0, w, h),
  d = img.data,
  depth = new Float32Array(w * h).fill(-999);
const point = (t) => [
  Math.sin(t) + 2 * Math.sin(2 * t),
  Math.cos(t) - 2 * Math.cos(2 * t),
  -Math.sin(3 * t) * 1.27,
];
const norm = (v) => v.map((x) => x / Math.hypot(...v)),
  cross = ([a, b, c], [e, f, g]) => [
    b * g - c * f,
    c * e - a * g,
    a * f - b * e,
  ];
for (let a = 0; a < 5600; a++) {
  let t = (a * 6.283185) / 5600 + 0.13,
    [x, y, z] = point(t),
    tan = norm(point(t + 0.0001).map((v, i) => v - [x, y, z][i])),
    u = norm(cross(tan, [0, 0, 1])),
    v = cross(tan, u),
    r = 0.81 + 0.09 * Math.cos(t * 6);
  for (let j = 0; j < 1080; j++) {
    let f = (j * 6.283185) / 1080,
      cs = Math.cos(f),
      sn = Math.sin(f),
      nx = u[0] * cs + v[0] * sn,
      ny = u[1] * cs + v[1] * sn,
      nz = u[2] * cs + v[2] * sn;
    if (nz < 0) continue;
    let xx = 480 + 117 * (x + nx * r),
      yy = 554 + 104 * (y + ny * r),
      q = (yy | 0) * w + (xx | 0),
      zz = z + nz * r;
    if (zz < depth[q]) continue;
    depth[q] = zz;
    let l = clamp(0.48 + 0.42 * nz - 0.36 * ny - 0.19 * nx),
      s = nx * 0.5 + ny * 0.67 + nz * 0.18 + 0.22 * Math.sin(t * 3 + f * 2),
      ir = Math.sin(4 * s + 2 * t),
      rim = (1 - nz) ** 2;
    let high =
      clamp(1 - Math.abs(s + 0.34) * 8) ** 3 +
      0.7 * clamp(1 - Math.abs(s - 0.55) * 11) ** 4;
    let orange = clamp((Math.cos(t * 3 - 1) + ir * 0.42 - 0.27) * 1.7),
      cyan = clamp((-ir + 0.24) * 1.1),
      dim = 0.57 + 0.43 * clamp(zz + 0.85),
      lines = 0.94 + 0.06 * Math.cos(250 * t);
    let tint = [72 + 105 * (1 - cyan), 28 + 192 * cyan, 254];
    for (let k = 0; k < 3; k++) {
      let value =
        (tint[k] * (1 - orange) + [255, 86 + 64 * ir, 35][k] * orange) *
        l *
        dim *
        lines;
      d[q * 4 + k] =
        value + (high + 0.44 * rim) * (260 - value) + [18, 6, 32][k] * (1 - l);
    }
  }
}
for (let j = 0; j < d.length; j += 4)
  for (let k = 0; k < 3; k++) d[j + k] += (rand(j, 2, 76) - 0.5) * 10;
c.putImageData(img, 0, 0);
c.save();
c.font = 'bold 238px "Helvetica Neue"';
c.translate(37, 1074);
c.scale(884 / c.measureText("Fluxform").width, 1);
c.fillText("Fluxform", 0, 0);
c.restore();
c.fillRect(48, 1100, 866, 2);
text("FIG. 01", 48, 1154, 21, "bold");
text("CONTINUOUS OBJECTS", 192, 1154, 21);
for (let i = 0; i < 42; i++)
  c.fillRect(619 + i * 5, 1123, 1 + rand(i, 6) * 3, 38);
for (let j = 0; j < 12; j++) {
  c.save();
  c.translate(889, 1141);
  c.rotate((j * Math.PI) / 12);
  c.fillRect(-2, -25, 4, 50);
  c.restore();
}
fs.writeFileSync("app/public/Fluxform.png", canvas.toBuffer("image/png"));
fs.writeFileSync("samples/Fluxform.jpg", canvas.toBuffer("image/jpeg", 94));
c.clearRect(0, 0, w, h);
c.fillStyle = "#f49025";
text("Alpha", 45, 650, 290, "bold");
c.fillStyle = "#2594ff88";
c.fillRect(66, 720, 705, 116);
fs.writeFileSync("samples/alpha.png", canvas.toBuffer("image/png"));
