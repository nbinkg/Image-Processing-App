// QA feasibility only. Isolated Normal 100% pass, opaque RGBA8 chart.
// WebGL2 readback is compared with CPU, never used for editor/export.
import { chromium } from "playwright";
import { createServer } from "vite";
import fs from "node:fs";
import { diagnosticChart } from "../scripts/capture/batch126.js";
import { png, sha } from "../scripts/capture/paper.js";
const server = await createServer({
  root: "app",
  server: { host: "127.0.0.1", watch: null, hmr: false },
});
const browser = await chromium.launch({ channel: "chrome" });
try {
  await server.listen();
  const page = await browser.newPage();
  await page.goto(server.resolvedUrls.local[0]);
  const src = png(diagnosticChart());
  const results = await page.evaluate(async (bytes) => {
    const { vertex } = await import("/src/gpu.js"),
      { gaussianWeights } = await import("/src/blur.js"),
      { render } = await import("/src/render.js"),
      { graph, layer } = await import("/src/graph.js");
    const input = {
      width: 512,
      height: 512,
      data: Uint8ClampedArray.from(atob(bytes), (v) => v.charCodeAt(0)),
    };
    const start = performance.now(),
      gl = new OffscreenCanvas(512, 512).getContext("webgl2", {
        antialias: false,
        depth: false,
      });
    if (!gl?.getExtension("EXT_color_buffer_float"))
      throw Error("float target unavailable");
    const program = gl.createProgram();
    for (const [type, code] of [
      [gl.VERTEX_SHADER, vertex],
      [
        gl.FRAGMENT_SHADER,
        `#version 300 es
precision highp float;
precision highp int;
uniform highp sampler2D src;
uniform float w[40];
uniform int n;
uniform ivec2 axis;
out vec4 outColor;
vec3 tap(ivec2 p){return texelFetch(src,clamp(p,ivec2(0),textureSize(src,0)-1),0).rgb;}
void main(){
 ivec2 p=ivec2(gl_FragCoord.xy);
 vec3 v=w[0]*tap(p);
 for(int i=1;i<n;i++)v+=w[i]*(tap(p-i*axis)+tap(p+i*axis));
 outColor=vec4(v,1.);
}`,
      ],
    ]) {
      const s = gl.createShader(type);
      gl.shaderSource(s, code);
      gl.compileShader(s);
      gl.attachShader(program, s);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS))
      throw Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    gl.disable(gl.DITHER);
    const u = (k) => gl.getUniformLocation(program, k);
    const textures = [gl.RGBA8, gl.RGBA32F, gl.RGBA8].map((format) => {
      const t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texStorage2D(gl.TEXTURE_2D, 1, format, 512, 512);
      for (const key of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER])
        gl.texParameteri(gl.TEXTURE_2D, key, gl.NEAREST);
      return t;
    });
    gl.bindFramebuffer(gl.FRAMEBUFFER, gl.createFramebuffer());
    const gpu = (Radius, Aspect) => {
      gl.bindTexture(gl.TEXTURE_2D, textures[0]);
      gl.texSubImage2D(
        gl.TEXTURE_2D,
        0,
        0,
        0,
        512,
        512,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        new Uint8Array(input.data.buffer),
      );
      for (let pass = 0; pass < 2; pass++) {
        const weights = Float32Array.from(
          gaussianWeights(Radius * Math.exp(pass ? -Aspect : Aspect)),
        );
        if (weights.length > 40) throw Error("outside pilot");
        gl.uniform1fv(u("w[0]"), weights);
        gl.uniform1i(u("n"), weights.length);
        gl.uniform2i(u("axis"), 1 - pass, pass);
        gl.bindTexture(gl.TEXTURE_2D, textures[pass]);
        gl.framebufferTexture2D(
          gl.FRAMEBUFFER,
          gl.COLOR_ATTACHMENT0,
          gl.TEXTURE_2D,
          textures[pass + 1],
          0,
        );
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
      const a = new Uint8Array(input.data.length);
      gl.readPixels(0, 0, 512, 512, gl.RGBA, gl.UNSIGNED_BYTE, a);
      if (gl.getError()) throw Error("GL draw/read failed");
      return a;
    };
    const setupMs = performance.now() - start,
      rows = [];
    for (const [Radius, Aspect] of [
      [14, 0],
      [2.97, 0],
      [4.31, -1.16],
    ]) {
      const g = graph([layer(72, { Radius, Aspect })]),
        row = { Radius, Aspect, cpu: [], gpu: [] };
      for (let i = 0; i < 6; i++) {
        const t = performance.now(),
          a = render(input, g).data,
          t1 = performance.now(),
          b = gpu(Radius, Aspect);
        row.gpu.push(performance.now() - t1);
        row.cpu.push(t1 - t);
        let max = 0,
          count = 0,
          alpha = 0;
        for (let j = 0; j < a.length; j++)
          if (a[j] !== b[j]) {
            count++;
            max = Math.max(max, Math.abs(a[j] - b[j]));
            if (j % 4 === 3) alpha++;
          }
        if (
          i &&
          (max !== row.max || count !== row.count || alpha !== row.alpha)
        )
          throw Error("unstable");
        Object.assign(row, { max, count, alpha });
      }
      rows.push(row);
    }
    return { setupMs, rows };
  }, Buffer.from(src.data).toString("base64"));
  Object.assign(results, { chrome: browser.version(), input: sha(src.data) });
  console.log(JSON.stringify(results));
  fs.mkdirSync(".private/cap127", { recursive: true });
  fs.writeFileSync(
    ".private/cap127/gpu.json",
    JSON.stringify(results, null, 2),
  );
} finally {
  await browser.close();
  await server.close();
}
