import { home, exclusive, prepare } from "./session.js";
import { ditherSeries } from "./dither.js";
import { capture } from "./capture.js";
import { saveSeries } from "./series.js";
prepare();
await exclusive(home, async () => {
  const [tag, action] = process.argv.slice(2);
  const { root, data, finish } = ditherSeries(tag);
  const todo = data.cases.filter((r) => r.status !== "COMPLETE");
  if (todo.length && action === "run")
    await capture(root, data, todo, finish, saveSeries);
  for (const r of data.cases) console.log(r.id, r.status, r.reason ?? "");
  if (data.cases.some((r) => r.status !== "COMPLETE")) process.exitCode = 2;
});
