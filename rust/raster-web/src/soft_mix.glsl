#version 300 es
precision highp float;
precision highp int;
uniform highp sampler2D src;
uniform highp usampler2D params;
out vec4 pixel;
// The 8 neighbours have combined weight 12. The center and this integer
// sum completely specify the opaque CPU result including its f64 tie cases.
void main(){
  ivec2 p=ivec2(gl_FragCoord.xy), hi=textureSize(src,0)-1;
  ivec3 center=ivec3(round(texelFetch(src,p,0).rgb*255.));
  ivec3 sum=ivec3(0);
  for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){
    if (x==0 && y==0) continue;
    ivec2 q=clamp(p+ivec2(x,y),ivec2(0),hi);
    ivec3 rgb=ivec3(round(texelFetch(src,q,0).rgb*255.));
    sum+=rgb*((2-abs(x))*(2-abs(y)));
  }
  uvec3 c=uvec3(texelFetch(params,ivec2(center.r,sum.r),0).r,
                texelFetch(params,ivec2(center.g,sum.g),0).r,
                texelFetch(params,ivec2(center.b,sum.b),0).r);
  pixel=vec4(vec3(c)/255.,1.);
}
