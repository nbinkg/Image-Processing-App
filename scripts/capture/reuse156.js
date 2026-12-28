import { verify as verify126, params126 } from "./batch126.js";
// Private replay only. Never launch the vendor editor or create a receipt.
import fs from "node:fs";
import assert from "node:assert/strict";
import { sha, png } from "./paper.js";
import { assertReceipt } from "./series.js";
import { rasterState, verifySolo } from "./solo119.js";
import { build, settings, chart } from "./contract141.js";
import { catalog } from "../../app/src/recipes.js";
import { graph, layer } from "../../app/src/graph.js";
import { render } from "../../app/src/render.js";
const json = (path) => JSON.parse(fs.readFileSync(path));
export async function reuse156(ids) {
  const all = [];
  async function load(name, graphFor, id, index = 0) {
    const root = ".private/capture/" + name + "/",
      r = json(root + "manifest.json").cases[index];
    const file = (m) => {
      const b = fs.readFileSync(root + m.file);
      assert.equal(sha(b), m.sha256);
      return b;
    };
    const src = file(r.input),
      out = file(r.output),
      { width: w, height: h } = r.input;
    const check =
      id === 7 || id === 72
        ? verify126
        : name.startsWith("solo119")
          ? verifySolo
          : (await import("./pink131.js?batch=" + name)).check;
    assertReceipt(r, out, check);
    assert.equal(r.status, "COMPLETE");
    assert.equal(r.input.crop, "full");
    const source = png(src, w, h, !!r.size.allowAlpha),
      native = png(out, w, h, !!r.size.allowAlpha);
    if (r.output.rgba) assert.equal(sha(native.data), r.output.rgba);
    const g = graphFor(r),
      result = render(source, g).data;
    const [x, cut, x1, y1] = r.size.excludedXYXY;
    assert.deepEqual([x, x1, y1], [0, w, h]);
    const roi = 4 * w * cut;
    let sum = 0,
      max = 0;
    for (let j = 0; j < roi; j++) {
      const delta = Math.abs(result[j] - native.data[j]);
      if (j % 4 === 3) assert.equal(delta, 0);
      sum += delta;
      max = Math.max(max, delta);
    }
    const stats = {
      name: name + (index ? "-" + r.id : ""),
      id,
      input: sha(src),
      native: sha(out),
      state: r.expectedState,
      graph: g.layers.map((l) => [
        l.id,
        l.operatorVersion ?? null,
        l.params,
        l.opacity,
      ]),
      dimensions: [w, h],
      cut,
      mae: sum / (3 * w * cut),
      max,
      js: sha(result),
    };
    all.push({ source, g, stats });
  }
  const freeze = ".private/cap153/freeze.json";
  assert.equal(
    sha(fs.readFileSync(freeze)),
    "893787528550ffd57a7dd234dc094bf92a6602ee3b69a83fec109ec79bb24864",
  );
  for (const [tag, name, i] of [
    ["heat", "tone152-heat", 6],
    ["green", "balance153-green-photo", 5],
    ["add", "balance153-add", 0],
  ]) {
    const c = json(freeze).cases[tag];
    await load(
      name,
      (r) => {
        const panel = r.readback.panels[i];
        assert.deepEqual(
          [
            r.input.sha256,
            r.target.ids,
            r.readback.maskCount,
            panel.numbers.slice(0, 5),
            panel.toggles,
            panel.controls[0].text,
          ],
          [c.input, [i], 0, [100, ...c.q], [false], "Blend\nNormal"],
        );
        return graph([c.node]);
      },
      5,
    );
    assert.equal(all.at(-1).stats.js, c.output);
  }
  for (const tag of ["add", "edit", "basis", "hold"]) {
    await load(
      "solo119-6-" + tag,
      (r) => {
        assert.equal(r.target.id, 6);
        return graph([layer(6, rasterState(r.target).params)]);
      },
      6,
    );
  }
  for (const tag of ["A", "AB"])
    await load(
      "gate141-" + tag,
      (r) => {
        assert.equal(
          r.output.sha256,
          json("qa/v101/ledger141.json").native[tag],
        );
        assert.equal(r.input.sha256, sha(chart()));
        assert.deepEqual(r.target.ids, tag === "A" ? [0] : [1, 0]);
        for (const [i, c] of [...tag].reverse().entries()) {
          const panel = r.readback.panels[i];
          assert.deepEqual(
            panel.controls.flatMap((x) =>
              x.inputs.filter((y) => y.type === "number").map((y) => +y.value),
            ),
            settings[c],
          );
        }
        return build(tag);
      },
      6,
    );
  if (ids.includes(3))
    for (const [i, gamma] of [2.2, 1].entries()) {
      await load(
        "tone147-old",
        (r) => {
          const p = r.readback.panels[r.target.ids.at(-1)];
          assert.deepEqual(
            [p.controls[0].text, p.numbers.slice(0, 4), p.toggles],
            ["Blend\nNormal", [100, 1.47, gamma, 0], [false, false]],
          );
          return graph([layer(3, { Exposure: 1.47, Gamma: gamma })]);
        },
        3,
        i,
      );
    }
  for (const [id, series] of [
    [
      4,
      [
        "tone147-bronze",
        "tone147-blue",
        "hue148-bronze",
        "hue148-blue",
        "hue148-photo",
      ],
    ],
    [14, ["tone146-grunge", "tone146-cotton", "tone146-photo"]],
  ]) {
    if (ids.includes(id))
      for (const name of series)
        await load(
          name,
          (r) => {
            const a = r.readback.panels[r.target.ids.at(-1)],
              [opacity, x, y, z] = a.numbers;
            assert.deepEqual(
              [opacity, a.controls[0].text, r.readback.maskCount],
              [100, "Blend\nNormal", 0],
            );
            const params =
              id === 4
                ? {
                    Hue: x,
                    Saturation: y,
                    InvertColors: a.toggles[0],
                    PreserveLightness: a.toggles[1],
                  }
                : {
                    Red: x,
                    Green: y,
                    Blue: z,
                    Normalize: a.toggles[0],
                    Tint: a.controls[6].inputs[0].value,
                  };
            return graph([layer(id, params)]);
          },
          id,
        );
  }
  if (ids.includes(7))
    for (const [key, n] of [
      ["levels", 3],
      ["reverse", 1],
      ["photo", 2],
    ])
      for (let i = 0; i < n; i++)
        await load(
          "batch126-" + key,
          (r) => graph([layer(7, params126(r.target))]),
          7,
          i,
        );
  if (ids.includes(11)) {
    for (const tag of [
      "add",
      "colors",
      "edit",
      "four",
      "hold",
      "holdCombo",
      "modes",
      "repeat",
      "seams",
      "white",
    ]) {
      await load(
        "solo119-11-" + tag,
        (r) => {
          assert.equal(r.target.id, 11);
          return graph([layer(11, rasterState(r.target).params)]);
        },
        11,
      );
    }
  }
  if (ids.includes(2)) {
    await load(
      "slot136-n",
      (r) => {
        const panel = r.readback.panels[r.target.ids[0]];
        assert.deepEqual(
          [
            panel.radio,
            panel.numbers[0],
            panel.controls[0].text,
            r.readback.maskCount,
          ],
          [["0"], 100, "Blend\nNormal", 0],
        );
        const l = structuredClone(
          catalog
            .flatMap((c) => c.node.layers)
            .find((l) => l.slot === "sd85c544c8523"),
        );
        l.params.ApplyMode = "Normal";
        assert.equal(l.params.Interpolation, "Natural");
        const knots = ["Master", "Red", "Green", "Blue"].flatMap((key) =>
          l.params[key].flatMap(([x, y]) => [x, 100 - y]),
        );
        const actual = panel.points
          .flat()
          .map((x) => +parseFloat(x).toFixed(2));
        assert.equal(knots.length, actual.length);
        assert.ok(knots.every((x, i) => Math.abs(actual[i] - x) < 0.011));
        return graph([l]);
      },
      2,
    );
  }
  if (ids.includes(72)) {
    const cases = json(".private/cap127/blur.json").cases;
    for (const group of ["blur", "half", "aspect", "positive127", "photo127"]) {
      const name = (group.endsWith("127") ? "batch127-" : "batch126-") + group;
      const rows = json(".private/capture/" + name + "/manifest.json").cases;
      for (const [i, row] of rows.entries()) {
        const c = cases[group + "/" + row.id];
        await load(
          name,
          (r) => {
            assert.equal(r.target.id, 72);
            assert.deepEqual(params126(r.target), c.params);
            assert.equal(r.input.sha256, c.input);
            assert.equal(r.output.sha256, c.native);
            assert.equal(r.size.excludedXYXY[1], c.cut);
            return graph([layer(72, c.params)]);
          },
          72,
          i,
        );
        assert.equal(all.at(-1).stats.js, c.after.rgba);
      }
    }
    assert.equal(all.filter((x) => x.stats.id === 72).length, 8);
  }
  if (ids.includes(71))
    for (const tag of ["edge", "photo"]) {
      await load(
        "gate141-" + tag,
        (r) => {
          assert.equal(
            r.output.sha256,
            json("qa/v101/ledger141.json").native[tag],
          );
          const panel = r.readback.panels[12],
            ring = +(tag === "edge");
          assert.deepEqual(r.target.ids, [0, 12]);
          assert.equal(panel.controls[0].text, "Blend\nNormal");
          assert.deepEqual(panel.numbers, [100, 1, 1, ring, 0, 0]);
          return graph([layer(71, { Strength: -1, Ringing: ring })]);
        },
        71,
      );
    }
  if (ids.includes(24))
    for (const name of [
      "bloom132",
      "phase133",
      "tone133",
      "color133",
      "hold133",
    ]) {
      const rows = json(".private/capture/" + name + "/manifest.json").cases;
      for (const i of rows.keys())
        await load(
          name,
          (r) => {
            const panel = r.readback.panels[0];
            const [opacity, t, Intensity, Knee, Boost, add, tone, ...tail] =
              panel.numbers;
            assert.equal(panel.controls[0].text, "Blend\nNormal");
            assert.deepEqual([opacity, ...tail], [100, 0, 0]);
            assert.ok([0, 1].includes(add) && [0, 7].includes(tone));
            return graph([
              layer(24, {
                Threshold: Math.round(t * 255),
                Intensity,
                Knee,
                Boost,
                Composite: add ? "Add" : "Screen",
                ...(tone === 7 && { ToneIndex: 7 }),
              }),
            ]);
          },
          24,
          i,
        );
    }
  return all;
}
