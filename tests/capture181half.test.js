import test from "node:test";
import assert from "node:assert/strict";
import { screenPanelControl, specs, inactive } from "../app/src/spec.js";
import { included } from "../app/src/inspector.js";
import { graph, layer, resetOperator } from "../app/src/graph.js";
import { render } from "../app/src/render.js";
import { fixture, reopen } from "./operators/contract.js";
import { shapes } from "../scripts/capture/print120.js";
const c = specs[60].controls;
const edit = (k) => screenPanelControl(k, c[k]);
const input = fixture(57, 43, 0);
const rgba = (g) => render(input, g).data;
test("CAP181 Screen: percent ink, upward Y and fractional angles are reversible", () => {
  const ink = edit("InkLimit");
  for (const value of [10, 200, 225, 300, 400]) {
    assert.equal(ink.store(value), value / 100);
    assert.equal(ink.show(ink.store(value)), value);
  }
  assert.deepEqual(edit("Shape").options, shapes);
  assert.equal(c.Gain.max, 0.4);
  assert.equal(c.Gain.min, -0.25);
  for (const k of "CMYK") {
    assert.equal(edit(k + "Angle").step, 0.5);
    const y = edit(k + "OffsetY");
    assert.equal(y.store(2.56), -2.56);
    for (const value of [0, -0.1, 2.56, 40])
      assert.equal(y.store(y.show(value)), value);
  }
});
test("CAP181 Screen: disabled plate settings stage without applying; reopening preserves graph and pixels", () => {
  const l = layer(60, {
    C: false,
    M: false,
    Y: false,
    K: true,
    KAngle: 17.5,
    Gain: 0.4,
    KOffsetY: -2.56,
    InkLimit: 3,
    Frequency: 5,
  });
  const g = graph([l]);
  const a = rgba(g);
  for (const k of ["CAngle", "COffsetX", "COffsetY", "CInk"])
    assert.ok(included(l, { key: k, control: c[k] }));
  Object.assign(l.params, { CAngle: 15.5, COffsetX: 1.28, CInk: "#ff0000" });
  assert.deepEqual(rgba(g), a);
  l.params.C = true;
  assert.notDeepEqual(rgba(g), a);
  let old = reopen(g);
  assert.deepEqual(old.layers[0].params, l.params);
  assert.deepEqual(rgba(old), rgba(g));
  assert.ok(inactive(60, "Seed", l.params));
  l.params.Ragged = 0.75;
  assert.ok(!inactive(60, "Seed", l.params));
  assert.equal(resetOperator(l).operatorVersion, layer(60).operatorVersion);
});
