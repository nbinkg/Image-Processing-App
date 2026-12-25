import { home, exclusive, prepare, runPath } from "./session.js";
import { capture } from "./capture.js";
import { saveSeries } from "./series.js";
import { studySeries } from "./noise.js";
const [arg, action] = process.argv.slice(2);
if (
  ![
    "512",
    "256",
    "sweep",
    "photo",
    "transfer",
    "validation",
    "components",
    "astro",
    "fresh",
  ].includes(arg) ||
  !["run", "check"].includes(action)
)
  throw Error(
    "study111.js 512|256|sweep|photo|transfer|validation|components|astro|fresh run|check",
  );
prepare();
await exclusive(home, async () => {
  const root = runPath("noise111-" + arg);
  const { data, finish } = await studySeries(root, arg);
  const todo = data.cases.filter((r) => r.status !== "COMPLETE");
  if (todo.length && action === "run")
    await capture(root, data, todo, finish, saveSeries);
  for (const row of data.cases)
    console.log(row.id, row.status, row.reason || "", row.output?.sha256);
  if (data.cases.some((r) => r.status !== "COMPLETE")) process.exitCode = 2;
});
