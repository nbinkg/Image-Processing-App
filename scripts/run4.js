import { spawn } from "node:child_process";
import fs from "node:fs";
import { root, run } from "./case.js";
const all = process.argv.includes("--all"),
  editor = process.argv.includes("--editor");
if (fs.existsSync(root)) throw Error("Use a fresh run ID. Existing " + root);
fs.mkdirSync(root, { recursive: true });
console.log("RUN", run, root);
async function series(...tasks) {
  for (const task of tasks) {
    console.log("BEGIN", task);
    await new Promise((resolve, reject) => {
      const p = spawn(process.execPath, task.split(" "), {
        stdio: "inherit",
        env: { ...process.env, RASTER_RUN: run },
      });
      p.on("error", reject);
      p.on("exit", (code) =>
        code === 0 ? resolve() : reject(Error(task + " exited " + code)),
      );
    });
    console.log("PASS", task);
  }
}
const edits = ["tests/editor.js", "scripts/chart.js --downloads"];
if (editor) await series(...edits);
else {
  // Each sequence writes distinct reports. Default to serial for lower memory use.
  const groups = [
    [
      "tests/workers.js",
      ...(all
        ? ["tests/catalog.js", "tests/reset.js", "tests/artwork.js"]
        : []),
    ],
    [
      "scripts/probe.js",
      "scripts/audit.js",
      "scripts/chart.js",
      ...(all ? ["tests/active6.js", "tests/active6.js --options"] : []),
    ],
    ...(all
      ? [
          [
            "tests/stress4.js --batch",
            "tests/stress4.js",
            "tests/flows4.js",
            "tests/flows5.js",
            "tests/limits5.js",
            "tests/panels5.js",
          ],
          [
            "tests/stress4.js --batch --multipart",
            "tests/interactions6.js",
            "tests/state6.js",
            "tests/assets7.js",
            "tests/transactions7.js",
            "tests/viewports6.js",
          ],
          [
            "scripts/factory7.js",
            "scripts/outcome4.js",
            "tests/holdout4.js",
            "tests/holdout4.js --new",
          ],
        ]
      : []),
  ];
  if (process.env.RASTER_PARALLEL === "1") {
    const results = await Promise.allSettled(
      groups.map((tasks) => series(...tasks)),
    );
    for (const r of results) if (r.status === "rejected") throw r.reason;
  } else for (const tasks of groups) await series(...tasks);
  // Avoid measuring the 4K drag under load.
  if (all)
    await series(
      "tests/gpu6.js",
      "tests/boundaries.js",
      ...edits,
      "scripts/mechanisms.js",
      "scripts/buildlock6.js",
    );
  await series("scripts/round3.js");
}
