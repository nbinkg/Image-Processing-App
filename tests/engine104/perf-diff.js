import assert from "node:assert/strict";
import { encode, decode } from "fast-png";
import { sha } from "../../scripts/lock.js";
import { render as baseline } from "../../.private/r104/old/app/src/render.js";
import { graph, layer } from "../../app/src/graph.js";
import { render } from "../../app/src/render.js";
const rows = [];
const cases = [
  [68, { Angle: 0, Length: 0.3, Box: true }],
  [68, { Angle: 90, Length: 80 }],
  [68, { Angle: -17, Length: 3.33, BothDirections: false }],
  [68, { Angle: 43, Length: 5.5 }],
  [
    68,
    {
      Angle: 30,
      Length: 6,
      Box: false,
      EnableMask: true,
      MaskRotation: 40,
      BlurOpacity: 0.42,
    },
  ],
  [68, { Angle: 45, Length: 3, EnableMask: true, DebugMask: true }],
  [68, { Angle: 43, Length: 5.5, EnableMask: true }, true],
  [23, { Rays: 1, Angle: 90 }],
  [23, { Length: 7, Angle: 30, Intensity: 4, HighlightBoost: 1 }],
  [71, { Radius: 5 }],
  [72, { Radius: 9, Aspect: 1.5 }],
  [42, { Quality: 32, Clarity: 0, TiltX: -30 }],
  ...[19, 24, 65, 66, 71, 72, 68, 23, 42, 64, 67, 69, 70].map((id) => [id, {}]),
];
for (const [width, height] of [
  [1, 1],
  [33, 7],
  [71, 83],
  [257, 193],
])
  for (const alpha of [0, 1]) {
    const data = Uint8ClampedArray.from(
      { length: width * height * 4 },
      (_, i) =>
        i % 4 === 3 ? (alpha ? i % 251 : 255) : (i * 73 + (i >> 5)) % 256,
    );
    for (const [id, p, legacy9 = false] of cases) {
      const g = graph([
        layer(id, p, legacy9 ? { legacy9: true, legacy10: true } : {}),
      ]);
      const input = { width, height, data };
      const result = render(input, g).data;
      const ref = baseline(input, g).data;
      const digest = sha(ref);
      assert.equal(sha(result), digest, id + " " + width);
      assert.equal(
        sha(decode(encode({ width, height, data: result })).data),
        digest,
      );
      rows.push({ width, height, alpha, id, p, legacy9, digest });
    }
  }
console.log(JSON.stringify(rows, null, 1));
