// Negative control only: FP32 displacement failed the exact gate. Private inputs required.
import { chromium } from "playwright";
import { readFileSync as file } from "node:fs";
import { catalog } from "../app/src/recipes.js";
import { graph } from "../app/src/graph.js";
import { render } from "../app/src/render.js";
import { scanPass, fieldCache } from "../app/src/scanPass.js";
import { decodeMix } from "../scripts/capture/mixStock.js";
import { sha, png } from "../scripts/capture/paper.js";
const browser = await chromium.launch({ channel: "chrome" });
try {
  for (const [name, ref] of [
    ["disp130-grid", "paper towel print"],
    ["crumpled134", "crumpled paper"],
  ]) {
    const root = ".private/capture/" + name + "/",
      r = JSON.parse(file(root + "manifest.json")).cases.find((c) =>
        ["a36", "chartA"].includes(c.id),
      ),
      l = catalog
        .find((c) => c.ref === "preset:" + ref)
        .node.layers.find((l) => l.id === 44),
      w = 480,
      h = 320;
    if (sha(file(root + r.input.file)) !== r.input.sha256)
      throw Error("input SHA");
    const src = png(file(root + r.input.file), w, h);
    const stock = { [l.params.Scan]: await decodeMix(l.params.Scan.slice(13)) };
    const op = scanPass(l, w, h, stock);
    fieldCache()(op);
    const refBytes = render(src, graph([l]), null, stock).data;
    const page = await browser.newPage();
    const pack = (b) => Buffer.from(b).toString("base64");
    const result = await page.evaluate(
      ({ w, h, input, map, amount, js }) => {
        const gl = new OffscreenCanvas(w, h).getContext("webgl2", {
          antialias: false,
        });
        const renderer = gl.getParameter(
          gl.getExtension("WEBGL_debug_renderer_info").UNMASKED_RENDERER_WEBGL,
        );
        if (/swiftshader|software/i.test(renderer)) throw Error(renderer);
        const prog = gl.createProgram();
        function attach(kind, code) {
          const s = gl.createShader(kind);
          gl.shaderSource(s, code);
          gl.compileShader(s);
          if (!gl.getShaderParameter(s, gl.COMPILE_STATUS))
            throw Error(gl.getShaderInfoLog(s));
          gl.attachShader(prog, s);
        }
        attach(
          gl.VERTEX_SHADER,
          `#version 300 es
 void main(){gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0.,1.);}`,
        );
        attach(
          gl.FRAGMENT_SHADER,
          `#version 300 es
 precision highp float;
 precision highp int;
 uniform highp sampler2D src;
 uniform highp usampler2D field;
 uniform float amt;
 out vec4 rgba;
 vec3 tap(ivec2 xy){return round(255.*texelFetch(src,clamp(xy,ivec2(0),textureSize(src,0)-1),0).rgb);}
 vec3 sampleAt(vec2 p){
 ivec2 i=ivec2(floor(p));vec2 f=fract(p);
 return mix(mix(tap(i),tap(i+ivec2(1,0)),f.x),mix(tap(i+ivec2(0,1)),tap(i+ivec2(1)),f.x),f.y);}
 vec3 linearize(vec3 a){return mix(pow((a+14.025)/269.025,vec3(2.4)),a/3294.6,lessThanEqual(a,vec3(10.31475)));}
 void main(){
 ivec2 i=ivec2(gl_FragCoord.xy);vec2 n=vec2(textureSize(src,0));
 float z=float(texelFetch(field,i,0).r)/255.-.5;
 vec2 p=clamp(vec2(i)+n*.1*amt*z,vec2(0.),n-1.);
 vec2 border=min(p,n-1.-p)/n;
 float e=clamp(1.-min(n.x,n.y)/8.*min(border.x,border.y),0.,1.);
 float a=e*e*(3.-2.*e)/5.;
 vec3 c=sampleAt(p);
 if(a>0.){
 vec3 l=(1.-4.*a)*linearize(c)+a*(linearize(sampleAt(p-vec2(1,0)))+linearize(sampleAt(p+vec2(1,0)))+linearize(sampleAt(p-vec2(0,1)))+linearize(sampleAt(p+vec2(0,1))));
 c=255.*mix(1.055*pow(l,vec3(1./2.4))-.055,12.92*l,lessThanEqual(l,vec3(.0031308)));}
 rgba=vec4(roundEven(c)/255.,1.);}`,
        );
        gl.linkProgram(prog);
        if (!gl.getProgramParameter(prog, gl.LINK_STATUS))
          throw Error(gl.getProgramInfoLog(prog));
        gl.useProgram(prog);
        gl.disable(gl.DITHER);
        const bytes = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
        for (const [i, s] of [input, map].entries()) {
          gl.activeTexture(gl.TEXTURE0 + i);
          gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
          for (const key of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER])
            gl.texParameteri(gl.TEXTURE_2D, key, gl.NEAREST);
          gl.texImage2D(
            gl.TEXTURE_2D,
            0,
            i ? gl.R8UI : gl.RGBA8,
            w,
            h,
            0,
            i ? gl.RED_INTEGER : gl.RGBA,
            gl.UNSIGNED_BYTE,
            bytes(s),
          );
          gl.uniform1i(gl.getUniformLocation(prog, i ? "field" : "src"), i);
        }
        gl.uniform1f(gl.getUniformLocation(prog, "amt"), amount);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        const out = new Uint8Array(w * h * 4),
          ref = bytes(js);
        gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, out);
        if (gl.getError()) throw Error("GPU");
        const j = ref.findIndex((x, i) => x !== out[i]);
        return {
          renderer,
          changed: out.filter((x, i) => x !== ref[i]).length,
          first:
            j < 0
              ? null
              : [(j >> 2) % w, Math.floor(j / (w * 4)), j % 4, ref[j], out[j]],
        };
      },
      {
        w,
        h,
        input: pack(src.data),
        map: pack(op.field),
        amount: l.params.Amount,
        js: pack(refBytes),
      },
    );
    await page.close();
    console.log(
      JSON.stringify({
        name,
        field: sha(op.field),
        js: sha(refBytes),
        ...result,
      }),
    );
  }
} finally {
  await browser.close();
}
