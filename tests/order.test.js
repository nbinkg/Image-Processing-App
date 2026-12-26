import test from "node:test";
import assert from "node:assert/strict";
import { recipes } from "../app/src/recipes.js";
// Live layer list supersedes the historical constraints for 43, 105, 117 and 131.
// Remaining constraints transcribed from the supplied recipe CSV, field 8, not generated
// from the implementation. These describe documented order, not parameter parity.
const ordered = {
  40: [2, 30],
  43: [7, 24, 7, 2, 2],
  82: [35],
  84: [36],
  92: [2, 75],
  95: [14, 38, 68, 30, 71],
  103: [63, 37],
  104: [49, 49],
  105: [1, 2, 64, 68, 68, 2, 0],
  111: [68],
  113: [14, 30],
  115: [2],
  117: [14, 7, 72, 2, 72, 2],
  123: [44, 71],
  125: [44, 75],
  130: [29, 65, 72, 29, 2],
  142: [14],
};
// Each array is a subsequence. No order assumed between separate constraints.
const partial = {
  8: [
    [14, 2],
    [14, 11],
  ],
  9: [[72, 75, 75]],
  10: [[57, 37]],
  16: [[25, 58]],
  19: [[7, 71]],
  22: [[34, 68]],
  23: [
    [44, 61],
    [65, 61],
  ],
  24: [[2, 60]],
  27: [[2, 43]],
  29: [[44, 75]],
  32: [
    [11, 2],
    [11, 7],
  ],
  39: [[43, 58]],
  49: [[18, 0]],
  52: [[2, 60]],
  56: [
    [14, 60],
    [2, 60],
  ],
  59: [[2, 43]],
  62: [
    [11, 71],
    [11, 19],
  ],
  68: [
    [0, 28],
    [2, 28],
  ],
  71: [[12, 0]],
  80: [[72, 13, 56]],
  83: [
    [46, 13],
    [72, 13],
  ],
  88: [
    [40, 59],
    [2, 2, 59],
    [7, 59],
  ],
  89: [
    [11, 58],
    [11, 56],
  ],
  90: [
    [43, 32],
    [43, 28],
  ],
  91: [[75, 43, 75]],
  94: [
    [14, 0],
    [20, 0],
  ],
  98: [
    [47, 23],
    [38, 23],
  ],
  100: [
    [14, 59, 58],
    [2, 59],
    [76, 59],
  ],
  101: [
    [2, 75, 30, 61],
    [72, 75],
  ],
  102: [[57, 37, 61]],
  109: [[14, 15, 18]],
  118: [[15, 2]],
  119: [
    [11, 60],
    [72, 60, 72],
  ],
  124: [[7]],
  126: [
    [44, 75],
    [61, 75],
  ],
  127: [[75, 2, 75]],
  129: [[29, 65, 29]],
  131: [[25, 2, 38, 72, 2, 72, 76, 14, 31, 61, 2]],
  136: [
    [7, 62, 76],
    [72, 62, 71],
    [62, 10],
    [62, 60],
    [62, 3],
  ],
  137: [[7, 4]],
  138: [[32, 30]],
  139: [
    [54, 25],
    [54, 3],
  ],
  141: [[31, 15]],
};
const ids = (n) => recipes[n - 1].node.layers.map((l) => l.id);
test("Observed sequences of 16 Explore recipes and the footer", () => {
  for (let [n, expected] of Object.entries(ordered))
    assert.deepEqual(ids(n), expected, n);
  let light = recipes[104].node.layers;
  assert.equal(light[2].params.Mode, "Lighten");
  assert.deepEqual(
    light.slice(3, 5).map((l) => l.params.InternalBlend),
    ["Normal", "Lighten"],
  );
  // Soft Editorial inverts at opposite ends of the two Levels nodes.
  assert.deepEqual(
    recipes[42].node.layers
      .filter((l) => l.id === 7)
      .map(({ params: p }) => [
        p.Black,
        p.White,
        p.OutputBlack,
        p.OutputWhite,
        p.Invert,
      ]),
    [
      [255, 0, 0, 255, false],
      [0, 255, 255, 0, false],
    ],
  );
});
test("43 documented partial sequences and selected masks, modes, counts", () => {
  assert.equal(Object.keys(partial).length, 43);
  for (let [n, paths] of Object.entries(partial)) {
    for (let path of paths) {
      let i = -1;
      for (let id of path) {
        i = ids(n).indexOf(id, i + 1);
        assert.ok(i >= 0, n + " / " + path);
      }
    }
  }
  for (let n of [9, 11, 14, 25, 64, 91, 127])
    assert.equal(ids(n).filter((id) => id === 75).length, 2);
  assert.equal(recipes[15].node.layers[1].params.EnableC, true);
  for (let l of recipes[60].node.layers.slice(0, 2))
    assert.equal(l.masks[0].type, "Gradient");
  assert.equal(recipes[63].node.layers[0].masks[0].type, "Gradient");
});
