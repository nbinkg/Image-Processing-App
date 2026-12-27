#version 300 es
precision highp float;
precision highp int;
uniform highp sampler2D src;
uniform highp usampler2D params;
out vec4 pixel;
void main(){
  ivec4 p=ivec4(round(texelFetch(src,ivec2(gl_FragCoord.xy),0)*255.));
  uvec3 v=uvec3(texelFetch(params,ivec2(p.r,0),0).r,
                texelFetch(params,ivec2(p.g,1),0).r,
                texelFetch(params,ivec2(p.b,2),0).r);
  pixel=vec4(vec3(v),float(p.a))/255.;
}
