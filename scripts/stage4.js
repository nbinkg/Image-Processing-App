// Serial resume contract for run4. Store identities, never environment values.
import fs from "node:fs";
import path from "node:path";
import { fork } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
const digest = (x) => createHash("sha256").update(x).digest("hex");
export function snapshot(paths) {
  const files = {};
  function walk(p) {
    if (!fs.existsSync(p)) return;
    const s = fs.lstatSync(p);
    if (s.isSymbolicLink()) throw Error("Unexpected QA symlink " + p);
    if (s.isDirectory()) {
      for (const f of fs.readdirSync(p).sort())
        if (f !== ".DS_Store") walk(path.join(p, f));
    } else if (s.isFile()) files[p] = digest(fs.readFileSync(p));
  }
  paths.forEach(walk);
  return files;
}
export function runLock(config) {
  const hash = (x) => digest(JSON.stringify(x));
  return {
    source: hash(
      snapshot([
        "app/src",
        "app/index.html",
        "scripts",
        "tests",
        "rust",
        "Cargo.lock",
        "Cargo.toml",
        "rust-toolchain.toml",
        "package.json",
        "package-lock.json",
        "qa/v101/lock.json",
        ".github/workflows/still.yml",
      ]),
    ),
    input: hash(
      snapshot([
        "samples",
        ".private/v101/old/app/src",
        "effect-still-codex-handoff-v2-qa/inputs/effect-calibration-v1.png",
        process.env.RASTER_REFERENCE_DIR || "effect-still-codex-handoff-v2-qa",
      ]),
    ),
    artifact: hash(snapshot(["Raster.html", "dist"])),
    config: hash(config),
    environment: hash([
      process.version,
      process.arch,
      process.platform,
      process.execArgv,
      Object.entries(process.env)
        .filter(
          ([k]) =>
            ![
              "_",
              "SHLVL",
              "npm_lifecycle_script",
              "npm_config_argv",
              "npm_config_user_agent",
              "npm_command",
              "npm_config_cache",
              "npm_config_logs_max",
              "npm_config_local_prefix",
              "npm_config_global_prefix",
              "npm_config_prefix",
            ].includes(k),
        )
        .sort(),
    ]),
  };
}
export function childStage(
  args,
  { silent = 420000, absolute = 900000, beat = 15000, env = process.env } = {},
) {
  for (const t of [silent, absolute, beat])
    if (!Number.isInteger(t) || t <= 0 || t > 2147483647)
      throw Error("Invalid QA timeout");
  return new Promise((resolve, reject) => {
    const start = performance.now();
    let last = start,
      timeout,
      force,
      heartbeats = 0;
    const grouped = process.platform !== "win32";
    const p = fork(args[0], args.slice(1), {
      env,
      detached: grouped,
      silent: true,
      execArgv: ["--import", new URL("./stageBeat.js", import.meta.url).href],
    });
    p.stdin.end();
    for (const key of ["stdout", "stderr"])
      p[key].on("data", (b) => {
        last = performance.now();
        process[key].write(b);
      });
    p.on("message", (m) => {
      if (m?.qaBeat === p.pid) heartbeats++;
    });
    const expired = (now) =>
      now - start >= absolute
        ? "absolute"
        : now - last >= silent
          ? "silence"
          : null;
    function kill(signal) {
      try {
        if (grouped) process.kill(-p.pid, signal);
        else p.kill(signal);
      } catch (e) {
        if (e.code !== "ESRCH") throw e;
      }
    }
    const stop = (reason) => {
      if (timeout) return;
      timeout = reason;
      kill("SIGTERM");
      force = setTimeout(() => kill("SIGKILL"), 1500);
    };
    const interrupt = () => stop("interrupt");
    process.once("SIGTERM", interrupt);
    process.once("SIGINT", interrupt);
    const tick = setInterval(
      () => {
        const reason = expired(performance.now());
        if (reason) stop(reason);
      },
      Math.min(500, silent, absolute),
    );
    const log = setInterval(
      () =>
        console.log(
          "QA",
          args[0],
          p.pid,
          "child beats",
          heartbeats,
          "elapsed",
          Math.round((performance.now() - start) / 1000),
          "s",
        ),
      beat,
    );
    let failure;
    p.on("error", (e) => {
      failure = e;
    });
    p.on("close", (code, signal) => {
      const now = performance.now();
      clearInterval(tick);
      clearInterval(log);
      clearTimeout(force);
      process.off("SIGTERM", interrupt);
      process.off("SIGINT", interrupt);
      timeout ??= expired(now);
      if (timeout || failure || code !== 0)
        return reject(
          failure ??
            Error(
              args.join(" ") +
                " " +
                (timeout ? "timeout " + timeout : "exit " + (signal || code)),
            ),
        );
      resolve({ durationMs: Math.round(now - start), heartbeats });
    });
  });
}
export function stages({
  dir,
  outputs,
  lock,
  resume,
  execute = childStage,
  verifyLock,
}) {
  fs.mkdirSync(dir, { recursive: true });
  let index = 0,
    previous = digest(JSON.stringify(lock)),
    reuse = !!resume;
  const key = () => digest(JSON.stringify(snapshot(outputs)));
  // Each record covers the full output snapshot at the corresponding boundary.
  // Reuse only a contiguous, hash-linked prefix and check its final snapshot.
  const prefix = [];
  if (resume) {
    while (fs.existsSync(path.join(dir, prefix.length + ".json"))) {
      const text = fs.readFileSync(
          path.join(dir, prefix.length + ".json"),
          "utf8",
        ),
        r = JSON.parse(text);
      if (
        r.status !== "PASS" ||
        r.previous !== previous ||
        JSON.stringify(r.lock) !== JSON.stringify(lock)
      )
        throw Error("QA lock or dependency mismatch; use a fresh RASTER_RUN");
      previous = digest(text);
      prefix.push(r);
    }
    if (
      fs.readdirSync(dir).filter((f) => /^\d+\.json$/.test(f)).length !==
      prefix.length
    )
      throw Error("Incomplete QA dependency chain");
    if (!prefix.length || prefix.at(-1).artifacts !== key())
      throw Error("QA artifacts not verified; use a fresh RASTER_RUN");
  }
  return async (task, options) => {
    const f = path.join(dir, index + ".json"),
      prior = prefix[index++];
    if (reuse && prior) {
      if (prior.task !== task)
        throw Error("QA stage changed; use a fresh RASTER_RUN");
      console.log("REUSE", task);
      return prior;
    }
    reuse = false;
    if (fs.existsSync(f)) throw Error("Existing QA receipt " + f);
    const result = await execute(task.split(" "), options);
    if (verifyLock && JSON.stringify(verifyLock()) !== JSON.stringify(lock))
      throw Error("QA lock changed during " + task);
    const record = {
      ...result,
      status: "PASS",
      task,
      previous,
      lock,
      artifacts: key(),
    };
    const temp = f + "." + randomUUID() + ".tmp",
      text = JSON.stringify(record);
    fs.writeFileSync(temp, text, { flag: "wx" });
    fs.renameSync(temp, f);
    previous = digest(text);
    return record;
  };
}
