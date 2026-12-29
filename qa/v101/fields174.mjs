import {recordPaint,previewProof} from "../../tests/preview172.js";
// Supplement tests/export162.js --adjust174 with real numeric edit paths.
// Use a single small synthetic input and the built offline artifact.
import { chromium } from "playwright";
import { encode, decode } from "fast-png";
import { strict as assert } from "node:assert";
import fs from "node:fs";
import { pathToFileURL } from "node:url";
import { layer, graph, pack, unpack } from "../../app/src/graph.js";
import { specs } from "../../app/src/spec.js";
import { catalog } from "../../app/src/recipes.js";
import { render } from "../../app/src/render.js";
import { fixture, sha } from "../../tests/operators/contract.js";
const tone179 = process.argv.includes("--tone179");
const tone178 = tone179 || process.argv.includes("--tone178");
const tone177 = process.argv.includes("--tone177");
const tone176 = process.argv.includes("--tone176");
const tone175 = process.argv.includes("--tone175");
const b = await chromium.launch({ channel: "chrome" }),
  out = [],
  manual = [],
  start = performance.now();
const file = Buffer.from(encode(fixture(96, 64, 2))).toString("base64");
try {
  const p = await b.newPage({ viewport: { width: 1440, height: 920 } });
  await p.context().setOffline(true);
  p.setDefaultTimeout(7000);
  if (tone178 || tone177 || tone176) await recordPaint(p);
  p.on("dialog", (d) => d.accept());
  const ready = (name) =>
    p.waitForFunction(
      (n) =>
        (!n || document.querySelector("#filename").textContent === n) &&
        document.querySelector("#activity")?.hidden &&
        document.querySelector("#frame")?.dataset.resolution === "full",
      name,
    );
  await p.goto(pathToFileURL("Raster.html").href);
  await ready();
  async function open(doc) {
    const [f] = await Promise.all([
      p.waitForEvent("filechooser"),
      p.click("#open"),
    ]);
    await f.setFiles({
      name: "case.project.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(doc)),
    });
    await ready(doc.source.name);
  }
  async function save() {
    const [f] = await Promise.all([
      p.waitForEvent("download"),
      p.click("#save"),
    ]);
    return JSON.parse(fs.readFileSync(await f.path()));
  }
  for (const [id, key, v, base] of tone178 ? [
    ...(tone179 ? [
      [1,"HueSoftness",.07,{HueVsHue:[[0,35],[50,62],[100,35]]}],
      [1,"LumaSoftness",.18,{Model:"OKLab",HueVsLight:[[0,35],[50,62],[100,35]]}]
    ] : []),
    [0,"Strength",.5,{Tint:"#cc8034"}],
    [1,"Amount",.7,{Model:"OKLab",HueSoftness:0,LumaSoftness:0,HueVsSaturation:[[0,65],[100,65]]}]
  ] : tone177 ? [
    [0,"Strength",.5,{Exposure:1}], [1,"Amount",.7,{Shift:40}], [4,"Hue",27],
    [5,"Gamma",3.06,{KeepLuma:true}], [13,"BlendStrength",.72,{InkBlend:"4 · Soft light"}], [14,"Red",.524]
  ] : tone176 ? [
    [9,"DarkKelvin",9270], [9,"HighlightKelvin",4210], [9,"Gamma",2.35],
    [12,"ShadowOffset",.17], [12,"MidtoneOffset",-.08], [12,"HighlightOffset",.1],
    [12,"Phase",.11], [12,"Repeat",1.6], [12,"EdgeRange",.38]
  ] : tone175 ? [
    [12,"ShadowOffset",-.24], [12,"MidtoneOffset",.03], [12,"HighlightOffset",.07],
    [12,"Phase",.14], [12,"Repeat",2.3], [12,"EdgeRange",.22],
    [10,"OutputMapping",.48,{Contrast:2,Pivot:.22,Gamma:2.24}]
  ] : [
    [0, "Exposure", 0.17],
    [1, "LumaSoftness", 0.015, { HueVsLight: [[0,35],[50,70],[100,35]] }],
    [3, "Exposure", -1, { Gamma: 1 }],
    [8, "RedMidpoint", 0.38, { Red: 1.6 }],
    [9, "Gamma", 10],
    [10, "Contrast", -1.5],
    [15, "BlueGamma", 2.19],
  ]) {
    const l = layer(id, base);
    l.uid = "edit-" + id;
    const doc = pack(graph([l]), {
      name: id + "-" + key + ".png",
      data: "data:image/png;base64," + file,
    });
    await open(doc);
    const sel = '[data-field="params.' + key + '"]';
    const number = p.locator("input[type=number]" + sel),
      slider = p.locator("input[type=range]" + sel);
    const c = specs[id].controls[key];
    for (const k of ["min", "max", "step"]) {
      assert.equal(+(await number.getAttribute(k)), c[k]);
      assert.equal(+(await slider.getAttribute(k)), c[k]);
    }
    const ensureVisible = async () => {
      for (let j = 0; j < 4 && !(await number.isVisible()); j++) {
        const details = number
          .locator("xpath=ancestor::details[not(@open)]")
          .first();
        await details.locator(":scope > summary").click();
      }
    };
    await ensureVisible();
    await number.fill(String(v));
    await number.press("Tab");
    await ready();
    const edited = await save();
    const check = (x) => unpack(x).g.layers[0].params;
    assert.deepEqual(check(edited), { ...l.params, [key]: v });
    assert.equal(+(await slider.inputValue()), v);
    if (id === 9 && key === "Gamma") {
      await ensureVisible();
      await number.fill("10.5");
      await number.press("Tab");
      await p.waitForFunction(() =>
        document.querySelector("#toast")?.textContent.includes("0.1 to 10"),
      );
      assert.equal(check(await save())[key], v);
    }
    await p.click("#undo");
    await ready();
    assert.deepEqual(check(await save()), l.params);
    edited.source.name = "open" + id + ".png";
    await open(edited);
    assert.equal(+(await number.inputValue()), v);
    await ensureVisible();
    const step = v === c.max ? -c.step : c.step;
    await slider.press(step < 0 ? "ArrowLeft" : "ArrowRight");
    await ready();
    assert.equal(check(await save())[key], +(v + step).toFixed(6));
    out.push({ id, key, v, step, restored: true });
    console.log("PASS", id, key);
  }
  // Drive the visible numeric/range controls after a real Add and Reset.
  // Color inputs get the same change event as a committed native picker.
  // The only project passed to Open in this loop has no effects.
  const raw = fixture(96, 64, 2);
  const targets = tone178 ? [{ref:"controls178",node:{layers:[
    layer(0,{Tint:"#cc8034",HighlightsEV:-1}),
    layer(1,{Model:"OKLab",HueSoftness:0,LumaSoftness:0,HueVsSaturation:[[0,65],[100,65]]})
  ].map((l,i)=>({...l,slot:"tone178-"+i}))}}] : tone177 ? [{ref:"controls177",node:{layers: [
  layer(0,{Exposure:1,Strength:.5}),
  layer(4,{Hue:27,Saturation:1.09,PreserveLightness:false,InvertColors:true}),
  layer(5,{KeepLuma:true}),
  layer(13,{InkBlend:"4 · Soft light",Ink:"#b73484",BlendStrength:.72}),
  layer(14,{Red:.524}),
  ].map((l,i)=>({...l,slot:"tone177-"+i}))}}] : catalog;
  for (const recipe of targets)
    for (const target of recipe.node.layers.filter(
      (l) => l.enabled && (tone178 ? [0,1] : tone177 ? [0,4,5,13,14] : tone176 ? [9, 12] : tone175 ? [10, 12] : [3, 8, 10, 15]).includes(l.id),
    )) {
      const { id, slot } = target;
      await open(
        pack(graph(), {
          name: slot + ".png",
          data: "data:image/png;base64," + file,
        }),
      );
      await p.click("[data-tool=explore]");
      await p.click("#effects");
      await p.fill("#query", "");
      await p
        .locator("[data-key=e" + id + "]")
        .first()
        .click();
      await ready();
      await p.click("[data-op=reset]");
      await ready();
      const initial = unpack(await save()).g.layers[0];
      assert.deepEqual(initial.params, layer(id).params);
      if (tone177 && id === 13) {
        for (const v of specs[13].controls.InkBlend.options) {
          await p.selectOption('select[data-field="params.InkBlend"]',v);
          await ready();
          assert.equal((await previewProof(p)).raw,sha(render(raw,graph([layer(13,{InkBlend:v})])).data), v);
        }
      }
      if (tone176 && id === 12 && !manual.some(x => x.id === 12)) {
        const menu = p.locator('select[data-field="params.Gradient"]');
        for (const type of [..."0123456789", "Heat", "Smooth", "Linear", "3"]) {
          console.log("type", type);
          await menu.selectOption(type);
          await ready();
          const numeric = type.length === 1;
          assert.equal(await p.locator('input[type=number][data-field="params.ShadowOffset"]').count(), Number(numeric));
          assert.equal(await menu.inputValue(), type);
          const expected = render(raw,graph([layer(12,{Gradient:type})]));
          assert.equal((await previewProof(p)).raw,sha(expected.data),type);
        }
      }
      let edits = 0;
      for (const [k, v] of Object.entries(target.params)) {
        if (tone178 && Array.isArray(v)) {
          if (JSON.stringify(initial.params[k]) === JSON.stringify(v)) continue;
          const svg=p.locator('[data-curve="params.'+k+'"]');
          for (const j of tone179 ? [0] : [0,1]) {
            for(let n=0;n<4 && !(await svg.isVisible());n++)
              await svg.locator("xpath=ancestor::details[not(@open)]").first().locator(":scope > summary").click();
            await svg.locator('[data-knot="'+j+'"]').focus();
            const y=p.locator('[data-point="params.'+k+':'+j+':1"]');
            await y.fill(String(v[j][1])); await y.press("Tab"); await ready(); edits++;
          }
          continue;
        }
        if (initial.params[k] === v) continue;
        if (tone178 && k === "Tint") {
          const pad=p.locator('[data-pad="Tint"]');
          await pad.scrollIntoViewIfNeeded();
          const z=await pad.boundingBox();
          await p.mouse.click(z.x+z.width*.75,z.y+z.height*.5);
          await ready();
          assert.match(await pad.evaluate(e=>e.nextElementSibling.textContent), /^(0|360)° · 5[01]%$/);
          await p.click("#undo");await ready();
        }
        if (tone178 && k === "HighlightsEV") await p.click('[data-tab="Highlight"]');
        const t = specs[id].controls[k].type;
        const input = t === "select" ? p.locator('select[data-field="params.' + k + '"]') : p.locator(
          'input[type="' +
            (t === "boolean" ? "checkbox" : t) +
            '"][data-field="params.' +
            k +
            '"]',
        );
        for (let j = 0; j < 4 && !(await input.isVisible()); j++)
          await input
            .locator("xpath=ancestor::details[not(@open)]")
            .first()
            .locator(":scope > summary")
            .click();
        if (t === "select") {
          await input.selectOption(v);
        } else if (t === "number") {
          await input.fill(String(v));
          await input.press("Tab");
        } else if (t === "boolean") {
          await input.setChecked(v);
        } else {
          assert.equal(t, "color");
          await input.evaluate((el, v) => {
            el.value = v;
            el.dispatchEvent(new Event("change", { bubbles: true }));
          }, v);
        }
        await ready();
        edits++;
      }
      if (tone179 && id === 0) {
        const pair = async (axis,value) => {
          const input = p.locator('[data-wheel="Tint"][data-axis="'+axis+'"]');
          await input.fill(String(value)); await input.press("Tab"); await ready();
        };
        await pair(1,.01); await pair(0,175);
        const doc = await save();
        assert.deepEqual(unpack(doc).g.layers[0].params.Wheels.Tint,[175,.01]);
        await pair(0,100);
        await p.click("#undo"); await ready();
        assert.deepEqual(unpack(await save()).g.layers[0].params.Wheels.Tint,[175,.01]);
        doc.source.name = "roundtrip-wheel.png"; await open(doc);
        assert.equal(await p.inputValue('[data-wheel="Tint"][data-axis="0"]'),"175");
        const hex = p.locator('[data-field="params.Tint"][type=color]');
        await hex.evaluate(el => {el.value="#cc8034";el.dispatchEvent(new Event("change",{bubbles:true}))});
        await ready();
        await p.click('[data-tab="Zones"]');
        for (const [key,v] of [["ShadowLight",1.5],["LightHighlight",0]]) {
          const input = p.locator('input[type=number][data-field="params.'+key+'"]');
          if (!(await input.isVisible())) await input.locator('xpath=ancestor::details[not(@open)]').first().locator(':scope > summary').click();
          await input.fill(String(v)); await input.press("Tab"); await ready();
          target.params[key]=v;
        }
      }
      if (tone179 && id === 1) {
        const svg=p.locator('[data-curve="params.HueVsSaturation"]');
        assert.equal(await svg.locator('[data-knot="1"]').getAttribute("cy"),String((100-65)*2.55));
        assert.equal(await svg.locator('[data-knot="0"]').getAttribute("cy"),String((100-65)*2.55));
      }
      const g = unpack(await save()).g;
      assert.equal(g.layers.length, 1);
      assert.deepEqual(g.layers[0].params, target.params);
      assert.equal(g.layers[0].operatorVersion, target.operatorVersion);
      await p.selectOption("#quickFormat", "png");
      await p.click("#export");
      const [d] = await Promise.all([
        p.waitForEvent("download"),
        p.click("#go"),
      ]);
      const png = decode(fs.readFileSync(await d.path()));
      assert.deepEqual(
        [png.width, png.height, png.channels],
        [raw.width, raw.height, 4],
      );
      const rgba = sha(png.data);
      assert.equal(rgba, sha(render(raw, graph([target])).data), slot);
      manual.push({ slot, ref: recipe.ref, id, edits, rgba });
      console.log("PASS", slot, recipe.ref);
    }
  assert.equal(manual.length, tone178 ? 2 : tone177 ? 5 : tone176 ? 7 : tone175 ? 8 : 21);
} finally {
  await b.close();
  fs.writeFileSync(
    tone179 ? ".private/cap179/fields.json" : tone178 ? ".private/cap178/fields.json" : tone177 ? ".private/cap177/fields.json" : tone176 ? ".private/cap176/fields.json" : tone175 ? ".private/cap175/fields.json" : ".private/cap174/fields.json",
    JSON.stringify({ out, manual, ms: performance.now() - start }, null, 2),
  );
}
