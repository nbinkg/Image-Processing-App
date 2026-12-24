import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { compareCapture } from "../scripts/capture/compare.js";
import { encode } from "fast-png";
import {
  dismissPromo,
  download,
  fresh,
  ready,
} from "../scripts/capture/download.js";
import {
  digest,
  plan,
  png,
  resolveCase,
  sha,
} from "../scripts/capture/paper.js";
import { exclusive, runPath } from "../scripts/capture/session.js";
import { verify, fields } from "../scripts/capture/ui.js";
import {
  initialize,
  finalize,
  save,
  extend,
} from "../scripts/capture/store.js";

function temporary(t) {
  fs.mkdirSync(".private", { recursive: true });
  const dir = fs.mkdtempSync(".private/cap108-test-");
  t.after(() => fs.rmSync(dir, { force: true, recursive: true }));
  return dir;
}
const file = "raster-chart-512-effectapp.png";
function state(values = []) {
  return {
    canvas: 1,
    format: "PNG",
    frame: "UNKNOWN",
    seed: "UNKNOWN",
    maskCount: 0,
    layerState: values.length
      ? [{ name: "paper scan", group: false, masks: 0, eye: "Hide layer" }]
      : [],
    controls: values.map((v, order) => ({
      order,
      label: fields[order],
      text: order ? fields[order] : "Blend\nNormal",
      inputs: order
        ? ["number", "range"].map((type) => ({
            type,
            value: String(v),
            disabled: false,
          }))
        : [],
    })),
  };
}

test("White requires the right single active layer and matching number and range", () => {
  const b = resolveCase(plan[1]),
    s = state(["Normal", 100, 0, 0.77, 1, 0.09, 1, 1, 500]);
  verify(s, b);
  assert.throws(() => verify(s, resolveCase(plan[2])), /READBACK_5/);
  assert.throws(() => verify(s, resolveCase(plan[3])), /READBACK_6/);
  for (const change of [
    (x) => x.maskCount++,
    (x) => (x.layerState[0].eye = "Show layer"),
    (x) => (x.controls[5].inputs[1].value = ".30"),
    (x) => (x.controls[6].inputs[0].disabled = true),
    (x) => (x.controls[0].text = "Blend\nMultiply"),
    (x) => x.controls.reverse(),
    (x) => (x.format = "JPEG"),
  ]) {
    const wrong = structuredClone(s);
    change(wrong);
    assert.throws(() => verify(wrong, b), /BLOCKED/);
  }
});

test("one writer per profile, no run IDs pointing at Chrome or downloads", async (t) => {
  const dir = temporary(t);
  for (const id of ["..", "./x", "Chrome", "downloads", "/tmp/x"])
    assert.throws(() => runPath(id));
  await exclusive(dir, () =>
    assert.rejects(() => exclusive(dir, async () => {}), /EEXIST/),
  );
  await assert.rejects(
    () =>
      exclusive(dir, async () => {
        throw Error("interrupted");
      }),
    /interrupted/,
  );
  assert(!fs.existsSync(path.join(dir, "runner.lock")));
});

test("partial, unrelated, preexisting and ambiguous files cannot satisfy an export", async (t) => {
  const dir = temporary(t),
    add = (name) => fs.writeFileSync(path.join(dir, name), "content");
  add(file);
  const before = ready(dir);
  assert.equal(fresh(dir, before), null);
  add("other.png.crdownload");
  assert.equal(fresh(dir, before), null);
  assert.throws(() => ready(dir), /FOLDER/);
  fs.renameSync(
    path.join(dir, "other.png.crdownload"),
    path.join(dir, "other.png"),
  );
  assert.throws(() => fresh(dir, before), /FORMAT/);
  const next = "raster-chart-512-effectapp (1).png";
  add(next);
  assert.throws(() => fresh(dir, before), /MULTIPLE/);
  fs.unlinkSync(path.join(dir, "other.png"));
  const attempt = { before, started: new Date(0).toISOString() };
  const page = {
    waitForTimeout: async () => {},
    locator: () => ({ count: () => 0 }),
    getByText: () => ({ isVisible: () => false }),
  };
  assert.equal((await download(page, dir, attempt)).toString(), "content");
  assert.equal(attempt.file, next);
  assert.throws(() => png(Buffer.from("content")), /BLOCKED_PNG/);
});

test("only the known Free export notice may be closed once", async () => {
  let clicks = 0,
    text = "Upgrade to Pro";
  const modal = {
    count: () => 1,
    innerText: () => text,
    getByRole: (role, opts) => {
      assert.deepEqual(
        [role, opts],
        ["button", { name: "Close modal", exact: true }],
      );
      return { count: () => 1, click: () => clicks++ };
    },
  };
  const page = { locator: () => modal },
    attempt = {};
  await assert.rejects(() => dismissPromo(page, attempt), /PROMO/);
  text = "Export full size · Upgrade to Pro · no watermark";
  assert(await dismissPromo(page, attempt));
  await assert.rejects(() => dismissPromo(page, attempt), /PROMO/);
  assert.equal(clicks, 1);
});

test("offline resume re-renders actual revisions, re-scores valid ROI and refuses drift", (t) => {
  const dir = temporary(t),
    data = initialize(dir),
    [base, b] = data.cases;
  assert.equal(
    data.input.sha256,
    "38fe3be19912effa0a69afa824887ea55d61cab141944a98693dbb6e3e629dd7",
  );
  const bytes = fs.readFileSync(path.join(dir, data.input.file)),
    im = png(bytes);
  base.readback = state();
  const attempt = {
    file,
    before: [],
    started: new Date().toISOString(),
    state: digest(base.readback),
  };
  base.attempts.push(attempt);
  assert.throws(() => finalize(dir, data, base, bytes), /WATERMARK/);
  im.data[(470 * 512 + 206) * 4] += 4;
  assert.throws(
    () => finalize(dir, data, base, Buffer.from(encode(im))),
    /WATERMARK/,
  );
  for (let y = 470; y < 476; y++)
    for (let x = 206; x < 316; x++) im.data[(y * 512 + x) * 4] += 4;
  const sample = Buffer.from(encode(im));
  finalize(dir, data, base, sample);
  assert.equal(base.verdict, "ROI_EXACT");

  assert.deepEqual(data.watermark.baseDifferenceBounds, [206, 470, 316, 476]);
  b.readback = state(["Normal", 100, 0, 0.77, 1, 0.09, 1, 1, 500]);
  b.attempts.push({ ...attempt, state: digest(b.readback) });
  assert.throws(() => finalize(dir, data, b, sample), /DUPLICATE/);
  b.attempts = [];

  save(dir, data);
  const restored = initialize(dir);
  const original = fs.readFileSync(path.join(dir, "manifest.json"));
  const baseline = compareCapture(dir, restored);
  assert.deepEqual(
    baseline.data.cases[1].locals.map((l) => l.operators[0].flags),
    [
      {},
      { whiteRelief: true },
      { screenPaper: true },
      { displacedPaper: true },
    ],
  );

  const old = fs.readFileSync(path.join(baseline.dir, "manifest.json"));
  assert.equal(baseline.data.cases[0].locals[0].score.main.count, 212992);
  assert.equal(baseline.data.cases[0].locals[0].score.main.mae, 0);
  const candidate = compareCapture(dir, initialize(dir), {
    engine: digest("new build"),
    renderer: (src) => {
      const out = structuredClone(src);
      out.data[0] = 99;
      return out;
    },
  });
  assert.notEqual(candidate.dir, baseline.dir);
  assert(candidate.data.cases[0].locals[0].score.main.mae > 0);
  assert.deepEqual(candidate.data.cases[0].output, base.output);
  assert.deepEqual(fs.readFileSync(path.join(dir, "manifest.json")), original);
  assert.deepEqual(
    fs.readFileSync(path.join(baseline.dir, "manifest.json")),
    old,
  );
  const localFile = path.join(
    baseline.dir,
    baseline.data.cases[0].locals[0].file,
  );
  fs.writeFileSync(localFile, "corrupt");
  assert.throws(() => compareCapture(dir, initialize(dir)), /LOCAL_HASH/);
  assert.equal(initialize(dir).cases[0].status, "COMPLETE");
  assert.equal(restored.cases[0].finished, base.finished);
  assert.equal(restored.cases[1].status, "PENDING");
  attempt.state = "changed";
  save(dir, data);
  assert.throws(() => initialize(dir), /ATTEMPT/);
  save(dir, restored);
  fs.writeFileSync(path.join(dir, base.output.file), bytes);
  assert.throws(() => initialize(dir), /NATIVE_HASH/);
  fs.writeFileSync(path.join(dir, data.input.file), sample);
  assert.throws(() => initialize(dir), /INPUT_OR_PLAN/);
});

test("missing, cancelled or late stale download cannot adopt an earlier PNG", async (t) => {
  const dir = temporary(t);
  const prior = path.join(dir, file);
  fs.writeFileSync(prior, "old");
  const attempt = { started: new Date().toISOString(), before: ready(dir) };
  const page = {
    waitForTimeout: async () => {},
    locator: () => ({ count: () => 0 }),
    getByText: () => ({ isVisible: () => false }),
  };
  await assert.rejects(
    () => download(page, dir, attempt, 3),
    /SAVE_OR_PERMISSION/,
  );
  let tick = 0;
  const tmp = path.join(dir, "Unconfirmed.crdownload");
  page.waitForTimeout = async () => {
    if (!tick++) fs.writeFileSync(tmp, "partial");
    else fs.unlinkSync(tmp);
  };
  await assert.rejects(() => download(page, dir, attempt), /CANCELLED/);
  page.waitForTimeout = async () => {};
  const stale = path.join(dir, "raster-chart-512-effectapp (1).png");
  fs.copyFileSync(prior, stale);
  fs.utimesSync(stale, 1, 1);
  await assert.rejects(() => download(page, dir, attempt), /STALE_FILE/);
  assert.equal(attempt.file, undefined);
});

test("CAP108 four-file archive stays immutable across engine changes and paired extension", (t) => {
  const dir = temporary(t),
    m = initialize(dir);
  const im = png(fs.readFileSync(path.join(dir, m.input.file)));
  for (let y = 468; y < 477; y++)
    for (let x = 160; x < 356; x++) im.data[(y * 512 + x) * 4] += 3;
  const capture = (root, data, j) => {
    const row = data.cases[j],
      p = row.target.graph.layers[0]?.params;
    row.readback = state(
      p
        ? [
            "Normal",
            100,
            0,
            0.77,
            1,
            p.Brightness,
            p.Contrast,
            p.Distortion,
            500,
          ]
        : [],
    );
    const now = structuredClone(im);
    if (j === 5) now.data[1]++;
    if (j > 0 && j !== 5)
      for (let i = 0; i < 8192; i += 4) now.data[i] = 10 * j;
    const bytes = Buffer.from(encode(now));
    const attempt = {
      started: new Date().toISOString(),
      before: [],
      file: "raster-chart-512-effectapp (" + j + ").png",
      state: digest(row.readback),
    };
    row.attempts.push(attempt);
    if (j === 5)
      assert.throws(() => finalize(root, data, row, bytes), /NO_EFFECT/);
    attempt.fileSHA = sha(bytes);
    attempt.afterState = attempt.state;
    finalize(root, data, row, bytes);
  };
  for (let i = 0; i < 4; i++) capture(dir, m, i);
  m.schema = 1;
  m.comparison = { engine: "retired" };
  for (const row of m.cases)
    row.locals = [{ file: "retired-build.png", sha256: "not part of capture" }];
  save(dir, m);
  const orig = fs.readFileSync(path.join(dir, "manifest.json"));
  const reuse = initialize(dir);
  assert(reuse.cases.every((r) => !r.locals && r.status === "COMPLETE"));
  const next = path.join(dir, "next");
  extend(dir, next);
  const sweep = initialize(next);
  assert.deepEqual(
    sweep.cases.slice(0, 4).map((r) => r.output),
    m.cases.map((r) => r.output),
  );
  assert.deepEqual(
    sweep.cases.filter((r) => r.status === "PENDING").map((r) => r.target.id),
    ["B-c1-b009-d0", "D-c3-b009-d0"],
  );
  for (let i = 4; i < 6; i++) capture(next, sweep, i);
  save(next, sweep);
  assert.equal(initialize(next).cases[5].signal.differentPixels, 1);
  assert.deepEqual(fs.readFileSync(path.join(dir, "manifest.json")), orig);
});
