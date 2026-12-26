import { layer } from "../../app/src/graph.js";
import fs from "node:fs";
import { loadImage, createCanvas } from "@napi-rs/canvas";
import { sha } from "../../scripts/capture/paper.js";
import { catalog } from "../../app/src/recipes.js";
import book from "../../app/src/recipe-settings.json" with { type: "json" };
import ui from "../../qa/v101/readback.json" with { type: "json" };
import { mixSlots } from "../../app/src/mixStock.js";
const dir = ".private/cap128/",
  live = JSON.parse(fs.readFileSync(dir + "survey.json")),
  rows = [],
  files = {};
for (const { node, ref } of catalog)
  for (const item of node.layers.filter((x) => x.id === 75)) {
    // This archived inventory describes the original procedural source.
    const slot = item.slot,
      def = book.presets[ref].slots[slot],
      l = layer(75, def.params, {
        ...def.wrapper,
        slot,
        material: def.material,
      }),
      r = ui.find((x) => x.slot === slot),
      s = live[slot] || {},
      p = l.params;
    if (!r || r.ref !== ref || def.instance.split("-ui")[1] !== String(r.ui))
      throw Error("mapping " + slot);
    const fit = ["Fill", "Stretch", "Tile"],
      oldfit =
        fit[
          r.inputs.slice(2, 5).find((x) => x.type === "radio" && x.checked)
            ?.value
        ],
      blend = r.modeText.split("Blend mode\n")[1]?.split("\n")[0];
    if (s.sha && !files[s.sha]) {
      const buf = fs.readFileSync(dir + "assets/" + s.sha);
      if (sha(buf) !== s.sha) throw Error("sha");
      const im = await loadImage(buf),
        ctx = createCanvas(im.width, im.height).getContext("2d");
      ctx.drawImage(im, 0, 0);
      const rgba = sha(ctx.getImageData(0, 0, im.width, im.height).data);
      files[s.sha] = {
        sha: s.sha,
        width: im.width,
        height: im.height,
        rgba,
        bytes: buf.length,
      };
    }
    const delta = s.numbers
      ? [
          p.Mix !== s.numbers[1] ? "Mix" : "",
          p.Zoom !== s.numbers[2] ? "Zoom" : "",
          p.Rotation !== s.numbers[3] ? "Rotation" : "",
          p.Fit !== fit[s.fit] ? "Fit" : "",
          p.InternalBlend.toLowerCase() !== s.blend.toLowerCase()
            ? "Blend"
            : "",
        ]
          .filter(Boolean)
          .join("|")
      : "NO_READBACK";
    if (mixSlots[slot] && (delta || mixSlots[slot].sha !== s.sha || l.legacy10))
      throw Error("Unexpected mapping " + slot);
    rows.push({
      stock: s.sha ? "stock:sha256:" + s.sha : "",
      origin: s.sha ? new URL(s.url).origin + "/textures/" : "",
      slot,
      ref,
      instance: def.instance,
      enabled: l.enabled,
      originFit: def.origin.Fit || "UNKNOWN",
      unstable: s.unstable || false,
      live: s.numbers,
      points: s.points,
      oldFit: oldfit || "UNKNOWN",
      fit: p.Fit,
      oldBlend: blend,
      blend: p.InternalBlend,
      source: p.Source,
      material: l.material,
      legacy: !!l.legacy10,
      frame: r.frame,
      liveFrame: s.frame,
      liveFit: fit[s.fit],
      delta,
      url: s.url,
      ...files[s.sha],
      rights: s.sha ? "local QA only" : "UNVERIFIED",
      status: !s.sha
        ? "BLOCKED_ASSET"
        : l.legacy10
          ? "HOLD_LEGACY"
          : delta
            ? "HOLD_STATE"
            : mixSlots[slot]
              ? "LOCAL_V3"
              : "HOLD_OUTCOME",
    });
  }
console.log(
  rows.length,
  new Set(rows.map((x) => x.ref)).size,
  rows.filter((x) => x.enabled).length,
  new Set(rows.filter((x) => x.enabled).map((x) => x.ref)).size,
  rows.filter((x) => x.sha).length,
  Object.keys(files).length,
  rows.filter((x) => x.oldFit === x.fit).length,
  rows.filter((x) => x.oldBlend.toLowerCase() === x.blend.toLowerCase()).length,
);
console.log(
  rows
    .filter((x) => !x.sha || x.delta || x.legacy)
    .map((x) => [x.instance, x.ref, x.delta, x.status]),
);
fs.writeFileSync(
  dir + "inventory.json",
  JSON.stringify({ files, rows }, null, 2),
);

const fields = [
  "instance",
  "ref",
  "slot",
  "enabled",
  "status",
  "stock",
  "width",
  "height",
  "bytes",
  "rgba",
  "origin",
  "rights",
  "source",
  "material",
  "blend",
  "fit",
  "originFit",
  "oldFit",
  "liveFit",
  "delta",
  "unstable",
  "liveFrame",
];
const csv = (items) =>
  items.map((x) => JSON.stringify(String(x ?? ""))).join(",");
fs.writeFileSync(
  "qa/v101/assets128.csv",
  [csv(fields), ...rows.map((r) => csv(fields.map((k) => r[k])))].join("\n") +
    "\n",
);
