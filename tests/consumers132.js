// CAP131 checkout in .private/cap132/head, same process and font backend.
import assert from "node:assert/strict";
import fs from "node:fs";
import { execFileSync } from "node:child_process";
import { inputs, fixture, sha, reopen } from "./operators/contract.js";
import { catalog } from "../app/src/recipes.js";
import { graph, operatorFlags } from "../app/src/graph.js";
import original from "../app/src/originals.json" with { type: "json" };
import { render } from "../app/src/render.js";
import { decodeStock } from "../scripts/capture/stock121.js";
import { decodeMix } from "../scripts/capture/mixStock.js";
import "../scripts/capture/preload.js";
const bloomOnly = process.argv.includes("--bloom133");
const scans = process.argv.includes("--scans134");
const pairs = process.argv.includes("--pairs135");
const apply = process.argv.includes("--apply136");
const adjust174 = process.argv.includes("--adjust174");
const revised = [3,8,10,15];
const stock173 = process.argv.includes("--stock173");
const stock172 = process.argv.includes("--stock172");
const stock169 = adjust174 || stock173 || stock172 || process.argv.includes("--stock169");
const stock168 = stock169 || process.argv.includes("--stock168");
const stock167 = stock168 || process.argv.includes("--stock167");
const stock166 = stock167 || process.argv.includes("--stock166");
const stock165 = stock166 || process.argv.includes("--stock165");
const stock164 = stock165 || process.argv.includes("--stock164");
const receipt = process.argv.includes("--mix163");
const faded = stock164 || receipt || process.argv.includes("--mix142");
const signed = process.argv.includes("--signed141");
const wheel = process.argv.includes("--grade140");
const grading = wheel || process.argv.includes("--grade139");
const fineScreen = process.argv.includes("--screen138");
const screen = fineScreen || process.argv.includes("--screen137");
const dir = adjust174 ? ".private/cap174/" : stock173 ? ".private/cap173/" : stock172 ? ".private/cap172/" : stock169 ? ".private/cap169/" : stock168 ? ".private/cap168/" : stock167 ? ".private/cap167/" : stock166 ? ".private/cap166/" : stock165 ? ".private/cap165/" : stock164 ? ".private/cap164/" : receipt ? ".private/cap163/" : faded ? ".private/cap142/" : signed ? ".private/cap141/" : wheel ? ".private/cap140/" : grading ? ".private/cap139/" : fineScreen ? ".private/cap138/" : screen ? ".private/cap137/" : apply
    ? ".private/cap136/"
    : pairs
      ? ".private/cap135/"
      : scans
        ? ".private/cap134/"
        : bloomOnly
          ? ".private/cap133/"
          : ".private/cap132/",
  head = adjust174 ? "ea8092ba8e56ae4008b72a3ac385496737b03b03" : stock173 ? "77694a4e3d361beee9cb1a2a5d98f7f4e9517911" : stock172 ? "3f6547fd60747e7095208b7ebfcc3eb700c23f75" : stock169 ? "2cd3c1f294c7be90d188e244b5db6c940cae488c" : stock168 ? "a9139fd50f04da759bb31077f7cee17860453464" : stock167 ? "365d14d5fda15489ca9a48b5b73001ed6cf29ecb" : stock166 ? "4c85752372e187465535a330f09edb2972a4f7cf" : stock165 ? "c0b2b1e24b8cf21b959c18cc143824d5dcfe4bd0" : stock164 ? "80e297919374019d1d69f10cc0695613b0ca9be0" : receipt ? "6abac9ce042d109c8a0366d8db124c2bcfede8f8" : faded ? "30a633f03427deefcac03949f32ad21c96de54f5" : signed ? "9f423a06fd0e45d88f62226b544eaf3006c0a5e6" : wheel ? "f5ec09cc47e8ade76d1c93ab1227ed1e6ac0da9c" : grading ? "6068b5c01de42777414d6b8fe0d138a118dbadf0" : fineScreen ? "48513a4ccb60bdc98b93a4ed23ae9961f1213009" : screen ? "8fefab9bc285bc076596ccf2d25cd61167662567" : apply
    ? "6f382851f765095385922984407bd5741bddd257"
    : pairs
      ? "e09a7d7fed469978f3037ea4e357d19353bbdac5"
      : scans
        ? "53c1ccf811c7fddd45ef75ec126d20eba55c59ff"
        : bloomOnly
          ? "7a4eb08c03fd4de0f67949d0e2a0a463c2d6cf98"
          : "23e4a28d2d6bff6f516708526b2caae9c35a26ea",
  root = dir + "head/";
for (const entry of execFileSync("git", ["ls-tree", "-r", head, "app/src"], {
  encoding: "utf8",
})
  .trim()
  .split("\n")) {
  const [info, path] = entry.split("\t");
  assert.equal(
    execFileSync("git", ["hash-object", root + path], {
      encoding: "utf8",
    }).trim(),
    info.split(" ")[2],
    path,
  );
}
const from = (name) => import("../" + root + "app/src/" + name + ".js");
const { catalog: prior } = await from("recipes"),
  { render: old } = await from("render");
const active = (r, id) => r.node.layers.some((l) => l.enabled && l.id === id);
const wave = catalog.filter((r) => active(r, 11) || active(r, 24));
assert.deepEqual(
  [
    wave.filter((r) => active(r, 24)).length,
    wave.filter((r) => active(r, 11)).length,
    wave.filter((r) => active(r, 24) && active(r, 11)).length,
    wave.length,
  ],
  [15, 19, 6, 28],
);
const usesScanOperator = (r) =>
  r.node.layers.some((l) => l.id === 44 || l.id === 75);
const rows = faded || screen || grading || signed ? [
  ...prior.filter((r) => r.node.layers.some(l=>faded ? (adjust174 && revised.includes(l.id)) || l.id===75 || l.id===71 || (stock164 && l.id===44) || (stock167 && l.id===65) || (stock168 && l.id===49) : l.id===(signed ? 71 : grading ? 0 : 60)) ||
  /^(teal and peach|echo|bridglanddamnman|pink paint brush|crumpled paper|paper towel print|gameboy camera|riso print|tracing paper|bronze vessel|receipt|receipt scans|faded copy|bvel wave|scribble|scribble frames|grunge dither)$/i.test(r.ref.split(":").at(-1))),
  {ref:"teal:original",node:original.port["preset:teal and peach"]},
] : apply
  ? [
      ...prior.filter(
        (r) =>
          r.node.layers.some((l) => l.id === 2 || l.id === 30) ||
          [
            "preset:pink paint brush",
            "preset:crumpled paper",
            "preset:paper towel print",
          ].includes(r.ref),
      ),
      { ref: "teal:original", node: original.port["preset:teal and peach"] },
    ]
  : pairs
    ? prior.filter((r) => r.node.layers.some((l) => l.id === 75))
    : scans
      ? prior.filter(usesScanOperator)
      : bloomOnly
        ? prior.filter((r) => active(r, 24))
        : [
            ...prior.filter(
              (r) =>
                wave.some((s) => s.ref === r.ref) ||
                r.node.layers.some((l) => [44, 65, 75].includes(l.id)) ||
                /teal|echo|bridgland/.test(r.ref),
            ),
            {
              ref: "teal:original",
              node: original.port["preset:teal and peach"],
            },
          ];
if (faded) {
  assert.equal(rows.filter(r=>active(r,75)).length,39);
  assert.equal(rows.flatMap(r=>r.node.layers.filter(l=>l.id===75)).length,66);
  assert.equal(rows.flatMap(r=>r.node.layers.filter(l=>l.id===71 && l.enabled)).length,29);
  assert.ok(rows.some(r=>r.ref==="raster:bridglanddamnman"));
}
if (signed) {
  const slots = rows.flatMap(r=>r.node.layers.filter(l=>l.id===71 && l.enabled));
  assert.equal(slots.length, 29);
  const signatures = slots.map(l=>JSON.stringify(l.params));
  assert.equal(new Set(signatures).size, 20);
  assert.equal(new Set(signatures.filter((s,i)=>signatures.indexOf(s)!==i)).size, 5);
  assert.ok(rows.some(r=>r.ref==="raster:bridglanddamnman"));
}
if (grading) {
  assert.equal(rows.filter(r=>active(r,0)).length,25);
  assert.ok(rows.some(r=>r.ref==="raster:bridglanddamnman"));
}
if (fineScreen) {
  assert.equal(rows.length, 27);
  assert.equal(rows.filter(r=>r.node.layers.some(l=>l.id===60)).length, 9);
  assert.ok(rows.some(r=>r.ref==="raster:bridglanddamnman"));
}
if (pairs) {
  assert.equal(rows.length, 41);
  assert.equal(rows.filter((r) => active(r, 75)).length, 39);
}
if (bloomOnly) assert.equal(rows.length, 15);
if (scans) {
  assert.equal(rows.length, 44);
  assert.equal(rows.filter((r) => active(r, 44) || active(r, 75)).length, 42);
  assert.deepEqual(
    catalog.filter(usesScanOperator).map((r) => r.ref),
    rows.map((r) => r.ref),
  );
}
const nodes = rows.map((r) => r.node);
await (await from("mixStock")).prepareMix(decodeMix);
await (await from("risoStock")).prepareRiso(nodes, decodeStock);
await (await from("paperStock")).preparePaper(nodes, decodeStock);
let results = [];
const sources = [...inputs, fixture(96, 81, 2)];
for (const { ref, node } of rows) {
  const current = catalog.find((r) => r.ref === ref)?.node ?? node;
  const changed = current.layers
    .filter((l, i) => sha(l) !== sha(node.layers[i]))
    .map((l) => l.slot);
  if (adjust174) {
    const expected = structuredClone(node);
    for (const l of expected.layers)
      if (revised.includes(l.id) && !l.legacy9 && !l.legacy10 && !l.archived)
        l.operatorVersion = 2;
    assert.deepEqual(current,expected,ref);
  } else if (faded) {
    const expected = stock173 ? (ref === "preset:pastel" ? ["s108252eb76d4"] : []) : stock172 ? (ref === "preset:polaroid 600" ? ["seb5bbc590072"] : []) : stock169 ? (ref === "preset:type distress i" ? ["sa3ac21c67c9d"] : []) : stock168 ? ({
  "preset:riso print": [
    "s82b5b87dcae3"
  ],
  "preset:polaroid transfer": [
    "s8d25244b4bae"
  ],
  "preset:scribble": [
    "s433fcbadf01b"
  ],
  "preset:emulsion lift": [
    "sd27c55d9453c"
  ],
  "preset:washed green": [
    "s0c38aa6de9a1"
  ],
  "preset:kitsch": [
    "sfa8e12882c14"
  ],
  "preset:liquid lines": [
    "s0b5a56615c10"
  ],
  "preset:scribble frames": [
    "s0b520bc0c6e7"
  ],
  "preset:ghosts": [
    "s06d6717048f7",
    "sa419afba99a0",
    "s208db1fdd9e0"
  ],
  "preset:tracing paper": [
    "s4b448c1b1d06"
  ],
  "preset:marathon": [
    "s1b485d6522b3"
  ],
  "preset:high-tech low-life": [
    "s59344c9ee887"
  ],
  "preset:dry brush": [
    "s010527e83523"
  ]
}[ref] ?? []) : stock167 ? ({
  "preset:polaroid transfer": [
    "s2befc29a151f"
  ],
  "preset:riso print": [
    "sf390e396e38a",
    "s43243017c5b4",
    "sba209ad476d2",
    "sfe8edd610211"
  ],
  "preset:vintage poster": [
    "sc111ae7fb1cb"
  ],
  "preset:spray paint": [
    "s72d9574dd10e"
  ],
  "preset:old painting": [
    "s840c02ca8d26"
  ],
  "preset:emulsion lift": [
    "s859884de1cc6",
    "s00a15e5f7258"
  ],
  "preset:neon split": [
    "s810f8370a42d"
  ],
  "preset:acid dream": [
    "s2bdb2f89a278"
  ],
  "preset:bubble type": [
    "scfaf1030da55",
    "s1fbb66507630"
  ],
  "preset:damaged jpeg": [
    "sa8b6d05b4c48"
  ],
  "preset:scribble frames": [
    "s07e3622ec22b",
    "s7cabb76e4517"
  ],
  "preset:tranquil": [
    "sbf3979b914cb"
  ],
  "preset:wet paper": [
    "s03386dcde637"
  ],
  "preset:grunge dither": [
    "sece3e156b5af"
  ],
  "preset:broken glass": [
    "sa84ac446f2c7",
    "sd81f51acc627",
    "sc4e19cc39b5d"
  ],
  "preset:ghosts": [
    "sdf4d545b3e7f",
    "s765921fef228"
  ],
  "preset:kodak gold 200": [
    "sb8f87cffed7f"
  ],
  "preset:bronze vessel": [
    "s2a033a8a88a6"
  ],
  "preset:interlacing": [
    "s5b268bc4bc17"
  ],
  "preset:tv": [
    "s2c72d120eb22"
  ],
  "preset:type distreess ii": [
    "s660e20775ffe",
    "sc364eeba742e"
  ],
  "preset:type distress i": [
    "sed4a37ffd52e"
  ]
}[ref] ?? []) : stock166 ? ({
      "preset:thin paper print": ["s38304f0343e4", "se8a5d6a0c0b5", "sc12ed8dd4336"],
      "preset:riso print": ["sc69b80c4f877"],
      "preset:cyanotype": ["s3e3b3838ce54"],
      "preset:neon split": ["s1e4c90fa61a6"],
      "preset:folded paper": ["s295f26f0fde5", "sfe64fc39cff8"],
    }[ref] ?? []) : stock165 ? ({
      "preset:pencil drawing": ["s6850e65466bc"],
      "preset:pastel": ["s7f326426295c", "s03bc3ff741c0"],
    }[ref] ?? []) : stock164 ? ({
      "preset:pencil drawing": ["s8355f3b1b2fd"],
      "preset:scribble": ["s2dadd61d5e41", "sb044ed4a92ee", "sda3843f191c6"],
    }[ref] ?? []) : receipt ? (ref === "preset:receipt scans" ? ["s4f5c52f94d06"] : []) : ref === "preset:faded copy" ? ["s85490c7f2701", "sc9ddd3d989c0"] : [];
    assert.deepEqual(changed, expected, ref);
    const unchanged = structuredClone(current);
    unchanged.layers = unchanged.layers.map((l,i)=>expected.includes(l.slot) ? node.layers[i] : l);
    assert.deepEqual(unchanged,node,ref);
  } else if (signed) {
    const expected = structuredClone(node);
    for (const l of expected.layers)
      if (l.id === 71 && !l.archived && !l.legacy9 && !l.legacy10)
        l.operatorVersion = 2;
    assert.deepEqual(current, expected, ref);
  } else if (screen || grading) assert.deepEqual(current,node,ref);
  else if (apply) {
    const names = {
      se32d58c67d11: "Crystals",
      s24df4fb0804b: "Crystals",
      s00f5905b1b04: "Sunny",
      s55a670293884: "Primaries",
      s5ca5995b0b8c: "Ocean",
    };
    const expected = structuredClone(node);
    for (const n of expected.layers) {
      if (n.id === 2 && ref.startsWith("preset:") && !n.archived)
        n.operatorVersion = 2;
      if (names[n.slot]) n.params.Palette = names[n.slot];
    }
    assert.deepEqual(current, expected, ref);
  } else if (pairs) {
    const slots = {
      "preset:receipt": ["s3a9ff7c68b9e"],
      "preset:receipt scans": ["s189308326316"],
      "preset:bronze vessel": ["s2501b1f700aa", "s6d2b20465e78"],
      "preset:tracing paper": ["s7c7e6b51c85d", "s3bdfc5d0d269"],
    };
    assert.deepEqual(changed, slots[ref] ?? [], ref);
  } else if (scans) {
    if (ref === "preset:crumpled paper")
      assert.deepEqual(changed, ["sa7e8409e4a14", "sd21234c4be32"]);
    else assert.deepEqual(current, node, ref);
  } else if (!wave.some((r) => r.ref === ref))
    assert.deepEqual(current, node, ref);
  if (bloomOnly) {
    if (ref === "preset:msx ascii")
      assert.deepEqual(changed, ["s0624d9e0716d"]);
    else assert.deepEqual(current, node, ref);
  }
  const saved = graph([node]),
    fresh = graph([current]);
  const opened = reopen(saved),
    loaded = reopen(fresh);
  assert.deepEqual(opened, saved);
  assert.deepEqual(loaded, fresh);
  let cases = sources.map((img) => {
    const a = sha(old(img, saved).data);
    assert.equal(sha(render(img, opened).data), a, ref);
    const b = sha(render(img, fresh).data);
    assert.equal(sha(render(img, loaded).data), b, ref);
    if (
      !changed.length ||
      (adjust174 && !current.layers.some(l=>l.enabled && [8,10,15].includes(l.id))) ||
      (signed && !current.layers.some(l=>l.enabled && l.id===71 && operatorFlags(l)?.signedSoften)) ||
      (apply &&
        !current.layers.some(
          (l) => l.enabled && l.id === 2 && l.params.ApplyMode !== "Normal",
        )) ||
      (!apply &&
        ref === "preset:msx ascii" &&
        !current.layers.some((l) => l.params?.ToneIndex === 7))
    )
      assert.equal(a, b, ref);
    if (grading && active({node:current},0)) {
      const trial=structuredClone(fresh);
      for(const l of trial.layers[0].layers)
        if(l.id===0&&!l.archived) l.operatorVersion=2;
      const c=sha(render(img,trial).data);
      assert.equal(sha(render(img,reopen(trial)).data),c,ref);
      return {old:a,fresh:b,trial:c};
    }
    return { old: a, fresh: b };
  });
  results.push({
    ref,
    changed,
    cases,
    active: current.layers
      .filter(
        (l) =>
          l.enabled &&
          (adjust174 ? [...revised,44,49,65,75,71] : stock168 ? [44,49,65,75,71] : stock167 ? [44,65,75,71] : stock164 ? [44,75,71] : faded ? [75,71] : signed ? [71] : grading ? [0] : screen ? [60,2,30] : apply
            ? [2, 30]
            : pairs
              ? [75]
              : scans
                ? [44, 75]
                : [11, 24]
          ).includes(l.id),
      )
      .map((l) => ({
        id: l.id,
        slot: l.slot,
        revision: l.operatorVersion,
        flags: operatorFlags(l),
      })),
  });
}
fs.writeFileSync(
  dir + "regression.json",
  JSON.stringify(
    { head, sources: sources.map((s) => sha(s.data)), results },
    null,
    2,
  ),
);
console.log(
  rows.length,
  "graphs x",
  sources.length,
  "fixtures.",
  results.filter((r) => r.cases.some((c) => c.fresh !== c.old)).length,
  "changed fresh outputs",
);
