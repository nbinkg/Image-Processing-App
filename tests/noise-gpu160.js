// Bounded hardware probe only. Never included in the app. Restrict the
// shader to the radius-one branch with the exact host weights and tables.
import { chromium } from "playwright";
import { graph, layer } from "../app/src/graph.js";
import { noiseParameters } from "../app/src/tone.js";
import { render } from "../app/src/render.js";
import { sha } from "../scripts/capture/paper.js";
import { checks160 } from "./noise160.js";
import assert from "node:assert/strict";
const s = await checks160("fp32-probe"),
  l = layer(76, { Amount: 3, Size: 0.5, Chroma: 0.46, Floor: 0.02 });
const js = render(s, graph([l])).data;
assert.equal(
  sha(s.data),
  "dc05284eff6d7e39336e6beff104f197c287669bf7a62d5b3ffc5fa2d8190fd7",
);
assert.equal(
  sha(js),
  "7c39c76a35140616a5ad1ade195f3e0d2225ec80ab3311e449f9c2fe01dca22e",
);
const params = noiseParameters(l.params, s.width, s.height);
assert.equal(params.length, 1805);
const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage();
  const trial = await page.evaluate(
    ({ width, height, source, ref, params }) => {
      const gl = new OffscreenCanvas(width, height).getContext("webgl2", {
        antialias: false,
        depth: false,
        alpha: false,
      });
      const renderer = gl.getParameter(
        gl.getExtension("WEBGL_debug_renderer_info").UNMASKED_RENDERER_WEBGL,
      );
      if (/software|swiftshader|llvmpipe/i.test(renderer))
        throw Error(renderer);
      const program = gl.createProgram();
      function attach(k, s) {
        const shader = gl.createShader(k);
        gl.shaderSource(shader, s);
        gl.compileShader(shader);
        if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS))
          throw Error(gl.getShaderInfoLog(shader));
        gl.attachShader(program, shader);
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
 uniform highp sampler2D lut;
 out vec4 rgba;
 float at(int i){return texelFetch(lut,ivec2(i,0),0).r;}
 vec4 grain(ivec2 p){
   uvec4 a=uvec4(uint(p.x)*1597334677u ^ uint(p.y)*3812015801u) ^ ((uvec4(uint(at(2)))+uvec4(1,2,3,4))*2798796415u);
   a=(a^(a>>16u))*0x7feb352du;
   a=(a^(a>>15u))*0x846ca68bu;
   return vec4(ivec4(a^(a>>16u)^0x80000000u))/4294967296.;
 }
 float code(float x){
   int v=0;
   for(int k=128;k>0;k>>=1)if(x>=at(265+v+k-1))v+=k;
   return float(v)/255.;
 }
 void main(){
   ivec2 p=ivec2(gl_FragCoord.xy);
   ivec3 c=ivec3(round(texelFetch(src,p,0).rgb*255.));
   vec4 f=vec4(0);
   for(int y=-1;y<=1;y++){
    vec4 row=vec4(0);
    for(int x=-1;x<=1;x++)row+=grain(p+ivec2(x,y))*at(1803+x);
    f+=row*at(1803+y);
   }
   vec4 b=vec4(at(5),vec3(at(7))),d=vec4(at(6),vec3(at(8)));
   f=f*(b+d*f*f);
   vec3 v=at(3)*f.xxx+at(4)*f.yzw;
   float z=at(777+int(floor(dot(vec3(c),vec3(.2126,.7152,.0722))*(1024./255.)+.5)));
   for(int j=0;j<3;j++)v[j]=code(at(9+c[j])+at(521+c[j])*z*v[j]);
   rgba=vec4(v,1.);
 }`,
      );
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS))
        throw Error(gl.getProgramInfoLog(program));
      gl.useProgram(program);
      gl.disable(gl.DITHER);
      const unpack = (x) => Uint8Array.from(atob(x), (c) => c.charCodeAt(0));
      for (let i = 0; i < 2; i++) {
        gl.activeTexture(gl.TEXTURE0 + i);
        gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
        for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER])
          gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST);
        if (i === 0)
          gl.texImage2D(
            gl.TEXTURE_2D,
            0,
            gl.RGBA8,
            width,
            height,
            0,
            gl.RGBA,
            gl.UNSIGNED_BYTE,
            unpack(source),
          );
        else
          gl.texImage2D(
            gl.TEXTURE_2D,
            0,
            gl.R32F,
            params.length,
            1,
            0,
            gl.RED,
            gl.FLOAT,
            Float32Array.from(params),
          );
        gl.uniform1i(gl.getUniformLocation(program, i ? "lut" : "src"), i);
      }
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      const a = unpack(ref),
        b = new Uint8Array(a.length);
      gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, b);
      if (gl.getError()) throw Error("GL readback");
      const i = a.findIndex((v, i) => v !== b[i]);
      return {
        renderer,
        width,
        height,
        changed: a.filter((v, i) => v !== b[i]).length,
        first:
          i === -1
            ? null
            : [
                (i >> 2) % width,
                Math.floor(i / (4 * width)),
                i % 4,
                a[i],
                b[i],
              ],
      };
    },
    {
      width: s.width,
      height: s.height,
      params,
      source: Buffer.from(s.data).toString("base64"),
      ref: Buffer.from(js).toString("base64"),
    },
  );
  console.log(
    JSON.stringify({
      ...trial,
      state: l.params,
      source: sha(s.data),
      oracle: sha(js),
    }),
  );
} finally {
  await browser.close();
}
