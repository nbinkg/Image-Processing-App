// Replays only CAP120/123 solo plate receipts. No stock files or photographs are copied into the repository.
import fs from "node:fs";
import assert from "node:assert/strict";
import { encode } from "fast-png";
import { png, sha } from "../../scripts/capture/paper.js";
import { printParams, adapter } from "../../scripts/capture/print120.js";
import { assertReceipt } from "../../scripts/capture/series.js";
import { layer, graph } from "../../app/src/graph.js";
import { render } from "../../app/src/render.js";
import { prepareRiso } from "../../app/src/risoStock.js";
import { decodeStock } from "../../scripts/capture/stock121.js";

const start = performance.now(),
  proof = ".private/cap181/riso/";
fs.mkdirSync(proof, { recursive: true });
await prepareRiso([layer(58)], decodeStock);
const results = [];
for (const batch of [
  "print120-58-D",
  "print120-58-add",
  "print120-58-edit",
  "print120-58-dry",
  "print120-58-grain",
  "print120-58-max",
  "riso123-chart",
  "riso123-portrait",
]) {
  const root = ".private/capture/" + batch + "/";
  const { input, cases } = JSON.parse(fs.readFileSync(root + "manifest.json"));
  const { width, height } = input,
    bytes = fs.readFileSync(root + input.file);
  assert.equal(sha(bytes), input.sha256);
  const src = png(bytes, width, height, true);
  for (const r of cases) {
    assert.equal(r.status, "COMPLETE");
    const raw = fs.readFileSync(root + r.output.file);
    assert.equal(r.input.sha256, input.sha256);
    assert.equal(r.output.sha256, sha(raw));
    assertReceipt(r, raw, adapter.verify);
    const ref = png(raw, width, height, true).data;
    assert.equal(r.output.rgba, sha(ref));
    const cut = r.size.excludedXYXY[1],
      n = cut * width;
    const params = printParams(r.target);
    const op = layer(58, params);
    if (r.id === "add") assert.deepEqual(op.params, layer(58).params);
    const alt = structuredClone(op);
    // Only D compares editing Add without manually correcting its pigment.
    if (r.id === "D") {
      assert.equal(params.InkD, "#000000");
      alt.params.InkD = "#202020";
    }
    const out = render(src, graph([op])).data;
    const old = r.id === "D" ? render(src, graph([alt])).data : out;
    function measure(arr) {
      let sum = 0,
        max = 0;
      for (let i = 0; i < n * 4; i += 4) {
        assert.equal(arr[i + 3], ref[i + 3]);
        for (let c = 0; c < 3; c++) {
          const err = Math.abs(arr[i + c] - ref[i + c]);
          sum += err;
          max = Math.max(max, err);
        }
      }
      return { mae: sum / n / 3, max, sha: sha(arr) };
    }
    const row = {
      batch,
      id: r.id,
      input: input.sha256,
      native: r.output.sha256,
      state: r.expectedState,
      cut,
      previous: measure(old),
      current: measure(out),
    };
    results.push(row);
    if (["D", "portrait", "add", "regB", "grain"].includes(r.id)) {
      const sheet = new Uint8Array(n * 4 * 3);
      for (let y = 0; y < cut; y++)
        for (const [k, arr] of [ref, old, out].entries())
          sheet.set(
            arr.subarray(y * width * 4, (y + 1) * width * 4),
            (3 * y + k) * 4 * width,
          );
      fs.writeFileSync(
        proof + r.id + ".png",
        encode({ width: width * 3, height: cut, data: sheet }),
      );
    }
    console.log(
      batch,
      r.id,
      row.previous.mae.toFixed(3),
      row.current.mae.toFixed(3),
      row.current.max,
    );
  }
}
fs.writeFileSync(
  proof + "results.json",
  JSON.stringify({ ms: performance.now() - start, results }, null, 2),
);
