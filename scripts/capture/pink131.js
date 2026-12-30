// CAP131. One expanded group, one asset receipt per observed texture panel.
// Only use this in the dedicated QA profile, with the existing Free runner.
import fs from "node:fs";
import assert from "node:assert/strict";
import { encode } from "fast-png";
import { sha, digest, png } from "./paper.js";
import { adapter } from "./print120.js";
import { openChart } from "./ui.js";
import { settle } from "./profiler.js";
import { exportPNG, ready } from "./download.js";
import { accept, saveSeries } from "./series.js";
import {
  attach,
  home,
  runPath,
  downloads,
  exclusive,
  checkFolder,
} from "./session.js";
import { grid } from "./displace130.js";
import { pathToFileURL } from "node:url";
// Scope a replay to its own receipts. The default keeps CAP131 readbacks intact.
const batch = new URL(import.meta.url).searchParams.get("batch") || "pink131";
export const dir = runPath(batch);
const save = (file, data) =>
  fs.writeFileSync(dir + "/" + file, JSON.stringify(data, null, 2));
const json = (file) => JSON.parse(fs.readFileSync(dir + "/" + file));
export function chart() {
  const width = 480,
    height = 480;
  const { data } = png(grid(width, height), width, height);
  for (let y = 140; y < height; y++)
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      data[i] =
        data[i + 1] =
        data[i + 2] =
          [92, 240, 388].includes(x) ? 255 : 0;
    }
  return Buffer.from(encode({ width, height, data }));
}
export async function panel(p, i) {
  const row = p.locator(".layers__item:visible").nth(i);
  await row.locator(".layers__name").click();
  await p.mouse.move(1, 1);
  await settle(p);
  const s = await adapter.read(p);
  const extra = await p.locator(".aside_controls").evaluate(async (el) => {
    const im = el.querySelector("img");
    if (im) await im.decode();
    return {
      file: im?.currentSrc.split("?")[0],
      image: im ? [im.naturalWidth, im.naturalHeight] : null,
      points: [...el.querySelectorAll(".param-plane__point")].map((e) => [
        e.style.left,
        e.style.top,
      ]),
      radio: [...el.querySelectorAll("input[type=radio]:checked")].map(
        (e) => e.value,
      ),
      numbers: [...el.querySelectorAll("input[type=number]")].map(
        (e) => +e.value,
      ),
      toggles: [...el.querySelectorAll("input[type=checkbox]")].map(
        (e) => e.checked,
      ),
      details: [...el.querySelectorAll("details")].map((e) =>
        e.textContent.replace(/\s+/g, " ").trim(),
      ),
    };
  });
  if (
    batch !== "pink131" &&
    extra.numbers.length &&
    s.controls.some((c) => c.label === "Gradient map")
  )
    extra.handles = await p
      .locator(
        ".aside_controls .gradient-control__stop, .aside_controls .gradient-control__pivot",
      )
      .evaluateAll((es) =>
        es.map((e) => [e.className, parseFloat(e.style.left)]),
      );
  const {
    layerState,
    dimensions,
    frame,
    canvas,
    maskCount,
    seed,
    format,
    ...rest
  } = s;
  return JSON.parse(JSON.stringify({ ...rest, ...extra }));
}
export async function start(
  p,
  name = "pink paint brush",
  photo = false,
  fixture,
) {
  const responses = new Map();
  p.on("response", (r) => {
    if (r.ok() && r.url().startsWith("https://cdn.effect.app/textures/"))
      responses.set(r.url().split("?")[0], r);
  });
  const bytes =
    fixture?.bytes ??
    (photo
      ? fs.readFileSync(runPath("disp130-photo") + "/raster-holdout.png")
      : chart());
  const file = photo ? "raster-photo118.png" : "raster-holdout.png";
  fs.writeFileSync(dir + "/" + file, bytes);
  await p.setViewportSize({ width: 1680, height: 1080 });
  await openChart(p, bytes, file);
  await p
    .locator(".card__name:visible")
    .filter({ hasText: new RegExp("^" + name + "$", "i") })
    .first()
    .click();
  await p.locator('[aria-label="Expand group"]').first().click();
  const pause = p.getByRole("button", { name: "Pause", exact: true });
  if (await pause.count()) await pause.click();
  await settle(p);
  const { layerState, dimensions, frame } = await adapter.read(p);
  const m = {
    name,
    chrome: p.context().browser().version(),
    input: {
      file,
      sha256: sha(bytes),
      width: 480,
      height: fixture?.height ?? (photo ? 640 : 480),
      crop: "full",
    },
    dimensions,
    frame,
    layerState,
    panels: {},
    assets: {},
  };
  const target = photo ? "towel.json" : "pink.json";
  save(target, m);
  for (let i = layerState.length - 1; i > 0; i--) {
    if (fixture?.indices && !fixture.indices.includes(i)) continue;
    const a = (m.panels[i] = await panel(p, i));
    if (a.file) {
      const r = responses.get(a.file);
      if (r) {
        const raw = await r.body(),
          h = sha(raw);
        m.assets[i] = {
          sha: h,
          bytes: raw.length,
          url: a.file,
          image: a.image,
        };
        const prev = ".private/cap128/assets/" + h;
        if (fs.existsSync(prev)) assert.equal(sha(fs.readFileSync(prev)), h);
      }
    }
    save(target, m);
    console.log(
      i,
      layerState[i].name,
      a.controls
        .map((c) => c.text)
        .join(" ")
        .slice(0, 138),
      a.numbers.slice(0, 9),
      a.radio,
      a.toggles,
      a.points.slice(0, 3),
      m.assets[i]?.sha,
    );
  }
  return m;
}
export async function inPage(fn, fresh = false) {
  return exclusive(home, async () => {
    checkFolder();
    ready(downloads);
    const browser = await attach();
    try {
      const browserContext = browser.contexts()[0];
      const p = fresh
        ? await browserContext.newPage()
        : browserContext.pages().at(-1);
      assert.ok(fresh || new URL(p.url()).origin === "https://effect.app");
      p.setDefaultTimeout(6500);
      await p.setViewportSize({ width: 1680, height: 1080 });
      if (!fresh) await settle(p);
      return await fn(p);
    } finally {
      await browser.close();
    }
  });
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  fs.mkdirSync(dir, { recursive: true });
  if (process.argv[2] === "--open") await inPage((p) => start(p), true);
}
export function check(s, t) {
  if (/^key172-(d0|d1|photo)$/.test(batch)) {
    assert.equal(s.keyHex, batch === "key172-photo" ? "#73ff00" : "#00ffff");
    assert.equal(s.preview, json("towel.json").verifiedPreview);
  }
  assert.deepEqual(s.dimensions, [t.input.width, t.input.height]);
  assert.equal(s.format, "PNG");
  // Smudged has two Gradient rows under the two muted Motion Blur
  // siblings. They remain in the DOM throughout the solo capture.
  if (batch === "smudged161-61") {
    assert.deepEqual(t.ids, [1]);
    assert.equal(s.maskCount, 2);
    assert.deepEqual(s.layerState.map((l) => [l.name, l.masks, l.eye]), [
      ["smudged scan", 0, "Hide group"],
      ["layer mix", 0, "Hide layer"],
      ["motion blur", 1, "Show layer"],
      ["motion blur", 1, "Show layer"],
    ]);
  } else if (batch.startsWith("stock167-") || batch.startsWith("stock168-")) {
    // A solo may retain dormant masks on hidden siblings in the UI tree.
    // Compare the complete tree to the receipt below, never allow active masks.
    assert.equal(s.maskCount, s.layerState.reduce((n, l) => n + l.masks, 0));
    for (const [i, l] of s.layerState.entries())
      if (l.masks) {
        assert.ok(i > 0 && !t.ids.includes(i));
        assert.equal(l.eye, "Show layer");
      }
  } else if (batch === "stock166-64") {
    // Neon Split's only mask belongs to the inactive Levels sibling.
    assert.deepEqual(t.ids, [1]);
    assert.equal(s.maskCount, 1);
    assert.equal(s.layerState[1].name, "layer mix");
    assert.equal(s.layerState[1].masks, 0);
    assert.deepEqual(s.layerState.filter((l) => l.masks), [
      { name: "levels", eye: "Show layer", group: false, masks: 1 },
    ]);
  } else assert.equal(s.maskCount, 0);
  assert.equal(s.canvas, 1);
  // The two endpoint probes shared the ramp input. Their panel snapshots
  // predate the photo holdout which now occupies towel.json.
  const ramp = batch === "stock167-32" && t.input.file === "raster-ramp167.png";
  let file = t.towel ? "towel.json" : "pink.json";
  if (ramp) {
    assert.deepEqual(t.ids, [12]);
    const [x, y] = s.panels[12].points.at(-1);
    assert.equal(x, "100%");
    assert.ok(y === "50%" || y === "100%");
    file = y === "50%" ? "high-soft.json" : "high-hard.json";
  }
  const m = json(file);
  if (ramp) assert.deepEqual(m.input, t.input);
  assert.deepEqual(
    s.layerState,
    m.layerState.map((l, i) =>
      i && !t.ids.includes(i) ? { ...l, eye: "Show layer" } : l,
    ),
  );
  assert.equal(s.frame, m.frame);
  for (const i of t.ids) {
    const a = structuredClone(s.panels[i]),
      b = structuredClone(m.panels[i]);
    if (m.assets[i]) assert.equal(m.assets[i].url, a.file);
    const edits = i === t.selected ? t.edits : {};
    for (const [j, x] of Object.entries(edits)) {
      const fi = +j;
      if (j === "debug") {
        b.checks[0] = b.toggles[0] = x;
        continue;
      }
      b.numbers[fi] = x;
      const c = b.controls.filter((c) =>
        c.inputs.some((v) => v.type === "number"),
      )[fi];
      for (const v of c.inputs) v.value = String(x);
    }
    for (const obj of [a, b])
      for (const c of obj.controls)
        for (const v of c.inputs)
          if (v.type === "number" || v.type === "range") v.value = +v.value;
    assert.deepEqual(a, b, "panel " + i);
  }
}
export async function captureCase(
  p,
  id,
  input,
  ids,
  selected,
  edits = {},
  towel = false,
) {
  const m = json(towel ? "towel.json" : "pink.json");
  const target = { input, ids, selected, edits, towel };
  const data = fs.existsSync(dir + "/manifest.json")
    ? json("manifest.json")
    : { schema: 3, kind: batch, chrome: m.chrome, cases: [] };
  const prior = data.cases.find((r) => r.id === id);
  if (prior) {
    assert.equal(prior.status, "COMPLETE");
    assert.deepEqual(prior.target, target);
    return;
  }
  const { width, height } = input;
  assert.equal(sha(fs.readFileSync(dir + "/" + input.file)), input.sha256);
  const size = {
    width,
    height,
    excludedXYXY: [
      0,
      height === 320 ? 216 : height === 480 ? 360 : height === 512 ? 416 : 500,
      width,
      height,
    ],
  };
  const rows = p.locator(".layers__item:visible");
  const prev = await adapter.read(p);
  assert.deepEqual(prev.dimensions, [width, height]);
  assert.deepEqual(
    prev.layerState.map((l) => l.name),
    m.layerState.map((l) => l.name),
  );
  for (let i = 1; i < prev.layerState.length; i++)
    if (ids.includes(i) !== (prev.layerState[i].eye === "Hide layer")) {
      await rows.nth(i).hover();
      await rows.nth(i).locator(".layers__icon_eye").click();
    }
  const read = async () => {
    const panels = {};
    for (const i of ids) panels[i] = await panel(p, i);
    const key = {};
    if (/^key172-(d0|d1|photo)$/.test(batch)) {
      const section = p.locator(".aside_controls details").nth(2);
      await section.locator("summary").click();
      key.keyHex = await section.locator("input[type=color]:visible").inputValue();
      await section.locator("summary").click();
      await p.mouse.move(1, 1);
    }
    const { dimensions, layerState, format, canvas, maskCount, frame, seed } =
      await adapter.read(p);
    const time = await settle(p);
    return {
      dimensions,
      layerState,
      format,
      canvas,
      maskCount,
      frame,
      seed,
      panels,
      assets: m.assets,
      preview: time.preview,
      ...key,
    };
  };
  if (selected != null) {
    await rows.nth(selected).locator(".layers__name").click();
    const controls = p.locator(".aside_controls input[type=number]:visible");
    for (const [j, v] of Object.entries(edits)) {
      if (j === "debug") {
        const b = p.locator(".aside_controls input[type=checkbox]").first();
        if ((await b.isChecked()) !== v)
          await p.locator(".aside_controls label.switch").first().click();
      } else {
        const f = controls.nth(+j);
        if (+(await f.inputValue()) !== v) {
          await f.fill(String(v));
          await f.press("Enter");
          await f.press("Tab");
        }
      }
    }
  }
  const state = await read();
  check(state, target);
  // Polaroid 600 only. The alpha matte is itself a measured output.
  // All other captures must still reject unexpected transparency.
  const controls = new Map([
    ["key169/despill0", [.27, .09, 0]],
    ["key170/cross", [.17, .50, 0]],
    ["half170/half", [.27, .09, .50]],
    ["blind170-75/photo", [.27, .09, 1]],
    ["key171-75/despill0", [.27, .09, 0]],
    ["key172-d0/cyan0", [.27, .09, 0]],
    ["key172-d1/cyan1", [.27, .09, 1]],
    ["key172-photo/factory1", [.27, .09, 1]],
  ]).get(batch + "/" + id);
  if (controls || (batch === "stock168-75" && /^75-ui1-(chart|photo|keyoff)$/.test(id))) {
    if (controls) {
      assert.equal(input.sha256, batch === "key172-photo"
        ? "df416e179d60f1119d624a8826e8f56143691cd577c686093dadad1ee050f9fd"
        : (batch === "blind170-75" || batch === "key171-75")
        ? "ec81737edfa59da32fd943ed2d5d5a76c6eee5e30871dc15e6b9c4123ae7bd31"
        : "a1f78585624b48bcdd81d5406ee54c0ea59634ae614858505bdab4f5b292a307");
      assert.deepEqual(state.panels[1].numbers, [100, 1, .78, 0, ...controls, 0, 0]);
    }
    assert.deepEqual(ids, [1]);
    assert.equal(state.assets[1].sha, "2658abebb5e6be236745897c4ebce88fc6821eaad166d1f11ffe736cc5a7dc59");
    assert.deepEqual(state.panels[1].toggles, [id !== "75-ui1-keyoff", false]);
    assert.match(state.panels[1].details[3], /MatteAlpha/);
    assert.equal(state.maskCount, 0);
    size.allowAlpha = true;
  }
  if (["archive180-alphaPortrait","archive180-clear"].includes(batch)) {
    assert.deepEqual(ids, [7]);
    assert.equal(state.layerState[7].name, "transform (archived)");
    assert.equal(state.panels[7].numbers[9], batch === "archive180-clear" ? 0 : .45);
    size.allowAlpha = true;
  }
  if (batch.startsWith("camera180-")) {
    assert.deepEqual(ids, [0]);
    assert.equal(state.layerState[0].name, "perspective");
    assert.equal(state.maskCount, 0);
    size.allowAlpha = true;
  }
  const attempt = {
    stem: input.file.slice(0, -4),
    started: new Date().toISOString(),
    before: ready(downloads),
    state: digest(state),
  };
  const row = {
    input,
    id,
    size,
    target,
    readback: state,
    key: digest([target, id, size]),
    expectedState: attempt.state,
    status: "EXPORT_REQUESTED",
    attempts: [attempt],
  };
  data.cases.push(row);
  saveSeries(dir, data);
  const bytes = await exportPNG(p, downloads, attempt);
  fs.writeFileSync(
    dir + "/" + id + "-" + sha(bytes).slice(0, 12) + ".png",
    bytes,
  );
  const after = await read();
  check(after, target);
  attempt.afterState = digest(after);
  attempt.fileSHA = sha(bytes);
  row.output = accept(row, bytes, data.cases.slice(0, -1), check);
  row.status = "COMPLETE";
  saveSeries(dir, data);
  console.log(id, row.output.sha256);
}
export const commands = {
  async chart(p) {
    const { input } = json("pink.json");
    for (const [id, ids] of [
      ["d", [6]],
      ["dt", [6, 5]],
      ["full", [6, 5, 4, 3, 2, 1]],
      ["bloom", [6, 5, 4]],
      ["grad", [6, 5, 4, 3]],
      ["mix", [6, 5, 4, 3, 2]],
    ])
      await captureCase(p, id, input, ids);
  },
  async lines(p) {
    const { input } = json("pink.json");
    for (const v of [0, 0.25, 0.5])
      await captureCase(p, "line" + v * 100, input, [5], 5, { 2: v, 3: 0 });
  },
  async map(p) {
    const { input } = json("pink.json");
    for (const [id, b, debug] of [
      ["d0", 0, false],
      ["map0", 0, true],
      ["map16", 1.6, true],
    ])
      await captureCase(p, id, input, [6], 6, { 2: b, debug });
  },
};
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href &&
  process.argv[2] === "--run"
)
  await inPage(async (p) => {
    for (const cmd of process.argv.slice(3)) await commands[cmd](p);
  });
export async function reset(p, m = json("pink.json")) {
  const prev = await adapter.read(p);
  for (let i = 1; i < m.layerState.length; i++) {
    const row = p.locator(".layers__item:visible").nth(i);
    if (prev.layerState[i].eye !== m.layerState[i].eye) {
      await row.hover();
      await row.locator(".layers__icon_eye").click();
    }
  }
  for (let i = 6; i > 0; i--) assert.deepEqual(await panel(p, i), m.panels[i]);
  const { preview } = await settle(p);
  const full = json("manifest.json").cases.find((c) => c.id === "full");
  assert.equal(preview, full.readback.preview);
}
export async function photo(p) {
  await reset(p);
  const b = fs.readFileSync(runPath("disp130-photo") + "/raster-holdout.png");
  const input = {
    file: "raster-photo118.png",
    sha256: sha(b),
    width: 480,
    height: 640,
    crop: "full",
  };
  fs.writeFileSync(dir + "/" + input.file, b);
  save("photo.json", input);
  const [chooser] = await Promise.all([
    p.waitForEvent("filechooser"),
    p.locator('button[aria-label="Add media"]').click(),
  ]);
  await chooser.setFiles({
    name: input.file,
    mimeType: "image/png",
    buffer: b,
  });
}
export async function photoCases(p) {
  const input = json("photo.json");
  for (const [id, ids] of [
    ["photoFull", [6, 5, 4, 3, 2, 1]],
    ["photoD", [6]],
    ["photoDT", [6, 5]],
  ])
    await captureCase(p, id, input, ids);
}
export async function previewLast(p) {
  const m = json("pink.json");
  await p
    .locator(".media-tile__pick")
    .filter({ hasText: m.input.file })
    .click();
  await settle(p);
  await reset(p, m);
  await captureCase(p, "texture", m.input, [5], 5, { debug: true });
}
export async function towel(p) {
  const m = await start(p, "paper towel print", true);
  const archive = JSON.parse(
    fs.readFileSync(runPath("mix129-towel") + "/manifest.json"),
  ).cases.find((c) => c.id === "full").readback;
  assert.deepEqual(m.layerState, archive.layerState);
  for (let i = 1; i <= 5; i++) {
    const a = m.panels[i],
      b = archive.panels[5 - i];
    assert.deepEqual(a.controls, b.controls);
    assert.deepEqual(a.points, b.points);
    assert.deepEqual(a.radio, b.radio);
    if (i >= 2 && i <= 4)
      assert.equal("stock:sha256:" + m.assets[i].sha, archive.asset);
  }
  await captureCase(p, "photoTowel", m.input, [5, 4, 3, 2, 1], null, {}, true);
}
