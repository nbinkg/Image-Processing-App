// Put the git archive of 2227ac2 app/src in .private/cap175 before running.
import fs from "node:fs";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { catalog } from "../../app/src/recipes.js";
import { render } from "../../app/src/render.js";
import { graph } from "../../app/src/graph.js";
import {
  inputs,
  fixture,
  reopen,
  sha,
} from "../../tests/operators/contract.js";
import { decodeStock } from "../../scripts/capture/stock121.js";
import { decodeMix } from "../../scripts/capture/mixStock.js";
import "../../scripts/capture/preload.js";
const group183 = process.argv.includes("--group183");
const group182 = group183 || process.argv.includes("--group182");
const group181 = process.argv.includes("--group181");
const spatial180 = process.argv.includes("--spatial180");
const tone179 = process.argv.includes("--tone179");
const tone178 = tone179 || process.argv.includes("--tone178");
const tone177 = process.argv.includes("--tone177");
const tone176 = process.argv.includes("--tone176");
const t = performance.now(),
  dir = group183 ? ".private/cap183/" : group182 ? ".private/cap182/" : group181 ? ".private/cap181/" : spatial180 ? ".private/cap180/" : tone179 ? ".private/cap179/" : tone178 ? ".private/cap178/" : tone177 ? ".private/cap177/" : tone176 ? ".private/cap176/" : ".private/cap175/";
const baseline = group183 ? "9c5d6f11712ef8bff43a312cf32d149ac8e9bbe8" : group182 ? "c5a0265c2e30795aee7b703550f24cdfd2c21e8e" : group181 ? "5e32b880b00f2a264280c934b999fd84c9357d59" : spatial180 ? "654bcac930f192467c84ec1593f04b3a5871c659" : tone179 ? "4c1071b791af611965c426dab32e28779348312c" : tone178 ? "860c0f2e890f6fe5cfe2e26cb409198fd917177f" : tone177 ? "2849fb3dd641373761bdf73298d4ec1900890c2c" : tone176 ? "48cd76d1f7b354870cbbd2a7ee0341afb706a2f6" : "2227ac264d969123a3c80b0bdab9506a8f04a097";
for (const f of [
  "graph.js",
  "render.js",
  ...(group183 ? ["dither.js"] : []),
  "spec.js",
  "tone.js",
  ...(group182 || group181 ? ["draw.js","blur.js","core.js","spatial.js"] : []),
  ...(spatial180 ? ["spatial.js"] : []),
  "recipes.js",
  "recipe-settings.json",
  "originals.json",
  "mixStock.js",
]) {
  const path = "app/src/" + f;
  assert.equal(
    sha(fs.readFileSync(dir + path)),
    sha(
      execFileSync("git", ["show", baseline + ":" + path], {
        maxBuffer: 4 * 1024 * 1024,
      }),
    ),
    path,
  );
}
const prior = (mod) => import("../../" + dir + "app/src/" + mod + ".js");
const { catalog: old } = await prior("recipes"),
  { render: before } = await prior("render");
const texture = (cat) =>
  cat.flatMap((r) =>
    r.node.layers.filter((l) => l.enabled && [44, 65, 75].includes(l.id)),
  );
assert.deepEqual(texture(catalog), texture(old));
const stocks = texture(old);
assert.equal(stocks.length, 89);
const approved = fs
  .readFileSync("qa/v101/assets173.csv", "utf8")
  .trim()
  .split("\n")
  .slice(1);
assert.equal(approved.length, 89);
for (const row of approved) {
  const [id, slot, , , , rev, , , , stock] = row.split(","),
    l = stocks.find((x) => x.slot === slot);
  assert.deepEqual(
    [l.id, l.operatorVersion, l.params.Scan],
    [+id, +rev, "stock:sha256:" + stock],
    slot,
  );
}
const affected = (l) => (group182 ? [30,35,58,60] : group181 ? [30,35,58,60,66] : spatial180 ? [40,49,52] : tone178 ? [0,1] : tone177 ? [0,4,5,13,14] : tone176 ? [9, 12] : [10, 12]).includes(l.id);
const rows = old.filter(
  (r) =>
    r.node.layers.some(affected) ||
    [
      "teal and peach",
      "echo",
      "bridglanddamnman",
      "pink paint brush",
      "crumpled paper",
      "paper towel print",
      "faded copy",
      "gameboy camera",
      "pastel",
      "polaroid 600",
    ].includes(r.ref.split(":").at(-1)),
);
rows.push({
  ref: "teal:original",
  node: JSON.parse(fs.readFileSync(dir + "app/src/originals.json")).port[
    "preset:teal and peach"
  ],
});
const nodes = rows.map((r) => r.node);
await (await prior("mixStock")).prepareMix(decodeMix);
await (await prior("paperStock")).preparePaper(nodes, decodeStock);
await (await prior("risoStock")).prepareRiso(nodes, decodeStock);
const mapping = tone179 && JSON.parse(fs.readFileSync("qa/v101/mapping.json"));
const inks182=group182 && await import("../../app/src/spec.js");
const output = [];
for (const { ref, node } of rows) {
  const current = catalog.find((x) => x.ref === ref)?.node ?? node;
  const v = structuredClone(current);
  const slots = [];
  v.layers.forEach((l, i) => {
    if (!affected(l)) return;
    assert.equal(l.slot, node.layers[i].slot);
    if (group183) {
      const expected = structuredClone(node.layers[i]);
      if (!l.archived && l.id === 30) expected.operatorVersion = 8;
      if (!l.archived && l.id === 60) expected.operatorVersion = 5;
      assert.deepEqual(l, expected, ref);
    } else if (group182) {
      const oldLayer = node.layers[i];
      const expected = structuredClone(oldLayer);
      if (!l.archived) {
        if (l.id===30) expected.operatorVersion=7;
        if (l.id===60) {
          expected.operatorVersion=4;
          if (["preset:line halftone", "preset:cotton halftone"].includes(ref)) {
            Object.assign(expected.params, {
              Ragged: ref === "preset:line halftone" ? .43 : .60,
              InkLimit:3,Seed:0,CInk:"#0078bf",MInk:"#ff48b0",YInk:"#ffe800",KInk:"#000000",
            });
          }
        }
        if (l.id===35) {
          expected.operatorVersion=3;
          Object.assign(expected.params,{TileNoise:1,TileNoiseSize:.25});
        }
        if (l.id===58) {
          const panel=JSON.parse(fs.readFileSync("qa/v101/panels124.json"))[l.slot];
          const {spotInks,spotNames}=inks182;
          for(let k=0;k<4;k++){
            const index=panel.values[6+9*k];
            assert.equal(spotNames[index],panel.inkNames[k]);
            expected.params["Ink"+"ABCD"[k]]=spotInks[index];
          }
        }
      }
      assert.deepEqual(l,expected,ref);
    } else if (group181) {
      const oldLayer=node.layers[i];
      assert.deepEqual({...l,params:oldLayer.params,operatorVersion:oldLayer.operatorVersion},
        {...oldLayer,operatorVersion:oldLayer.operatorVersion});
      if(l.id===30)assert.equal(l.operatorVersion,l.archived ? 5 : 6);
      if(l.id===66)assert.equal(l.operatorVersion,2);
      if(l.id===35){
        assert.equal(l.operatorVersion,2);
        assert.deepEqual(l.params,{...oldLayer.params,MarkerStroke:1.5});
      }
      if(l.id===58)assert.deepEqual({...l.params,InkD:oldLayer.params.InkD},oldLayer.params);
      if(l.id===30||l.id===60)assert.deepEqual(l.params,oldLayer.params);
    } else if (spatial180) {
      const expected = structuredClone(node.layers[i]);
      if (l.id === 40 && !l.archived) expected.operatorVersion = 2;
      if (l.id === 52) {
        assert.equal(l.slot,"s2c429270549a");
        expected.operatorVersion = 2;
        Object.assign(expected.params,{DepthValue:-.79,DepthRange:1.53,DepthInvert:true,DepthKey:false});
      }
      if (l.slot === "s82b5b87dcae3") {
        assert.equal(expected.operatorVersion,2);
        expected.operatorVersion = 3;
      }
      assert.deepEqual(l,expected,ref);
    } else if (tone179) {
      const expected = structuredClone(node.layers[i].params);
      const row = mapping.find(m => m.slot === l.slot);
      if (l.enabled && l.id === 1)
        expected.Model = row.fields.find(f => f.type === "radio").value ? "OKLab" : "HSV";
      if (l.id === 0 && l.params.Wheels) {
        const values = row.fields.map(f => f.value);
        for (const [k,v] of Object.entries(l.params.Wheels)) {
          const j = ["Tint","Blacks","Shadows","Mids","Highlights","Specular"].indexOf(k)*4+1;
          assert.deepEqual(v, [values[j+1],values[j]]);
        }
        expected.Wheels = l.params.Wheels;
      }
      assert.deepEqual(l.params,expected);
      assert.equal(l.operatorVersion, l.id === 0 ? 5 : 3);
    } else if (tone178) {
      assert.deepEqual(l.params, node.layers[i].params);
      assert.equal(l.operatorVersion, l.id === 0 ? 4 : 2);
    }
    slots.push(l.slot);
    v.layers[i] = node.layers[i];
  });
  assert.deepEqual(v, node, ref);
  const saved = graph([node]),
    fresh = graph([current]),
    opened = reopen(saved),
    loaded = reopen(fresh);
  assert.deepEqual(opened, saved);
  assert.deepEqual(loaded, fresh);
  const cases = [...inputs, fixture(96, 81, 2)].map((src) => {
    const a = sha(before(src, saved).data),
      b = sha(render(src, fresh).data);
    assert.equal(sha(render(src, opened).data), a, ref);
    assert.equal(sha(render(src, loaded).data), b, ref);
    if (group183 && !current.layers.some(l=>l.enabled && !l.archived && (
      (l.id===30 && l.params.Palette==="Adaptive") ||
      (l.id===60 && l.params.K && !l.params.C && !l.params.M && !l.params.Y &&
        ["Round","Line"].includes(l.params.Shape) && l.params.Frequency>Math.round(.15*src.height))
    ))) assert.equal(a,b,ref);
    if (!slots.length || (group182 && !group183 && !current.layers.some(l=>l.enabled && !l.archived && (l.id===58 ||
      (l.id===60 && l.params.K && !l.params.C && !l.params.M && !l.params.Y)))) || (group181 && !current.layers.some(l=>l.enabled && (l.id===66 || (l.id===30 && !l.archived && l.params.Pattern==="Clustered print" && l.params.Distance==="Perceptual")))) || (spatial180 && !current.layers.some(l=> (l.id===40&&!l.archived)||l.id===52||l.slot==="s82b5b87dcae3")) || (tone179 && !current.layers.some(l=>affected(l)&&l.enabled)) || (tone178 && !tone179 && !current.layers.some(l=>l.enabled && l.id===0 && l.params.ShadowLight<=l.params.LightHighlight)) || (tone177 && !current.layers.some(l=>l.id===0&&l.enabled&&l.params.Strength>0&&l.params.Strength<1)) || (tone176 && !current.layers.some(l=>l.id===9))) assert.equal(a, b, ref);
    return { old: a, fresh: b };
  });
  console.log(ref, slots.length, cases.filter((x) => x.old !== x.fresh).length);
  output.push({ ref, slots, cases });
}
assert.equal(output.flatMap((x) => x.slots).length, group182 ? 44 : group181 ? 50 : spatial180 ? 26 : tone178 ? 35 : tone177 ? 70 : tone176 ? 7 : 8);
fs.writeFileSync(
  dir + "consumers.json",
  JSON.stringify(
    { baseline, stocks: stocks.length, output, ms: performance.now() - t },
    null,
    2,
  ),
);
