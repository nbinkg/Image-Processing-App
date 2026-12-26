// One process, one renderer. Native manifests remain independent of engine revisions.
import fs from "node:fs";
import { createCanvas, ImageData } from "@napi-rs/canvas";
import { execFileSync } from "node:child_process";
import { chart, sha, digest, png } from "./paper.js";
import { cachedFrame, writePair } from "./evaluate.js";
import { existing126, params126 } from "./batch126.js";
import * as print from "./print120.js";
import { catalog } from "../../app/src/recipes.js";
import { existing, rasterState, keys, response } from "./solo119.js";
import { archive, experiment } from "./study117.js";
import { studySeries } from "./noise.js";
import { viewportCase } from "./viewport118.js";
import { identity } from "./profiler.js";
import { write } from "./store.js";
import { lock } from "../lock.js";
import { roster, screen, region, score } from "./screen118.js";
import { render } from "../../app/src/render.js";
import { graph, layer } from "../../app/src/graph.js";
import { selection } from "./selection118.js";
import { ditherSettings } from "../../app/src/dither.js";
globalThis.OffscreenCanvas = createCanvas;
const start = performance.now(),
  args = process.argv.slice(2);
const scope = args.find((s) => s.startsWith("--scope="))?.slice(8) || "dither";
const effects = roster(),
  chosen = new Set();
for (const term of scope.toLowerCase().split(",")) {
  const matches = effects.filter((e) =>
    ["all", String(e.id), e.ref.slice(7), e.dispatch.split(" ")[0]].includes(
      term,
    ),
  );
  if (!matches.length) throw Error("Unknown scope " + term);
  for (const e of matches) chosen.add(e.id);
}
if (chosen.has(58)) {
  const { prepareRiso } = await import("../../app/src/risoStock.js");
  const { decodeStock } = await import("./stock121.js");
  await prepareRiso([layer(58, {}, { operatorVersion: 3 })], decodeStock);
}
if (chosen.has(61)) await (await import("./stock121.js")).stocks();
const ids = [...chosen].sort((a, b) => a - b),
  name = ids.length === 77 ? "all" : ids.join("-");
const dir = ".private/cap118/",
  engine = digest(lock.engine),
  root = dir + name + "-" + engine.slice(0, 12) + "/";
fs.mkdirSync(root, { recursive: true });
if (args.includes("--live")) {
  const { survey } = await import("./survey118.js");
  await survey(ids);
  await survey(ids, true);
}
const report = {
  engine,
  scope,
  ids,
  input: sha(chart()),
  rows: [],
  ledger: [],
  hits: 0,
  renders: 0,
};
if (chosen.has(30)) write(root + "sampling.json", selection());
const src = png(chart()),
  tracks = new Map();
const pinned = dir + "baseline.json";
const prior = dir + "baseline-extra.json";
const prev = fs.existsSync(pinned)
  ? {
      ...JSON.parse(fs.readFileSync(pinned)),
      ...(fs.existsSync(prior) ? JSON.parse(fs.readFileSync(prior)) : {}),
    }
  : null;
function run(e, key, source, g, ref, hash, cut, role, extra = {}, assets = {}) {
  const palettes = {};
  const { frame, hit, meta } = cachedFrame(
    ".private/cap117/cache",
    { engine, graph: g, source, assets },
    () => ({
      frame: render(source, g, null, assets, null, { palettes }),
      palettes,
    }),
  );
  report[hit ? "hits" : "renders"]++;
  const preview = role === "PREVIEW_ONLY",
    out = preview ? region(frame, 120, 8, 272, 400) : frame;
  const id = e.id,
    group = id === 76 ? "vân + alpha" : e.fixture;
  const measured = score(group, ref, out, cut);
  const record = {
    id,
    key,
    role,
    hash,
    graph: g,
    cache: meta.key,
    rgba: meta.rgba,
    palettes: meta.palettes,
    ...extra,
    ...measured,
  };
  const before = prev?.[key];
  record.regression = !before
    ? "UNBASELINED"
    : before.hash !== hash || before.input !== sha(source.data)
      ? "DIFFERENT_REFERENCE"
      : before.rgba === meta.rgba
        ? "UNCHANGED"
        : "CHANGED_REVIEW";
  if (record.regression === "CHANGED_REVIEW")
    record.deltaBlock = record.metrics.block - before.block;
  report.rows.push(record);
  tracks.set(key, {
    hash,
    input: sha(source.data),
    rgba: meta.rgba,
    block: record.metrics.block,
  });
  const file = root + key + ".png";
  writePair(
    file,
    {
      native: hash,
      referenceRGBA: sha(ref.data),
      raster: meta.rgba,
      roi: [0, 0, out.width, cut],
      view: sha(out.data),
    },
    () => {
      const w = out.width,
        c = createCanvas(2 * w, cut),
        ctx = c.getContext("2d");
      for (const [i, img] of [ref, out].entries())
        ctx.putImageData(
          new ImageData(img.data, img.width, img.height),
          i * w,
          0,
        );
      return c.toBuffer("image/png");
    },
  );
  return { record, out };
}
async function native(e) {
  const noise = e.id === 76;
  const all = [];
  const solo = Object.hasOwn(keys, e.id);
  const printing = Object.hasOwn(print.fields, e.id);
  const batch = e.id === 7 || e.id === 72;
  if (batch) all.push(...existing126(e.id));
  else if (printing) all.push(...print.existing(e.id));
  else if (solo) all.push(...existing(e.id));
  else if (noise) {
    for (const t of [
      "astro",
      "components",
      "fresh",
      "512",
      "256",
      "sweep",
      "transfer",
      "photo",
      "validation",
    ]) {
      const root = ".private/capture/noise111-" + t;
      if (fs.existsSync(root + "/manifest.json"))
        all.push({ root, ...(await studySeries(root, t)) });
    }
  } else {
    if (!fs.existsSync(".private/capture/dither117-blind/manifest.json")) {
      e.missing.push("CAP117 archive");
      return;
    }
    const refs = archive();
    all.push(
      ...refs,
      ...["steps", "alpha", "quant", "detail", "blind"].map((t) =>
        experiment(t, refs),
      ),
    );
    for (const t of ["fit", "full", "blind"])
      if (fs.existsSync(".private/capture/dither118-" + t + "/manifest.json"))
        all.push(viewportCase(t));
  }
  const bases = new Map();
  if (solo)
    all.sort(
      (a, b) =>
        Number(b.data.cases[0].id === "add") -
        Number(a.data.cases[0].id === "add"),
    );
  for (const { root: folder, data } of all) {
    const { width: w, height: h, file } = data.input;
    const read = (f) => png(fs.readFileSync(folder + "/" + f), w, h, true);
    const source = read(file);
    for (const row of data.cases) {
      if (row.status !== "COMPLETE") {
        e.missing.push(row.key);
        continue;
      }
      const t = row.target,
        key = folder.split("/").at(-1) + (solo || printing ? "" : "-" + row.id);
      if (printing) {
        const reference = read(row.output.file),
          cut = row.size.excludedXYXY[1];
        function compare(
          layers,
          role,
          suffix = "",
          src = source,
          height = cut,
        ) {
          const { record, out } = run(
            e,
            key + suffix,
            src,
            graph(layers),
            reference,
            row.output.sha256,
            height,
            role,
            {
              state: identity(row),
              input: data.input.sha256,
              manifest: folder,
              receipt: row.key,
              sourceRGBA: sha(src.data),
            },
          );
          let peak = 0;
          for (let i = 0; i < w * height * 4; i++)
            peak = Math.max(peak, Math.abs(out.data[i] - reference.data[i]));
          record.peak = peak;
          if (role === "BASE" && peak) throw Error("BLOCKED_BASE " + key);
        }
        if (!t.mode) compare([], "BASE");
        else if (t.prefix) {
          const group = structuredClone(
            catalog.find((p) => p.ref === "preset:" + t.effect).node,
          );
          group.layers[1].enabled = t.prefix === 2;
          compare([group], "PREFIX_DIAGNOSTIC");
          if (t.prefix === 2) {
            const prior = all.find((a) => a.data.cases[0].target.prefix === 1);
            if (
              prior?.data.input.sha256 === data.input.sha256 &&
              prior.data.cases[0].status === "COMPLETE"
            ) {
              const bottom = png(
                fs.readFileSync(
                  prior.root + "/" + prior.data.cases[0].output.file,
                ),
                w,
                h,
                true,
              );
              compare(
                [group.layers[1]],
                "FACTORY_ON_PREFIX",
                "-isolated",
                bottom,
                cut - 16,
              );
              // Cross Hatch uses an archived model with a different control schema.
              if (e.id === 58) {
                const params = print.printParams({
                  ...t,
                  prefix: null,
                  values: print.values(row.readback.stack[2]),
                });
                for (const version of [1, 2, 3, 4]) {
                  const op = layer(e.id, params, { uid: "solo" });
                  if (version > 1) op.operatorVersion = version;
                  else delete op.operatorVersion;
                  compare(
                    [op],
                    "MAPPED_ON_PREFIX",
                    "-isolated-v" + version,
                    bottom,
                    cut - 16,
                  );
                }
              }
            }
          }
        } else {
          const params = print.printParams(t);
          const op = layer(e.id, params, { uid: "solo" });
          for (const k of Object.keys(params))
            if (params[k] !== op.params[k])
              throw Error("BLOCKED_MAPPING " + key + " " + k);
          if (row.id === "add")
            compare(
              [layer(e.id, {}, { uid: "solo" })],
              "ADD_DEFAULT",
              "-local",
            );
          compare([op], "NATIVE_ROI");
          compare([{ ...op, operatorVersion: 2 }], "CANDIDATE", "-v2");
          if (e.id === 58) {
            const original = { ...op };
            delete original.operatorVersion;
            compare([original], "HISTORICAL", "-v1");
            compare([{ ...op, operatorVersion: 3 }], "HISTORICAL", "-v3");
          }
        }
        continue;
      }
      const mapped = batch
        ? { params: params126(t) }
        : solo
          ? rasterState(t)
          : null;
      const params = mapped
        ? mapped.params
        : noise
          ? t.graph.layers[0]?.params
          : ditherSettings(
              {
                Palette: t.edit ? "Custom" : t.palette,
                Swatches: t.edit ? t.swatches : [],
                Scale: t.step,
                Strength: t.strength,
                Colors: t.colors,
                Gamma: t.gamma,
              },
              t,
            );
      const g = graph(
        t.mode
          ? [layer(e.id, params, { ...mapped?.wrapper, uid: "solo" })]
          : [],
      );
      const colors =
        !noise && t.palette === "Adaptive" && !t.edit
          ? row.readback.controls[4].inputs
              .slice(0, t.colors)
              .map((x) => x.value)
          : null;
      const reference = read(row.output.file);
      const { record: rec, out } = run(
        e,
        key,
        source,
        g,
        reference,
        row.output.sha256,
        row.size.excludedXYXY[1],
        "NATIVE_ROI",
        {
          state: identity(row),
          ...(batch
            ? {
                mapping:
                  e.id === 72 ? "GAUSSIAN_SIGMA_PX_V2" : "ORDERED_ENDPOINTS",
              }
            : {}),
          input: data.input.sha256,
          colors,
          manifest: folder,
          receipt: row.key,
        },
      );
      if (solo || e.id === 7) {
        const cut = row.size.excludedXYXY[1],
          pair = { native: reference, local: out };
        const base = bases.get(rec.input);
        if (row.id === "add") bases.set(rec.input, pair);
        else if (base) {
          const delta = response(base, pair, cut);
          Object.assign(rec, delta);
          if (row.id === "edit") e.pngEdit = delta;
        }
        let peak = 0;
        for (let i = 0; i < w * cut * 4; i++)
          peak = Math.max(peak, Math.abs(out.data[i] - reference.data[i]));
        rec.maxChannel = peak;
        if (peak > 1) {
          rec.severity = "REVIEW";
          rec.priority = Math.max(1, rec.priority);
        }
      }
      if (colors)
        rec.paletteMatch = String(colors) === String(rec.palettes.solo);
    }
  }
}
for (const id of ids) {
  const e = { ...effects[id], missing: [] };
  const tic = performance.now();
  const a = screen(id);
  if (a) {
    e.map = a.map;
    e.probe = a.probe;
    e.screen = a.block || (!a.map ? "BLOCKED_MAPPING" : "PROVISIONAL");
    e.observations = a.cases.map(({ phase, hash, stable, state }) => ({
      phase,
      hash,
      stable,
      state,
    }));
    if (
      a.cases.length &&
      a.map &&
      digest(a.cases[0].g) !== digest(graph([layer(id)]))
    ) {
      const c = a.cases[0];
      run(
        e,
        id + "-default",
        src,
        graph([layer(id)]),
        c.ref,
        c.hash,
        400,
        "PREVIEW_ONLY",
        { stable: c.stable },
      );
    }
    for (const c of a.cases)
      if (c.g)
        run(
          e,
          id + "-" + c.phase,
          src,
          c.g,
          c.ref,
          c.hash,
          400,
          "PREVIEW_ONLY",
          { stable: c.stable },
        );
    if (a.cases.length === 2)
      e.nativeResponse = score(
        e.fixture,
        a.cases[0].ref,
        a.cases[1].ref,
      ).metrics.block;
    const more = screen(id, true);
    if (more && !more.map) e.alternateUnmapped = more.probe;
    if (more?.map && more.cases.length === 2) {
      e.firstProbe = e.probe;
      e.probe = more.probe;
      e.map = more.map;
      e.screen = "PROVISIONAL_PAIRED";
      e.nativeResponse = score(
        e.fixture,
        more.cases[0].ref,
        more.cases[1].ref,
      ).metrics.visibleBlock;
      for (const { phase, ref, g, hash, stable, state } of more.cases) {
        e.observations.push({ phase: "paired-" + phase, hash, stable, state });
        run(
          e,
          id + "-paired-" + phase,
          src,
          g,
          ref,
          hash,
          400,
          "PREVIEW_ONLY",
          { stable },
        );
      }
    }
  } else
    e.screen = e.legacy === "Ngoài still" ? "OUTSIDE_STILL" : "MISSING_SCREEN";
  if (id === 75) await (await import("./replay128.js")).replayMix(e, run);
  if (
    id === 7 ||
    id === 72 ||
    id === 30 ||
    id === 76 ||
    Object.hasOwn(keys, id) ||
    Object.hasOwn(print.fields, id)
  )
    await native(e);
  const rows = report.rows.filter((r) => r.id === id);
  e.native = rows.filter((r) => r.role === "NATIVE_ROI").length;
  e.status =
    e.screen === "OUTSIDE_STILL"
      ? e.screen
      : e.legacy === "Thiếu asset"
        ? "BLOCKED_ASSET_MODE"
        : e.native
          ? "PARTIAL_PNG"
          : "BLOCKED_REFERENCE";
  const pair = rows.filter(
    (r) =>
      r.role === "PREVIEW_ONLY" &&
      !r.key.endsWith("-default") &&
      (e.firstProbe ? r.key.includes("-paired-") : true),
  );
  if (pair.length === 2)
    e.response =
      pair[0].rgba === pair[1].rgba ? "NO_LOCAL_RESPONSE" : "LOCAL_RESPONSE";
  e.uncertainPreview = e.observations?.some((v) => !v.stable);
  e.top = rows
    .filter((r) => r.stable !== false)
    .toSorted((a, b) => b.priority - a.priority)[0]?.key;
  e.ms = Math.round(performance.now() - tic);
  report.ledger.push(e);
  if (report.ledger.length % 10 === 0) write(root + "wave.json", report);
}
if (args.includes("--baseline")) {
  if (
    name !== "all" ||
    prev ||
    engine !==
      "7b0265e8b025802a8b6bd6c1d311670addcc5a5d2bc6ac23970dab720ab96c5a"
  )
    throw Error("BLOCKED_BASELINE");
  fs.writeFileSync(pinned, JSON.stringify(Object.fromEntries(tracks)), {
    flag: "wx",
  });
}
const reps = [];
for (const row of report.rows.toSorted((a, b) => b.priority - a.priority)) {
  const e = effects[row.id],
    bucket = e.dispatch.split(" ")[0] + " / " + row.mechanism;
  if (
    row.stable === false ||
    row.severity === "LOW" ||
    reps.some((r) => r.bucket === bucket || r.id === row.id)
  )
    continue;
  reps.push({
    key: row.key,
    id: e.id,
    bucket,
    priority: row.priority,
    role: row.role,
    presets: e.consumers.length,
  });
  if (reps.length === 6) break;
}
report.representatives = reps;
const sheet = await import("@napi-rs/canvas");
const picks = [
  ...new Set([
    ...reps.map((r) => r.key),
    ...report.rows
      .filter((r) => r.key.startsWith("dither118-"))
      .map((r) => r.key),
  ]),
];
if (picks.length) {
  const c = createCanvas(544, 226 * picks.length),
    x = c.getContext("2d");
  for (const [j, key] of picks.entries()) {
    const img = await sheet.loadImage(root + key + ".png");
    const y = j * 226;
    x.fillStyle = "#222";
    x.fillRect(0, y, 544, 226);
    x.fillStyle = "white";
    x.font = "14px sans-serif";
    x.fillText(
      key +
        "   " +
        report.rows.find((r) => r.key === key).role +
        "   Effect.app   /   Raster",
      6,
      y + 18,
    );
    for (let i = 0; i < 2; i++)
      x.drawImage(
        img,
        (img.width / 2 - 272) / 2 + (i * img.width) / 2,
        Math.floor((img.height - 200) / 2),
        272,
        200,
        272 * i,
        y + 26,
        272,
        200,
      );
  }
  fs.writeFileSync(root + "contact.png", c.toBuffer("image/png"));
}
const columns = [
  "id",
  "effect",
  "dispatch",
  "activePresets",
  "assetSlots",
  "historical",
  "state",
  "probe",
  "from",
  "to",
  "screen",
  "field",
  "sameNumericBounds",
  "unstable",
  "previewResponse",
  "pngNativePixels",
  "pngRasterPixels",
  "pngResponseMAE",
  "pngMaxChannel",
  "verifiedPNG",
  "representative",
  "role",
  "risk",
  "mechanism",
  "regression",
];
const lines = report.ledger.map((e) => {
  const top = report.rows.find((r) => r.key === e.top);
  const rows = report.rows.filter((r) => r.id === e.id);
  const delta = rows.filter((r) =>
    ["UNCHANGED", "CHANGED_REVIEW"].includes(r.regression),
  );
  return [
    e.id,
    e.ref,
    e.dispatch,
    e.consumers.length,
    e.assets,
    e.legacy,
    e.status,
    e.probe?.label,
    e.probe?.from,
    e.probe?.to,
    e.screen,
    e.map?.key,
    e.map?.sameBounds,
    e.uncertainPreview,
    e.response,
    e.pngEdit?.nativePixels,
    e.pngEdit?.localPixels,
    e.pngEdit?.responseMAE,
    e.pngEdit ? Math.max(...rows.map((r) => r.maxChannel ?? 0)) : undefined,
    e.native,
    e.top,
    top?.role,
    top?.severity,
    top?.mechanism,
    !delta.length
      ? "UNBASELINED"
      : delta.filter((r) => r.regression === "UNCHANGED").length +
        "/" +
        delta.length +
        " unchanged",
  ];
});
fs.writeFileSync(
  root + "ledger.csv",
  [columns, ...lines]
    .map((row) =>
      row
        .map((v) => '"' + String(v ?? "").replaceAll('"', '""') + '"')
        .join(","),
    )
    .join("\n") + "\n",
);
report.ms = Math.round(performance.now() - start);
write(root + "wave.json", report);
console.log(
  JSON.stringify({
    root,
    ms: report.ms,
    hits: report.hits,
    renders: report.renders,
    changed: report.rows.filter((r) => r.regression === "CHANGED_REVIEW")
      .length,
    reps: reps.map((r) => r.key),
  }),
);
if (
  report.rows.some((r) => r.regression === "CHANGED_REVIEW") &&
  !args.includes("--allow-changes")
)
  process.exitCode = 1;
if (!report.rows.length) console.warn("BLOCKED_REFERENCE: no paired images");
if (args.includes("--checks")) {
  const solos = ids.filter((id) => Object.hasOwn(keys, id));
  if (report.rows.some((row) => row.maxChannel > 1)) {
    console.error(
      "CAP119 paired ROI exceeds the observed one-code envelope. Review native comparisons.",
    );
    process.exitCode = 1;
  }
  const prints = ids.filter((id) => Object.hasOwn(print.fields, id));
  if (chosen.has(30) || solos.length || prints.length) {
    const built = fs.statSync("Raster.html").mtimeMs;
    if (
      Object.keys(lock.engine).some(
        (k) => fs.statSync("app/src/" + k + ".js").mtimeMs > built,
      )
    )
      throw Error("BLOCKED_STALE_HTML · npm run build");
  }
  const tasks = [
    ["tests/wave118.test.js"],
    ["tests/consumers118.js", root, ...ids.map(String)],
  ];
  if (prints.length) tasks.push(["tests/print120.test.js"]);
  if (solos.length) tasks.push(["tests/solo119.test.js"]);
  if (prints.length || solos.length)
    tasks.push([
      "tests/solo119-browser.js",
      ...solos.map(String),
      ...prints.map(String),
    ]);
  if (chosen.has(30))
    tasks.push(["tests/draft118.js"], ["tests/dither115-browser.js"]);
  const results = [];
  for (const task of tasks) {
    const time = performance.now();
    const file = root + task[0].split("/")[1] + ".log";
    const log = fs.openSync(file, "w");
    try {
      execFileSync(process.execPath, task, { stdio: ["ignore", log, log] });
      results.push({
        task: task[0],
        ok: true,
        ms: Math.round(performance.now() - time),
      });
    } catch {
      results.push({ task: task[0], ok: false, file });
      process.exitCode = 1;
    } finally {
      fs.closeSync(log);
      write(root + "checks.json", results);
    }
  }
  console.log(results);
}
