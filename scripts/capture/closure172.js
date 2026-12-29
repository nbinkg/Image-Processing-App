// Local read-only native receipts. Never use exported RGBA as renderer input.
import fs from "node:fs";
import assert from "node:assert/strict";
import { createCanvas, ImageData } from "@napi-rs/canvas";
import { sha } from "./paper.js";
import { get, aba, matteStats } from "./closure170.js";
import { decodeMix } from "./mixStock.js";
import { graph } from "../../app/src/graph.js";
import { render } from "../../app/src/render.js";
import { resolveFactory } from "../../app/src/recipes.js";

const dir = ".private/cap172/";
const read = path => JSON.parse(fs.readFileSync(path));
const old = read("qa/v101/ledger171.json").capture.receipts.slice(0,7);
const layer = resolveFactory("preset:polaroid 600").node.layers.at(-1);
const scan = await decodeMix(layer.params.Scan.slice(13));
assert.equal(sha(scan.data),"49e1b582f61bdc9ca713c00655e2a6c141a5fef549d3d275879052428a8c8108");
const refs = [], rows = [], start = performance.now();
fs.mkdirSync(dir,{recursive:true});
function show(data,cut,background) {
  const out = new Uint8ClampedArray(data.subarray(0,1920*cut));
  for(let i=0;i<out.length;i+=4){
    for(let j=0;j<3;j++) out[i+j]=Math.round(background+(data[i+j]-background)*data[i+3]/255);
    out[i+3]=255;
  }
  return out;
}
for(const {batch,id} of [...old,{batch:"key172-d0",id:"cyan0"},{batch:"key172-d1",id:"cyan1"},{batch:"key172-photo",id:"factory1"}]){
  const {r,native,src,cut}=await get(batch,id,refs);
  const fresh=batch.startsWith("key172-");
  const state=r.readback, panel=state.panels[1];
  const [T,S,D]=panel.numbers.slice(4,7),cyan=id.startsWith("cyan");
  assert.deepEqual([r.target.ids,state.maskCount,state.frame,state.assets[1].sha,cut],
    [[1],0,"0:00.0",layer.params.Scan.slice(13),src.height===320?216:500]);
  const base=read(".private/capture/stock168-75/pink.json").panels[1];
  assert.deepEqual(panel,{...base,numbers:[100,1,.78,0,T,S,D,0,0],toggles:[id!=="75-ui1-keyoff",false]});
  if(!fresh){
    const {fresh:_,...pinned}=old.find(v=>v.id===id&&v.batch===batch);
    assert.deepEqual(refs.at(-1),pinned);
  }else{
    const probes=read(".private/capture/"+batch+"/aba.json");
    const stable=aba(cyan?probes.slice(1):probes);
    assert.equal(state.keyHex,cyan?"#00ffff":"#73ff00");
    assert.equal(stable[cyan?D:0],state.preview);
    if(cyan)assert.equal(probes[0].hashes[0],read(".private/capture/stock168-75/manifest.json").cases.find(x=>x.id==="75-ui1-chart").readback.preview);
  }
  const node=structuredClone(layer);
  Object.assign(node.params,{Key:cyan?"#00ffff":node.params.Key,KeyEnabled:panel.toggles[0],Tolerance:T,Softness:S,Despill:D});
  const out=render(src,graph([node]),null,{[node.params.Scan]:scan}).data;
  const {stats}=matteStats(native,out,cut);
  const im=createCanvas(960,cut*2+24),ctx=im.getContext("2d");
  ctx.fillStyle="#292929";ctx.fillRect(0,0,960,24);
  ctx.fillStyle="white";ctx.font="14px sans-serif";
  ctx.fillText("Effect.app   "+batch+" / "+id,8,17);
  ctx.fillText("Raster   Layer Mix v9     1:1",488,17);
  for(const [x,img] of [[0,native],[480,out]])for(const bg of [0,255])
    ctx.putImageData(new ImageData(show(img,cut,bg),480,cut),x,24+(bg?cut:0));
  fs.writeFileSync(dir+batch+"-"+id+".png",im.toBuffer("image/png"));
  rows.push({batch,id,params:[T,S,D],key:node.params.Key,typed:cyan,enabled:panel.toggles[0],rgba:sha(out),stats});
  console.log(batch,id,stats.black.mae.toFixed(5),stats.black.max,stats.white.max,stats.alphaMax);
}
fs.writeFileSync(dir+"results.json",JSON.stringify({refs,rows,ms:performance.now()-start},null,2));
