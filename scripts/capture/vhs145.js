// Read the already isolated Messy Desktop VHS panel on the dedicated QA tab.
// A fixed set of observations, no retry loop and no automatic PNG downloads.
import assert from "node:assert/strict";
import fs from "node:fs";
import { attach, home, exclusive, runPath } from "./session.js";
import { adapter } from "./print120.js";
import { decode } from "fast-png";
import { sha, digest, png } from "./paper.js";
import { chart145 } from "./chart145.js";
const photo = process.argv.includes("--photo");
const dir = runPath(photo ? "vhs145-photo" : "vhs145"),
  file = dir + "/aba.json",
  input = photo
    ? sha(fs.readFileSync(dir + "/raster-holdout.png"))
    : sha(chart145());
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
      assert.equal(c.controls[17].label, "sharpening");
      for (const v of c.controls[17].inputs) v.value = "";
      return digest(c);
    };
    assert.deepEqual(
      initial,
      JSON.parse(fs.readFileSync(runPath("vhs144") + "/aba.json")).rows[0]
        .state,
    );
    const signature = stateOnly(initial);
    const control = p
      .locator(".aside_controls .param-control:visible")
      .nth(17)
      .locator("input[type=number]:visible");
    assert.equal(+(await control.inputValue()), 1.44);
    assert.ok(await control.isEnabled());
    assert.equal(+(await control.getAttribute("min")), 0);
    const rows = [];
    for (const [key, value] of photo
      ? [["A", 1.44]]
      : [
          ["A", 1.44],
          ["B", 0],
          ["A2", 1.44],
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
        assert.ok(before.controls[17].inputs.every((v) => +v.value === value));
        // Chrome composits the preview. Verify opacity against both mattes,
        // independently of whether the screenshot encoder includes an A channel.
        const mattes = [];
        let bytes;
        for (const color of ["black", "white"]) {
          const snap = await canvas.screenshot({
            scale: "css",
            animations: "allow",
            style:
              ".canvas-container canvas { background:" +
              color +
              " !important; }",
          });
          const { width, height } = decode(snap);
          assert.ok([480, 481].includes(width) && height === 320);
          const { data } = png(snap, width, height, true);
          const roi = data.subarray(0, width * 216 * 4);
          let alphaMin = 255,
            chromaMax = 0;
          for (let j = 0; j < roi.length; j += 4) {
            alphaMin = Math.min(alphaMin, roi[j + 3]);
            chromaMax = Math.max(
              chromaMax,
              Math.abs(roi[j] - roi[j + 1]),
              Math.abs(roi[j + 1] - roi[j + 2]),
            );
          }
          mattes.push({
            color,
            width,
            height,
            rgba: sha(roi),
            alphaMin,
            chromaMax,
          });
          if (!bytes) bytes = snap;
          else if (mattes[0].rgba !== mattes[1].rgba)
            fs.writeFileSync(dir + "/" + key + "-" + i + "-white.png", snap);
        }
        assert.deepEqual(await adapter.read(p), before);
        const path = key + "-" + i + ".png";
        fs.writeFileSync(dir + "/" + path, bytes);
        observations.push({
          path,
          preview: sha(bytes),
          mattes,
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
    assert.deepEqual(rows[0].state, rows.at(-1).state);
    const stable =
      rows.every(
        (r) =>
          new Set(r.observations.flatMap((x) => x.mattes.map((m) => m.rgba)))
            .size === 1,
      ) &&
      rows[0].observations[0].mattes[0].rgba ===
        rows.at(-1).observations[0].mattes[0].rgba;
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
