import { recordPaint, previewProof } from "./preview172.js";
import fs from "node:fs";
import { chromium } from "playwright";
import { preview } from "vite";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import assert from "node:assert/strict";
import { sha, png, digest } from "../scripts/capture/paper.js";
import { catalog } from "../app/src/recipes.js";
import { pack, graph, unpack, layer, resetOperator } from "../app/src/graph.js";
import { file, read } from "./echo/fixtures.js";
import { chains, transfers } from "./tone157.js";
const finish186 = process.argv.includes("--finish186");
const finish185 = finish186 || process.argv.includes("--finish185");
const finish184 = finish185 || process.argv.includes("--finish184");
const migration184 = finish184 || process.argv.includes("--migration184");
const group183 = migration184 || process.argv.includes("--group183");
const group182 = group183 || process.argv.includes("--group182");
const group181 = group182 || process.argv.includes("--group181");
const spatial180 = process.argv.includes("--spatial180");
const frozen180 = spatial180 && JSON.parse(fs.readFileSync(".private/cap180/frozen.json")).rows;
const tone179 = process.argv.includes("--tone179");
const tone178 = tone179 || process.argv.includes("--tone178");
const tone177 = process.argv.includes("--tone177");
const tone176 = process.argv.includes("--tone176");
const tone175 = process.argv.includes("--tone175");
const adjust174 = group181 || spatial180 || tone178 || tone177 || tone176 || tone175 || process.argv.includes("--adjust174");
const frozen179 = tone179 && JSON.parse(fs.readFileSync(".private/cap179/frozen.json")).rows;
const tones = migration184 ? [layer(30,{Palette:"Adaptive",Colors:8,Gamma:1.6,Scale:2})] : group182 ? [
  layer(30,{Palette:"Adaptive",Colors:8,Gamma:1.6,Scale:2}),
  layer(35,{TileNoise:0,TransformSource:group183 ? "Edges" : "Saturation"}),
  layer(58,{Grain:0,EnableD:true}),
  layer(60,{C:false,M:false,Y:false,K:true,KAngle:0,Shape:"Line",Frequency:117,InkLimit:3}),
  layer(66,{Samples:110})
] : group181 ? [layer(30,{Gamma:1.3}),layer(35,{Variation:0}),layer(58,{Grain:0}),layer(60,{InkLimit:3}),layer(66,{Samples:110})] : spatial180 ? frozen180.map(r=>layer(r.id,r.params,r.id===49?{archived:true}:{})) : tone179 ? frozen179.map(r => layer(r.operator, r.params)) : tone178 ? [
  layer(0,{Tint:"#cc8034", HighlightsEV:-1}),
  layer(1,{Model:"OKLab",HueSoftness:0,LumaSoftness:0,HueVsSaturation:[[0,65],[100,65]]}),
] : tone177 ? [
  layer(0,{Exposure:1,Strength:.5}),
  layer(4,{Hue:27,Saturation:1.09,PreserveLightness:false,InvertColors:true}),
  layer(5,{KeepLuma:true}),
  layer(13,{InkBlend:"4 · Soft light",Ink:"#b73484",BlendStrength:.72}),
] : tone176 ? [
  layer(9,{DarkKelvin:9270,HighlightKelvin:4210,Gamma:1}),
  layer(12,{Gradient:"6",Reverse:false,ShadowOffset:.17,MidtoneOffset:-.08,HighlightOffset:.1,Phase:.11,Repeat:1.6,EdgeRange:.38}),
  layer(12,{Gradient:"0"}),
] : tone175 ? [
  layer(10, { Contrast: 2, Pivot: .22, OutputMapping: .48, Gamma: 2.24 }),
  layer(12),
  layer(12, {Gradient:"8", Reverse:false, Repeat:.9, EdgeRange:.15}),
] : [
  layer(3, { Exposure: -1, Gamma: 1 }),
  layer(8, {RedMidpoint:.07,GreenMidpoint:1,BlueMidpoint:.76,Red:.52,Green:1.18,Blue:1.24,RedGamma:1.61,GreenGamma:1.1,BlueGamma:1.6}),
  layer(10, {Contrast:.7, Pivot:.22, OutputMapping:.48, Gamma:2.24}),
  layer(15, {RedGamma:1.64,GreenGamma:2.19,BlueGamma:3}),
];
const stock173 = process.argv.includes("--stock173");
const stock172 = process.argv.includes("--stock172");
const stock169 = adjust174 || stock173 || stock172 || process.argv.includes("--stock169");
const stock168 = stock169 || process.argv.includes("--stock168");
const stock167 = stock168 || process.argv.includes("--stock167");
const stock166 = stock167 || process.argv.includes("--stock166");
const stock165 = process.argv.includes("--stock165");
const stock = stock166 || stock165 || process.argv.includes("--stock164");
const solo = adjust174 ? tones : (stock173 ? ["s108252eb76d4"] : stock172 ? ["seb5bbc590072"] : stock169 ? ["sa3ac21c67c9d", "sd27c55d9453c", "s010527e83523"] : stock168 ? [
  "s8d25244b4bae",
  "s433fcbadf01b",
  "sd27c55d9453c",
  "s0c38aa6de9a1",
  "sfa8e12882c14",
  "s0b5a56615c10",
  "s0b520bc0c6e7",
  "s06d6717048f7",
  "sa419afba99a0",
  "s208db1fdd9e0",
  "s4b448c1b1d06",
  "s1b485d6522b3",
  "s59344c9ee887",
  "s010527e83523",
  "s82b5b87dcae3"
] :stock167 ? [
  "s2befc29a151f",
  "sf390e396e38a",
  "s43243017c5b4",
  "sba209ad476d2",
  "sfe8edd610211",
  "sc111ae7fb1cb",
  "s72d9574dd10e",
  "s840c02ca8d26",
  "s859884de1cc6",
  "s00a15e5f7258",
  "s810f8370a42d",
  "s2bdb2f89a278",
  "scfaf1030da55",
  "s1fbb66507630",
  "sa8b6d05b4c48",
  "s07e3622ec22b",
  "s7cabb76e4517",
  "sbf3979b914cb",
  "s03386dcde637",
  "sece3e156b5af",
  "sa84ac446f2c7",
  "sd81f51acc627",
  "sc4e19cc39b5d",
  "sdf4d545b3e7f",
  "s765921fef228",
  "sb8f87cffed7f",
  "s2a033a8a88a6",
  "s5b268bc4bc17",
  "s2c72d120eb22",
  "s660e20775ffe",
  "sc364eeba742e",
  "sed4a37ffd52e"
] :
  stock166
    ? [
        "s3e3b3838ce54",
        "s38304f0343e4",
        "se8a5d6a0c0b5",
        "sc12ed8dd4336",
        "s295f26f0fde5",
        "sfe64fc39cff8",
        "sc69b80c4f877",
        "s1e4c90fa61a6",
      ]
    : stock165
      ? ["s8355f3b1b2fd", "s6850e65466bc", "s7f326426295c", "s03bc3ff741c0"]
      : ["s8355f3b1b2fd", "sda3843f191c6", "s2dadd61d5e41", "sb044ed4a92ee"]
).map((slot) =>
  catalog.flatMap((p) => p.node.layers).find((l) => l.slot === slot),
);
const consumers = finish185 ? ["fight club","torn photo","chromatic light streaks","y2k flash","polaroid 600","echo","bridglanddamnman","screen dof","riso print","shift","grunge","thermal scan"] : finish184 ? ["fight club","torn photo","chromatic light streaks","y2k flash","polaroid 600","echo"] : migration184 ? ["faded copy","pastel","polaroid 600","teal and peach","gameboy camera","echo"] : group181 ? ["faded copy","gameboy camera","riso print","line halftone","tile shift","screen dof"] : spatial180 ? ["chromatic light streaks","cyberpunk","y2k ghost glow","screen dof","riso print","torn photo"] : tone178 ? ["fight club","torn photo","heatwave"] : tone177 ? ["twilight","a kind of blue","washed green"] : tone176 ? ["y2k street","kitsch","thermal camera"] : tone175 ? ["thermal camera","cyberpunk","emboss dirt"] : adjust174 ? ["y2k summer","kill bill","emboss dirt"] : stock173 ? ["pastel"] : stock172 ? ["polaroid 600"] : stock169 ? ["type distress i", "scribble"] : stock168 ? [
  "riso print",
  "polaroid transfer",
  "scribble",
  "emulsion lift",
  "washed green",
  "kitsch",
  "liquid lines",
  "scribble frames",
  "ghosts",
  "tracing paper",
  "marathon",
  "high-tech low-life",
  "dry brush"
] : stock167 ? [
  "polaroid transfer",
  "riso print",
  "vintage poster",
  "spray paint",
  "old painting",
  "emulsion lift",
  "neon split",
  "acid dream",
  "bubble type",
  "damaged jpeg",
  "scribble frames",
  "tranquil",
  "wet paper",
  "grunge dither",
  "broken glass",
  "ghosts",
  "kodak gold 200",
  "bronze vessel",
  "interlacing",
  "tv",
  "type distreess ii",
  "type distress i"
] : stock166
  ? [
      "cyanotype",
      "thin paper print",
      "folded paper",
      "riso print",
      "neon split",
    ]
  : ["pencil drawing", stock165 ? "pastel" : "scribble"];
const firstMixed = solo.length + consumers.length;
const mixed = finish184 ? [layer(8),layer(0,{Exposure:0.5,Strength:0.5}),layer(1,{Shift:15}),layer(23),layer(25),layer(68),layer(15)] : migration184 ? [layer(8),layer(33),layer(47),layer(40),layer(13),layer(30,{Palette:"Crystals",Colors:18}),layer(15)] : group181 ? [solo[1],solo[4]] : spatial180 ? [solo[0],solo[1],solo[3]] : stock169 ? solo : stock168 ? ["s433fcbadf01b","sd27c55d9453c","s010527e83523"].map(id=>solo.find(l=>l.slot===id)) : stock167 ? ["sba209ad476d2","sfe8edd610211","s43243017c5b4"].map(id=>solo.find(l=>l.slot===id)) : stock166 ? solo.slice(1, 4) : solo.slice(1).reverse();
const extended = process.argv.includes("--cap163");
const t = performance.now(),
  count = stock ? firstMixed + 3 : extended ? 6 : 4,
  dir = finish186 && process.argv.includes("--engine188") ? ".private/engine188/final/" : finish186 && process.argv.includes("--engine187") ? ".private/engine187/final/" : finish186 && process.argv.includes("--hardening") ? ".private/harden/final/" : finish186 ? ".private/cap186/final/" : finish185 ? ".private/cap185/final/" : finish184 ? ".private/cap184/final/" : migration184 ? ".private/cap184/" : group183 ? ".private/cap183/" : group182 ? ".private/cap182/" : group181 ? ".private/cap181/" : spatial180 ? ".private/cap180/" : tone179 ? ".private/cap179/" : tone178 ? ".private/cap178/" : tone177 ? ".private/cap177/" : tone176 ? ".private/cap176/" : tone175 ? ".private/cap175/" : adjust174 ? ".private/cap174/" : stock173 ? ".private/cap173/" : stock172 ? ".private/cap172/" : stock169 ? ".private/cap169/" : stock168 ? ".private/cap168/" : stock167 ? ".private/cap167/" : stock166
    ? ".private/cap166/"
    : stock165
      ? ".private/cap165/"
      : stock
        ? ".private/cap164/"
        : extended
          ? ".private/cap163/"
          : ".private/cap162/",
  rows = [];
if (migration184) fs.mkdirSync(dir,{recursive:true});
const b = await chromium.launch({ channel: "chrome" }),
  s = await preview({
    root: "app",
    build: { outDir: "../dist" },
    preview: { host: "127.0.0.1" },
  });
try {
  for (const web of [true, false]) {
    const page = await b.newPage({ viewport: { width: 1440, height: 920 } });
    await recordPaint(page);
    page.on("dialog", (d) => d.accept());
    await page.context().setOffline(!web);
    const url = web
      ? s.resolvedUrls.local[0]
      : pathToFileURL(resolve("Raster.html")).href;
    await page.goto(url);
    const ready = (name) =>
      page.waitForFunction(
        (n) =>
          (!n || document.querySelector("#filename").textContent === n) &&
          document.querySelector("#activity")?.hidden &&
          document.querySelector("#frame")?.dataset.resolution === "full",
        name,
      );
    await ready();
    const open = async (buf) => {
      const [f] = await Promise.all([
        page.waitForEvent("filechooser"),
        page.click("#open"),
      ]);
      await f.setFiles({
        name: "162.project.json",
        mimeType: "application/json",
        buffer: buf,
      });
      await ready(JSON.parse(buf).source.name);
    };
    const dl = async (sel) => {
      const [f] = await Promise.all([
        page.waitForEvent("download"),
        page.click(sel),
      ]);
      if (sel === "#go") {
        assert.match(f.suggestedFilename(), /\.png$/i);
        assert.equal(
          await page.evaluate(
            async (u) => (await fetch(u)).headers.get("content-type"),
            f.url(),
          ),
          "image/png",
        );
      }
      return fs.readFileSync(await f.path());
    };
    for (let i = 0; i < count; i++) {
      const backend = migration184
        ? (i < firstMixed ? "auto" : ["js","cpu184","auto"][i-firstMixed])
        : stock
        ? ["js", "wasm", "webgl2"][Math.max(i - firstMixed, 0)]
        : "js";
      if (migration184 || backend !== "js") {
        await page.goto(finish185 && backend === "auto" ? url : url + "?rasterBackend=" + backend);
        await ready();
      }
      const f = !migration184 && group181 && i === 4 ? ".private/capture/group181-lockPhoto/raster-holdout.png" : spatial180 && i < solo.length
        ? ".private/capture/" + frozen180[i].batch + "/raster-holdout.png"
        : tone179 && i < solo.length
        ? ".private/capture/" + frozen179[i].batch + "/raster-holdout.png"
        : tone178 && i < 2
        ? ".private/capture/" + (i === 0 ? "grade" : "hue") + "178-photo/raster-holdout.png"
        : adjust174 ? ".private/capture/disp130-photo/raster-holdout.png" : stock173 ? ".private/capture/blind173-30/raster-holdout.png" : stock172 ? ".private/capture/key172-photo/raster-earth172.png" : stock169 ? ".private/capture/blind169-133/raster-holdout.png" : stock168 ? ".private/capture/stock168-29/raster-photo118.png" : stock167 ? ".private/capture/stock167-15/raster-photo118.png" : stock166
        ? ".private/capture/stock166-17/raster-photo118.png"
        : stock165
          ? ".private/capture/stock165-25/raster-photo118.png"
          : stock
            ? ".private/capture/stock164-25/raster-photo118.png"
            : i === 0
              ? file(0)
              : i === 3
                ? ".private/capture/dither117-blind/raster-blind117.png"
                : ".private/capture/game162/raster-photo118.png";
      const { width, height } = read(f),
        bytes = fs.readFileSync(f),
        name = "src" + i + ".png",
        n = structuredClone(
          stock
            ? i < solo.length
              ? solo[i]
              : i < firstMixed
                ? catalog.find(
                    (r) => r.ref === (consumers[i-solo.length]==="bridglanddamnman"?"raster:":"preset:") + consumers[i - solo.length],
                  ).node
                : null
            : catalog.find(
                (x) =>
                  x.ref ===
                  "preset:" +
                    (i === 0
                      ? "echo"
                      : i >= 4
                        ? "receipt scans"
                        : "gameboy camera"),
              ).node,
        );
      let uid = 0;
      const ids = (l) => {
        l.uid = "qa-162-" + ++uid;
        l.layers?.forEach(ids);
        l.masks?.forEach(ids);
      };
      if (!stock && i === 4) {
        n.layers = n.layers.filter((l) => l.slot === "s4f5c52f94d06");
        assert.equal(n.layers.length, 1);
      }
      const nodes = n ? [n] : [layer(5), ...structuredClone(mixed), layer(6)];
      nodes.forEach(ids);
      if (!stock && i === 2) n.layers[0].enabled = false;
      const g = graph(nodes),
        doc = pack(g, {
          name,
          data: "data:image/png;base64," + bytes.toString("base64"),
        });
      await open(Buffer.from(JSON.stringify(doc)));
      const saved = JSON.parse(await dl("#save"));
      assert.deepEqual(unpack(saved).g, g);
      if (stock) {
        assert.ok(!JSON.stringify(saved).includes("data:image/jpeg;base64,"));
        if (i < solo.length) {
          if (group181 && !i) {
            const step=page.locator('[data-op="ditherStep:3"]');
            if(!await step.isVisible())await step.locator("xpath=ancestor::details[not(@open)]").first().locator(":scope > summary").click();
            await step.click();
            await ready();
            assert.equal(unpack(JSON.parse(await dl("#save"))).g.layers[0].params.Scale,4);
            await page.click("#undo");
            await ready();
            assert.deepEqual(unpack(JSON.parse(await dl("#save"))).g,g);
          }else if (group181 || spatial180) {
            if(group181 && i===2)await page.locator('[data-tab="D"]').click();
            if (group182 && (i===2 || i===3)) {
              if(i===3)await page.locator('[data-tab="K"]').click();
              const field=i===2?"InkD":"KInk";
              const btn=page.locator('[data-target="'+field+'"][data-ink="#e3ed55"]');
              for(let j=0;j<4 && !(await btn.isVisible());j++)
                await btn.locator("xpath=ancestor::details[not(@open)]").first().locator(":scope > summary").click();
              await btn.click();await ready();
              assert.equal(unpack(JSON.parse(await dl("#save"))).g.layers[0].params[field],"#e3ed55");
              await page.click("#undo");await ready();
              assert.deepEqual(unpack(JSON.parse(await dl("#save"))).g,g);
              if(i===2)await page.locator('[data-tab="D"]').click();
            }
            // Check displayed units, stored values and history, including signed log scale.
            const [key,initial,min,max,value,stored] = group181 ? [
              null, ["StretchY",-.76,-3,3,-1,2],
              ["ShiftDX",0,-.01,.01,.007,.007],["InkLimit",300,10,400,275,2.75],
              ["Samples",110,10,1000,210,210]
            ][i] : [
              ["CenterY",-.38,-1,1,.4,.3],
              ["RotateZ",13,-90,90,-11.25,-11.25],
              ["DepthRange",1.89,0,3,2.47,2.47],
              ["Scale",-.27,-3,3,2.9,2**2.9],
              ["AxisAngle",12,0,360,279,-81],
            ][i];
            const sel = '[data-field="params.'+key+'"]';
            const number = page.locator("input[type=number]"+sel);
            for (let j=0;j<4 && !(await number.isVisible());j++) {
              const details = number.locator("xpath=ancestor::details[not(@open)]").first();
              await details.locator(":scope > summary").click();
            }
            assert.equal(+await number.inputValue(),initial,key);
            for (const type of ["range","number"]) {
              const control = page.locator("input[type="+type+"]"+sel);
              assert.equal(+await control.getAttribute("min"),min,key);
              assert.equal(+await control.getAttribute("max"),max,key);
            }
            await number.fill(String(value));
            await number.press("Tab");
            await ready();
            assert.deepEqual(unpack(JSON.parse(await dl("#save"))).g.layers[0].params,
              {...n.params,[key]:stored});
            await page.click("#undo");
            await ready();
            assert.deepEqual(unpack(JSON.parse(await dl("#save"))).g,g);
          }
          await page.click("[data-op=reset]");
          await ready();
          const changed = unpack(JSON.parse(await dl("#save"))).g.layers[0];
          assert.deepEqual(
            changed.params,
            resetOperator(structuredClone(n)).params,
          );
          assert.equal(changed.operatorVersion, n.operatorVersion);
          if (spatial180) {
            if (i === 1) {
              const control = page.locator('input[type=number][data-field="params.DepthValue"]');
              const before = await previewProof(page);
              if (!(await control.isVisible()))
                await control.locator("xpath=ancestor::details[not(@open)]").first().locator(":scope > summary").click();
              await control.fill("-1.1");
              await control.press("Tab");
              await ready();
              assert.equal((await previewProof(page)).raw,before.raw);
              const staged = unpack(JSON.parse(await dl("#save"))).g.layers[0].params;
              assert.equal(staged.DepthValue,-1.1);
              assert.equal(staged.DepthKey,false);
              const toggle = page.locator('label:has(input[data-field="params.DepthKey"])');
              if (!(await toggle.isVisible()))
                await toggle.locator("xpath=ancestor::details[not(@open)]").first().locator(":scope > summary").click();
              await toggle.click();
              await ready();
              assert.notEqual((await previewProof(page)).raw,before.raw);
              for (let k=0;k<2;k++) {
                await page.click("#undo");
                await ready();
              }
            }
            const keys = {
              40:["RedX","BlueX","Stretch","CenterX","CenterY"],
              49:["InputX","InputY","CenterX","CenterY","Scale","Rotation","Axes","AxisAngle","BackgroundAlpha"],
              52:["CameraZoom","FOV","CameraX","CameraY","RotateX","RotateY","RotateZ","BackgroundAlpha","DepthValue","DepthRange"],
            }[n.id];
            const reset = JSON.parse(fs.readFileSync(dir+"reset"+n.id+".json"));
            const numbers = (reset.s ?? reset).controls.slice(2).flatMap(c=>c.inputs.filter(v=>v.type==="number"));
            assert.equal(keys.length,numbers.length);
            const fields = await page.locator('#inspector input[data-field^="params."]').evaluateAll(els =>
              Object.fromEntries(els.map(el=>[el.dataset.field+"."+el.type,[el.min,el.max,el.step,el.value].map(Number)])));
            for(const [j,k] of keys.entries()) {
              const expected = ["min","max","step","value"].map(field=>Number(numbers[j][field]));
              for(const type of ["range","number"])
                assert.deepEqual(fields["params."+k+"."+type], expected, k+" "+type);
            }
          }
          await page.click("#undo");
          await ready();
          assert.deepEqual(unpack(JSON.parse(await dl("#save"))).g, g);
        }
      }
      saved.source.name = "reopened" + name;
      await open(Buffer.from(JSON.stringify(saved)));
      const proof = await previewProof(page);
      const paths = await page
        .locator("#frame")
        .evaluate((c) => c.dataset.passes);
      await page.selectOption("#quickFormat", "png");
      await page.click("#export");
      const buf = await dl("#go"),
        decoded = png(buf, width, height, stock172 || spatial180 || (migration184&&n?.name.toLowerCase()==="polaroid 600") || (group181 && n?.name.toLowerCase()==="screen dof")).data,
        rgba = sha(decoded);
      if(group181 && n?.name.toLowerCase()==="screen dof")assert.ok(decoded.some((v,j)=>j%4===3&&v<255));
      if (stock172) {
        assert.ok(decoded.some((v, j) => j % 4 === 3 && v > 0 && v < 255));
        assert.ok(decoded.some((v, j) => j % 4 === 3 && v === 0));
      }
      assert.equal(proof.raw, rgba);
      if (spatial180 && i < solo.length) {
        assert.equal(sha(bytes), frozen180[i].input);
        assert.equal(rgba, frozen180[i].rgba);
      } else if (tone179 && i < solo.length) {
        assert.equal(sha(bytes), frozen179[i].input);
        assert.equal(rgba, frozen179[i].rgba);
      } else if (tone178 && i < 2) {
        const frozen = JSON.parse(fs.readFileSync(dir+"frozen.json")).rows.find(r=>r.operator===i);
        assert.equal(sha(bytes), frozen.input);
        assert.equal(rgba, frozen.rgba);
      }
      if (stock && i >= firstMixed) {
        const trace = JSON.parse(paths),
          name = { webgl2: "WebGL2", wasm: "WASM", js: "CPU" }[backend];
        transfers(trace);
        if(migration184) {
          // The selected last layer owns a retained WASM prefix. GPU runs stay contiguous.
          const expected=finish184 ? backend==="js"?["5","8","0","1","23","25","68","15","6"].map(id=>"CPU:"+id):
            backend==="cpu184"?["WASM:5/8/0/1/23/25/68/15","WASM:6"]:
              ["WebGL2:5/8","WASM:0/1/23/25/68","WebGL2:15/6"] : backend==="js"?["5","8","33","47","40","13","30","15","6"].map(id=>"CPU:"+id):
            backend==="cpu184"?["WASM:5/8/33/47/40/13/30/15","WASM:6"]:
              ["WebGL2:5/8/33/47","WASM:40/13/30","WebGL2:15/6"];
          assert.deepEqual(chains(trace),expected);
        }else assert.deepEqual(chains(trace), [
          name + ":5",
          ...(group181 ? ["CPU:35","CPU:66"] : spatial180 ? ["CPU:40","CPU:52","CPU:49"] : tone179 ? ["CPU:0","CPU:1","CPU:1"] : tone178 ? ["CPU:0","CPU:1"] : tone177 ? ["CPU:0","CPU:4","CPU:5","CPU:13"] : tone176 ? ["CPU:9","CPU:12","CPU:12"] : tone175 ? ["CPU:10","CPU:12","CPU:12"] : adjust174 ? ["CPU:3","CPU:8","CPU:10","CPU:15"] : stock173 ? ["CPU:65"] : stock172 ? ["CPU:75"] : stock168 ? ["CPU:65", "CPU:75", "CPU:75"] : stock166
            ? ["CPU:44", "CPU:75", "CPU:75"]
            : stock165
              ? ["CPU:75", "CPU:75", "CPU:75"]
              : ["CPU:44", "CPU:44", "CPU:75"]),
          // Matte Alpha makes the next input ineligible for the opaque pilot.
          (stock172 || spatial180 ? "CPU" : name) + ":6",
        ]);
        if (i > firstMixed)
          assert.equal(
            rgba,
            rows.find((r) => r.i === firstMixed && r.web === web).rgba,
          );
      }
      if (!web)
        assert.equal(rows.find((row) => row.web && row.i === i).rgba, rgba);
      fs.writeFileSync(dir + (web ? "web" : "offline") + i + ".png", buf);
      rows.push({
        web,
        i,
        input: sha(bytes),
        width,
        height,
        graph: digest(g),
        paths: JSON.parse(paths),
        png: sha(buf),
        rgba,
        visible: proof.raw,
        canvasProof: proof,
      });
      console.log(web, i, rgba.slice(0, 12));
    }
    if (stock) {
      await page.click("#clear");
      await page.click("[data-tool=explore]");
      await page.click("#effects");
      for (const id of finish184 ? [0,1,23,25,68] : migration184 ? [8,13,15,28,30,33,40,47,61,65,71,75] : group181 ? [30,35,58,60,66] : spatial180 ? [40,52,49] : tone178 ? [0,1] : tone177 ? [0,1,4,5,13,14] : tone176 ? [9,12] : tone175 ? [10,12] : adjust174 ? Array.from({length:16},(_,i)=>i) : stock167 ? [44, 65, 75] : [44, 75]) {
        await page.fill("#query", "");
        await page
          .locator("[data-key=e" + id + "]")
          .first()
          .click();
        await ready();
        const n = unpack(JSON.parse(await dl("#save"))).g.layers.at(-1);
        assert.equal(n.id, id);
        assert.equal(n.operatorVersion, layer(id).operatorVersion);
        if (adjust174) assert.deepEqual(n.params, layer(id).params);
        else assert.equal(n.params.Scan, "");
      }
    }
    await page.close();
  }
} finally {
  await b.close();
  await s.close();
  fs.writeFileSync(
    dir + "downloads.json",
    JSON.stringify({ rows, ms: performance.now() - t }, null, 2),
  );
}
assert.equal(rows.length, count * 2);
for (const [i, web] of rows.slice(0, count).entries()) {
  const offline = rows[i + count];
  for (const k of ["input", "width", "height", "graph", "rgba", "visible"])
    assert.equal(web[k], offline[k]);
}
