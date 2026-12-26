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
import { settle, schema, schemaDelta, identity } from "./profiler.js";
import { metadata } from "./metadata.js";
import { exportPNG, ready } from "./download.js";
import { digest, sha } from "./paper.js";
export async function capture(root, data, todo, finish, save, options = {}) {
  let browser,
    current = todo[0];
  try {
    if (todo.some((row) => row.attempts.length))
      throw Error("BLOCKED_RECONCILE");
    checkFolder();
    ready(downloads);
    browser = await attach();
    const page = await browser.contexts()[0].newPage();
    await options.preparePage?.(page);
    if (options.viewport) await page.setViewportSize(options.viewport);
    if (data.chrome && data.chrome !== browser.version())
      throw Error("BLOCKED_CHROME_VERSION");
    data.chrome = browser.version();
    const started = performance.now();
    let phase = "open",
      profile;
    if (options.profile) {
      const cdp = await page.context().newCDPSession(page);
      profile = { requests: [], at: new Date().toISOString() };
      (data.profiles ??= []).push(profile);
      await metadata(cdp, () => phase, profile.requests);
    }
    await openChart(
      page,
      fs.readFileSync(path.join(root, data.input.file)),
      data.input.file,
      () => {
        phase = "upload";
      },
      profile ? settle : undefined,
    );
    if (options.requireCanvas) {
      const size = await page
        .locator(".canvas-container canvas:visible")
        .evaluate((e) => [e.width, e.height]);
      if (size.join() !== options.requireCanvas.join())
        throw Error("BLOCKED_CANVAS");
      if (profile) profile.initialCanvas = size;
    }
    if (profile) profile.openMs = Math.round(performance.now() - started);
    const adapter = options.adapter;
    let added = false;
    for (const row of todo) {
      current = row;
      if (row.target.mode && !added) {
        phase = "add";
        const t = performance.now();
        await (adapter
          ? adapter.add(page, row.target)
          : row.target.effect === "Dither"
            ? addDither(page, !!profile)
            : row.target.effect === "Noise"
              ? addNoise(page)
              : paper(page));
        if (profile) {
          await settle(
            page,
            adapter ? undefined : (s) => verify(s, row.target, false),
          );
          profile.defaults = await (adapter?.read ?? schema)(page);
          profile.addMs = Math.round(performance.now() - t);
        }
        added = true;
      }
      phase = row.id + "-edit";
      const edit = performance.now();
      if (profile) {
        const { state, preview, ms, frames } = await (
          adapter?.configure ?? configure
        )(page, row.target, settle);
        row.readback = state;
        row.profile = {
          preview,
          frames,
          settleMs: ms,
          editMs: Math.round(performance.now() - edit),
          delta: schemaDelta(
            profile.defaults?.controls ?? [],
            (await schema(page)).controls,
          ),
        };
      } else row.readback = await configure(page, row.target);
      if (row.expectedState && digest(row.readback) !== row.expectedState)
        throw Error("BLOCKED_PAIR_STATE");
      if (profile || ["noise111", "dither115"].includes(data.kind))
        row.expectedState ??= digest(row.readback);
      if (
        options.references &&
        reuseReference(options.references, row, data, root, finish)
      ) {
        row.profile.totalMs = Math.round(performance.now() - edit);
        save(root, data);
        continue;
      }
      row.status = "VERIFIED_UI";
      row.reason = null;
      save(root, data);
      if (options.reuseOnly) throw Error("BLOCKED_REFERENCE");
      const attempt = {
        stem: data.input.file.slice(0, -4),
        started: new Date().toISOString(),
        before: ready(downloads),
        state: digest(row.readback),
      };
      row.attempts.push(attempt);
      row.status = "EXPORT_REQUESTED";
      save(root, data);
      phase = row.id + "-export";
      const t = performance.now();
      const bytes = await exportPNG(page, downloads, attempt);
      if (profile) row.profile.downloadMs = Math.round(performance.now() - t);
      const after = await (adapter?.read ?? snapshot)(page);
      (adapter?.verify ?? verify)(after, row.target);
      if (digest(after) !== attempt.state) throw Error("BLOCKED_CHANGED_STATE");
      attempt.afterState = digest(after);
      attempt.fileSHA = sha(bytes);
      finish(root, data, row, bytes);
      if (profile) row.profile.totalMs = Math.round(performance.now() - edit);
      save(root, data);
      console.log(row.id, row.status, row.output.sha256);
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

// Use a receipt only from an already verified openSeries. Preserve its
// original identity and timestamp. Never replace an ambiguous download.
export function reuseReference(index, row, data, root, finish) {
  if (
    row.repeatOf ||
    row.attempts.length ||
    !row.profile ||
    row.expectedState !== digest(row.readback)
  )
    return false;
  const matches = index.get(identity(row)) ?? [];
  const match = matches.find(
    ({ row: old }) =>
      old.input.file === row.input.file &&
      old.status === "COMPLETE" &&
      old.key !== row.key &&
      !old.repeatOf &&
      !old.reusedFrom,
  );
  if (!match || new Set(matches.map((x) => x.row.output.rgba)).size > 1)
    return false;
  const old = match.row;
  const bytes = fs.readFileSync(path.join(match.root, old.output.file));
  if (sha(bytes) !== old.output.sha256) throw Error("BLOCKED_NATIVE_HASH");
  const copy = {
    ...row,
    attempts: structuredClone(old.attempts),
    reusedFrom: {
      key: old.key,
      sha256: old.output.sha256,
      finished: old.finished,
    },
  };
  finish(root, data, copy, bytes);
  Object.assign(row, copy);
  return true;
}
