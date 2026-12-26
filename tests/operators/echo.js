import { historicalEcho } from "../../scripts/capture/historicalEcho.js";
// Private optional gate. Inputs are read only, never copied to the report.
import assert from "node:assert/strict";
import fs from "node:fs";
import { decode, encode } from "fast-png";
import { read, file, hash, resize, score } from "../echo/fixtures.js";
import { graph, unpack, pack } from "../../app/src/graph.js";
import { render } from "../../app/src/render.js";
import { resolveFactory } from "../../app/src/recipes.js";
const expected = [
  "0199a7f3166ad65a54bd69a1334b3fd9c7ef9b5145ab79e874c2ba9ef8813e0b",
  "ff8a7bf5b972b65538346842436103b2a8caf9fa07f47fac2ccfaf57f47f5a57",
];
for (const [j, n] of [0, 5].entries())
  assert.equal(hash(fs.readFileSync(file(n))), expected[j]);
const src = read(file(0)),
  native = read(file(5));
const g = unpack(
  pack(graph([historicalEcho(resolveFactory("preset:echo").node)])),
).g;
const full = render(src, g),
  png = decode(encode(full)),
  out = resize(png, false);
assert.equal(hash(full.data), hash(png.data));
assert.equal(
  hash(png.data),
  "797ce44b5d0c3bccd43627114a0f8bb7adbab886bae70f3ba24ae7aecd7677bf",
);
assert.equal(
  hash(out.data),
  "54abdc3b8c98f2624ff2ffb4ef7354675053e21c4232c979902734b4fb9272e4",
);
const mae = score(out, native).mae;
assert.ok(Math.abs(mae - 7.807505611672278) < 1e-10);
console.log({ mae, full: hash(png.data), resized: hash(out.data) });
