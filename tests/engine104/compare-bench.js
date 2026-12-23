import assert from "node:assert/strict";
import fs from "node:fs";
const read = (tag) =>
  JSON.parse(fs.readFileSync(".private/r104/" + tag + "-bench.json"));
const a = read("before"),
  b = read("after");
assert.equal(a.cpu, b.cpu);
assert.equal(a.chrome, b.chrome);
assert.equal(a.rows.length, 15);
assert.equal(b.rows.length, 15);
function pair(x, y, k) {
  return [x, y].map((row) => row.timing[k].join("/")).join(" → ");
}
console.log(
  "| px | ID | cold | warm | operator | peak RSS MiB |\n|---|---|---|---|---|---|",
);
for (const [i, x] of a.rows.entries()) {
  const y = b.rows[i];
  for (const k of ["g", "width", "height", "id", "source"])
    assert.deepEqual(x[k], y[k]);
  assert.ok(x.runs.length >= 5);
  assert.deepEqual(
    x.runs.map((r) => r.digest),
    y.runs.map((r) => r.digest),
  );
  console.log(
    "|",
    x.width,
    "|",
    x.id,
    "|",
    pair(x, y, "coldMs"),
    "|",
    pair(x, y, "warmMs"),
    "|",
    pair(x, y, "opMs"),
    "|",
    x.peakMiB,
    "→",
    y.peakMiB,
    "|",
  );
}
console.log(
  "\n| px | ID | decode | composite | alloc+copy | encode |\n|---|---|---|---|---|---|",
);
for (const [i, x] of a.rows.entries()) {
  console.log(
    "|",
    x.width,
    "|",
    x.id,
    "|",
    ["decodeMs", "compositeMs", "copyMs", "encodeMs"]
      .map((k) => pair(x, b.rows[i], k))
      .join(" | "),
    "|",
  );
}
