// Open every local descriptor with a real project, including conditional modes.
import { chromium } from "playwright";
import assert from "node:assert/strict";
import fs from "node:fs";
import { specs, visible, inactive } from "../app/src/spec.js";
import { contracts } from "../app/src/inspector.js";
import { graph, pack, layer } from "../app/src/graph.js";
import { report, hash } from "../scripts/case.js";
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
      return [...document.querySelectorAll("[data-contract]")].map((e) => {
        let range = e.querySelector("input[type=range]");
        const widget = e.querySelector("input,button,textarea,select,svg");
        return {
          id: e.dataset.contract,
          width: range?.getBoundingClientRect().width,
          widget: widget?.tagName,
          disabled: !!e.querySelector("fieldset:disabled"),
        };
      });
    }, i);
    const fields = contracts[s.id]
      .flatMap((g) => g.fields)
      .filter((f) => visible(f.control, node.params));
    assert.deepEqual(
      observed.map((f) => f.id),
      fields.map((f) => f.id),
    );
    for (const [j, f] of fields.entries()) {
      const r = observed[j];
      assert.equal(r.disabled, !!inactive(s.id, f.key, node.params), f.id);
      assert.ok(r.widget, f.id);
      if (r.width != null) assert.ok(r.width > 40, f.id + " " + r.width);
      seen.add(f.id);
    }
    rows.push({ id: s.ref, params, observed });
  }
  assert.deepEqual(errors, []);
  assert.equal(seen.size, contracts.flat(2).flatMap((g) => g.fields).length);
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
