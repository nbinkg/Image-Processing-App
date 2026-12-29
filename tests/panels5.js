// Open every local descriptor with a real project, including conditional modes.
import { chromium } from "playwright";
import assert from "node:assert/strict";
import fs from "node:fs";
import { specs, visible, inactive } from "../app/src/spec.js";
import { contracts, included } from "../app/src/inspector.js";
import { graph, pack, layer } from "../app/src/graph.js";
import { report, hash } from "../scripts/case.js";
import { decode } from "fast-png";
import { render } from "../app/src/render.js";
const scenarios = [];
for (const s of specs) {
  if (s.mode === "motion") continue;
  const variants = new Map([["{}", {}]]);
  for (const c of Object.values(s.controls)) {
    const when = c.when ? [c.when] : c.any || [];
    for (const [key, ...values] of when)
      for (const value of values) {
        const params = { [key]: value };
        if (value === "Scan" || value === "Sprite") params.Scan = "texture";
        variants.set(JSON.stringify(params), params);
      }
  }
  // HEX colors and Edge Strength belong to Raster palettes, including
  // reopened projects. Numeric thermal modes have separate controls.
  if (s.id === 12) variants.set("hex", { Gradient: "Linear", Edges: true });
  if (s.id === 34) variants.set("patch", { PatchAmount: 1 });
  for (const [key, params] of variants)
    scenarios.push({
      s,
      params,
      node: layer(s.id, params, { enabled: false }),
    });
}
const source = {
  name: "orbital.png",
  data:
    "data:image/png;base64," +
    fs.readFileSync("samples/orbital.png").toString("base64"),
};
const input = Buffer.from(
  JSON.stringify({
    ...pack(graph(scenarios.map((c) => c.node)), source),
    assets: { texture: source },
  }),
);
const browser = await chromium.launch({
  channel: process.env.CHANNEL || "chrome",
});
try {
  const p = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  await p.context().setOffline(true);
  await p.goto(new URL("../Raster.html", import.meta.url).href);
  await p.waitForFunction(
    () =>
      document.querySelector("#size").textContent &&
      document.querySelector("#activity").hidden,
  );
  let q = p.waitForEvent("filechooser");
  await p.click("#open");
  await (
    await q
  ).setFiles({
    name: "Inspector.project.json",
    mimeType: "application/json",
    buffer: input,
  });
  await p.waitForSelector('[data-path="' + (scenarios.length - 1) + '"]');
  const rows = [],
    seen = new Set();
  for (const [i, { s, params, node }] of scenarios.entries()) {
    const observed = await p.evaluate((i) => {
      document
        .querySelector('[data-path="' + i + '"] [data-op=select]')
        .click();
      const all = new Map(),
        tabs = [...document.querySelectorAll("[data-tab]")].map(
          (b) => b.dataset.tab,
        );
      for (const tab of tabs.length ? tabs : [null]) {
        if (tab) document.querySelector('[data-tab="' + tab + '"]').click();
        document
          .querySelectorAll("details.toolGroup")
          .forEach((e) => (e.open = true));
        for (const e of document.querySelectorAll("[data-contract]")) {
          if (e.querySelector("select") && e.querySelector("[data-choice]"))
            throw Error(e.dataset.contract + " duplicate selector");

          let range = e.querySelector("input[type=range]");
          const widget = e.querySelector("input,button,textarea,select,svg");
          all.set(e.dataset.contract, {
            id: e.dataset.contract,
            width: range?.getBoundingClientRect().width,
            widget: widget?.tagName,
            waiting:
              e.querySelector("[data-colors]")?.textContent.trim() ===
              "Waiting for active layer",
            disabled: !!e.querySelector("fieldset:disabled"),
          });
        }
      }
      return [...all.values()];
    }, i);
    const fields = contracts[s.id]
      .flatMap((g) => g.fields)
      .filter((f) => included(node, f));
    assert.deepEqual(
      observed.map((f) => f.id).sort(),
      fields.map((f) => f.id).sort(),
    );
    for (const [j, f] of fields.entries()) {
      const r = observed.find((r) => r.id === f.id);
      assert.equal(r.disabled, !!inactive(s.id, f.key, node.params), f.id);
      if (
        s.id === 30 &&
        f.key === "Swatches" &&
        node.params.Palette.startsWith("Adaptive")
      ) {
        assert.ok(r.waiting && !r.widget, f.id + " disabled");
        const eye = p.locator('[data-path="' + i + '"] [data-op=eye]');
        const colors = p.locator(
          '[data-contract="' + f.id + '"] [data-swatch]',
        );
        const palettes = {};
        render(
          decode(fs.readFileSync("samples/orbital.png")),
          graph([layer(30, params, { uid: "active" })]),
          null,
          {},
          null,
          { palettes },
        );
        await eye.click();
        await colors.first().waitFor({ state: "attached" });
        r.resolved = await colors.evaluateAll((es) => es.map((e) => e.value));
        assert.ok(r.resolved.length);
        assert.deepEqual(r.resolved, palettes.active, f.id + " enabled");
        assert.ok(await colors.first().isEnabled());
        await eye.click();
        await p
          .getByText("Waiting for active layer", { exact: true })
          .waitFor({ state: "attached" });
        assert.equal(await colors.count(), 0);
      } else assert.ok(r.widget, f.id);
      if (r.width != null) assert.ok(r.width > 40, f.id + " " + r.width);
      seen.add(f.id);
    }
    rows.push({ id: s.ref, params, observed });
  }
  assert.deepEqual(errors, []);
  const migrationOnly = contracts[11]
    .flatMap((g) => g.fields)
    .filter((f) =>
      ["Shadows", "Middle", "Highlights", "Pivot", "Mode"].includes(f.key),
    )
    .map((f) => f.id);
  assert.deepEqual(
    contracts
      .flat(2)
      .flatMap((g) => g.fields)
      .map((f) => f.id)
      .filter((id) => !seen.has(id)),
    migrationOnly,
  );
  report("panels5.json", {
    browser: browser.version(),
    fixture: hash(input),
    fields: seen.size,
    rows,
  });
  console.log(
    "PASS",
    seen.size,
    "descriptors",
    rows.length,
    "panels and locked controls",
  );
} finally {
  await browser.close();
}
