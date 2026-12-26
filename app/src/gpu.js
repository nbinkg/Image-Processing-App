// Draft-only pass over straight RGBA8. CPU remains authoritative for lossless output.
import { mappedGrid } from "./accelerate.js";
import { pupil } from "./blur.js";
export const vertex = `#version 300 es
void main(){gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0.,1.);}`;
const source = `#version 300 es
precision highp float;
precision highp int;
uniform highp sampler2D image;
out vec4 pixel;
`;
const grid =
  source +
  `
uniform int pitch,cols,total;
uniform ivec2 shift[64];
uniform vec4 ink;
void main(){
 ivec2 p=ivec2(gl_FragCoord.xy),size=textureSize(image,0),tile=p/pitch;
 ivec2 edge=min(min(p%pitch,pitch-1-p%pitch),size-1-p);
 float f=clamp(ink.a*.5-float(min(edge.x,edge.y)),0.,1.);
 ivec2 q=p+shift[(tile.y*cols+tile.x)%total],period=max(size*2-2,ivec2(1));
 ivec2 uv=size-1-abs((q+period*128)%period-(size-1));
 vec4 c=texelFetch(image,uv,0);
 float a=c.a*(1.-f)+f;
 pixel=vec4(a==0.?vec3(0.):mix(c.rgb*c.a,ink.rgb,f)/a,a);
}`;
const dof =
  source +
  `
uniform vec3 taps[448];
uniform int count,shape;
uniform vec4 focus,pose;
void main(){
 ivec2 size=textureSize(image,0),p=ivec2(gl_FragCoord.xy);
 vec4 c=texelFetch(image,p,0);
 vec2 q=vec2(p)-focus.xy;
 vec2 r=vec2(dot(q,pose.xy)/pose.z,dot(q,vec2(-pose.y,pose.x)));
 float dist=shape==1?abs(r.y):shape==2?max(abs(r.x),abs(r.y)):length(r);
 float f=clamp((dist/float(min(size.x,size.y))-focus.z)/focus.w,0.,1.);
 vec4 sum=vec4(0.);
 if(f>0.)for(int i=0;i<count;i++){
 vec4 t=texelFetch(image,clamp(p+ivec2(taps[i].xy),ivec2(0),size-1),0);
 sum+=vec4(t.rgb,1.)*t.a*taps[i].z;
 }
 pixel=vec4(sum.w>0.?mix(c.rgb,roundEven(sum.rgb/sum.w*255.)/255.,f):c.rgb,c.a);
}`;
export function draftGPU() {
  let gl,
    last,
    tex,
    programs = {},
    disabled = new Set();
  return (d, w, h, p, id) => {
    const config = id === 35 && mappedGrid(w, h, p);
    if (
      disabled.has(id) ||
      (!config &&
        (id !== 66 || !p.Strength || p.PreviewFocus || p.PreviewAperture))
    )
      return;
    try {
      if (!gl) {
        gl = new OffscreenCanvas(w, h).getContext("webgl2", {
          premultipliedAlpha: false,
          antialias: false,
          depth: false,
        });
        if (!gl) {
          disabled.add(id);
          return;
        }
        gl.disable(gl.DITHER);
        tex = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, tex);
        for (let k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER])
          gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST);
      }
      if (gl.isContextLost()) {
        gl = null;
        programs = {};
        last = null;
        return;
      }
      if (gl.canvas.width !== w || gl.canvas.height !== h) {
        gl.canvas.width = w;
        gl.canvas.height = h;
        last = null;
      }
      gl.viewport(0, 0, w, h);
      if (!programs[id]) {
        const prog = gl.createProgram();
        for (let [type, src] of [
          [gl.VERTEX_SHADER, vertex],
          [gl.FRAGMENT_SHADER, config ? grid : dof],
        ]) {
          const shader = gl.createShader(type);
          gl.shaderSource(shader, src);
          gl.compileShader(shader);
          gl.attachShader(prog, shader);
          gl.deleteShader(shader);
        }
        gl.linkProgram(prog);
        if (!gl.getProgramParameter(prog, gl.LINK_STATUS))
          throw Error(gl.getProgramInfoLog(prog));
        programs[id] = prog;
      }
      const prog = programs[id],
        u = (k) => gl.getUniformLocation(prog, k);
      gl.useProgram(prog);
      if (last !== d) {
        gl.texImage2D(
          gl.TEXTURE_2D,
          0,
          gl.RGBA8,
          w,
          h,
          0,
          gl.RGBA,
          gl.UNSIGNED_BYTE,
          new Uint8Array(d.buffer, d.byteOffset, d.byteLength),
        );
        last = d;
      }
      if (config) {
        gl.uniform1i(u("pitch"), config.pitch);
        gl.uniform1i(u("cols"), config.columns);
        gl.uniform1i(u("total"), config.shifts.length);
        gl.uniform2iv(u("shift[0]"), config.shifts.flat());
        gl.uniform4f(u("ink"), ...config.ink.map((x) => x / 255), p.Stroke);
      } else {
        const taps = pupil(p);
        gl.uniform3fv(u("taps[0]"), taps.flat());
        gl.uniform1i(u("count"), taps.length);
        gl.uniform1i(
          u("shape"),
          p.Focus === "Band" ? 1 : p.Focus === "Rectangle" ? 2 : 0,
        );
        gl.uniform4f(
          u("focus"),
          p.CenterX * w,
          p.CenterY * h,
          p.Radius,
          Math.max(0.001, p.Feather),
        );
        gl.uniform4f(
          u("pose"),
          Math.cos((p.Rotation * Math.PI) / 180),
          Math.sin((p.Rotation * Math.PI) / 180),
          p.Aspect,
          0,
        );
      }
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      const out = new Uint8Array(d.length);
      gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, out);
      if (gl.getError() !== gl.NO_ERROR || gl.isContextLost())
        throw Error("GPU readback");
      return new Uint8ClampedArray(out.buffer);
    } catch (e) {
      if (!gl?.isContextLost()) disabled.add(id);
      last = null;
      console.warn("Draft CPU fallback", e.message);
    }
  };
}
