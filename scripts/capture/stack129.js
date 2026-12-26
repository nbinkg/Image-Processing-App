// One factory stack, its two upstream prefixes and their exact UI receipts.
// Replays need no browser. Only --capture can request a missing download.
import fs from "node:fs";
import assert from "node:assert/strict";
import { capture } from "./capture.js";
import { chart128 } from "./mix128.js";
import { adapter } from "./print120.js";
import { sha, digest, png } from "./paper.js";
import { openSeries, saveSeries } from "./series.js";
import { exclusive, home, runPath } from "./session.js";
import { render } from "../../app/src/render.js";
import { graph } from "../../app/src/graph.js";
import { resolveFactory } from "../../app/src/recipes.js";
import { decodeMix } from "./mixStock.js";
import { outcome } from "./evaluate.js";
import { encode } from "fast-png";
const bridge = process.argv.includes("--bridge");
const dir = ".private/cap129/",
  root = runPath(bridge ? "mix129-towel-pair" : "mix129-towel");
const bytes = chart128(),
  input = {
    file: "raster-holdout.png",
    width: 480,
    height: 320,
    crop: "full",
    sha256: sha(bytes),
  };
const size = { width: 480, height: 320, excludedXYXY: [0, 216, 480, 320] };
const ref = "preset:paper towel print",
  node = resolveFactory(ref).node;
const names = [
  "paper towel print",
  "curves",
  "layer mix",
  "layer mix",
  "displacement",
  "gaussian blur",
];
const scan = node.layers[2].params.Scan;
const cases = (bridge ? [4] : [5, 1, 2]).map((n) => {
  const id = ["", "blur", "warp", "", "pair", "full"][n],
    target = { mode: "still", ref, n, scan };
  return {
    id,
    key: digest([input, size, target]),
    target,
    input,
    size,
    status: "PENDING",
    attempts: [],
  };
});
function verify(s, t) {
  assert.equal(s.format, "PNG");
  assert.deepEqual(s.dimensions, [480, 320]);
  assert.deepEqual(
    s.layerState.map((l) => l.name),
    names,
  );
  for (const [i, l] of s.layerState.entries()) {
    assert.equal(l.masks, 0);
    assert.equal(
      l.eye,
      i === 0 ? "Hide group" : i > 5 - t.n ? "Hide layer" : "Show layer",
    );
  }
  assert.equal(s.panels.length, 5);
  assert.equal(s.asset, t.scan);
  for (const i of [1, 2, 3]) assert.equal(s.panels[i].file, s.url);
  assert.deepEqual(s.panels[0].numbers.slice(0, 4), [100, 6.99, -0.01, 1]);
  for (const i of [2, 3]) {
    const a = s.panels[i],
      m = node.layers[i].params;
    assert.deepEqual(a.numbers.slice(0, 4), [100, m.Mix, m.Zoom, m.Rotation]);
    assert.equal(a.radio[0], "2");
    assert.equal(a.controls[4].text, "Blend mode\n" + m.InternalBlend);
    assert.equal(a.controls[0].text, "Blend\nNormal");
    assert.deepEqual(
      a.points,
      JSON.parse(
        fs.readFileSync(
          home +
            "/mix128-" +
            (i === 2 ? "overlay" : "multiply") +
            "/manifest.json",
        ),
      ).cases[0].target.points,
    );
  }
}
const { data, finish } = openSeries(root, {
  kind: "mix129",
  source: ref,
  input,
  bytes,
  cases,
  check: verify,
});
const todo = data.cases.filter((r) => r.status !== "COMPLETE");
if (todo.length && process.argv.includes("--capture")) {
  let panels = [],
    url,
    asset;
  const responses = new Map();
  const read = async (p) => ({
    ...(await adapter.read(p)),
    panels,
    url,
    asset,
  });
  await exclusive(home, () =>
    capture(root, data, todo, finish, saveSeries, {
      profile: true,
      viewport: { width: 1680, height: 1080 },
      preparePage(p) {
        p.on("response", (r) => {
          if (r.ok() && r.url().startsWith("https://cdn.effect.app/textures/"))
            responses.set(r.url(), r);
        });
      },
      adapter: {
        read,
        verify,
        async add(p) {
          await p
            .locator(".card__name:visible")
            .filter({ hasText: /^paper towel print$/i })
            .first()
            .click();
          await p.locator('[aria-label="Expand group"]').first().click();
          const pause = p.getByRole("button", { name: "Pause", exact: true });
          if (await pause.count()) await pause.click();
        },
        async configure(p, t, settle) {
          const ls = p.locator(".layers__item:visible");
          const before = await adapter.read(p);
          for (let i = 1; i <= 5; i++)
            if ((before.layerState[i].eye === "Hide layer") !== i > 5 - t.n) {
              await ls.nth(i).hover();
              await ls.nth(i).locator(".layers__icon_eye").click();
            }
          panels = [];
          for (let i = 5; i >= 1; i--) {
            await ls.nth(i).locator(".layers__name").click();
            await settle(p);
            const s = await adapter.read(p);
            const info = await p.locator(".aside_controls").evaluate((el) => ({
              points: [...el.querySelectorAll(".param-plane__point")].map(
                (e) => [e.style.left, e.style.top],
              ),
              file: el.querySelector("img")?.currentSrc.split("?")[0] ?? null,
              numbers: [...el.querySelectorAll("input[type=number]")]
                .filter((e) => e.value !== "")
                .map((e) => +e.value),
              radio: [...el.querySelectorAll("input[type=radio]:checked")].map(
                (e) => e.value,
              ),
            }));
            panels.push({ ...info, controls: s.controls, checks: s.checks });
          }
          url = panels[2].file;
          asset = "stock:sha256:" + sha(await responses.get(url).body());
          await p.mouse.move(1, 1);
          const timing = await settle(p),
            state = await read(p);
          verify(state, t);
          return { ...timing, state };
        },
      },
    }),
  );
}
const summary = [];
const assets = { [scan]: await decodeMix(scan.slice(13)) };
for (const c of data.cases) {
  if (c.status !== "COMPLETE") continue;
  const src = png(bytes, 480, 320),
    native = png(fs.readFileSync(root + "/" + c.output.file), 480, 320);
  const g = graph([{ ...node, layers: node.layers.slice(0, c.target.n) }]);
  const im = render(src, g, null, assets);
  fs.writeFileSync(dir + c.id + ".png", encode(im));
  const stats = outcome(native, im, 216);
  let isolated;
  if (bridge) {
    const prev = runPath("mix129-towel"),
      m = JSON.parse(fs.readFileSync(prev + "/manifest.json"));
    const upstream = m.cases.find((r) => r.id === "warp");
    assert.equal(m.input.sha256, input.sha256);
    assert.deepEqual(upstream.readback.panels, c.readback.panels);
    const b = fs.readFileSync(prev + "/" + upstream.output.file);
    assert.equal(sha(b), upstream.output.sha256);
    // Pointwise blending only, excluding the complete watermark strip.
    const same = render(
      png(b, 480, 320),
      graph(node.layers.slice(2, 4)),
      null,
      assets,
    );
    isolated = outcome(native, same, 216);
    fs.writeFileSync(dir + "pairFromNative.png", encode(same));
    console.log("same upstream", isolated.mae, isolated.block);
  }
  summary.push({
    id: c.id,
    graph: g,
    input,
    reference: c.output.sha256,
    rgba: sha(im.data),
    stats,
    isolated,
  });
  console.log(c.id, stats.mae, stats.block);
}
fs.writeFileSync(
  dir + (bridge ? "pair-results.json" : "stack-results.json"),
  JSON.stringify(summary, null, 2),
);
