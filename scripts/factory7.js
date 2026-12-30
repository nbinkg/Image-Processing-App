import "./capture/preload.js";
// Reproducible local checks. No reads of private native images.
import fs from "node:fs";
import { createCanvas } from "@napi-rs/canvas";
import { decode, encode } from "fast-png";
import assert from "node:assert/strict";
import { root, hash, report, identity } from "./case.js";
import { resolveFactory, recipes } from "../app/src/recipes.js";
import { specs, inactive, visible } from "../app/src/spec.js";
import { layer, graph, pack, unpack } from "../app/src/graph.js";
import { render } from "../app/src/render.js";
import { wheelHex } from "../app/src/tone.js";
import { stocks } from "../app/src/film.js";
import book from "../app/src/recipe-settings.json" with { type: "json" };
globalThis.OffscreenCanvas = createCanvas;
fs.mkdirSync(root, { recursive: true });
const base = "../.private/v101/old/app/src/";
const before = fs.existsSync(new URL(base, import.meta.url))
  ? Object.assign(
      {},
      ...(await Promise.all(
        ["recipes", "graph", "render"].map((f) => import(base + f + ".js")),
      )),
    )
  : null;
const board = createCanvas(180, 248),
  c = board.getContext("2d");
function ellipse(x, y, w, h, fill) {
  c.fillStyle = fill;
  c.beginPath();
  c.ellipse(x, y, w, h, 0, 0, Math.PI * 2);
  c.fill();
}
c.fillStyle = "#2d6991";
c.fillRect(0, 0, 180, 248);
ellipse(144, 65, 93, 104, "#ffbe31");
ellipse(90, 126, 64, 108, "#261929");
ellipse(92, 246, 88, 75, "#ff6343");
ellipse(87, 110, 50, 65, "#c57851");
ellipse(77, 110, 39, 61, "#f6b082");
ellipse(48, 61, 19, 50, "#261929");
ellipse(110, 51, 54, 24, "#261929");
for (let x of [63, 103]) {
  ellipse(x, 108, 10, 4, "#fffce7");
  ellipse(x - 3, 108, 4, 4, "#231b29");
}
ellipse(80, 143, 13, 4, "#ae3332");
c.fillStyle = "#fff8e1";
c.font = "bold 19px sans-serif";
c.fillText("PLATE 07", 12, 228);
c.font = "9px sans-serif";
c.fillText("Aa · 1 2 3   //   0.25", 12, 240);
const portrait = "samples/portrait7.png";
if (!fs.existsSync(portrait))
  fs.writeFileSync(portrait, board.toBuffer("image/png"));
const file = fs.readFileSync(portrait),
  src = decode(file),
  input = hash(file);
const traces = {},
  checks = [],
  dependencies = {},
  materials = {};
function stats(a, b) {
  let dark = 0,
    edge = 0,
    color = 0,
    alpha = 0,
    changed = 0,
    delta = 0;
  for (let i = 0; i < a.length; i += 4) {
    const y = (a[i] + 2 * a[i + 1] + a[i + 2]) / 4;
    if (y < 64) dark++;
    if (i % (src.width * 4))
      edge += Math.abs(y - (a[i - 4] + 2 * a[i - 3] + a[i - 2]) / 4);
    color +=
      Math.max(a[i], a[i + 1], a[i + 2]) - Math.min(a[i], a[i + 1], a[i + 2]);
    if (a[i + 3] !== src.data[i + 3]) alpha++;
    if (b) {
      const s =
        Math.abs(a[i] - b[i]) +
        Math.abs(a[i + 1] - b[i + 1]) +
        Math.abs(a[i + 2] - b[i + 2]) +
        Math.abs(a[i + 3] - b[i + 3]);
      if (s) changed++;
      delta += s;
    }
  }
  return {
    sha: hash(a),
    dark,
    edgeX: (edge * 4) / a.length,
    meanChroma: (color * 4) / a.length,
    alphaChanges: alpha,
    ...(b ? { changed, meanAbs: delta / a.length } : {}),
  };
}
for (const { ref, id } of [...specs, ...recipes]) {
  const { node, graph: g, trace, warnings, uiOrder } = resolveFactory(ref);
  const nodes = node.layers ?? [node];
  const old =
    before &&
    (id == null
      ? before.recipes.find((r) => r.ref === ref).node
      : before.layer(id));
  const legacy = old?.layers ?? [old];
  let firstField;
  for (const [j, l] of nodes.entries()) {
    const t = trace[j];
    (dependencies[t.operator] ??= []).push([ref, t.slot]);
    if (l.material)
      (materials[l.material] ??= []).push([
        ref,
        t.slot,
        t.operator,
        l.params.Rotation ?? 0,
        l.params.Scale,
      ]);
    t.render = j + 1;
    t.ui = nodes.length - j;
    t.wrapper = Object.fromEntries(
      ["enabled", "archived", "blend", "opacity", "masks"].map((k) => [
        k,
        l[k] ?? false,
      ]),
    );
    t.maskOwners = l.masks.map((m, i) => [t.slot, i, m.operation]);
    const changed = [];
    for (const [k, f] of Object.entries(t.fields)) {
      const control = specs[l.id].controls[k];
      if (control) {
        f.gate = !visible(control, l.params)
          ? "HIDDEN"
          : (inactive(l.id, k, l.params) ?? "ACTIVE");
      } else {
        // resolveFactory already validated the revision and bounds. These
        // serialized parameters have no inspector visibility predicate.
        const internal = {
          0: ["Wheels"],
          24: ["ToneIndex", "UnresolvedTone"],
          44: ["MapBlur", "MapAxis"],
          49: ["Sampling"],
          65: ["TextureInfluence", "RadiusBasis"],
          75: [
            "UnderShoulder",
            "SourceLowSoftness",
            "SourceHighSoftness",
            "TextureLowSoftness",
            "TextureHighSoftness",
          ],
        };
        assert.ok(internal[l.id]?.includes(k), `${ref} / ${l.slot} / ${k}`);
        if (l.id === 75 && k.endsWith("Softness")) {
          const high = k.endsWith("HighSoftness");
          const side = k.startsWith("Texture") ? "Under" : "";
          assert.equal(l.params.Source, "Scan");
          assert.ok([4, 5, 6, 7, 8].includes(l.operatorVersion));
          const position = l.params[side + (high ? "High" : "Low")];
          if (l.operatorVersion === 8) assert.ok(position >= 0 && position <= 1);
          else assert.equal(position, high ? 1 : 0);
          assert.ok(Number.isFinite(f.value) && f.value >= 0 && f.value <= 0.5);
        }
        if (k === "Wheels") {
          assert.equal(l.operatorVersion, 5);
          assert.equal(f.source, "CAP179_PANEL_POLAR");
          assert.ok(f.value && !Array.isArray(f.value) && Object.keys(f.value).length);
          for (const [name, pair] of Object.entries(f.value)) {
            assert.equal(specs[0].controls[name]?.type, "color");
            assert.ok(Array.isArray(pair) && pair.length === 2 && pair.every(Number.isFinite));
            const [angle, radius] = pair;
            assert.ok(angle >= 0 && angle <= 360 && radius >= 0 && radius <= 1);
            assert.equal(wheelHex(angle, radius), l.params[name], t.slot + " / " + name);
          }
        }
        if (k === "Sampling") {
          assert.ok(l.archived && [2, 3].includes(l.operatorVersion));
          assert.equal(f.value, "Bilinear");
        }
        if (k === "RadiusBasis") {
          const tileDisc = l.slot === "sa3ac21c67c9d";
          const spiral = l.slot === "s108252eb76d4";
          assert.equal(l.operatorVersion, spiral ? 6 : tileDisc ? 5 : 4);
          if (spiral) {
            assert.equal(l.params.Fit, "Tile");
            assert.equal(l.params.Zoom, 1);
            assert.equal(
              l.params.Scan,
              "stock:sha256:d0328a92cba2820c79ec091e91068a8123f28020e4b3b477984dc9e1432fa4e0",
            );
          }
          if (tileDisc) {
            assert.equal(l.params.Fit, "Tile");
            assert.equal(l.params.Zoom, 1.3);
            assert.equal(
              l.params.Scan,
              "stock:sha256:b2a6c43138f15c9d751e39a9ea13779c90c528ffc85fab23feade5157b5840a4",
            );
          }
          assert.equal(l.params.Map, "Scan");
          assert.equal(f.value, "Height");
        }
        if (k === "MapAxis") {
          assert.equal(l.operatorVersion, 3);
          assert.equal(l.params.Map, "Scan");
          assert.ok(["X", "Y"].includes(f.value));
        }
        assert.deepEqual(f.value, l.params[k]);
        f.gate = "ENGINE_ONLY";
      }
      if (
        old &&
        JSON.stringify(legacy[j]?.params[k]) !== JSON.stringify(l.params[k])
      )
        changed.push(k);
    }
    if (changed.length && !firstField)
      firstField = { render: j + 1, operator: t.operator, changed };
  }
  const profile = [];
  const a = render(src, g, null, {}, null, { profile }).data;
  const snapshot = pack(g, { name: "portrait7.png" });
  assert.equal(hash(render(src, unpack(snapshot).g).data), hash(a));
  const sentinel = layer(3, { Exposure: -0.65 });
  const combined = graph([sentinel, node]);
  const sentinelHash = hash(render(src, combined).data);
  assert.equal(hash(render(src, unpack(pack(combined)).g).data), sentinelHash);
  const b = old && before.render(src, before.graph([old])).data;
  const meta = identity(ref, input, g, src.width, src.height);
  checks.push({
    id: ref,
    key: meta.key,
    firstField,
    prior: b ? stats(b) : null,
    current: stats(a, b),
    sentinelHash,
    status: "LOCAL_PASS",
    native: "BLOCKED_REFERENCE",
  });
  traces[ref] = {
    action: node.layers ? "Apply" : "Add",
    graph: meta.graph,
    uiOrder,
    trace,
    warnings,
    passes: profile.map(({ id, backend }) => ({ id, backend })),
    output: hash(a),
  };
  if (
    [
      "preset:riso print",
      "preset:faded copy",
      "preset:teal and peach",
      "effect:instant film",
    ].includes(ref)
  ) {
    for (const [key, data] of Object.entries({ current: a, prior: b }))
      if (data)
        fs.writeFileSync(
          root + ref.split(":")[1].replaceAll(" ", "-") + "-" + key + ".png",
          encode({ ...src, data }),
        );
  }
}
fs.writeFileSync(root + "trace.json", JSON.stringify(traces));
report("dependencies.json", {
  dependencies,
  materials,
  registry: Object.fromEntries(
    Object.entries(book.materials).map(([k, v]) => [
      k,
      { ...v, sha256: hash(JSON.stringify(v)) },
    ]),
  ),
});
report("factory.json", { input, checks });
const patches = [
  [0, 0, 0],
  [16, 16, 16],
  [64, 64, 64],
  [128, 128, 128],
  [200, 200, 200],
  [245, 245, 245],
  [255, 255, 255],
  [255, 0, 0],
  [0, 255, 0],
  [0, 0, 255],
  [238, 163, 126],
  [160, 96, 67],
];
let film = [];
for (const Stock of Object.keys(stocks))
  for (const EV of [-1, 0, 1]) {
    const d = {
      width: patches.length,
      height: 1,
      data: Uint8ClampedArray.from(patches.flatMap((p) => [...p, 255])),
    };
    const out = render(
      d,
      graph([layer(3, { Exposure: EV }), layer(16, { Stock })]),
    );
    film.push({
      Stock,
      EV,
      rgb: patches.map((_, i) => Array.from(out.data.slice(4 * i, 4 * i + 3))),
    });
  }
report("film.json", { patches, film });
console.log(
  checks.length,
  "ids",
  checks.filter((r) => r.current.changed).length,
  "changed",
  Object.keys(materials).length,
  "roles",
);
