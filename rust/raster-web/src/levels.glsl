#version 300 es
precision highp float;
precision highp int;
uniform highp sampler2D src;
uniform highp usampler2D params;
out vec4 pixel;
void main(){
  ivec4 p=ivec4(round(texelFetch(src,ivec2(gl_FragCoord.xy),0)*255.));
  int l=p.r+2*p.g+p.b;
  uvec3 v=uvec3(texelFetch(params,ivec2(p.r,l),0).r,
                texelFetch(params,ivec2(p.g,l),0).r,
                texelFetch(params,ivec2(p.b,l),0).r);
  pixel=vec4(vec3(v),float(p.a))/255.;
}
