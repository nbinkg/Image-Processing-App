import fs from "node:fs";
import { fixture } from "./fixtures117.js";
import { openSeries, saveSeries } from "./series.js";
import { capture } from "./capture.js";
import { runPath, exclusive, home, prepare } from "./session.js";
import { sha, digest } from "./paper.js";
import { pathToFileURL } from "node:url";

export function viewportCase(tag) {
  if (!["fit", "full", "blind"].includes(tag)) throw Error("BLOCKED_SERIES");
  const blind = tag === "blind",
    fit = tag === "fit";
  const base = runPath("dither117-blind"),
    parent = JSON.parse(fs.readFileSync(base + "/manifest.json"));
  const target = parent.cases.find((r) => r.id === "a4").target;
  const bytes = blind
    ? fs.readFileSync(base + "/" + parent.input.file)
    : fixture("permute", 512);
  if (blind && sha(bytes) !== parent.input.sha256) throw Error("BLOCKED_INPUT");
  const width = blind ? 432 : 512,
    height = blind ? 576 : 512;
  const input = {
    file: blind ? "raster-photo118.png" : "raster-permute118.png",
    width,
    height,
    crop: "full",
    sha256: sha(bytes),
  };
  const size = {
    width,
    height,
    excludedXYXY: [0, blind ? 448 : 416, width, height],
  };
  const options = {
    profile: true,
    viewport: { width: fit ? 1440 : 1920, height: 1100 },
    requireCanvas: fit ? [431, 431] : [width, height],
  };
  const root = runPath("dither118-" + tag);
  const cases = [
    {
      id: tag,
      key: digest([options, input, size, target]),
      input,
      size,
      target,
      status: "PENDING",
      attempts: [],
    },
  ];
  const series = openSeries(root, {
    kind: "dither118",
    input,
    bytes,
    cases,
    source: options,
  });
  if (
    series.data.cases[0].status === "COMPLETE" &&
    series.data.profiles?.[0]?.initialCanvas?.join() !==
      options.requireCanvas.join()
  )
    throw Error("BLOCKED_CANVAS");
  return { options, root, ...series };
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  prepare();
  await exclusive(home, async () => {
    for (const tag of ["fit", "full", "blind"]) {
      const { root, data, options, finish } = viewportCase(tag);
      if (data.cases[0].status !== "COMPLETE")
        await capture(root, data, data.cases, finish, saveSeries, options);
      console.log(
        tag,
        data.cases[0].readback.controls[4].inputs
          .slice(0, 4)
          .map((x) => x.value),
      );
    }
  });
}
