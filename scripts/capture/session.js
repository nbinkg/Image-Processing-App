// Dedicated local Chrome. No access to the daily Chrome profile or authentication data.
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { chromium } from "playwright";
export const home = path.resolve(".private/capture"),
  profile = path.join(home, "chrome"),
  downloads = path.join(home, "downloads");
const portPath = path.join(profile, "DevToolsActivePort");
export function prepare() {
  for (const dir of [home, profile, downloads]) {
    fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
    if (fs.realpathSync(dir) !== dir) throw Error("Unexpected profile path");
  }
}
export async function attach() {
  const [portText, endpoint] = fs
    .readFileSync(portPath, "utf8")
    .trim()
    .split("\n");
  const port = Number(portText);
  if (!/^\/devtools\/browser\/[a-f0-9-]+$/i.test(endpoint))
    throw Error("QA_ENDPOINT");
  if (!Number.isInteger(port) || port < 1024 || port > 65535)
    throw Error("QA_PORT");
  const b = await chromium.connectOverCDP("ws://127.0.0.1:" + port + endpoint, {
    noDefaults: true,
    timeout: 4000,
  });
  const ctx = b.contexts()[0];
  if (!ctx) {
    await b.close();
    throw Error("QA_CONTEXT");
  }
  return b;
}
export function launch(login = false) {
  prepare();
  assertClosed();
  fs.rmSync(portPath, { force: true });
  const args = [
    "--user-data-dir=" + profile,
    "--no-first-run",
    "--no-default-browser-check",
    ...(login ? [] : ["--remote-debugging-port=0"]),
    "https://effect.app/",
  ];
  const result = spawnSync("/usr/bin/open", [
    "-na",
    "Google Chrome",
    "--args",
    ...args,
  ]);
  if (result.status !== 0) throw Error("QA_LAUNCH");
}
// Change only this dedicated profile and only after opt-in with Chrome fully
// closed. Do not set site permissions, multiple-download or Safe Browsing flags.
export function setFolder() {
  prepare();
  assertClosed();
  const file = path.join(profile, "Default", "Preferences");
  fs.mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 });
  if (
    fs.realpathSync(path.dirname(file)) !== path.dirname(file) ||
    fs.lstatSync(file, { throwIfNoEntry: false })?.isSymbolicLink()
  )
    throw Error("QA_PROFILE_PATH");
  const prefs = fs.existsSync(file)
    ? JSON.parse(fs.readFileSync(file, "utf8"))
    : {};
  if (prefs.download?.prompt_for_download === true)
    throw Error("BLOCKED_SAVE_PROMPT");
  prefs.download = {
    ...prefs.download,
    default_directory: downloads,
    prompt_for_download: false,
  };
  fs.writeFileSync(file + ".qa", JSON.stringify(prefs), {
    mode: 0o600,
    flag: "wx",
  });
  fs.renameSync(file + ".qa", file);
}

function assertClosed() {
  const lock = path.join(profile, "SingletonLock");
  if (!fs.lstatSync(lock, { throwIfNoEntry: false })) return;
  const pid = Number(fs.readlinkSync(lock).split("-").at(-1));
  if (Number.isSafeInteger(pid) && pid > 1) {
    try {
      process.kill(pid, 0);
    } catch (e) {
      if (e.code === "ESRCH") return;
    }
  }
  throw Error("QA_PROFILE_OPEN");
}

export function checkFolder() {
  const prefs = JSON.parse(
    fs.readFileSync(path.join(profile, "Default", "Preferences"), "utf8"),
  );
  if (
    prefs.download?.default_directory !== downloads ||
    prefs.download.prompt_for_download !== false
  )
    throw Error("BLOCKED_SAVE_PREFERENCES");
}
export function runPath(id) {
  if (!/^[a-zA-Z0-9_-]{1,42}$/.test(id) || /^(chrome|downloads)$/i.test(id))
    throw Error("Invalid run ID");
  const dir = path.join(home, id);
  if (fs.lstatSync(dir, { throwIfNoEntry: false })?.isSymbolicLink())
    throw Error("QA_RUN_PATH");
  return dir;
}
export async function exclusive(dir, fn) {
  const lock = path.join(dir, "runner.lock");
  fs.writeFileSync(lock, String(process.pid), { flag: "wx", mode: 0o600 });
  try {
    return await fn();
  } finally {
    fs.unlinkSync(lock);
  }
}
