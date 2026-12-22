// Generate tagged fixtures in memory, keep only channel values and digests.
import { chromium } from "playwright";
import { createServer } from "vite";
import assert from "node:assert/strict";
import fs from "node:fs";
import { decode } from "fast-png";
import { hash } from "../scripts/case.js";
const server = await createServer({
  root: "app",
  server: { host: "127.0.0.1", watch: null, hmr: false },
});
const browser = await chromium.launch({
  channel: process.env.CHANNEL || "chrome",
});
try {
  await server.listen();
  const page = await browser.newPage();
  await page.goto(server.resolvedUrls.local[0]);
  const rows = [];
  const codes = [
    0, 0, 0, 255, 64, 64, 64, 255, 128, 128, 128, 255, 248, 133, 65, 255, 82,
    188, 127, 255, 75, 112, 214, 255, 255, 255, 255, 255,
  ];
  for (const colorSpace of ["srgb", "display-p3"]) {
    const { url, png, rgba } = await page.evaluate(
      async ({ colorSpace, codes }) => {
        const { pixels, output } = await import("/src/io.js");
        const c = document.createElement("canvas");
        c.width = codes.length / 4;
        c.height = 1;
        const ctx = c.getContext("2d", { colorSpace });
        ctx.putImageData(
          new ImageData(new Uint8ClampedArray(codes), c.width, 1, {
            colorSpace,
          }),
          0,
          0,
        );
        const url = c.toDataURL(),
          img = await pixels({ data: url });
        return {
          url,
          png: Array.from(
            new Uint8Array(
              await (await output(img, { format: "png" })).arrayBuffer(),
            ),
          ),
          rgba: Array.from(img.data),
        };
      },
      { colorSpace, codes },
    );
    const source = Buffer.from(url.split(",")[1], "base64");
    const tags = [];
    for (let i = 8; i < source.length; i += source.readUInt32BE(i) + 12)
      tags.push(source.toString("ascii", i + 4, i + 8));
    const expected = Array.from(codes);
    if (colorSpace === "display-p3") {
      assert.ok(tags.includes("iCCP") || tags.includes("cICP"));
      // Linear Display P3 → linear sRGB, both D65.
      const m = [
        [1.22494, -0.22494, 0],
        [-0.042057, 1.042057, 0],
        [-0.019638, -0.078636, 1.098274],
      ];
      for (let i = 0; i < codes.length; i += 4) {
        const linear = codes
          .slice(i, i + 3)
          .map((x) => x / 255)
          .map((x) =>
            x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4,
          );
        m.forEach((row, k) => {
          const v = Math.max(
            0,
            Math.min(
              1,
              row.reduce((s, w, j) => s + w * linear[j], 0),
            ),
          );
          expected[i + k] = Math.round(
            255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055),
          );
        });
      }
    }
    const max = Math.max(...rgba.map((v, i) => Math.abs(v - expected[i])));
    const limit = colorSpace === "srgb" ? 0 : 2;
    assert.deepEqual(Array.from(decode(Uint8Array.from(png)).data), rgba);
    rows.push({
      colorSpace,
      tags,
      input: hash(source),
      codes,
      expected,
      rgba,
      limit,
      max,
      png: hash(Uint8Array.from(png)),
    });
    console.log(colorSpace, tags, max, limit);
  }
  fs.writeFileSync(
    "qa/v10/color.json",
    JSON.stringify({ browser: browser.version(), rows }, null, 2),
  );
  for (const r of rows) assert.ok(r.max <= r.limit, r.colorSpace);
} finally {
  await browser.close();
  await server.close();
}
