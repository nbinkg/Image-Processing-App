import { chromium } from "playwright";
import { encode, decode } from "fast-png";
import fs from "node:fs";
import assert from "node:assert/strict";
import { sha } from "../scripts/capture/paper.js";
import { scanKeys } from "../app/src/mixStock.js";
import { graph, layer, pack, unpack } from "../app/src/graph.js";
const displacement = process.argv.includes("--displacement");
const crumpled = process.argv.includes("--crumpled134");
const pairs = process.argv.includes("--pairs135");
const cap149 = process.argv.includes("--cap149");
const hue148 = process.argv.includes("--hue148");
const tone147 = process.argv.includes("--tone147");
const mono146 = process.argv.includes("--mono146");
const vhs145 = process.argv.includes("--vhs145");
const vhs144 = vhs145 || process.argv.includes("--vhs144");
const faded143 = process.argv.includes("--faded143");
const faded = process.argv.includes("--mix142");
const signed = process.argv.includes("--signed141");
const wheel = process.argv.includes("--grade140");
const grading = wheel || process.argv.includes("--grade139");
const fineScreen = process.argv.includes("--screen138");
const screen = fineScreen || process.argv.includes("--screen137");
const apply = screen || process.argv.includes("--apply136");
const dir = cap149 ? ".private/cap149/" : hue148 ? ".private/cap148/" : tone147 ? ".private/cap147/" : mono146 ? ".private/cap146/" : vhs145 ? ".private/cap145/" : vhs144 ? ".private/cap144/" : faded143 ? ".private/cap143/" : faded ? ".private/cap142/" : signed ? ".private/cap141/" : wheel ? ".private/cap140/" : grading
    ? ".private/cap139/"
    : fineScreen
      ? ".private/cap138/"
      : apply
        ? screen
          ? ".private/cap137/"
          : ".private/cap136/"
        : pairs
          ? ".private/cap135/"
          : crumpled
            ? ".private/cap134/"
            : ".private/cap130/",
  bytes = fs.readFileSync(
    cap149 ? ".private/capture/gate149-torn/raster-holdout.png" : hue148 ? ".private/capture/tone147-bronze/raster-holdout.png" : tone147 ? ".private/capture/tone147-old/raster-holdout.png" : mono146 ? ".private/capture/tone146-grunge/raster-holdout.png" : vhs145 ? ".private/capture/vhs145/raster-holdout.png" : vhs144 ? ".private/capture/vhs144/raster-holdout.png" : faded143 ? ".private/capture/faded143/raster-photo118.png" : faded ? ".private/capture/mix142-11/raster-holdout.png" : signed ? ".private/capture/gate141-edge/raster-holdout.png" : grading
      ? ".private/capture/grade139-fight/raster-holdout.png"
      : apply
        ? ".private/capture/slot136-15/raster-holdout.png"
        : pairs
          ? ".private/capture/pair135-13/raster-holdout.png"
          : crumpled
            ? ".private/capture/crumpled134/raster-holdout.png"
            : ".private/capture/mix128-overlay/raster-holdout.png",
  );
fs.mkdirSync(dir, { recursive: true });
const web = process.argv.includes("--web");
const server = web
  ? await (
      await import("vite")
    ).preview({ preview: { host: "127.0.0.1", port: 5358 } })
  : null;
const browser = await chromium.launch({ channel: "chrome" });
const p = await browser.newPage({ viewport: { width: 1440, height: 920 } }),
  errors = [],
  rows = {};
p.on("pageerror", (e) => errors.push(e.message));
p.on("dialog", (d) => d.accept());
await p.context().setOffline(!web);
p.setDefaultTimeout(8500);
const ready = () =>
  p.waitForFunction(
    () =>
      document.querySelector("#activity")?.hidden &&
      document.querySelector("#frame")?.dataset.resolution === "full",
  );
const load = async (selector, obj, name = "test.json") => {
  const [f] = await Promise.all([
    p.waitForEvent("filechooser"),
    p.click(selector),
  ]);
  await f.setFiles({
    name,
    mimeType: name.endsWith("json") ? "application/json" : "image/png",
    buffer: Buffer.isBuffer(obj) ? obj : Buffer.from(JSON.stringify(obj)),
  });
};
const download = async (selector) => {
  const [file] = await Promise.all([
    p.waitForEvent("download"),
    p.click(selector),
  ]);
  const raw = fs.readFileSync(await file.path());
  await file.delete();
  return raw;
};
const save = async () => JSON.parse(await download("#save"));
const cdp = await browser.newBrowserCDPSession();
const memory = async () => {
  const { processInfo } = await cdp.send("SystemInfo.getProcessInfo");
  const { execFileSync } = await import("node:child_process");
  return Math.round(
    execFileSync(
      "ps",
      ["-o", "rss=", "-p", processInfo.map((x) => x.id).join(",")],
      { encoding: "utf8" },
    )
      .trim()
      .split(/\s+/)
      .reduce((t, x) => t + Number(x), 0) / 1024,
  );
};
rows.memory = {};
const check = async (tag, expected) => {
  await ready();
  const raw = await p
    .locator("#result")
    .evaluate((c) => c.toDataURL().split(",")[1]);
  const hash = sha(decode(Buffer.from(raw, "base64")).data);
  await p.selectOption("#quickFormat", "png");
  await p.click("#export");
  const png = await download("#go");
  assert.equal(sha(decode(png).data), hash, tag);
  if (cap149 && expected && hash!==expected) {
    fs.writeFileSync(dir+tag+"-mismatch.png",png);
    fs.writeFileSync(dir+tag+"-state.json",JSON.stringify((await save()).layers));
  }
  if (expected) assert.equal(hash, expected, tag);
  if (cap149 || hue148 || tone147 || mono146 || (vhs144 && ["A","B","A2","fadedFull","grayPhoto"].includes(tag)))
    fs.writeFileSync(dir + (web ? "web-" : "offline-") + tag + ".png", png);
  if (faded143 && ["pre","post","exactInput","full"].includes(tag))
    fs.writeFileSync(dir + (web ? "web-" : "offline-") + tag + ".png", png);
  rows.memory[tag] = await memory();
  rows[tag] = hash;
  if (
    [
      "pair",
      "overlay",
      "multiply",
      "dot",
      "receipt",
      "receiptPhoto",
      "contour",
      "bvel",
    ].includes(tag)
  ) {
    const root = ".private/capture/mix128-" + tag + "/";
    const m = JSON.parse(fs.readFileSync(root + "manifest.json"));
    assert.equal(
      sha(
        tag === "receiptPhoto" ? fs.readFileSync(root + m.input.file) : bytes,
      ),
      m.input.sha256,
    );
    const target = m.cases.find((x) => x.id === "solo").output,
      buf = fs.readFileSync(root + target.file);
    assert.equal(sha(buf), target.sha256);
    const n = decode(buf),
      r = decode(png);
    assert.equal(n.width, r.width);
    assert.equal(n.height, r.height);
    let sum = 0,
      max = 0;
    const end = r.width * target.excludedXYXY[1];
    for (let i = 0; i < end; i++)
      for (let c = 0; c < 3; c++) {
        const v = Math.abs(
          n.data[i * n.channels + c] - r.data[i * r.channels + c],
        );
        sum += v;
        max = Math.max(max, v);
      }
    rows[tag + "Metric"] = { mae: sum / (end * 3), max };
    console.log(tag, rows[tag + "Metric"]);
    assert.ok(sum / (end * 3) < 1);
  }
  console.log(tag, hash.slice(0, 12));
  if (tag === "factory") fs.writeFileSync(dir + "local.png", png);
  return hash;
};
const open = async (doc) => {
  await load("#open", doc);
  await p.waitForFunction(
    (name) => document.querySelector("#filename").textContent === name,
    doc.source.name,
  );
  await ready();
};
async function verifyPrior() {
  const source = {
    name: "chart128.png",
    data: "data:image/png;base64," + bytes.toString("base64"),
  };
  await open(pack(graph([]), source));
  const base = await check("base");
  await p.click("#presets");
  await p.fill("#query", "Paper towel print");
  await p.click('[data-key="p9"]');
  await p.waitForSelector("#layers [data-op=fold]");
  const result = await check("factory");
  assert.notEqual(result, base);
  const doc = await save(),
    g = unpack(doc).g;
  assert.equal(
    g.layers[0].layers.filter(
      (n) => n.params?.Source === "Scan" && n.operatorVersion === 4,
    ).length,
    2,
  );
  assert.equal(scanKeys(g, true).length, 1);
  assert.deepEqual(doc.assets, {});
  const previous = JSON.parse(fs.readFileSync(".private/cap128/offline.json"));
  const xy = g.layers[0].layers[1];
  assert.equal(xy.id, 44);
  assert.equal(xy.operatorVersion, 2);
  assert.equal(xy.params.Amount, 0.36);
  assert.equal(xy.params.Scan, scanKeys(g, true)[0]);
  assert.notEqual(result, previous.factory);
  const preset = JSON.parse(await download("#savepreset"));
  assert.ok(!preset.assets);
  await p.click("#undo");
  await check("undo", base);
  await p.click("#redo");
  await check("redo", result);
  await p.reload();
  await ready();
  await open(doc);
  await check("reopen", result);
  await p.click("#clear");
  await load("#loadpreset", preset);
  await p.waitForSelector("#layers [data-op=fold]");
  await check("preset", result);
  // Restore the pre-CAP130 layer. Keep the original factory golden.
  const legacy = structuredClone(g);
  const book = JSON.parse(fs.readFileSync("app/src/recipe-settings.json"));
  const old = book.presets["preset:paper towel print"].slots[xy.slot];
  legacy.layers[0].layers[1] = layer(44, old.params, {
    ...old.wrapper,
    slot: old.slot,
    material: old.material,
  });
  await open(pack(legacy, { ...source, name: "legacy44.png" }));
  await check("legacy44", previous.factory);
  if (displacement) {
    const metrics = JSON.parse(fs.readFileSync(dir + "results.json"));
    assert.equal(result, metrics.find((r) => r.tag === "full").after.rgba);
    for (const tag of ["grid", "photo"]) {
      const b = fs.readFileSync(
        ".private/capture/disp130-" + tag + "/raster-holdout.png",
      );
      await open(
        pack(graph([xy]), {
          name: tag + ".png",
          data: "data:image/png;base64," + b.toString("base64"),
        }),
      );
      const rgba = await check(
        tag,
        metrics.find((r) => r.tag === tag + "-a36").after.rgba,
      );
      if (tag === "photo") continue;
      await p.click("#layers [data-op=select]");
      const amount = p.locator(
        'input[type=number][data-field="params.Amount"]',
      );
      assert.equal(+(await amount.inputValue()), 0.36);
      await amount.fill("1.08");
      await amount.press("Enter");
      await check(
        "edit44",
        metrics.find((r) => r.tag === "grid-a108").after.rgba,
      );
      await p.click("#undo");
      await check("restore44", rgba);
      await p.click("#layers [data-op=select]");
      await p.click("[data-op=reset]");
      await ready();
      const reset = unpack(await save()).g.layers[0];
      assert.equal(reset.params.Scan, xy.params.Scan);
      assert.equal(reset.operatorVersion, 2);
      await check("reset44");
    }
  } else {
    const ops = g.layers[0].layers.filter((l) => l.id === 75);
    const op = ops[0];
    for (const [tag, layers] of [
      ["pair", ops],
      ["overlay", [op]],
      ["multiply", [ops[1]]],
    ]) {
      await open(pack(graph(layers), { ...source, name: tag + ".png" }));
      await check(tag);
      if (tag === "overlay") assert.equal(rows[tag], previous.overlay);
    }
    const { resolveFactory } = await import("../app/src/recipes.js");

    for (const [tag, ref] of [
      ["dot", "dot matrix"],
      ["receipt", "receipt"],
      ["contour", "contour lines"],
      ["bvel", "bvel wave"],
    ]) {
      const stock = resolveFactory("preset:" + ref).node.layers.find(
        (l) => l.id === 75 && l.operatorVersion === 4,
      );
      assert.ok(stock);
      await open(pack(graph([stock]), { ...source, name: tag + ".png" }));
      await check(tag);
    }

    const receipt = resolveFactory("preset:receipt").node.layers.find(
      (l) => l.operatorVersion === 4 && l.id === 75,
    );
    await open(
      pack(graph([{ ...receipt, operatorVersion: 3 }]), {
        ...source,
        name: "savedV3.png",
      }),
    );
    await check("legacyV3", previous.receipt);
    const photo = fs.readFileSync(
      ".private/capture/mix128-receiptPhoto/raster-holdout.png",
    );
    await open(
      pack(graph([receipt]), {
        name: "receiptPhoto.png",
        data: "data:image/png;base64," + photo.toString("base64"),
      }),
    );
    await check("receiptPhoto");
    await open(pack(graph([op]), { ...source, name: "single.png" }));
    const solo = await check("solo");
    await p.click("#layers [data-op=select]");
    await p.click("[data-op=reset]");
    await ready();
    const reset = unpack(await save()).g.layers[0];
    assert.equal(reset.params.Scan, op.params.Scan);
    assert.equal(reset.operatorVersion, 4);
    await check("reset");
    await p.click("#undo");
    await check("restore", solo);
    await p.click("#layers [data-op=select]");
    await p.keyboard.press("Delete");
    await check("delete", base);
    await p.click("#undo");
    await check("undelete", solo);
    const custom = pack(
      graph([layer(75, { Source: "Scan", Scan: "uuid-custom", Mix: 1 })]),
      { ...source, name: "custom.png" },
    );
    await load("#open", custom);
    const tile = Buffer.from(
      encode({
        width: 3,
        height: 1,
        data: new Uint8Array([
          30, 25, 250, 255, 180, 201, 13, 128, 252, 80, 10, 255,
        ]),
      }),
    );
    await load("#chooseScan", tile, "mine.png");
    await p.waitForFunction(
      () => document.querySelector("#filename").textContent === "custom.png",
    );
    await ready();
    const embedded = await save();
    assert.equal(
      embedded.assets["uuid-custom"].data,
      "data:image/png;base64," + tile.toString("base64"),
    );
    const customHash = await check("custom");
    assert.notEqual(customHash, base);
    embedded.source.name = "reopened.png";
    await open(embedded);
    await check("embedded", customHash);
  }
}
async function verifyFaded() {
  const {result, full} = JSON.parse(fs.readFileSync(dir + "results.json"));
  const source = (name, b = bytes) => ({
    name: name + ".png",
    data: "data:image/png;base64," + b.toString("base64"),
  });
  const chart = full.find(r=>r.tag==="chart");
  await open(pack(graph([]), source("chart")));
  const base = await check("base");
  await p.click("#presets");
  await p.fill("#query", "Faded Copy");
  await p.click('[data-key="p11"]');
  await p.waitForSelector("#layers [data-op=fold]");
  await check("factory", chart.after);
  const doc = await save();
  assert.deepEqual(doc.assets, {});
  const group = unpack(doc).g.layers[0];
  assert.deepEqual(group.layers.map(l=>l.params), chart.fresh.layers.map(l=>l.params));
  assert.deepEqual(group.layers.filter(l=>l.id===75).map(l=>l.operatorVersion),[4,4]);
  await p.click("#undo");
  await check("undo", base);
  await p.click("#redo");
  await check("redo", chart.after);
  await p.reload();
  await ready();
  await open(doc);
  await check("reopen", chart.after);
  for (const item of [...full, ...result.filter(r=>r.factory)]) {
    const b=fs.readFileSync(item.src);
    assert.equal(sha(b),item.input);
    for(const [key,metric] of [["old","before"],["fresh","after"]]){
      const tag = item.tag+"-"+key;
      await open(pack(graph([item[key]]),source(tag,b)));
      const hash = await check(tag,item[metric].rgba ?? item[metric]);
      if(tag==="chart-old"){
        const old = await save();
        assert.ok(old.layers[0].layers[1].legacy10);
        old.source.name = "legacy.png";
        await open(old);
        await check("legacyReopened",hash);
      }
      if(tag==="11-ui3-chart-fresh"){
        await p.click("#layers [data-op=select]");
        await p.click("[data-op=reset]");
        await check("resetScan");
        const reset=(await save()).layers[0];
        assert.equal(reset.params.Scan,item.fresh.params.Scan);
        assert.equal(reset.operatorVersion,4);
        assert.equal(reset.params.UnderShoulder,undefined);
        await p.click("#undo");
        await check("restoreScan",hash);
      }
    }
  }
  await open(pack(graph([]),source("add")));
  await p.click("#effects");
  await p.click("[data-key=e75]");
  const add = await check("add");
  assert.equal((await save()).layers[0].operatorVersion,layer(75).operatorVersion);
  await p.click("#layers [data-op=select]");
  await p.click("[data-op=reset]");
  await check("reset",add);
}
async function verifySigned() {
  const source = (buf, name) => ({
    name: name + ".png",
    data: "data:image/png;base64," + buf.toString("base64"),
  });
  const cases = JSON.parse(fs.readFileSync(dir + "results.json"));
  for (const {tag, path, input, graphs, metrics} of cases) {
    const file = fs.readFileSync(path);
    assert.equal(sha(file), input);
    for (const [i,g] of graphs.entries()) {
      const key = tag + i;
      await open(pack(g, source(file, key)));
      await check(key, metrics[i].rgba);
      const saved = unpack(await save()).g;
      assert.deepEqual(saved.layers.map(l=>l.operatorVersion), g.layers.map(l=>l.operatorVersion));
    }
  }
  await open(pack(graph([]), source(bytes, "sign")));
  await p.click("#effects");
  await p.click("[data-key=e71]");
  const added = await check("added");
  assert.equal((await save()).layers[0].operatorVersion, 2);
  const edit = async (k,v) => {
    const field = p.locator('input[type=number][data-field="params.' + k + '"]');
    if (!(await field.isVisible()))
      await p.locator("details.toolGroup").filter({has: field}).locator("summary").first().click();
    await field.fill(String(v));
    await field.press("Enter");
    await ready();
  };
  const target = cases.find(r=>r.tag==="edge").metrics[1].rgba;
  await edit("Strength",-1);
  await check("negative",target);
  await edit("Ringing",1);
  await check("ring1",target);
  await edit("Ringing",0);
  await check("ring0",target);
  const saved = await save();
  assert.equal(saved.layers[0].params.Ringing,0);
  await p.click("#undo");
  await check("undo",target);
  assert.equal((await save()).layers[0].params.Ringing,1);
  await p.click("#layers [data-op=select]");
  await p.click("[data-op=reset]");
  await check("reset",added);
  assert.equal((await save()).layers[0].operatorVersion,2);
  saved.source.name="load71.png";
  await open(saved);
  await check("reopen",target);
}
async function verifyGrade() {
  const data = (buf, name) => ({
    name: name + ".png",
    data: "data:image/png;base64," + buf.toString("base64"),
  });
  await open(pack(graph([]), data(bytes, "base139")));
  const base = await check("base");
  await p.click("#effects");
  await p.click("[data-key=e0]");
  await check("gradeAdd", base);
  assert.equal((await save()).layers[0].operatorVersion, undefined);
  for (const { tag, path, input, old, trial, metrics } of JSON.parse(
    fs.readFileSync(dir + "results.json"),
  )) {
    const file = fs.readFileSync(path);
    assert.equal(sha(file), input);
    await open(pack(graph([old]), data(file, tag + "-old")));
    await check(tag + "-old", metrics[1].rgba);
    await open(pack(graph([trial]), data(file, tag + "-trial")));
    await check(tag + "-trial", metrics[2].rgba);
    if (tag === "sat0") {
      const doc = await save();
      assert.equal(doc.layers[0].operatorVersion, 2);
      await p.click("#layers [data-op=select]");
      await p.click("[data-op=reset]");
      await check("reset", base);
      assert.equal((await save()).layers[0].operatorVersion, undefined);
      await p.click("#undo");
      await check("undo", metrics[2].rgba);
      doc.source.name = "reopened.png";
      await open(doc);
      await check("reopen", metrics[2].rgba);
    }
  }
}
async function verify149() {
  const {resolveFactory} = await import("../app/src/recipes.js");
  const read = name => JSON.parse(fs.readFileSync(dir + name + ".json"));
  const load = async (tag, layers, raw=bytes) =>
    open(pack(graph(layers), {name:tag+".png",data:"data:image/png;base64,"+raw.toString("base64")}));
  const bySlot = (name,slot) => resolveFactory("preset:"+name).node.layers.find(l=>l.slot===slot);
  const torn = bySlot("torn photo","s84c0522bba0e");
  const [hsv,lab] = read("chart").m.res;
  await load("torn",[torn]);
  await check("HSV",hsv.fullSHA);
  await p.click("#layers [data-op=select]");
  const model = p.locator('select[data-field="params.Model"]');
  if (!await model.isVisible())
    await p.locator("details.toolGroup").filter({has:model}).locator("summary").first().click();
  await model.selectOption("OKLab");
  // Compare browser output across edits, save/open and builds. CAP149
  // records Node vs Chrome separately because neutral hue is ill-defined.
  const labHash = await check("OKLab");
  assert.notEqual(labHash,hsv.fullSHA);
  const {render} = await import("../app/src/render.js");
  const {png} = await import("../scripts/capture/paper.js");
  const input = png(bytes,480,320);
  const trial=structuredClone(torn);
  trial.params.Model="OKLab";
  const node = render(input,graph([trial])).data;
  assert.equal(sha(node),lab.fullSHA);
  const target=web ? "web" : "offline";
  const actual = decode(fs.readFileSync(dir+target+"-OKLab.png")).data;
  const differences=new Map();
  for(let j=0;j<node.length;j+=4){
    assert.equal(node[j+3],actual[j+3]);
    if(node[j]===actual[j] && node[j+1]===actual[j+1] && node[j+2]===actual[j+2]) continue;
    const v=input.data[j];
    assert.equal(v,input.data[j+1]);
    assert.equal(v,input.data[j+2]);
    differences.set(v,{v,node:node[j],chrome:actual[j],count:(differences.get(v)?.count||0)+1});
  }
  fs.writeFileSync(dir+target+"-neutral.json",JSON.stringify([...differences.values()]));
  const custom = await save();
  assert.equal(custom.layers[0].params.Model,"OKLab");
  await p.click("#undo");
  await check("undoModel",hsv.fullSHA);
  custom.source.name="model.png";
  await open(custom);
  await check("savedModel",labHash);
  await p.click("#layers [data-op=select]");
  await p.click("[data-op=reset]");
  const neutral = await check("resetModel");
  assert.equal((await save()).layers[0].params.Model,"HSV");
  await load("blank",[]);
  await p.click("#effects");
  await p.click("[data-key=e1]");
  await check("addHue",neutral);
  const op=bySlot("contour lines","s97b0f3ed0421"), legacy=read("freeze").prev;
  for(const m of read("results")){
    const raw=fs.readFileSync(".private/capture/"+m.batch+"/raster-holdout.png");
    assert.equal(sha(raw),m.input);
    const current=structuredClone(op);
    if (m.tag==="B") current.params.SourceLowSoftness=.25;
    await load(m.tag,[current],raw);
    await check(m.tag,m.res[1].fullSHA);
    if (m.tag!=="A")continue;
    await p.click("#layers [data-op=select]");
    const mix=p.locator('input[type=number][data-field="params.Mix"]');
    if(!await mix.isVisible())
      await p.locator("details.toolGroup").filter({has:mix}).locator("summary").first().click();
    assert.equal(+await mix.inputValue(),.32);
    await mix.fill("0.5");
    await mix.press("Enter");
    const edited=await check("editMix");
    assert.notEqual(edited,m.res[1].fullSHA);
    const doc=await save();
    assert.deepEqual(doc.layers[0].params,{...current.params,Mix:.5});
    await p.click("#undo");
    await check("undoMix",m.res[1].fullSHA);
    doc.source.name="edited.png";
    await open(doc);
    await check("reopenMix",edited);
    await p.click("#layers [data-op=select]");
    await p.click("[data-op=reset]");
    await check("resetStock");
    const reset=(await save()).layers[0];
    assert.equal(reset.params.SourceLowSoftness,undefined);
    assert.equal(reset.params.Scan,op.params.Scan);
    await load("oldGate",[legacy],raw);
    await check("legacy",m.previous);
    const old=await save();
    assert.deepEqual(old.layers[0].params,legacy.params);
    await load("resetEmpty",[],raw);
    await p.click("#effects");
    await p.click("[data-key=e75]");
    const add=await check("addMix");
    await p.click("#layers [data-op=select]");
    await p.click("[data-op=reset]");
    await check("resetMix",add);
    old.source.name="reloaded.png";
    await open(old);
    await check("legacyReopen",m.previous);
  }
}

async function verifyTone() {
  const { resolveFactory } = await import("../app/src/recipes.js");
  const { input, cases, measurements } = JSON.parse(fs.readFileSync(dir + "results.json"));
  // These consecutive projects deliberately share a source and filename.
  // Wait for a new full paint, since the previous frame is also "ready".
  const loadTone = async (doc) => {
    const paint = await p.evaluateHandle(() => {
      const frame = document.querySelector("#frame");
      const status = { full: false };
      const observer = new MutationObserver(() => {
        if (frame.dataset.resolution === "full") {
          status.full = true;
          observer.disconnect();
        }
      });
      observer.observe(frame, {attributes:true, attributeFilter:["data-resolution"]});
      return status;
    });
    try {
      await open(doc);
      await p.waitForFunction(s => s.full, paint);
      await ready();
    } finally {
      await paint.dispose();
    }
  };
  const source = { name: "chart.png", data: "data:image/png;base64," + bytes.toString("base64") };
  const opFor = m => {
    const op = resolveFactory("preset:" + m.name).node.layers.find(l=>l.slot===m.slot);
    if (tone147 && op.id === 4) delete op.operatorVersion;
    return op;
  };
  if (hue148) {
    for (const m of measurements) {
      const raw = fs.readFileSync(".private/capture/" + m.batch + "/raster-holdout.png");
      assert.equal(sha(raw), m.input);
      const image = { name: m.tag + ".png", data: "data:image/png;base64," + raw.toString("base64") };
      const l = opFor(m);
      assert.equal(l.operatorVersion, 2);
      if (m.tag === "bronzeOff") l.params.PreserveLightness = false;
      if (m.tag === "blueOff") l.params.InvertColors = false;
      assert.deepEqual(l.params, m.params);
      await loadTone(pack(graph([l]), image));
      await check(m.tag, m.raster);
      if (m.tag !== "bronze") continue;
      await p.click("#layers [data-op=select]");
      const hue = p.locator('input[type=number][data-field="params.Hue"]');
      assert.equal(+await hue.inputValue(), 20);
      await hue.fill("27");
      await hue.press("Enter");
      const edit = await check("edited");
      assert.notEqual(edit, m.raster);
      const doc = await save();
      assert.deepEqual(doc.layers[0].params, {...l.params, Hue: 27});
      assert.equal(doc.layers[0].operatorVersion, 2);
      await p.click("#undo");
      await check("undo", m.raster);
      await loadTone(doc);
      await check("reopened", edit);
      delete l.operatorVersion;
      await loadTone(pack(graph([l]), image));
      await check("legacy", m.legacy);
      const saved = await save();
      assert.ok(!Object.hasOwn(saved.layers[0], "operatorVersion"));
      // Switch away first. Reopening the same graph can legitimately reuse its paint.
      await loadTone(doc);
      await loadTone(saved);
      await check("legacyReopen", m.legacy);
      await p.click("#layers [data-op=select]");
      await p.click("[data-op=reset]");
      const reset = await check("reset");
      const resetDoc = await save();
      assert.deepEqual(resetDoc.layers[0].params, layer(4).params);
      assert.equal(resetDoc.layers[0].operatorVersion, 2);
      await loadTone(pack(graph([]), image));
      await p.click("#effects");
      await p.click("[data-key=e4]");
      await check("add", reset);
      assert.equal((await save()).layers[0].operatorVersion, 2);
    }
    return;
  }
  assert.equal(sha(bytes), input);
  const [a,b,...hues] = cases;
  const op=opFor(a);
  await loadTone(pack(graph([op]),source));
  await check("A",a.raster);
  await p.click("#layers [data-op=select]");
  const gamma = p.locator('input[type=number][data-field="params.Gamma"]');
  if (!(await gamma.isVisible()))
    await p.locator("details.toolGroup").filter({has: gamma}).locator("summary").first().click();
  assert.equal(+await gamma.inputValue(),2.2);
  await gamma.fill("1");
  await gamma.press("Enter");
  await check("B",b.raster);
  const saved=await save();
  assert.deepEqual(saved.layers[0].params,b.params);
  await p.click("#undo");
  await check("undo",a.raster);
  saved.source.name="restored.png";
  await loadTone(saved);
  await check("reopen",b.raster);
  for(const m of hues) {
    await loadTone(pack(graph([opFor(m)]),source));
    await check(m.id,m.raster);
  }
  for (const m of [a,hues[1]]) {
    const l=opFor(m);
    await loadTone(pack(graph([l]),source));
    await p.click("#layers [data-op=select]");
    await p.click("[data-op=reset]");
    const reset = await check("reset"+l.id);
    assert.deepEqual((await save()).layers[0].params,layer(l.id).params);
    await loadTone(pack(graph([]),source));
    await p.click("#effects");
    await p.click("[data-key=e"+l.id+"]");
    await check("add"+l.id,reset);
  }
}

async function verifyMono() {
  const {resolveFactory} = await import("../app/src/recipes.js");
  const {measurements} = JSON.parse(fs.readFileSync(dir+"results.json"));
  const source = (name, data) => ({
    name: name+".png", data: "data:image/png;base64,"+data.toString("base64"),
  });
  for(const m of measurements) {
    const raw = fs.readFileSync(".private/capture/tone146-"+m.tag+"/raster-holdout.png");
    assert.equal(sha(raw),m.input);
    const op = resolveFactory("preset:"+m.name).node.layers.find(l=>l.slot===m.slot);
    assert.equal(op.operatorVersion,2);
    const image = source(m.tag,raw);
    await open(pack(graph([op]),image));
    await check(m.tag,m.raster);
    if(m.tag!=="grunge") continue;
    await p.click("#layers [data-op=select]");
    const red=p.locator('input[type=number][data-field="params.Red"]');
    if(!await red.isVisible())
      await p.locator("details.toolGroup").filter({has:red}).locator("summary").first().click();
    assert.equal(+await red.inputValue(),-.245);
    await red.fill("-0.5");
    await red.press("Enter");
    const edit=await check("edited");
    assert.notEqual(edit,m.raster);
    const doc=await save();
    assert.equal(doc.layers[0].operatorVersion,2);
    assert.deepEqual(doc.layers[0].params,{...op.params,Red:-.5});
    await p.click("#undo");
    await check("undo",m.raster);
    doc.source.name="restored.png";
    await open(doc);
    await check("reopened",edit);
    const old=structuredClone(op);
    delete old.operatorVersion;
    await open(pack(graph([old]),image));
    await check("legacy",m.legacy);
    const saved=await save();
    assert.ok(!Object.hasOwn(saved.layers[0],"operatorVersion"));
    await open(saved);
    await check("legacyReopen",m.legacy);
    await p.click("#layers [data-op=select]");
    await p.click("[data-op=reset]");
    const reset = await check("reset");
    assert.equal((await save()).layers[0].operatorVersion,2);
    await open(pack(graph([]),image));
    await p.click("#effects");
    await p.click("[data-key=e14]");
    await check("add",reset);
    assert.equal((await save()).layers[0].operatorVersion,2);
  }
}

async function verifyVhs() {
  const { resolveFactory } = await import("../app/src/recipes.js");
  const read = (name) => JSON.parse(fs.readFileSync(name));
  const report = read(dir + "results.json");
  assert.equal(sha(bytes), report.input);
  const source = (name, data = bytes) => ({
    name: name + ".png",
    data: "data:image/png;base64," + data.toString("base64"),
  });
  const op = resolveFactory("preset:messy desktop").node.layers.find(l => l.slot === "s8c3c22f9e947");
  await open(pack(graph([op]), source("VHS")));
  const a = await check("A", report.perState[0].raster);
  await p.click("#layers [data-op=select]");
  const field = vhs145 ? "Sharpening" : "ColorDelay";
  const value = vhs145 ? 0 : 8;
  const control = p.locator(`input[type=number][data-field="params.${field}"]`);
  if (!(await control.isVisible()))
    await p.locator("details.toolGroup").filter({has: control}).locator("summary").first().click();
  assert.equal(+await control.inputValue(), vhs145 ? 1.44 : 2);
  await control.fill(String(value));
  await control.press("Enter");
  const b = await check("B", report.perState[1].raster);
  assert.notEqual(a,b);
  const doc = await save();
  assert.deepEqual(doc.layers[0].params,{...op.params,[field]:value});
  await p.click("#undo");
  await check("A2",a);
  doc.source.name="restored.png";
  await open(doc);
  await check("reopened",b);
  await p.click("#layers [data-op=select]");
  await p.click("[data-op=reset]");
  const reset = await check("reset");
  assert.deepEqual((await save()).layers[0].params,layer(28).params);
  await open(pack(graph([]),source("add")));
  await p.click("#effects");
  await p.click("[data-key=e28]");
  await check("add",reset);
  if (vhs145) {
    const gray = fs.readFileSync(".private/capture/vhs145-photo/raster-holdout.png");
    assert.equal(sha(gray), report.photo.input);
    await open(pack(graph([op]), source("photo", gray)));
    await check("grayPhoto", report.photo.raster);
  }
  const prior = read("qa/v101/ledger143.json");
  const photo = fs.readFileSync(".private/capture/faded143/" + prior.input.file);
  assert.equal(sha(photo),prior.input.sha256);
  await open(pack(resolveFactory("preset:faded copy").graph,source("faded",photo)));
  await check("fadedFull",prior.compared.find(r=>r.tag==="full").rgba);
}

async function verifyPrefixes() {
  const {catalog} = await import("../app/src/recipes.js");
  const {render} = await import("../app/src/render.js");
  const folder = ".private/capture/faded143/";
  const {input,summary,graph: group} = JSON.parse(fs.readFileSync(dir + "results.json"));
  const expected = tag => summary.find(x=>x.tag===tag).rgba;
  const loadGraph = async (tag,g,file=bytes) => {
    const data = "data:image/png;base64," + file.toString("base64");
    await open(pack(g,{name:tag+".png",data}));
  };
  assert.equal(sha(bytes), input.sha256);
  await loadGraph("source",graph([]));
  await p.click("#presets");
  await p.fill("#query","Faded Copy");
  await p.click('[data-key="p11"]');
  await p.waitForSelector("#layers [data-op=fold]");
  await check("full",expected("full"));
  const doc=await save();
  const op=doc.layers[0].layers[2];
  assert.equal(op.operatorVersion,5);
  assert.deepEqual(op.params,group.layers[2].params);
  for(const [i,tag] of ["pre","post"].entries()){
    const layers=group.layers.slice(0,i+2);
    await loadGraph(tag,graph([{...group,layers}]));
    await check(tag,expected(tag));
  }
  const pre=JSON.parse(fs.readFileSync(folder+"manifest.json")).cases.find(x=>x.id==="pre");
  const bmp=fs.readFileSync(folder+pre.output.file);
  assert.equal(sha(bmp),pre.output.sha256);
  await loadGraph("exactInput",graph([group.layers[2]]),bmp);
  await check("exactInput",expected("exactInput"));
  await p.click("#layers [data-op=select]");
  await p.click("[data-op=reset]");
  await check("reset");
  const reset=(await save()).layers[0];
  assert.equal(reset.operatorVersion,5);
  assert.deepEqual(reset.params,layer(30).params);
  await p.click("#undo");
  await check("restore",expected("exactInput"));
  await open(doc);
  await check("reopen",expected("full"));
  await loadGraph("clear",graph([]));
  await p.click("#effects");
  await p.click("[data-key=e30]");
  await check("added");
  assert.deepEqual((await save()).layers[0].params,reset.params);
  // The photo doesn't exercise Sunny swatch 2. Keep the CAP136 color chart
  // for the named-palette regression, separately from the Faded PNGs.
  const chart = fs.readFileSync(".private/capture/slot136-15/raster-holdout.png");
  await verifyNamed(catalog, render, (tag,n)=>loadGraph(tag,graph([n]),chart), chart);
}

async function verifyApply() {
  const { catalog } = await import("../app/src/recipes.js");
  const { render } = await import("../app/src/render.js");
  const cases = JSON.parse(fs.readFileSync(".private/cap136/results.json"));
  const loadCase = async (tag, n, file = bytes) => {
    const data = "data:image/png;base64," + file.toString("base64");
    await open(pack(graph([n]), { name: tag + ".png", data }));
  };
  for (const x of cases) {
    await loadCase(x.key, x.fresh, fs.readFileSync(x.src));
    await check(x.key, x.after.rgba);
    if (x.key === "15") {
      const doc = await save();
      assert.equal(doc.layers[0].operatorVersion, 2);
      await loadCase("previous", x.old);
      await check("previous", x.before.rgba);
      await open(doc);
      await check("reopen", x.after.rgba);
    }
  }
  if (screen) {
    const { results } = JSON.parse(
      fs.readFileSync(".private/cap137/results.json"),
    );
    for (const {
      tag,
      src,
      input,
      p: params,
      metrics,
      actual,
      factory,
    } of results) {
      if (!["K", "rough", 52, 56].includes(tag)) continue;
      const file = fs.readFileSync(src);
      assert.equal(sha(file), input);
      if (factory) {
        await loadCase("factory" + tag, factory, file);
        await check("factory" + tag, actual.rgba);
      }
      for (const version of [1, 2, 3]) {
        const key = tag + "-v" + version;
        await loadCase(
          key,
          layer(60, params, version === 1 ? {} : { operatorVersion: version }),
          file,
        );
        await check(key, metrics[version].rgba);
        if (tag === 56 && version === 3) {
          const saved = await save();
          assert.equal(saved.layers[0].operatorVersion, 3);
          await open(saved);
          await check("screenReopen", metrics[version].rgba);
        }
      }
    }
  }
  await verifyNamed(catalog,render,loadCase);
}

async function verifyNamed(catalog, render, loadCase, fixture = bytes) {
  const panels = JSON.parse(fs.readFileSync("qa/v101/palettes136.json"));
  const palette = () =>
    p.locator("[data-swatch]").evaluateAll((a) => a.map((x) => x.value));
  for (const r of panels) {
    const n = catalog
      .flatMap((r) => r.node.layers)
      .find((l) => l.slot === r.slot);
    const hash = sha(render(decode(fixture), graph([n])).data);
    await loadCase(r.instance, n);
    await check(r.instance, hash);
    assert.deepEqual(await palette(), r.colors.slice(0, r.count));
    assert.equal((await save()).layers[0].params.Palette, r.palette);
    if (r.palette === "Sunny") {
      if (fineScreen || faded143) {
        for (const count of [7, 8]) {
          const field = p.locator(
            'input[type=number][data-field="params.Colors"]',
          );
          await field.fill(String(count));
          await field.press("Enter");
          await p.waitForFunction(
            (k) => document.querySelectorAll("[data-swatch]").length === k,
            count,
          );
          await ready();
          const saved = await save();
          assert.equal(saved.layers[0].params.Palette, "Sunny");
          assert.equal(saved.layers[0].params.Colors, count);
          assert.deepEqual(await palette(), r.colors.slice(0, count));
          const changed = structuredClone(n);
          changed.params.Colors = count;
          const expected = sha(render(decode(fixture), graph([changed])).data);
          const result = await check("sunny" + count, expected);
          if (count === 7) assert.notEqual(result, hash);
          else assert.equal(result, hash);
          await open(saved);
          assert.deepEqual(await palette(), r.colors.slice(0, count));
          await check("sunnyReopen" + count, result);
        }
      }
      await p.locator("[data-swatch]").nth(1).fill("#128d48");
      await ready();
      const updated = await save();
      const expected = r.colors.slice(0, r.count);
      expected[1] = "#128d48";
      assert.equal(updated.layers[0].params.Palette, "Custom");
      assert.deepEqual(updated.layers[0].params.Swatches, expected);
      const edited = await check("edit");
      assert.notEqual(edited, hash);
      await p.click("#undo");
      await check("undo", hash);
      assert.equal((await save()).layers[0].params.Palette, "Sunny");
      updated.source.name = "custom.png";
      await open(updated);
      assert.deepEqual(await palette(), expected);
      await check("customReopened", edited);
    }
  }
}
async function verifyPairs() {
  const items = JSON.parse(fs.readFileSync(dir + "results.json"));
  assert.equal(items.length, 12);
  const loadCase = async (tag, file, g, hash) => {
    const data =
      "data:image/png;base64," + fs.readFileSync(file).toString("base64");
    await open(pack(g, { name: tag + ".png", data }));
    await check(tag, hash);
  };
  for (const x of items) {
    await loadCase(x.tag, x.src, graph([x.fresh]), x.after.rgba);
    if (x.tag === "13-ui7-chart") {
      const doc = await save();
      assert.deepEqual(doc.assets, {});
      await loadCase("previous", x.src, graph([x.old]), x.before.rgba);
      await open(doc);
      await check("reopen", x.after.rgba);
    }
  }
  const photo = items.find((x) => x.tag === "13-ui7-photo").src;
  const { fresh, metrics } = JSON.parse(
    fs.readFileSync(".private/cap134/results.json"),
  );
  await loadCase(
    "Crumpled",
    photo,
    graph([fresh]),
    metrics.find((x) => x.tag === "photo" && x.key === "full").after.rgba,
  );
  const { summary } = JSON.parse(
    fs.readFileSync(".private/cap132/results.json"),
  );
  for (const tag of ["Photo-Pink", "Towel"]) {
    const e = summary.find((x) => x.tag === tag);
    await loadCase(tag, photo, e.after.g, e.after.rgba);
  }
}
async function verifyCrumpled() {
  const { old, fresh, metrics } = JSON.parse(
    fs.readFileSync(dir + "results.json"),
  );
  const photo = fs.readFileSync(
    ".private/capture/crumpled134/raster-photo118.png",
  );
  const source = (name, b) => ({
    name: name + ".png",
    data: "data:image/png;base64," + b.toString("base64"),
  });
  const full = (tag) => metrics.find((r) => r.tag === tag && r.key === "full");
  await open(pack(graph([]), source("chart", bytes)));
  await p.click("#presets");
  await p.fill("#query", "Crumpled paper");
  await p.click('[data-key="p125"]');
  await p.waitForSelector("#layers [data-op=fold]");
  const result = await check("factory", full("chart").after.rgba);
  const doc = await save();
  const g = unpack(doc).g;
  assert.deepEqual(scanKeys(g), scanKeys(graph([fresh])));
  assert.equal(scanKeys(g).length, 1);
  assert.deepEqual(doc.assets, {});
  assert.deepEqual(
    g.layers[0].layers.map((n) => n.operatorVersion),
    [3, 4],
  );
  const preset = JSON.parse(await download("#savepreset"));
  assert.ok(!preset.assets);
  await p.reload();
  await ready();
  await open(doc);
  await check("reopen", result);
  await open(pack(graph([old]), source("legacy", bytes)));
  await check("legacy", full("chart").before.rgba);
  await open(pack(graph([]), source("holdout", photo)));
  await load("#loadpreset", preset);
  await p.waitForSelector("#layers [data-op=fold]");
  await check("photo", full("photo").after.rgba);
  const { summary } = JSON.parse(
    fs.readFileSync(".private/cap132/results.json"),
  );
  for (const tag of ["Photo-Pink", "Towel"]) {
    const entry = summary.find((r) => r.tag === tag);
    assert.equal(sha(decode(photo).data), entry.input);
    await open(pack(entry.after.g, source(tag, photo)));
    await check(tag, entry.after.rgba);
  }
}
try {
  await p.goto(
    web
      ? server.resolvedUrls.local[0]
      : new URL("../Raster.html", import.meta.url).href,
  );
  await ready();
  if (cap149) await verify149();
  else if (tone147 || hue148) await verifyTone();
  else if (mono146) await verifyMono();
  else if (vhs144) await verifyVhs();
  else if (faded143) await verifyPrefixes();
  else if (faded) await verifyFaded();
  else if (signed) await verifySigned();
  else if (grading) await verifyGrade();
  else if (apply) await verifyApply();
  else if (pairs) await verifyPairs();
  else if (crumpled) await verifyCrumpled();
  else await verifyPrior();
  assert.deepEqual(errors, []);
  if (web) {
    const other = JSON.parse(
      fs.readFileSync(
        dir +
          (cap149 || hue148 || tone147 || mono146 || vhs144 || faded143 || faded || signed || grading || apply || pairs || displacement || crumpled
            ? "offline.json"
            : "mix-offline.json"),
      ),
    );
    for (const tag of Object.keys(rows.memory))
      assert.equal(rows[tag], other[tag], tag);
  }
  fs.writeFileSync(
    dir +
      (cap149 || hue148 || tone147 || mono146 || vhs144 || faded143 || faded || signed || grading || apply || pairs || displacement || crumpled ? "" : "mix-") +
      (web ? "web.json" : "offline.json"),
    JSON.stringify(rows, null, 2),
  );
} catch (e) {
  console.log(
    errors,
    await p
      .locator("body")
      .innerText()
      .then((t) => t.slice(-440)),
  );
  throw e;
} finally {
  await browser.close();
  await server?.close();
}
