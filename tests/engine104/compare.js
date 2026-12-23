import { encode, decode } from "fast-png";
import fs from "node:fs";
import assert from "node:assert/strict";
import { sha } from "../../scripts/lock.js";
import * as now from "../../app/src/graph.js";
import { render } from "../../app/src/render.js";
import * as old from "../../.private/r104/old/app/src/graph.js";
import { render as prior } from "../../.private/r104/old/app/src/render.js";
const dir = ".private/r104/";
const src = (width, height, fn) => ({
  width,
  height,
  data: Uint8ClampedArray.from(
    { length: width * height * 4 },
    (_, i) => fn((i >> 2) % width, Math.floor(i / 4 / width))[i % 4],
  ),
});
const assets = { plate: src(2, 2, (x, y) => [x * 255, y * 255, 64, 255]) };
const cases = [];
for (const [name, img, id, params] of [
  [
    "ramp",
    src(256, 32, (x) => [x, x, x, 255]),
    30,
    {
      Palette: "Custom",
      Colors: 4,
      Dark: "#000000",
      Light: "#ffffff",
      Scale: 1,
      Strength: 0,
      Gamma: 1,
      Distance: "OKLab",
    },
  ],
  [
    "tile",
    src(33, 33, () => [0, 0, 0, 255]),
    75,
    { Source: "Scan", Scan: "plate", Fit: "Tile", Rotation: 180, Mix: 1 },
  ],
]) {
  const doc = old.graph([old.layer(id, params)]),
    next = now.graph([now.layer(id, params)]);
  const before = prior(img, doc, null, assets),
    after = render(img, next, null, assets);
  const decoded = (image, tag) => {
    const png = encode(image);
    fs.writeFileSync(dir + name + "-" + tag + ".png", png);
    return decode(png).data;
  };
  const a = decoded(before, "before"),
    b = decoded(after, "after");
  assert.equal(
    sha(render(img, now.unpack(old.pack(doc)).g, null, assets).data),
    sha(a),
  );
  const diff = Uint8ClampedArray.from(a, (v, i) =>
    i % 4 === 3 ? 255 : Math.abs(v - b[i]),
  );
  decoded({ ...img, data: diff }, "diff");
  let count = 0;
  for (let i = 0; i < a.length; i += 4) {
    assert.equal(a[i + 3], b[i + 3]);
    if (diff[i] || diff[i + 1] || diff[i + 2]) count++;
  }
  cases.push({
    name,
    doc,
    next,
    changed: count,
    total: a.length / 4,
    alphaDiff: 0,
    before: sha(a),
    after: sha(b),
  });
  console.log(name, count, "/", a.length / 4);
}
fs.writeFileSync(dir + "semantic.json", JSON.stringify(cases, null, 2));
