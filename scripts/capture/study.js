import { home, exclusive, prepare, runPath } from "./session.js";
import { capture } from "./capture.js";
import { saveSeries, series } from "./series.js";
const [kind, mode] = process.argv.slice(2);
prepare();
await exclusive(home, async () => {
  if (
    !["repeat", "portrait", "half"].includes(kind) ||
    !["check", "run"].includes(mode)
  )
    throw Error("study.js repeat|portrait|half check|run");
  const root = runPath("white110-" + kind);
  const { data, finish } = series(runPath("white-d0"), root, kind);
  const todo = data.cases.filter((r) => r.status !== "COMPLETE");
  if (todo.length && mode === "run")
    await capture(root, data, todo, finish, saveSeries);
  for (const r of data.cases)
    console.log(r.id, r.status, r.output?.sha256, r.output?.repeat);
  if (data.cases.some((r) => r.status !== "COMPLETE")) process.exitCode = 2;
});
