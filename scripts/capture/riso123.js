// CAP123. Matched grain settings from the CAP120 A-only large-plate chart.
import fs from "node:fs";
import { pathToFileURL } from "node:url";
import { decode } from "fast-png";
import { adapter, fields, plan, values } from "./print120.js";
import { capture } from "./capture.js";
import { prepare, exclusive, home, runPath } from "./session.js";
import { openSeries, saveSeries } from "./series.js";
import { digest, sha } from "./paper.js";
export function series123(photo = false, rect = false) {
  const baseline = plan(58, "large"),
    sample = baseline.data.cases[0];
  const base = rect
    ? plan(58, rect === "land" ? "landGrain" : "portraitGrain")
    : baseline;
  const bytes = fs.readFileSync(
    photo
      ? home + "/paper121-photo/raster-holdout.png"
      : base.root + "/" + base.data.input.file,
  );
  const { width, height } = decode(bytes),
    input = { ...sample.input, width, height, sha256: sha(bytes) };
  const size = {
    width,
    height,
    excludedXYXY: [
      0,
      photo ? 500 : rect === "land" ? 220 : rect ? 380 : 416,
      width,
      height,
    ],
  };
  const cases = (
    photo
      ? ["portrait"]
      : rect
        ? ["ABC"]
        : ["B", "C", "BC", "AB", "regB", "regC"]
  ).map((id) => {
    const target = structuredClone(sample.target);
    target.dimensions = [width, height];
    if (photo)
      target.values = values(plan(58, "full").data.cases[0].readback.stack[2]);
    else {
      const set = (name, v) => (target.values[fields[58].indexOf(name)] = v);
      for (const p of "ABC") set("Enable" + p, id.includes(p));
      set("Shift", id === "regB" ? [0.007, -0.004] : [0, 0]);
      set("ShiftC", id === "regC" ? [-0.005, 0.009] : [0, 0]);
    }
    return {
      id,
      key: digest([input, target, size]),
      input,
      size,
      target,
      status: "PENDING",
      attempts: [],
    };
  });
  const root = runPath(
    "riso123-" +
      (photo ? "portrait" : rect === "land" ? "land" : rect ? "rect" : "chart"),
  );
  return {
    root,
    ...openSeries(root, {
      kind: "riso123",
      source: "Solo 100% Normal, full crop",
      input,
      bytes,
      check: adapter.verify,
      cases,
    }),
  };
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  prepare();
  await exclusive(home, async () => {
    const { root, data, finish } = series123(
      process.argv.includes("--photo"),
      process.argv.includes("--land")
        ? "land"
        : process.argv.includes("--rect"),
    );
    const todo = data.cases.filter((r) => r.status !== "COMPLETE");
    if (todo.length)
      await capture(root, data, todo, finish, saveSeries, {
        adapter,
        profile: true,
        viewport: { width: 1920, height: 1100 },
        requireCanvas: todo[0].target.dimensions,
      });
  });
}
