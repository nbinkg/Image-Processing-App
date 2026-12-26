// Explicit QA backend, never installed by the editor or the export worker.
// Only accepts an isolated, current three-node segment. CPU is authoritative.
import { vertex } from "./gpu.js";
import { core } from "./core.js";

const fragment = `#version 300 es
precision highp float;
precision highp int;
uniform highp sampler2D original, stage;
uniform int pass, whole;
uniform float fraction, divisor, opacity;
uniform ivec2 axis;
uniform highp uvec2 lut[256];
out vec4 pixel;
vec3 curve(vec3 v,int channel) {
  ivec3 i=ivec3(clamp(roundEven(v),0.,255.));
  return vec3(lut[i.r][channel]&255u,(lut[i.g][channel]>>8u)&255u,(lut[i.b][channel]>>16u)&255u);
}
vec4 tap(ivec2 p,int j){
 return texelFetch(stage,clamp(p+axis*j,ivec2(0),textureSize(stage,0)-1),0);
}
void main(){
 ivec2 p=ivec2(gl_FragCoord.xy);
 if(pass==1){
   vec4 sum=tap(p,0);
   for(int i=1;i<=3;i++){
     if(i>whole)break;
     sum+=tap(p,-i)+tap(p,i);
   }
   pixel=(sum+fraction*(tap(p,-whole-1)+tap(p,whole+1)))/divisor;
   return;
 }
 vec4 src=roundEven(texelFetch(original,p,0)*255.);
 vec3 base=curve(src.rgb,0)*src.a;
 if(pass==0){ pixel=vec4(base/255.,src.a);return; }
 vec4 q=texelFetch(stage,p,0);
 float a=roundEven(q.a);
 vec3 blur=a>0.?roundEven(q.rgb*255./q.a):vec3(0.);
 // Keep hundredths as integer weights until division. A float 0.23
 // otherwise nudges exact half-byte ties across the second curve.
 float total=(100.-opacity)*src.a+opacity*a;
 float alpha=total/100.;
 vec3 color=roundEven(alpha)>0.? ((100.-opacity)*base+opacity*(blur*a))/total : vec3(0.);
 pixel=vec4(curve(color,1),roundEven(alpha))/255.;
}`;

function table(layers) {
  // Reuse the CPU curve evaluator, including intermediate byte rounding.
  const ramp = Uint8ClampedArray.from({ length: 1024 }, (_, i) =>
    i % 4 === 3 ? 255 : i >> 2,
  );
  const lut = new Uint32Array(512);
  for (const [j, node] of [layers[0], layers[2]].entries()) {
    const d = core(2, ramp, 256, 1, node.params);
    for (let i = 0; i < 256; i++)
      lut[2 * i + j] = d[4 * i] | (d[4 * i + 1] << 8) | (d[4 * i + 2] << 16);
  }
  return lut;
}

export function curveBlurPilot(gl) {
  let program,
    fbo,
    images = [],
    width,
    height,
    failed = false;
  function accepts(layers) {
    if (!gl || failed || gl.isContextLost() || layers.length !== 3)
      return false;
    if (
      layers.some(
        (l, i) =>
          l.id !== [2, 72, 2][i] ||
          !l.enabled ||
          l.opacity !== 1 ||
          l.masks.length ||
          l.blend !== "Normal" ||
          l.legacy9 ||
          l.legacy10 ||
          l.archived ||
          l.operatorVersion !== undefined, // CAP126 boxes only, never Gaussian v2.
      )
    )
      return false;
    const p = layers[1].params;
    return (
      p.Radius >= 1 &&
      p.Radius <= 3 &&
      p.Aspect === 0 &&
      p.BlurOpacity > 0 &&
      Math.round(p.BlurOpacity * 100) / 100 === p.BlurOpacity &&
      p.InternalBlend === "Normal" &&
      [layers[0], layers[2]].every(
        ({ params: q }) =>
          q.Interpolation === "Natural" &&
          q.ApplyMode === "Normal" &&
          ["Master", "Red", "Green", "Blue"].some(
            (k) => q[k].length !== 2 || q[k].some(([x, y]) => x !== y),
          ),
      )
    );
  }
  function dispose() {
    for (const tex of images) gl.deleteTexture(tex);
    images = [];
    if (program) gl.deleteProgram(program);
    if (fbo) gl.deleteFramebuffer(fbo);
    failed = true;
  }
  function setup(w, h) {
    if (!program) {
      if (!gl.getExtension("EXT_color_buffer_float"))
        throw Error("Float target unavailable");
      program = gl.createProgram();
      for (const [type, src] of [
        [gl.VERTEX_SHADER, vertex],
        [gl.FRAGMENT_SHADER, fragment],
      ]) {
        const shader = gl.createShader(type);
        gl.shaderSource(shader, src);
        gl.compileShader(shader);
        gl.attachShader(program, shader);
        gl.deleteShader(shader);
      }
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS))
        throw Error(gl.getProgramInfoLog(program));
      gl.useProgram(program);
      gl.disable(gl.DITHER);
      fbo = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.uniform1i(u("original"), 0);
      gl.uniform1i(u("stage"), 1);
    }
    if (w === width && h === height) return;
    for (const tex of images) gl.deleteTexture(tex);
    width = w;
    height = h;
    gl.viewport(0, 0, w, h);
    images = [gl.RGBA8, gl.RGBA32F, gl.RGBA32F, gl.RGBA8].map((format) => {
      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texStorage2D(gl.TEXTURE_2D, 1, format, w, h);
      for (const param of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER])
        gl.texParameteri(gl.TEXTURE_2D, param, gl.NEAREST);
      return tex;
    });
  }
  const u = (name) => gl.getUniformLocation(program, name);
  function run(d, w, h, layers) {
    try {
      setup(w, h);
      const { Radius: r, BlurOpacity: f } = layers[1].params;
      gl.uniform2uiv(u("lut[0]"), table(layers));
      gl.uniform1i(u("whole"), Math.floor(r));
      gl.uniform1f(u("fraction"), r % 1);
      gl.uniform1f(u("divisor"), 2 * r + 1);
      gl.uniform1f(u("opacity"), Math.round(f * 100));
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, images[0]);
      gl.texSubImage2D(
        gl.TEXTURE_2D,
        0,
        0,
        0,
        w,
        h,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        new Uint8Array(d.buffer, d.byteOffset, d.byteLength),
      );
      gl.activeTexture(gl.TEXTURE1);
      const draw = (pass, input, output) => {
        gl.bindTexture(gl.TEXTURE_2D, images[input]);
        gl.framebufferTexture2D(
          gl.FRAMEBUFFER,
          gl.COLOR_ATTACHMENT0,
          gl.TEXTURE_2D,
          images[output],
          0,
        );
        if (
          gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE
        )
          throw Error("Incomplete target");
        gl.uniform1i(u("pass"), pass);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      };
      draw(0, 0, 1);
      for (let i = 0; i < 3; i++) {
        gl.uniform2i(u("axis"), 1, 0);
        draw(1, 1, 2);
        gl.uniform2i(u("axis"), 0, 1);
        draw(1, 2, 1);
      }
      draw(2, 1, 3);
      const bytes = new Uint8Array(d.length);
      gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, bytes);
      if (gl.isContextLost() || gl.getError() !== gl.NO_ERROR)
        throw Error("Invalid GL result");
      return new Uint8ClampedArray(bytes.buffer);
    } catch (e) {
      dispose();
      return undefined;
    }
  }
  return { accepts, run, dispose };
}
