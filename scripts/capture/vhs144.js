// Read the already isolated Messy Desktop VHS panel on the dedicated QA tab.
// A fixed set of observations, no retry loop and no automatic PNG downloads.
import assert from "node:assert/strict";
import fs from "node:fs";
import { attach, home, exclusive, runPath } from "./session.js";
import { adapter } from "./print120.js";
import { sha, digest } from "./paper.js";
import { chart144 } from "./chart144.js";
const dir = runPath("vhs144"),
  file = dir + "/aba.json",
  input = sha(chart144());
assert.equal(sha(fs.readFileSync(dir + "/raster-holdout.png")), input);
assert.ok(!fs.existsSync(file), "Keep original observations");
const started = performance.now();
await exclusive(home, async () => {
  const b = await attach();
  try {
    const tabs = [];
    for (const p of b.contexts()[0].pages())
      if (
        (await p.locator(".layers__name:visible").allTextContents())[0]
          ?.trim()
          .toLowerCase() === "messy desktop"
      )
        tabs.push(p);
    assert.equal(tabs.length, 1);
    const p = tabs[0];
    p.setDefaultTimeout(6500);
    await p.bringToFront();
    await p.setViewportSize({ width: 2240, height: 1300 });
    await p.mouse.move(1, 1);
    await p.waitForTimeout(750);
    const canvas = p.locator(".canvas-container canvas:visible");
    const initial = await adapter.read(p);
    const stateOnly = (s) => {
      assert.deepEqual(s.dimensions, [480, 320]);
      assert.equal(s.frame, "0:00.2");
      assert.equal(s.maskCount, 0);
      assert.deepEqual(
        s.layerState.map((l) => l.eye),
        ["Hide group", "Hide layer", "Show layer", "Show layer", "Show layer"],
      );
      assert.equal(s.layerState[1].name, "vhs");
      assert.equal(s.controls[0].text, "Blend\nNormal");
      const c = structuredClone(s);
      assert.equal(c.controls[16].label, "color delay");
      for (const v of c.controls[16].inputs) v.value = "";
      return digest(c);
    };
    const signature = stateOnly(initial);
    const control = p
      .locator(".aside_controls .param-control:visible")
      .nth(16)
      .locator("input[type=number]:visible");
    assert.equal(+(await control.inputValue()), 2);
    assert.ok(await control.isEnabled());
    assert.equal(+(await control.getAttribute("max")), 8);
    const rows = [];
    for (const [key, value] of [
      ["A", 2],
      ["B", 8],
      ["A2", 2],
    ]) {
      if (key !== "A") {
        await control.fill(String(value));
        await control.press("Enter");
        await control.press("Tab");
      }
      await p.waitForTimeout(700);
      const observations = [];
      for (let i = 0; i < 5; i++) {
        const before = await adapter.read(p);
        assert.equal(stateOnly(before), signature);
        assert.ok(before.controls[16].inputs.every((v) => +v.value === value));
        const bytes = await canvas.screenshot({
          scale: "css",
          animations: "allow",
        });
        assert.deepEqual(await adapter.read(p), before);
        const path = key + "-" + i + ".png";
        fs.writeFileSync(dir + "/" + path, bytes);
        observations.push({
          path,
          preview: sha(bytes),
          state: digest(before),
          time: Math.round(performance.now() - started),
        });
        await p.waitForTimeout(200);
      }
      const state = await adapter.read(p);
      assert.ok(observations.every((r) => r.state === digest(state)));
      rows.push({
        key,
        value,
        state,
        box: await canvas.boundingBox(),
        observations,
      });
      console.log(
        key,
        value,
        observations.map((x) => x.preview.slice(0, 10)),
      );
    }
    assert.deepEqual(rows[0].state, rows[2].state);
    const stable =
      rows.every(
        (r) => new Set(r.observations.map((x) => x.preview)).size === 1,
      ) && rows[0].observations[0].preview === rows[2].observations[0].preview;
    fs.writeFileSync(
      file,
      JSON.stringify(
        {
          input,
          chrome: b.version(),
          rows,
          stable,
          ms: performance.now() - started,
        },
        null,
        2,
      ),
    );
    console.log("stable", stable);
  } finally {
    await b.close();
  }
});

import { png } from "./paper.js";
import { encode } from "fast-png";
import { catalog } from "../../app/src/recipes.js";
import { graph } from "../../app/src/graph.js";
import { render } from "../../app/src/render.js";

const out = ".private/cap144/";
fs.mkdirSync(out, { recursive: true });
const m = JSON.parse(fs.readFileSync(".private/capture/vhs144/aba.json"));
const src = png(chart144(), 480, 320);
const l = catalog
  .find((r) => r.ref === "preset:messy desktop")
  .node.layers.find((l) => l.id === 28);
const records = [];
await exclusive(home, async () => {
  const b = await attach();
  try {
    assert.equal(b.version(), m.chrome);
    const p = await b.contexts()[0].newPage();
    try {
      await p.setViewportSize({ width: 2240, height: 1300 });
      const { x, y } = m.rows[0].box;
      for (let delay of [2, 8]) {
        const n = structuredClone(l);
        n.params.ColorDelay = delay;
        const img = render(src, graph([n]));
        const bytes = encode(img);
        await p.setContent(
          '<body style="background:#181818"><img width="480" height="320" style="position:absolute;left:' +
            x +
            "px;top:" +
            y +
            'px" src="data:image/png;base64,' +
            Buffer.from(bytes).toString("base64") +
            '"></body>',
        );
        const view = p.locator("img");
        await view.evaluate((i) => i.decode());
        assert.deepEqual(await view.boundingBox(), m.rows[0].box);
        const preview = await view.screenshot({ scale: "css" });
        fs.writeFileSync(out + "screen" + delay + ".png", preview);
        records.push({ delay, rgba: sha(img.data), preview: sha(preview) });
      }
    } finally {
      await p.close();
    }
  } finally {
    await b.close();
  }
});
fs.writeFileSync(out + "screen.json", JSON.stringify(records));
console.log(records);
