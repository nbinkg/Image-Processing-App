// Diagnostic only. A single byte mismatch disqualifies the f32 shader.
// Run separately from the shipping WebGL programs on the target hardware.
import { chromium } from "playwright";
import assert from "node:assert/strict";
import { gaussianWeights } from "../app/src/blur.js";
import { graph, layer } from "../app/src/graph.js";
import { render } from "../app/src/render.js";
import { sha } from "../scripts/capture/paper.js";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage();
  const width = 511,
    height = 509,
    pixels = width * height;
  const data = new Uint8ClampedArray(pixels * 4);
  let seed = 127;
  for (let i = 0; i < data.length; i += 4) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    data.set([seed >>> 24, (seed >>> 16) & 255, (seed >>> 8) & 255, 255], i);
  }
  const Radius = 3,
    weights = [...gaussianWeights(Radius)];
  const ref = render(
    { data, width, height },
    graph([layer(72, { Radius })]),
  ).data;
  const info = await page.evaluate(
    ({ w, h, k, input, expected }) => {
      const gl = new OffscreenCanvas(1, 1).getContext("webgl2", {
        antialias: false,
      });
      const renderer = gl.getParameter(
        gl.getExtension("WEBGL_debug_renderer_info").UNMASKED_RENDERER_WEBGL,
      );
      const max = Math.min(
        gl.getParameter(gl.MAX_TEXTURE_SIZE),
        ...gl.getParameter(gl.MAX_VIEWPORT_DIMS),
      );
      const fits = (x, y) =>
        Math.max(x, y) <= max && x * y * 24 <= 96 * 1024 * 1024;
      if (
        !gl.getExtension("EXT_color_buffer_float") ||
        !fits(w, h) ||
        /unknown|swiftshader|software/i.test(renderer)
      )
        throw Error(renderer);
      gl.disable(gl.DITHER);
      gl.viewport(0, 0, w, h);
      const tex = (fmt) => {
        const t = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, t);
        for (const key of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER])
          gl.texParameteri(gl.TEXTURE_2D, key, gl.NEAREST);
        gl.texStorage2D(gl.TEXTURE_2D, 1, fmt, w, h);
        return t;
      };
      const bytes = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
      let src = tex(gl.RGBA8);
      gl.texSubImage2D(
        gl.TEXTURE_2D,
        0,
        0,
        0,
        w,
        h,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        bytes(input),
      );
      gl.bindFramebuffer(gl.FRAMEBUFFER, gl.createFramebuffer());
      for (const vertical of [false, true]) {
        const dest = tex(vertical ? gl.RGBA8 : gl.RGBA32F);
        gl.framebufferTexture2D(
          gl.FRAMEBUFFER,
          gl.COLOR_ATTACHMENT0,
          gl.TEXTURE_2D,
          dest,
          0,
        );
        if (
          gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE
        )
          throw Error("incomplete FBO");
        const prog = gl.createProgram();
        for (const [kind, source] of [
          [
            gl.VERTEX_SHADER,
            `#version 300 es
 void main(){gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0.,1.);}`,
          ],
          [
            gl.FRAGMENT_SHADER,
            `#version 300 es
 precision highp float;
 precision highp int;
 uniform highp sampler2D src;
 uniform float coeff[${k.length}];
 out vec4 rgba;
 vec3 tap(ivec2 xy){
   vec3 v=texelFetch(src,clamp(xy,ivec2(0),textureSize(src,0)-1),0).rgb;
   return ${vertical ? "v" : "round(v*255.)"};
 }
 void main(){
   ivec2 p=ivec2(gl_FragCoord.xy),d=ivec2(${vertical ? "0,1" : "1,0"});
   vec3 sum=tap(p)*coeff[0];
   for(int i=1;i<${k.length};i++)sum+=(tap(p-i*d)+tap(p+i*d))*coeff[i];
   rgba=vec4(${vertical ? "roundEven(sum)/255." : "sum"},1.);
 }`,
          ],
        ]) {
          const s = gl.createShader(kind);
          gl.shaderSource(s, source);
          gl.compileShader(s);
          gl.attachShader(prog, s);
          if (!gl.getShaderParameter(s, gl.COMPILE_STATUS))
            throw Error(gl.getShaderInfoLog(s));
        }
        gl.linkProgram(prog);
        if (!gl.getProgramParameter(prog, gl.LINK_STATUS))
          throw Error(gl.getProgramInfoLog(prog));
        gl.useProgram(prog);
        gl.uniform1fv(
          gl.getUniformLocation(prog, "coeff[0]"),
          new Float32Array(k),
        );
        gl.bindTexture(gl.TEXTURE_2D, src);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        src = dest;
      }
      const out = new Uint8Array(w * h * 4);
      gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, out);
      if (gl.getError()) throw Error("WebGL error");
      const js = bytes(expected),
        j = out.findIndex((v, i) => js[i] !== v);
      return {
        renderer,
        max,
        fits4K: fits(3840, 2160),
        fits1080: fits(1920, 1080),
        different: out.reduce((n, v, i) => n + (js[i] !== v), 0),
        first:
          j < 0
            ? null
            : [(j >> 2) % w, Math.floor(j / 4 / w), j % 4, js[j], out[j]],
      };
    },
    {
      w: width,
      h: height,
      k: weights,
      input: Buffer.from(data).toString("base64"),
      expected: Buffer.from(ref).toString("base64"),
    },
  );
  assert.equal(info.fits4K, false);
  console.log(
    JSON.stringify({
      width,
      height,
      Radius,
      source: sha(data),
      js: sha(ref),
      ...info,
    }),
  );
} finally {
  await browser.close();
}
