#version 300 es
precision highp float;
precision highp int;
uniform highp sampler2D src;
uniform highp usampler2D params;
out vec4 pixel;
void main(){
  ivec2 p=ivec2(gl_FragCoord.xy);
  ivec3 c=ivec3(round(texelFetch(src,p,0).rgb*255.));
  uvec3 dst=uvec3(texelFetch(params,ivec2(c.r,p.x),0).r,
                  texelFetch(params,ivec2(c.g,p.x),0).g,
                  texelFetch(params,ivec2(c.b,p.x),0).b);
  pixel=vec4(vec3(dst)/255.,1.);
}
