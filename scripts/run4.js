import { childStage, runLock, stages } from "./stage4.js";
import fs from "node:fs";
import { root, run, scratch } from "./case.js";
const all = process.argv.includes("--all"),
  editor = process.argv.includes("--editor");
const resume = process.argv.includes("--resume"),
  parallel = process.env.RASTER_PARALLEL === "1",
  dir = ".private/stages/" + run;
if (resume && (!process.env.RASTER_RUN || parallel))
  throw Error("Resume requires an explicit serial RASTER_RUN");
if (!resume && [root, scratch, dir].some((x) => fs.existsSync(x)))
  throw Error("Use a fresh run ID. Existing " + root);
if (!resume) {
  fs.mkdirSync("qa/v101/runs", { recursive: true });
  fs.mkdirSync(root);
}
const options = { env: { ...process.env, RASTER_RUN: run } };
const verifyLock = () => runLock({ all, editor, run });
const stage = parallel
  ? (task) => childStage(task.split(" "), options)
  : stages({
      resume,
      dir,
      outputs: [root, scratch],
      lock: verifyLock(),
      verifyLock,
    });
console.log("RUN", run, root);
async function series(...tasks) {
  for (const task of tasks) {
    console.log("BEGIN", task);
    await stage(task, options);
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
