import fs from "node:fs";
import path from "node:path";
import { pairs } from "./pairs.js";
import { lock } from "../lock.js";
import { locals, png, digest, scores, regions, sha } from "./paper.js";
import { reportHTML, write } from "./store.js";

// A render never belongs in the native checkpoint. Re-run even on cache hit
// to catch nondeterminism, but publish each set of results only once.
export function compareCapture(
  root,
  capture,
  { engine = digest(lock.engine), renderer } = {},
) {
  const reference = sha(fs.readFileSync(path.join(root, "manifest.json")));
  const comparison = {
    reference,
    engine,
    measure: lock.measure,
    regions,
    protocol: digest(
      ["paper", "compare", "store", "pairs"].map((k) =>
        sha(fs.readFileSync(new URL(k + ".js", import.meta.url))),
      ),
    ),
  };
  const parent = path.join(root, "comparisons");
  fs.mkdirSync(parent, { recursive: true, mode: 0o700 });
  const dir = path.join(parent, digest(comparison));
  const exists = fs.existsSync(dir);
  const out = exists ? dir : fs.mkdtempSync(path.join(parent, ".pending-"));
  try {
    const src = png(fs.readFileSync(path.join(root, capture.input.file)));
    const data = structuredClone(capture);
    data.comparison = comparison;
    for (const row of data.cases) {
      const native = row.output
        ? png(fs.readFileSync(path.join(root, row.output.file)))
        : null;
      row.locals = locals(out, src, row.target, exists, renderer);
      if (native)
        for (const local of row.locals) {
          local.score = scores(
            native,
            png(fs.readFileSync(path.join(out, local.file))),
            row.target.id,
          );
        }
    }
    data.distortion = pairs(root, out, data);
    const file = path.join(out, "manifest.json");
    if (exists) {
      if (digest(JSON.parse(fs.readFileSync(file))) !== digest(data))
        throw Error("BLOCKED_COMPARISON_DRIFT");
    } else {
      write(file, data);
      reportHTML(out, data);
      fs.renameSync(out, dir);
    }
    return { dir, data };
  } finally {
    if (!exists && fs.existsSync(out))
      fs.rmSync(out, { recursive: true, force: true });
  }
}
