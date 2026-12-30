import assert from "node:assert/strict";
import test from "node:test";
import { layer, resetOperator, graph, pack, unpack } from "../app/src/graph.js";
import {
  contracts,
  included,
  registrationControl,
  registrationValue,
  risographInks,
} from "../app/src/inspector.js";
import { specs, inactive } from "../app/src/spec.js";
import { render } from "../app/src/render.js";
import { printParams, native } from "../scripts/capture/print120.js";
const chart = {
  width: 2,
  height: 1,
  data: new Uint8ClampedArray([0, 0, 0, 255, 255, 255, 255, 255]),
};
const run = (op) => Array.from(render(chart, graph([op])).data);
test("CAP181 disabled fourth ink can be staged, dry Add D uses the measured black and saved custom ink is untouched", () => {
  const op = layer(58);
  assert.equal(op.operatorVersion, 4);
  const params = printParams({ mode: "Still", id: 58, values: native[58] });
  for (const [k, v] of Object.entries(params))
    assert.deepEqual(op.params[k], v, k);
  assert.equal(op.params.InkD, risographInks.Black);
  for (const f of contracts[58].find((g) => g.title === "Plate D").fields) {
    assert.ok(included(op, f), f.key);
    assert.ok(!inactive(58, f.key, op.params), f.key);
  }
  Object.assign(op.params, {
    Grain: 0,
    EnableA: false,
    EnableB: false,
    EnableC: false,
  });
  const staged = structuredClone(op);
  staged.params.InkD = "#202020";
  assert.deepEqual(run(op), run(staged));
  op.params.EnableD = staged.params.EnableD = true;
  assert.deepEqual(run(op), [31, 30, 29, 255, 214, 211, 203, 255]);
  assert.notDeepEqual(run(op), run(staged));
  assert.deepEqual(unpack(pack(graph([staged]))).g.layers[0], staged);
  assert.equal(resetOperator(staged).params.InkD, "#000000");
  const v3 = pack(graph([op]));
  v3.version = 3;
  v3.renderer = "raster-3";
  delete v3.layers[0].operatorVersion;
  delete v3.layers[0].params.InkD;
  assert.equal(unpack(v3).g.layers[0].params.InkD, "#202020");
});
test("CAP181 registration pad uses normalized bounds, positive Y up and keeps pixel-mode travel", () => {
  const op = layer(58);
  for (const suffix of ["A", "", "C", "D"])
    for (const axis of "XY") {
      const k = "Shift" + suffix + axis;
      const old = specs[58].controls[k];
      const control = registrationControl(op.params, k, old);
      assert.deepEqual(
        [control.min, control.max, control.step, control.unit],
        [-0.01, 0.01, 0.001, "ratio"],
      );
      assert.equal(registrationValue(control, 0.5, axis === "Y"), 0);
      assert.equal(
        registrationValue(control, 0.75, axis === "Y"),
        axis === "Y" ? -0.005 : 0.005,
      );
      assert.equal(
        registrationControl({ NormalizedRegistration: false }, k, old).max,
        old.max,
      );
    }
  const c = registrationControl(
    op.params,
    "ShiftCX",
    specs[58].controls.ShiftCX,
  );
  assert.equal(registrationValue(c, 0.65, false), op.params.ShiftCX);
  assert.equal(registrationValue(c, 0.45, true), op.params.ShiftCY);
  assert.equal(registrationValue(c, 0.4, true), op.params.ShiftY);
});
