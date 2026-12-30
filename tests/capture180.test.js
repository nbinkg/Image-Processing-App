import test from "node:test";
import assert from "node:assert/strict";
import {
  graph,
  layer,
  resetOperator,
  validate,
  operatorFlags,
} from "../app/src/graph.js";
import { contracts, included } from "../app/src/inspector.js";
import { render } from "../app/src/render.js";

test("CAP180 signed shift, plane depth and archived symmetry on the 480×320 coordinate fixture", () => {
  const data = new Uint8ClampedArray(480 * 320 * 4);
  for (let y = 0; y < 320; y++)
    for (let x = 0; x < 480; x++)
      data.set(
        [
          y % 41 === 4 || x % 37 === 7 ? 255 : x * 0.5 + 8,
          y * 0.75 + 8,
          y < 110
            ? (x % 64) * 3 + 24
            : y < 180
              ? (y % 40) * 5 + 24
              : ((x * 17 + y * 29 + x * y * 7) % 233) + 10,
          255,
        ],
        (y * 480 + x) * 4,
      );
  const run = (op) =>
    render({ width: 480, height: 320, data }, graph([op])).data;
  function witness(op, rgba) {
    const i = (71 * 480 + 200) * 4;
    const actual = [...run(op).slice(i, i + 4)];
    for (const [k, n] of rgba.entries())
      assert.ok(Math.abs(n - actual[k]) <= 1, op.id + " " + actual);
  }
  // Independent PNG observations before the watermark, including alpha.
  witness(layer(40), [116, 61, 92, 255]);
  witness(
    layer(40, {
      RedX: -0.2,
      BlueX: 0.1,
      Stretch: -1,
      CenterX: 0.75,
      CenterY: 0.75,
    }),
    [108, 61, 46, 255],
  );
  assert.deepEqual(run(layer(40, { RedX: 0, BlueX: 0 })), data);
  witness(layer(52), [116, 86, 99, 255]);
  const camera = layer(52);
  const depth = contracts[52]
    .flatMap((g) => g.fields)
    .find((f) => f.key === "DepthValue");
  assert.ok(included(camera, depth));
  assert.ok(!included(layer(52, {}, { operatorVersion: undefined }), depth));
  const staged = layer(52, { DepthValue: -1.1 });
  assert.deepEqual(run(staged), run(camera));
  staged.params.DepthKey = true;
  assert.notDeepEqual(run(staged), run(camera));
  witness(layer(52, { DepthKey: true }), [116, 85, 100, 123]);
  witness(
    layer(
      49,
      {
        Sampling: "Bilinear",
        Scale: 2 ** 0.12,
        Rotation: 20,
        Axes: 5,
        AxisAngle: 17,
        BackgroundAlpha: 1,
      },
      { archived: true },
    ),
    [134, 194, 167, 255],
  );
});
test("CAP180 only verified Archived Transform opts into signed scale and centers", () => {
  for (const id of [40, 52]) {
    assert.equal(layer(id).operatorVersion, 2);
    assert.equal(layer(id, {}, { archived: true }).operatorVersion, undefined);
  }
  assert.equal(layer(49).operatorVersion, undefined);
  assert.equal(layer(49, {}, { archived: true }).operatorVersion, undefined);
  const x = layer(
    49,
    { Sampling: "Bilinear", Scale: 8, InputX: -0.5, CenterY: 1.5 },
    { archived: true },
  );
  validate(graph([x]));
  assert.ok(operatorFlags(x).orientedArchive);
  assert.throws(() => validate(graph([{ ...x, archived: false }])));
  const reset = resetOperator(x);
  assert.equal(reset.params.Scale, 2 ** 0.39);
  assert.equal(reset.params.Axes, 5);
  assert.equal(reset.operatorVersion, 3);
});
