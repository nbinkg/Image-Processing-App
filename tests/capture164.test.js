import assert from "node:assert/strict";
import test from "node:test";
import { resolveFactory } from "../app/src/recipes.js";
import { graph, layer, resetOperator } from "../app/src/graph.js";
import { render } from "../app/src/render.js";
import { scanKeys, fibreScan } from "../app/src/mixStock.js";
import { scanPass } from "../app/src/scanPass.js";
import { decodeMix } from "../scripts/capture/mixStock.js";
import { sha, png } from "../scripts/capture/paper.js";
import { chart128 } from "../scripts/capture/mix128.js";
import { reopen } from "./operators/contract.js";
const op = (name, i) => resolveFactory("preset:" + name).node.layers.at(-i);
const [pencil, tile, x, y] = [
  op("pencil drawing", 3),
  op("scribble", 1),
  op("scribble", 3),
  op("scribble", 2),
];
test("CAP164 one scan, four independent states and three CAP167 frame checks", async () => {
  const scan = await decodeMix(fibreScan.slice(13));
  assert.equal(
    sha(scan.data),
    "adf6b3b643969456aa94bcabf4b511f8e0ac54fdc065a6f3254dd9e1dd39fdaf",
  );
  const src = png(chart128(), 480, 320);
  const all = [pencil, tile, x, y];
  assert.deepEqual(scanKeys(graph(all)), [fibreScan]);
  assert.deepEqual(
    all.map((l) => [
      l.slot,
      l.operatorVersion,
      l.params.Fit,
      l.params.Mix ?? l.params.Amount,
      l.params.MapAxis,
    ]),
    [
      ["s8355f3b1b2fd", 4, "Fill", 0.3, undefined],
      ["sda3843f191c6", 6, "Tile", 1, undefined],
      ["s2dadd61d5e41", 3, "Tile", 0.27, "X"],
      ["sb044ed4a92ee", 3, "Fill", 1.52, "Y"],
    ],
  );
  assert.deepEqual(y.params.MapCurve, [
    [0, 52.68],
    [100, 40.18],
  ]);
  assert.deepEqual(
    [
      tile.params.Low,
      tile.params.High,
      tile.params.Shoulder,
      tile.params.UnderLow,
      tile.params.UnderShoulder,
    ],
    [0.1339, 0.9821, 0.5, 0.7277, 0.4732],
  );
  // CAP167 verified these three states separately at 0:00.5.
  const frames = [
    op("bubble type", 4),
    op("scribble frames", 3),
    op("scribble frames", 5),
  ];
  assert.deepEqual(scanKeys(graph(frames)), [fibreScan]);
  assert.deepEqual(
    frames.map(({ slot, operatorVersion, params: p, material }) => [
      slot, operatorVersion, p.Scan, p.Fit, p.Zoom, p.Mix ?? p.Amount, material,
    ]),
    [
      ["scfaf1030da55", 4, fibreScan, "Tile", 5, 0.3, undefined],
      ["s7cabb76e4517", 6, fibreScan, "Tile", 1.42, 0.02, undefined],
      ["s07e3622ec22b", 3, fibreScan, "Fill", 1.2, 0.22, undefined],
    ],
  );
  const frozen = [
    "50c4d7dd961c60c86c1fe8ef6db9988ab9afdd9e1875546dd78a4c74fd8bf997",
    "3d7728937f660abeda799a4ade636d42228fd3ca7b88a58a542ac68fd5548a59",
    "a656d924a7169dad4e982abb65f202af192796dab5fb54668b9c965596641b90",
    "56eb1c6173dd4ada7f2a5589db03132c0c1389fa9a9450df6d17a3b27fc953df",
  ];
  for (const [i, l] of all.entries()) {
    assert.equal(l.material, undefined);
    assert.equal(layer(l.id, l.params).operatorVersion, l.operatorVersion);
    const g = graph([l]);
    assert.deepEqual(reopen(g), g);
    const reset = resetOperator(structuredClone(l));
    assert.equal(reset.params.Scan, fibreScan);
    assert.equal(reset.operatorVersion, l.operatorVersion);
    assert.equal(reset.params.MapAxis, undefined);
    assert.equal(
      sha(render(src, g, null, { [fibreScan]: scan }).data),
      frozen[i],
    );
  }
});
test("CAP164 signed map travel affects only the selected coordinate, XY is unchanged", () => {
  const width = 100,
    height = 60,
    data = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < width * height; i++)
    data.set([i % width, Math.floor(i / width), 0, 255], i * 4);
  const src = { width, height, data };
  for (const dir of [1, -1]) {
    const scan = {
      width: 1,
      height: 1,
      data: new Uint8ClampedArray([
        dir > 0 ? 255 : 0,
        dir > 0 ? 255 : 0,
        dir > 0 ? 255 : 0,
        255,
      ]),
    };
    for (const axis of ["X", "Y", null]) {
      const l = layer(44, {
        Map: "Scan",
        Scan: fibreScan,
        Amount: 1,
        Angle: 0,
        ...(axis && { MapAxis: axis }),
      });
      const j = (30 * width + 50) * 4;
      const out = render(src, graph([l]), null, { [fibreScan]: scan });
      assert.deepEqual(
        [...out.data.slice(j, j + 4)],
        [
          50 + (axis === "Y" ? 0 : 5 * dir),
          30 + (axis === "X" ? 0 : 3 * dir),
          0,
          255,
        ],
      );
      if (axis) {
        const key = op("crumpled paper", 2).params.Scan;
        l.params.Scan = key;
        assert.equal(scanPass(l, width, height, { [key]: scan }), null);
      }
    }
  }
  const bad = structuredClone(x);
  bad.params.MapAxis = "Z";
  assert.throws(() => reopen(graph([bad])), /MapAxis/);
});
