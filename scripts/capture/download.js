import fs from "node:fs";
import path from "node:path";
export function listing(dir) {
  return fs
    .readdirSync(dir)
    .filter((f) => !f.startsWith("."))
    .sort();
}
export function expectedDownload(file) {
  return /^(?:raster-(?:earth172|chart-(?:512|256)|holdout|ramp167|screen137|(?:permute|photo)118|(?:ramp|atlas)119|(?:print|atlas)120|vig-(?:chart|photo|alpha)|odd116|portrait116|bands116|(?:alpha|quant|blind|detail|steps)117)|astro114)-effectapp(?: \(\d+\)| - \d{4}-\d{2}-\d{2}T\d{6}\.\d{3})?\.png$/.test(
    file,
  );
}
export function ready(dir) {
  const before = listing(dir);
  if (before.some((f) => !expectedDownload(f)))
    throw Error("BLOCKED_DOWNLOAD_FOLDER");
  return before;
}
export function fresh(dir, before) {
  const files = listing(dir).filter(
    (f) => !before.includes(f) && !f.startsWith("."),
  );
  if (files.length > 1) throw Error("BLOCKED_MULTIPLE_DOWNLOADS");
  if (!files.length || files[0].endsWith(".crdownload")) return null;
  const file = files[0],
    meta = fs.lstatSync(path.join(dir, file));
  if (!meta.isFile() || !expectedDownload(file) || meta.size > 8 * 1024 * 1024)
    throw Error("BLOCKED_DOWNLOAD_FORMAT");
  return file;
}
export async function download(page, dir, attempt, timeout = 23000, eventWait) {
  const end = Date.now() + timeout;
  let prior = null,
    partial = false;
  const started = Date.parse(attempt.started);
  if (!Number.isFinite(started) || !Array.isArray(attempt.before))
    throw Error("BLOCKED_ATTEMPT");
  while (Date.now() < end) {
    if (eventWait) await eventWait(prior ? 60 : 450);
    else await page.waitForTimeout(380);
    await dismissPromo(page, attempt);
    const file = fresh(dir, attempt.before);
    if (!file) {
      if (
        listing(dir).some(
          (f) => !attempt.before.includes(f) && f.endsWith(".crdownload"),
        )
      )
        partial = true;
      else if (prior || partial) throw Error("BLOCKED_CANCELLED");
    }
    if (file) {
      const stat = fs.statSync(path.join(dir, file));
      if (
        stat.mtimeMs < started ||
        (stat.birthtimeMs > 0 && stat.birthtimeMs < started)
      )
        throw Error("BLOCKED_STALE_FILE");
      const stamp = [
        file,
        stat.dev,
        stat.ino,
        stat.birthtimeMs,
        stat.size,
        stat.mtimeMs,
      ].join(":");
      if (stamp === prior) {
        if (attempt.stem && !file.startsWith(attempt.stem + "-effectapp"))
          throw Error("BLOCKED_SOURCE");
        attempt.receipt = {
          created: stat.birthtimeMs,
          modified: stat.mtimeMs,
          bytes: stat.size,
          device: stat.dev,
          inode: stat.ino,
        };
        attempt.file = file;
        return fs.readFileSync(path.join(dir, file));
      }
      prior = stamp;
    }
    if (await page.getByText(/log in or create an account/i).isVisible())
      throw Error("BLOCKED_LOGIN");
  }
  throw Error("BLOCKED_SAVE_OR_PERMISSION");
}

// Only dismiss the Free export upsell observed in the editor. Never accept a
// purchase, dismiss a browser permission or retry an ambiguous export.
export async function dismissPromo(page, attempt) {
  const modal = page.locator(".promo-modal:visible");
  if (!(await modal.count())) return false;
  const text = await modal.innerText();
  if (
    !/export full size/i.test(text) ||
    !/upgrade to pro/i.test(text) ||
    !/watermark/i.test(text) ||
    attempt.dismissed
  )
    throw Error("BLOCKED_PROMO");
  const close = modal.getByRole("button", { name: "Close modal", exact: true });
  if ((await close.count()) !== 1) throw Error("BLOCKED_PROMO");
  await close.click();
  attempt.dismissed = "Export full size → Close modal";
  return true;
}

// Listen before Export. Events only wake the receipt validator. Never change
// browser permissions, or accept an event/suggested filename as proof.
export async function exportPNG(page, dir, attempt) {
  let wake,
    dirty = false;
  const notify = () => {
    dirty = true;
    wake?.();
  };
  const watcher = fs.watch(dir, notify);
  const wait = (ms) =>
    new Promise((resolve) => {
      if (dirty) {
        dirty = false;
        resolve();
        return;
      }
      const timer = setTimeout(done, ms);
      function done() {
        clearTimeout(timer);
        wake = null;
        dirty = false;
        resolve();
      }
      wake = done;
    });
  page.on("download", notify);
  try {
    await page
      .getByRole("button", { name: "Export media", exact: true })
      .click();
    return await download(page, dir, attempt, 23000, wait);
  } finally {
    page.off("download", notify);
    watcher.close();
  }
}
