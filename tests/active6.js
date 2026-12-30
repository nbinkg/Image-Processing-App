import "../scripts/capture/preload.js";
// Exercise controls of the active, enabled layer. Observe real Worker responses
// before display premultiplication. Supplemented by catalog downloads.
import fs from "node:fs";
import { chromium } from "playwright";
import { encode, decode } from "fast-png";
import { root, report, hash, scratch } from "../scripts/case.js";
import { specs } from "../app/src/spec.js";
import { contracts, toolTabs } from "../app/src/inspector.js";
import { pack, layer, graph } from "../app/src/graph.js";
import { render } from "../app/src/render.js";
import { createCanvas } from "@napi-rs/canvas";
import assert from "node:assert/strict";
globalThis.OffscreenCanvas = createCanvas;
const modes = process.argv.includes("--options");
const width = 96,
  height = 64,
  data = new Uint8ClampedArray(width * height * 4);
for (let y = 0; y < height; y++)
  for (let x = 0; x < width; x++) {
    const v = (x * 255) / (width - 1),
      c = ((x >> 3) ^ (y >> 3)) & 1;
    data.set(
      y < 20
        ? [v, v, v, 255]
        : y < 40
          ? [v, c * 235, 255 - v, 255]
          : [
              (x * 37) % 256,
              (y * 71) % 256,
              255 * c,
              x < 10 ? 0 : x < 22 ? 127 : 255,
            ],
      4 * (y * width + x),
    );
  }
const src = { width, height, data },
  bytes = encode(src);
const scan = { width: 48, height: 64, data: data.slice(0, 48 * 64 * 4) },
  probe = {
    name: "probe.png",
    data:
      "data:image/png;base64," + Buffer.from(encode(scan)).toString("base64"),
  };
const source = {
  name: "field6.png",
  data: "data:image/png;base64," + Buffer.from(bytes).toString("base64"),
};
const cases = JSON.parse(fs.readFileSync(root + "controls.json")),
  rows = [],
  errors = [];
const b = await chromium.launch({ channel: process.env.CHANNEL || "chrome" });
try {
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
  p.on("pageerror", (e) => errors.push(e.message));
  await p.context().setOffline(true);
  const trace =
    process.env.RASTER_TRACE_SCATTER === "1" && !modes
      ? await import("./scatter162.js")
      : null;
  if (trace) await trace.install(p);
  await p.addInitScript(() => {
    const W = window.Worker;
    window.Worker = class extends W {
      constructor(url, ...rest) {
        super(url, ...rest);
        window.workerURL = url;
      }
    };
    const post = Worker.prototype.postMessage;
    Worker.prototype.postMessage = function (message, ...args) {
      if (message.graph && !message.options && !message.draft) {
        window.lastRequest = message;
        const complete = ({ data }) => {
          if (data.token !== message.token || !(data.img || data.error)) return;
          this.removeEventListener("message", complete);
          if (window.lastRequest === message) window.response = data;
        };
        this.addEventListener("message", complete);
      }
      return post.call(this, message, ...args);
    };
  });
  await p.goto(new URL("../Raster.html", import.meta.url).href);
  await p.waitForFunction(() => window.response?.img);
  // Verify the deliberately inactive path independently of the edit probe.
  // A legacy document may also have values beyond the fresh Noise panel.
  for (const [id, params] of [
    [13, { Mode: "Source Fill" }],
    [13, { Mode: "Source Edge" }],
    [76, { Shadows: 2.34, Mids: 1.7, Highlights: 2, Size: 9.47 }],
  ]) {
    const op = layer(id, params, id === 76 ? { operatorVersion: 2 } : {});
    const [picker] = await Promise.all([
      p.waitForEvent("filechooser"),
      p.click("#open"),
    ]);
    const token = await p.evaluate(() => window.lastRequest.token);
    await picker.setFiles({
      name: "range.project.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(pack(graph([op]), source))),
    });
    await p.waitForFunction(
      (old) =>
        window.response?.img &&
        window.lastRequest.token !== old &&
        window.response.token === window.lastRequest.token &&
        document.querySelector("#activity").hidden,
      token,
    );
    if (id === 13) {
      const paper = p.locator('input[type=color][data-field="params.Paper"]');
      assert.equal(await paper.count(), 1);
      assert.ok(await paper.isDisabled(), params.Mode);
    } else {
      const saved = await p.evaluate(() => window.lastRequest.graph.layers[0]);
      assert.equal(saved.operatorVersion, 2);
      for (const [key, value] of Object.entries(params)) {
        assert.equal(saved.params[key], value);
        const slider = p.locator(
          'input[type=range][data-field="params.' + key + '"]',
        );
        assert.equal(+(await slider.inputValue()), value);
      }
    }
  }
  for (const { id, controls } of cases) {
    const checks = [];
    const probes = Object.entries(controls);
    const routes = modes
      ? probes.flatMap(([key, c]) =>
          (specs[id].controls[key].options || [])
            .filter((v) => v !== c.A)
            .map((B) => [key, { ...c, B }]),
        )
      : probes;
    for (const [key, c] of routes) {
      const d = specs[id].controls[key],
        group = contracts[id].find((g) => g.fields.some((f) => f.key === key)),
        tab = toolTabs(id)?.find((t) =>
          [58, 60].includes(id)
            ? group.title === "Plate " + t
            : id === 0
              ? t === group.title
              : id === 52
                ? key.startsWith(t)
                : t === key,
        );
      const a = layer(id, { ...c.context, [key]: c.A });
      if (modes && ["Scan", "Sprite"].includes(c.B) && "Scan" in a.params)
        a.params.Scan = "probe";
      const item = {
        id,
        key,
        tab,
        type: d.type,
        order: d.options?.indexOf(c.B),
        value: c.B,
        doc: pack(graph([a]), source),
      };
      // Type panel units, then verify the independently predicted stored
      // value, PNG and Undo. Angles/ratios outside fresh travel are rejected.
      if (id === 35 && a.params.Layout === "Tiles" && /^Stretch[XY]$/.test(key))
        item.display = Math.log2(c.B) * (key === "StretchY" ? -1 : 1);
      if (id === 60 && key === "InkLimit") item.display = c.B * 100;
      if ((id === 60 && /^[CMYK]OffsetY$/.test(key)) || (id === 66 && key === "CenterY"))
        item.display = -c.B;
      if (id === 40 && /^Center[XY]$/.test(key))
        item.display = (2*c.B-1) * (key === "CenterY" ? -1 : 1);
      if (a.params.Scan) item.doc.assets = { probe, alternative: source };
      item.probe = probe;
      item.preview = ["ShowZones", "ShowClipping", "DebugMask"].includes(key);
      const after = structuredClone(a);
      after.params[key] = c.B;
      if (d.type === "curve") {
        item.point = Math.min(1, c.A.length - 1);
        after.params[key] = structuredClone(c.A);
        item.value = after.params[key][item.point][1] =
          c.A[item.point][1] > 55 ? 9 : 91;
      }
      if (d.type === "patterns") {
        item.value = 1;
        after.params[key] = c.A.filter((x) => x !== 1);
      }
      if (d.type === "swatches") {
        item.value = "#db0832";
        after.params[key] = [];
      }
      if (d.type === "stops") {
        item.value = "#db0832";
        after.params[key] = [];
      }
      if (!["swatches", "stops"].includes(d.type))
        item.expected = hash(
          render(src, graph([after]), null, { probe: scan, alternative: src })
            .data,
        );
      checks.push(item);
    }
    const outcomes = await p.evaluate(async (checks) => {
      const digest = async (data) =>
        [...new Uint8Array(await crypto.subtle.digest("SHA-256", data))]
          .map((b) => b.toString(16).padStart(2, "0"))
          .join("");
      const q = (s) => document.querySelector(s),
        delay = () => new Promise((ok) => setTimeout(ok, 2));
      async function settle() {
        for (let i = 0; i < 400; i++) {
          if (window.response?.img && q("#activity").hidden)
            return window.response.img.data;
          await delay();
        }
        throw Error(window.response?.error || "No result");
      }
      const out = [];
      window.encoder ??= new Worker(window.workerURL);
      for (const {
        id,
        key,
        tab,
        type,
        order,
        value,
        display,
        doc,
        expected,
        point,
        probe,
        preview,
      } of checks) {
        const row = { id, key, value };
        if (
          id === 11 &&
          ["Shadows", "Middle", "Highlights", "Pivot", "Mode"].includes(key)
        ) {
          row.status = "MIGRATION_ONLY";
          out.push(row);
          continue;
        }
        out.push(row);
        const dt = new DataTransfer();
        dt.items.add(
          new File([JSON.stringify(doc)], "test.project.json", {
            type: "application/json",
          }),
        );
        const input = q("#file");
        const old = input.click;
        input.click = () => {};
        q("#open").click();
        input.click = old;
        input.files = dt.files;
        window.response = null;
        await input.onchange();
        if (q("#modal").open) {
          q("#close").click();
          row.status = "RELINK";
          continue;
        }
        if (q("#activity").hidden && !window.response) {
          row.status = "INVALID_CONTEXT";
          continue;
        }
        const a = await settle(),
          before = await digest(a);
        if (tab) q('[data-tab="' + tab + '"]')?.click();
        const field = '[data-field="params.' + key + '"]',
          btn = q('[data-choice="' + key + '"][data-opt="' + order + '"]');
        const special = {
          curve: '[data-point="params.' + key + ":" + point + ':1"]',
          swatches: "[data-swatch]",
          patterns: '[data-op="pattern:1"]',
          stops: ".stop:not([hidden]) [type=color]",
          scan: '[data-op="scan"]',
        };
        const el = special[type]
          ? q(special[type])
          : btn || q(field + (type === "number" ? "[type=number]" : ""));
        if (!el || el.matches(":disabled")) {
          row.status = el ? "DISABLED" : "HIDDEN";
          continue;
        }
        for (let e = el.parentElement; e; e = e.parentElement)
          if (e.tagName === "DETAILS") e.open = true;
        const oldRequest = window.lastRequest;
        if (type === "scan") {
          input.click = () => {};
          el.click();
          input.click = old;
          const files = new DataTransfer();
          files.items.add(
            new File(
              [
                Uint8Array.from(atob(probe.data.split(",")[1]), (x) =>
                  x.charCodeAt(0),
                ),
              ],
              probe.name,
              { type: "image/png" },
            ),
          );
          input.files = files.files;
          await input.onchange();
        } else if (type === "patterns") el.click();
        else if (btn) btn.click();
        else {
          if (type === "boolean") el.checked = value;
          else el.value = display ?? value;
          el.dispatchEvent(new Event("change", { bubbles: true }));
        }
        if (q("#activity").hidden && window.lastRequest === oldRequest) {
          row.status = "NO_COMMIT";
          continue;
        }
        const actual = await settle();
        row.expected = expected;
        row.after = await digest(actual);
        row.before = before;
        const message = window.lastRequest;
        if (id === 43)
          row.scatterTrace = {
            token: message.token,
            graph: message.graph,
            profile: window.response.profile,
            assets: message.assets,
            rgba: Array.from(preview ? a : actual),
          };
        const exported = await new Promise((resolve, reject) => {
          encoder.onmessage = ({ data }) =>
            data.error ? reject(Error(data.error)) : resolve(data.blob);
          encoder.postMessage({
            ...message,
            options: { format: "png" },
            source: doc.source,
          });
        });
        row.png = btoa(
          String.fromCharCode(...new Uint8Array(await exported.arrayBuffer())),
        );
        if (preview) {
          row.status =
            message.debug?.key === key ? "PREVIEW_ONLY" : "VALUE_MISMATCH";
          row.readback = message.debug?.key;
          el.checked = false;
          el.dispatchEvent(new Event("change", { bubbles: true }));
          row.restored = (await digest(await settle())) === before;
          continue;
        }
        const params = message.graph.layers[0].params;
        if (type === "select") {
          row.shown = [...document.querySelectorAll("[data-contract]")].map(
            (el) => el.dataset.contract,
          );
          row.disabled = [
            ...document.querySelectorAll("[data-contract] fieldset:disabled"),
          ].map((el) => el.parentElement.dataset.contract);
        }
        if (["swatches", "stops"].includes(type) || row.after !== expected)
          row.params = params;
        const v =
          type === "scan"
            ? params.Scan.endsWith("probe.png")
              ? value
              : "bad asset"
            : type === "curve"
              ? params[key][point][1]
              : type === "patterns"
                ? +!params.Patterns.includes(1)
                : type === "swatches"
                  ? params.Swatches[0]
                  : type === "stops"
                    ? params.Stops[0].color
                    : params[key];
        row.readback = v;
        row.status =
          v !== value
            ? "VALUE_MISMATCH"
            : row.after !== expected
              ? "NODE_DIFFERENCE"
              : "LOCAL_PASS";
        let minX = 96,
          minY = 64,
          maxX = -1,
          maxY = -1,
          n = 0;
        for (let i = 0; i < a.length; i += 4) {
          if (
            a[i + 3] === actual[i + 3] &&
            (!a[i + 3] ||
              (a[i] === actual[i] &&
                a[i + 1] === actual[i + 1] &&
                a[i + 2] === actual[i + 2]))
          )
            continue;
          const x = (i / 4) % 96,
            y = Math.floor(i / 384);
          n++;
          minX = Math.min(minX, x);
          minY = Math.min(minY, y);
          maxX = Math.max(maxX, x);
          maxY = Math.max(maxY, y);
        }
        row.visiblePixels = n;
        row.bounds = n ? [minX, minY, maxX + 1, maxY + 1] : null;
        q("#undo").click();
        row.restored = (await digest(await settle())) === before;
      }
      return out;
    }, checks);
    for (const row of outcomes) {
      if (!row.png) continue;
      const decoded = decode(Buffer.from(row.png, "base64")).data;
      row.pngRGBA = hash(decoded);
      // Preserve evidence from the first failing UI action before asserting.
      if (
        row.scatterTrace &&
        row.pngRGBA !== (row.status === "PREVIEW_ONLY" ? row.before : row.after)
      ) {
        const dir = scratch + "scatter-" + row.scatterTrace.token + "/";
        fs.mkdirSync(dir, { recursive: true });
        const { rgba, ...trace } = row.scatterTrace;
        const diff = Uint8Array.from(rgba, (v, i) => Math.abs(v - decoded[i]));
        fs.writeFileSync(dir + "input.png", bytes);
        fs.writeFileSync(dir + "export.png", Buffer.from(row.png, "base64"));
        for (const [name, data] of [
          ["preview", Uint8Array.from(rgba)],
          ["diff", diff],
        ])
          fs.writeFileSync(
            dir + name + ".png",
            encode({ width, height, data }),
          );
        fs.writeFileSync(
          dir + "trace.json",
          JSON.stringify(
            {
              ...trace,
              key: row.key,
              value: row.value,
              input: hash(bytes),
              preview: hash(Uint8Array.from(rgba)),
              png: row.pngRGBA,
              channels: diff.filter(Boolean).length,
            },
            null,
            2,
          ),
        );
      }
      delete row.scatterTrace;
      delete row.png;
      assert.equal(
        row.pngRGBA,
        row.status === "PREVIEW_ONLY" ? row.before : row.after,
        id + " " + row.key,
      );
      if (row.params) {
        const node = render(src, graph([layer(id, row.params)]), null, {
          ...(row.params.Scan?.endsWith("probe.png")
            ? { [row.params.Scan]: scan }
            : {}),
          probe: scan,
          alternative: src,
        }).data;
        row.expected = hash(node);
        if (row.after !== row.expected) {
          const diff = node.map((v, i) => Math.abs(v - decoded[i]));
          row.delta = {
            channels: diff.filter(Boolean).length,
            maximum: Math.max(...diff),
            mean: diff.reduce((a, b) => a + b, 0) / diff.length,
            alpha: diff.filter((v, i) => i % 4 === 3 && v).length,
            category:
              {
                29: "ASCII glyph rasterization",
                43: "Scatter canvas",
                73: "Text glyph rasterization",
                74: "Blob canvas / labels",
              }[id] ?? "Numeric kernel",
          };
        }
        delete row.params;
        if (row.after === row.expected && row.status === "NODE_DIFFERENCE")
          row.status = "LOCAL_PASS";
      }
    }
    for (const r of outcomes)
      if (r.visiblePixels === 0) r.response = "INCONCLUSIVE";
    rows.push(...outcomes);
    console.log(id, outcomes.length);
  }
  if (trace) trace.verify(rows);
  const counts = Object.fromEntries(
    [...new Set(rows.map((r) => r.status))].map((key) => [
      key,
      rows.filter((r) => r.status === key).length,
    ]),
  );
  report(modes ? "options6.json" : "active6.json", {
    browser: b.version(),
    source: hash(bytes),
    counts,
    errors,
    rows,
  });
  console.log(counts);
  if (!modes)
    assert.equal(rows.length, contracts.flat().flatMap((g) => g.fields).length);
  assert.ok(
    rows.every((r) => r.pngRGBA || r.status === "MIGRATION_ONLY"),
    JSON.stringify(
      rows
        .filter((r) => !r.pngRGBA && r.status !== "MIGRATION_ONLY")
        .map((r) => [r.id, r.key, r.status]),
    ),
  );
  assert.deepEqual(errors, []);
  assert.ok(
    !rows.some((r) => r.restored === false || r.status === "VALUE_MISMATCH"),
  );
} finally {
  await b.close();
}
