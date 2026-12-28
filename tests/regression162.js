// Local differential gate. Run with --priority first, then --catalog.
// Git artifacts, fresh recipes and serialized projects are distinct inputs.
import { delta } from "./delta162.js";
import fs from "node:fs";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { chromium } from "playwright";
import { decode } from "fast-png";
import { sha, digest } from "../scripts/capture/paper.js";
import { scanKeys, mixFile, mixMime } from "../app/src/mixStock.js";
import { file, read } from "./echo/fixtures.js";
import { pathToFileURL } from "node:url";
import path from "node:path";
import { lock } from "../scripts/lock.js";
const start = performance.now(),
  root = process.argv.some((a) => a.startsWith("--baseline="))
    ? ".private/cap163/"
    : ".private/cap162/",
  get = (f) => fs.readFileSync(f),
  json = (f) => JSON.parse(get(f));
const git = (...args) =>
  execFileSync("git", args, { encoding: "utf8", maxBuffer: 10000000 }).trim();
const priority = process.argv.includes("--priority");
const originals = process.argv.includes("--originals");
assert(!originals || !priority);
assert.ok(priority !== process.argv.includes("--catalog"));
const target = git("rev-parse", "HEAD");
const { frozenAt, ...expected } = json("qa/v101/lock.json");
assert.deepEqual(lock, expected);
const compareTo = process.argv
  .find((arg) => arg.startsWith("--baseline="))
  ?.slice(11);
if (compareTo !== undefined) {
  assert(/^[0-9a-f]{7,40}$/.test(compareTo));
  assert.notEqual(git("rev-parse", compareTo), target);
}
const ids = compareTo
  ? [git("rev-parse", compareTo), target]
  : priority
    ? ["6c76480", "d1af3a4", "386387a", "55ad3cc", "e24bd57", target]
    : ["55ad3cc", "e24bd57", target];
const inputs = priority
  ? {
      echo: file(0),
      game: ".private/capture/dither117-blind/raster-blind117.png",
      ...(compareTo
        ? { photo: ".private/capture/game162/raster-photo118.png" }
        : {}),
      portrait: "samples/portrait7.png",
    }
  : Object.fromEntries(
      ["offset", "orbital", "atlas3"].map((n) => [n, "samples/" + n + ".png"]),
    );
const versions = [],
  d = {
    runtime: {},
    inputs: {},
    stocks: {},
    versions: [],
    results: [],
    failures: [],
  };
const hashFile = (f) => sha(get(f));
fs.mkdirSync(root, { recursive: true });
for (const [name, f] of Object.entries(inputs)) {
  const { data, width, height } = read(f);
  d.inputs[name] = {
    file: f,
    sha: hashFile(f),
    rgba: sha(data),
    width,
    height,
  };
}
for (const rev of ids) {
  const commit = git("rev-parse", rev);
  const dir =
    rev === target
      ? "./"
      : rev === "6c76480"
        ? ".private/v101/old/"
        : root + rev + "/";
  if (!fs.existsSync(dir) && rev !== "6c76480") {
    fs.mkdirSync(dir);
    const tar = execFileSync(
      "git",
      ["archive", commit, "app/src", "Raster.html"],
      { maxBuffer: 120000000 },
    );
    execFileSync("tar", ["-xf", "-", "-C", dir], { input: tar });
  }
  const files = git("ls-tree", "-r", commit, "app/src", "Raster.html")
    .split("\n")
    .map((x) => x.split("\t")[1]);
  const hashes = execFileSync("git", ["hash-object", "--stdin-paths"], {
    input: files.map((f) => dir + f + "\n").join(""),
    encoding: "utf8",
  })
    .trim()
    .split("\n");
  assert.deepEqual(
    hashes,
    git("ls-tree", "-r", commit, "app/src", "Raster.html")
      .split("\n")
      .map((x) => x.split(" ")[2].split("\t")[0]),
  );
  const html = hashFile(dir + "Raster.html");
  const tag = { "55ad3cc": 159, e24bd57: 160, "802a3b8": 161 }[
    commit.slice(0, 7)
  ];
  const frozen =
    tag && !compareTo && json(".private/cap" + tag + "/frozen.json");
  if (frozen) assert.equal(html, frozen.html);
  const binary =
    compareTo &&
    get(dir + "Raster.html")
      .toString()
      .match(/AGFzbQE[A-Za-z0-9+/=]+/);
  const wasm = binary ? sha(Buffer.from(binary[0], "base64")) : frozen?.wasm;
  const mod = (n) =>
    import(pathToFileURL(path.resolve(dir + "app/src/" + n + ".js")));
  const { catalog, recipes } = await mod("recipes");
  const { graph, pack, unpack } = await mod("graph");
  const graphs = {};
  const port = originals ? json(dir + "app/src/originals.json").port : null;
  for (const { ref, node } of catalog ?? recipes) {
    if (priority && !["preset:echo", "preset:gameboy camera"].includes(ref))
      continue;
    if (originals) {
      // Teal Original is already part of the protected catalog batch.
      if (port[ref] && ref !== "preset:teal and peach")
        graphs["original:" + ref.slice(7)] = graph([port[ref]]);
    } else graphs[ref] = graph([node]);
  }
  if (originals) assert.equal(Object.keys(graphs).length, 141);
  else if (priority) {
    const solo = structuredClone(graphs["preset:gameboy camera"]);
    solo.layers[0].layers[0].enabled = false;
    graphs["solo:dither"] = solo;
  } else {
    assert.equal(Object.keys(graphs).length, 144);
    graphs["original:teal"] = graph([
      json(dir + "app/src/originals.json").port["preset:teal and peach"],
    ]);
  }
  const meta = {
    commit,
    html,
    wasm,
    tree: git("rev-parse", commit + ":app/src"),
    verifiedFiles: files.length,
    renderer: graph().renderer,
    recipe: hashFile(dir + "app/src/recipe-settings.json"),
    modules: Object.fromEntries(
      files
        .filter((f) => f.endsWith(".js"))
        .map((f) => [path.basename(f), hashFile(dir + f)]),
    ),
    ...(priority ? { states: graphs } : {}),
    graphs: Object.fromEntries(
      Object.entries(graphs).map(([k, g]) => [k, digest(g)]),
    ),
  };
  d.versions.push(meta);
  versions.push({ dir, rev, meta, graphs, pack, unpack });
}
const browser = await chromium.launch({ channel: "chrome" });
d.runtime = {
  chrome: browser.version(),
  node: process.version,
  system: process.platform,
  arch: process.arch,
};
const urlData = (f, mime = "image/png") =>
  "data:" + mime + ";base64," + get(f).toString("base64");
try {
  for (const v of versions) {
    const page = await browser.newPage();
    await page.context().setOffline(true);
    await page.goto(pathToFileURL(path.resolve(v.dir + "Raster.html")).href);
    await page.waitForFunction(
      () =>
        window.__RASTER_OFFLINE__?.worker &&
        document.querySelector("#activity")?.hidden,
      null,
      { timeout: 12000 },
    );
    v.meta.worker = await page.evaluate(async () => {
      const hash = (window.hashData = async (bytes) =>
        Array.from(
          new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)),
          (x) => x.toString(16).padStart(2, "0"),
        ).join(""));
      const worker = window.__RASTER_OFFLINE__.worker;
      window.makeJob = () => new Worker(worker);
      window.scans = {};
      window.seq = 0;
      return hash(await (await fetch(worker)).arrayBuffer());
    });
    for (const [fixture, f] of Object.entries(inputs)) {
      const src = { name: path.basename(f), data: urlData(f) };
      await page.evaluate((s) => (window.src = s), src);
      for (const [ref, g] of Object.entries(v.graphs)) {
        const echo = ref === "preset:echo";
        if (priority && fixture !== "portrait" && (fixture === "echo") !== echo)
          continue;
        const tasks = [["fresh", g]];
        // Reopen identical project bytes through each target's own parser.
        const previous = priority
          ? versions.slice(0, versions.indexOf(v))
          : versions.slice(0, 1);
        for (const p of previous) {
          const packed = JSON.stringify(p.pack(p.graphs[ref], src));
          const restored = v.unpack(JSON.parse(packed));
          assert.equal(restored.source.data, src.data);
          tasks.push(["saved:" + p.rev.slice(0, 7), restored.g, sha(packed)]);
        }
        const unique = new Map();
        for (const [kind, graph, project] of tasks) {
          const key = digest(graph);
          if (!unique.has(key)) unique.set(key, { graph, uses: [] });
          unique.get(key).uses.push({ kind, project });
        }
        for (const [key, { graph, uses }] of unique) {
          const scans = Array.from(scanKeys(graph));
          for (const k of scans) {
            if (await page.evaluate((k) => !!window.scans[k], k)) continue;
            const h = k.slice(13),
              name = mixFile(h),
              f = v.dir + "app/src/mix/" + name;
            assert.equal(hashFile(f), h);
            const rec = await page.evaluate(
              async ({ k, name, data }) => {
                const bmp = await createImageBitmap(
                  await (await fetch(data)).blob(),
                  {
                    imageOrientation: "from-image",
                    colorSpaceConversion: "default",
                  },
                );
                const { width, height } = bmp,
                  c = new OffscreenCanvas(width, height).getContext("2d", {
                    willReadFrequently: true,
                    colorSpace: "srgb",
                  });
                c.drawImage(bmp, 0, 0);
                bmp.close();
                window.scans[k] = { name, data };
                return {
                  width,
                  height,
                  rgba: await hashData(
                    c.getImageData(0, 0, width, height).data,
                  ),
                };
              },
              { k, name, data: urlData(f, mixMime(h)) },
            );
            if (d.stocks[h]) assert.deepEqual(rec, d.stocks[h]);
            d.stocks[h] = rec;
          }
          const current = uses.some((x) => x.kind === "fresh");
          const modes =
            priority && current && v.meta.wasm && fixture !== "portrait"
              ? ["js", "wasm", "webgl2"]
              : ["js"];
          for (const mode of modes) {
            const res = await page.evaluate(
              async ({ graph, scans, mode, cold }) => {
                const w = cold ? makeJob() : (window.job ??= makeJob());
                const assets = Object.fromEntries(
                  scans.map((k) => [k, window.scans[k]]),
                );
                async function run(options) {
                  const token = ++window.seq;
                  return new Promise((resolve, reject) => {
                    const t = setTimeout(
                      () => reject(Error("worker timeout")),
                      45000,
                    );
                    w.onmessage = ({ data }) => {
                      clearTimeout(t);
                      if (data.error || data.token !== token)
                        reject(Error(data.error || "job token"));
                      else resolve(data);
                    };
                    w.onerror = (e) => reject(Error(e.message));
                    w.postMessage({
                      source: window.src,
                      graph,
                      assets,
                      options,
                      token,
                      backend: mode === "js" ? undefined : mode,
                    });
                  });
                }
                try {
                  const a = await run(),
                    b = await run({ format: "png" });
                  const preview = await hashData(a.img.data);
                  const bytes = await new Promise((r) => {
                    const f = new FileReader();
                    f.onload = () => r(f.result.split(",")[1]);
                    f.readAsDataURL(b.blob);
                  });
                  const route = (l) =>
                    l?.map(({ id, backend, ids }) => [backend, id ?? ids]);
                  return {
                    preview,
                    bytes,
                    mime: b.blob.type,
                    route: route(a.profile),
                    exportRoute: route(b.profile),
                  };
                } finally {
                  if (cold) w.terminate();
                }
              },
              { graph, scans, mode, cold: priority },
            );
            const b = Buffer.from(res.bytes, "base64"),
              im = decode(b);
            delete res.bytes;
            const { width, height } = d.inputs[fixture];
            assert.deepEqual(
              [im.width, im.height, im.channels, res.mime],
              [width, height, 4, "image/png"],
            );
            const rgba = sha(im.data);
            const row = {
              rev: v.rev.slice(0, 7),
              fixture,
              ref,
              graph: key,
              uses,
              scans,
              mode,
              ...res,
              rgba,
              png: sha(b),
            };
            d.results.push(row);
            if (priority && current && mode === "js")
              fs.writeFileSync(
                root +
                  [row.rev, fixture, ref.replace(":", "-")].join("_") +
                  ".png",
                b,
              );
            if (rgba !== res.preview)
              d.failures.push({ ...row, error: "PREVIEW_EXPORT" });
          }
        }
      }
      console.log(
        v.rev.slice(0, 7),
        fixture,
        d.results.length,
        Math.round(performance.now() - start),
      );
    }
    await page.close();
  }
} finally {
  await browser.close();
  d.elapsed = performance.now() - start;
  fs.writeFileSync(
    root +
      (originals ? "originals-" : priority && compareTo ? "priority-" : "") +
      (compareTo
        ? "diff-" + ids[0] + "-" + target
        : priority
          ? "priority"
          : "catalog") +
      ".json",
    JSON.stringify(d),
  );
}

if (compareTo && priority) {
  const [base, current] = d.versions;
  assert.deepEqual(d.failures, []);
  assert.deepEqual(current.graphs, base.graphs);
  const rows = d.results.filter((r) => r.rev === ids[0].slice(0, 7));
  assert.equal(rows.length, 8);
  for (const a of rows) {
    const matches = d.results.filter(
      (r) =>
        r.ref === a.ref &&
        r.fixture === a.fixture &&
        r.rev === target.slice(0, 7),
    );
    const modes =
      current.wasm && a.fixture !== "portrait"
        ? ["js", "wasm", "webgl2"]
        : ["js"];
    assert.deepEqual(
      matches.map((r) => r.mode),
      modes,
    );
    for (const b of matches) {
      assert.deepEqual(
        b.uses.map((u) => u.kind),
        ["fresh", "saved:" + a.rev],
      );
      assert.equal(b.graph, a.graph);
      assert.equal(b.rgba, a.rgba, a.ref + " " + a.fixture + " " + b.mode);
    }
  }
} else if (compareTo && process.argv.includes("--reviewed163")) {
  // Only the exact pre-migration and CAP162 artifacts. No general exception.
  const { review163 } = await import("./compare163.js");
  console.log("Verified against CAP162 ledger", review163(d).length);
} else if (compareTo) {
  const failures = delta(d);
  console.log(
    "Differences requiring review",
    failures.length,
    failures.slice(0, 8),
  );
  assert.equal(failures.length, 0);
}
