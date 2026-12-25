import fs from "node:fs";
import path from "node:path";
import { attach, downloads, checkFolder } from "./session.js";
import {
  openChart,
  paper,
  addNoise,
  addDither,
  snapshot,
  configure,
  verify,
} from "./ui.js";
import { download, ready } from "./download.js";
import { digest, sha } from "./paper.js";
export async function capture(root, data, todo, finish, save) {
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
        await (row.target.effect === "Dither"
          ? addDither(page)
          : row.target.effect === "Noise"
            ? addNoise(page)
            : paper(page));
        added = true;
      }
      row.readback = await configure(page, row.target);
      if (row.expectedState && digest(row.readback) !== row.expectedState)
        throw Error("BLOCKED_PAIR_STATE");
      if (["noise111", "dither115"].includes(data.kind))
        row.expectedState ??= digest(row.readback);
      row.status = "VERIFIED_UI";
      row.reason = null;
      save(root, data);
      const attempt = {
        stem: data.input.file.slice(0, -4),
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
      attempt.afterState = digest(after);
      attempt.fileSHA = sha(bytes);
      finish(root, data, row, bytes);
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
