#version 300 es
precision highp float;
precision highp int;
uniform highp sampler2D src;
out vec4 pixel;
// Opaque full-strength [1,2,1]². No intermediate rounding or texture.
void main(){
  ivec2 p=ivec2(gl_FragCoord.xy), hi=textureSize(src,0)-1;
  ivec3 sum=ivec3(0);
  for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){
    ivec2 q=clamp(p+ivec2(x,y),ivec2(0),hi);
    ivec3 rgb=ivec3(round(texelFetch(src,q,0).rgb*255.));
    sum+=rgb*((2-abs(x))*(2-abs(y)));
  }
  pixel=vec4(roundEven(vec3(sum)/16.)/255.,1.);
}
