import fs from "node:fs";
import path from "node:path";
import {
  home,
  prepare,
  launch,
  setFolder,
  checkFolder,
  runPath,
  exclusive,
} from "./session.js";
import { compareCapture } from "./compare.js";
import { initialize, save, finalize, extend } from "./store.js";
import { capture } from "./capture.js";
const [action, id = "white-pilot", ...other] = process.argv.slice(2);
async function main() {
  if (action === "extend" && other.length === 1) {
    extend(runPath(id), runPath(other[0]));
    return;
  }
  if (other.length) throw Error("Unexpected arguments");
  if (action === "login") return launch(true);
  if (action === "start") {
    if (id === "--allow-autosave") setFolder();
    checkFolder();
    return launch();
  }
  if (!["prepare", "run", "base", "check", "compare"].includes(action))
    throw Error(
      "Use login | start --allow-autosave | prepare | base | run | check | compare | extend SOURCE DEST",
    );
  const root = runPath(id);
  if (
    ["check", "compare"].includes(action) &&
    !fs.existsSync(path.join(root, "manifest.json"))
  )
    throw Error("BLOCKED_NO_MANIFEST");
  const fresh = !fs.existsSync(path.join(root, "manifest.json"));
  const data = initialize(root);
  if (fresh) save(root, data);
  console.log(root);
  const todo = data.cases.filter(
    (r) => r.status !== "COMPLETE" && (action !== "base" || !r.target.mode),
  );
  if (todo.length && ["run", "base"].includes(action))
    await capture(root, data, todo, finalize, save);
  const result = compareCapture(root, data);
  console.log(result.dir);
  for (const row of result.data.cases)
    console.log(
      row.target.id,
      row.status,
      row.reason || row.verdict || "BLOCKED_REFERENCE",
      row.locals.map((l) => l.score?.main.mae.toFixed(4) ?? "—").join(" / "),
    );
  if (["check", "compare"].includes(action) && todo.length)
    throw Error("BLOCKED_INCOMPLETE");
}
try {
  prepare();
  await exclusive(home, main);
} catch (e) {
  console.error(
    e.code === "EEXIST" ? "Check active runner / locked files" : e.message,
  );
  process.exitCode = 2;
}
