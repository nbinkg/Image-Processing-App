import fs from "node:fs";
import path from "node:path";
import {
  attach,
  home,
  prepare,
  launch,
  setFolder,
  downloads,
  checkFolder,
  runPath,
  exclusive,
} from "./session.js";
import { initialize, save, finalize } from "./store.js";
import { openChart, paper, snapshot, configure, verify } from "./ui.js";
import { download, ready } from "./download.js";
import { digest } from "./paper.js";

const [action, id = "white-pilot", ...other] = process.argv.slice(2);
async function capture(root, data, todo) {
  let browser,
    current = todo[0];
  try {
    if (todo.some((row) => row.attempts.length))
      throw Error("BLOCKED_RECONCILE");
    checkFolder();
    ready(downloads);
    browser = await attach();
    const page = await browser.contexts()[0].newPage();
    if (data.chrome && data.chrome !== browser.version())
      throw Error("BLOCKED_CHROME_VERSION");
    data.chrome = browser.version();
    await openChart(
      page,
      fs.readFileSync(path.join(root, data.input.file)),
      data.input.file,
    );
    let added = false;
    for (const row of todo) {
      current = row;
      if (row.target.mode && !added) {
        await paper(page);
        added = true;
      }
      row.readback = await configure(page, row.target);
      row.status = "VERIFIED_UI";
      row.reason = null;
      save(root, data);
      const attempt = {
        started: new Date().toISOString(),
        before: ready(downloads),
        state: digest(row.readback),
      };
      row.attempts.push(attempt);
      row.status = "EXPORT_REQUESTED";
      save(root, data);
      await page
        .getByRole("button", { name: "Export media", exact: true })
        .click();
      const bytes = await download(page, downloads, attempt);
      const after = await snapshot(page);
      verify(after, row.target);
      if (digest(after) !== attempt.state) throw Error("BLOCKED_CHANGED_STATE");
      finalize(root, data, row, bytes);
      save(root, data);
      console.log(row.target.id, row.status, row.output.sha256);
    }
    await page.close();
  } catch (e) {
    const reason = /^BLOCKED_[A-Z0-9_]+$/.test(e.message)
      ? e.message
      : "BLOCKED_BROWSER";
    if (current.status !== "COMPLETE" && reason !== "BLOCKED_RECONCILE") {
      current.reason = reason;
      current.status = "BLOCKED";
      save(root, data);
    }
    throw Error(reason);
  } finally {
    await browser?.close();
  }
}

async function main() {
  if (other.length) throw Error("Unexpected arguments");
  if (action === "login") return launch(true);
  if (action === "start") {
    if (id === "--allow-autosave") setFolder();
    checkFolder();
    return launch();
  }
  if (!["prepare", "run", "base", "check"].includes(action))
    throw Error(
      "Use login | start --allow-autosave | prepare | base | run | check",
    );
  const root = runPath(id);
  if (action === "check" && !fs.existsSync(path.join(root, "manifest.json")))
    throw Error("BLOCKED_NO_MANIFEST");
  const data = initialize(root);
  save(root, data);
  console.log(root);
  const todo = data.cases.filter(
    (r) => r.status !== "COMPLETE" && (action !== "base" || !r.target.mode),
  );
  if (todo.length && ["run", "base"].includes(action))
    await capture(root, data, todo);
  for (const row of data.cases)
    console.log(
      row.target.id,
      row.status,
      row.reason || row.verdict || "BLOCKED_REFERENCE",
      row.locals.map((l) => l.score?.main.mae.toFixed(4) ?? "—").join(" / "),
    );
  if (action === "check" && todo.length) throw Error("BLOCKED_INCOMPLETE");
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
