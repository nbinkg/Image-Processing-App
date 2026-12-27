// Reuse the receipt, panel readback and PNG guards of CAP131.
import { pathToFileURL } from "node:url";
import fs from "node:fs";
import { encode } from "fast-png";
import { sha } from "./paper.js";
export function wedge(lineX = 120) {
  const data = new Uint8Array(480 * 480 * 4);
  for (let y = 0, i = 0; y < 480; y++)
    for (let x = 0; x < 480; x++, i += 4) {
      const n = Math.floor(x / 32) * 17;
      const v =
        y < 80
          ? n
          : y < 144
            ? x % 80 < 40
              ? 224
              : 128
            : y >= 200 && y < 280
              ? x >= 200 && x < 280
                ? 255
                : 0
              : y >= 320 && y < 340 && x === lineX
                ? 255
                : 0;
      data.set(
        [
          v,
          y >= 80 && y < 144 && Math.floor(x / 80) % 3 === 0 ? 0 : v,
          y >= 80 && y < 144 && Math.floor(x / 80) % 3 !== 1 ? 0 : v,
          255,
        ],
        i,
      );
    }
  return Buffer.from(encode({ width: 480, height: 480, data }));
}
const settings = {
  mode0: [0.81, 2.94, 0.4, 0.22, 1, 0],
  mode7: [0.81, 2.94, 0.4, 0.22, 1, 7],
  add: [0.8, 1.5, 0.4, 0.6, 0, 0],
  zero: [0.19, 0, 0.4, 0.85, 0, 0],
  pink: [0.19, 1.08, 0.4, 0.85, 0, 0],
  hard: [0.19, 1.08, 0, 0.85, 0, 0],
  blend1: [0.19, 1.08, 0.4, 0.85, 1, 0],
  narrow: [0.19, 1.08, 0.4, 0.1, 0, 0],
  factor1: [0.19, 1.08, 0.4, 1, 0, 0],
  half: [0.19, 0.54, 0.4, 0.85, 0, 0],
};
// Import the private CAP131 session only for an explicit capture. The
// reference-free fixture is also used by a clean checkout's unit tests.
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href &&
  process.argv[2] === "--capture"
) {
  await captureBloom("bloom132", wedge(), 480, process.argv.slice(3));
}

export async function captureBloom(batch, b, height, ids) {
  const { inPage, panel, dir, captureCase } = await import(
    "./pink131.js?batch=" + batch
  );
  const { openChart } = await import("./ui.js");
  const { adapter } = await import("./print120.js");
  const { settle } = await import("./profiler.js");
  await inPage(async (p) => {
    fs.mkdirSync(dir, { recursive: true });
    const file = "raster-holdout.png";
    const path = dir + "/" + file;
    if (!fs.existsSync(path)) fs.writeFileSync(path, b, { flag: "wx" });
    else if (sha(fs.readFileSync(path)) !== sha(b))
      throw Error("Input changed");
    await openChart(p, b, file);
    await p
      .locator(".card__name:visible")
      .filter({ hasText: /^bloom$/i })
      .first()
      .click();
    await settle(p);
    const { layerState, dimensions, frame } = await adapter.read(p);
    const s = await panel(p, 0);
    const m = {
      input: { file, sha256: sha(b), width: 480, height, crop: "full" },
      chrome: p.context().browser().version(),
      layerState,
      dimensions,
      frame,
      panels: { 0: s },
      assets: {},
    };
    console.log(layerState, s.numbers);
    if (
      layerState.length !== 1 ||
      s.numbers.slice(1, 7).join() != settings.add.join()
    )
      throw Error("Add state changed");
    const fileName = dir + "/pink.json";
    const value = JSON.stringify(m, null, 2);
    if (fs.existsSync(fileName)) {
      if (fs.readFileSync(fileName, "utf8") !== value)
        throw Error("Panel changed");
    } else fs.writeFileSync(fileName, value);
    const { input } = JSON.parse(fs.readFileSync(dir + "/pink.json"));
    for (const id of ids)
      await captureCase(
        p,
        id,
        input,
        [0],
        0,
        Object.fromEntries(settings[id].map((v, i) => [i + 1, v])),
      );
    await p.close();
  }, true);
}
