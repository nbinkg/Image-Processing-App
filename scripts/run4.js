import { spawnSync } from "node:child_process";
import fs from "node:fs";
import { root, run } from "./case.js";
const all = process.argv.includes("--all"),
  editor = process.argv.includes("--editor");
const tasks = editor
  ? ["tests/editor.js", "scripts/chart.js --downloads"]
  : [
      "scripts/probe.js",
      "scripts/audit.js",
      "scripts/chart.js",
      "tests/workers.js",
      ...(all
        ? [
            "tests/catalog.js",
            "tests/reset.js",
            "tests/artwork.js",
            "tests/editor.js",
            "scripts/chart.js --downloads",
            "scripts/mechanisms.js",
            "tests/flows4.js",
            "tests/stress4.js",
            "tests/stress4.js --batch",
            "scripts/outcome4.js",
            "tests/holdout4.js",
            "tests/holdout4.js --new",
            "tests/boundaries.js",
            "tests/flows5.js",
            "tests/limits5.js",
            "tests/panels5.js",
          ]
        : []),
      "scripts/round3.js",
    ];
if (fs.existsSync(root)) throw Error("Use a fresh run ID. Existing " + root);
fs.mkdirSync(root, { recursive: true });
console.log("RUN", run, root);
for (const task of tasks) {
  const result = spawnSync(process.execPath, task.split(" "), {
    stdio: "inherit",
    env: { ...process.env, RASTER_RUN: run },
  });
  if (result.status !== 0) process.exit(result.status || 1);
}
