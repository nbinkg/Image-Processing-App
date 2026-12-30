#version 300 es
precision highp float;
precision highp int;
uniform highp sampler2D src;
uniform highp usampler2D params;
out vec4 pixel;
int code(int x,int y){return int(texelFetch(params,ivec2(x,y),0).r);}
void main(){
  ivec2 xy=ivec2(gl_FragCoord.xy);
  int n=code(0,0);
  ivec2 local=xy%n;
  int row=1+local.y*n+local.x;
  ivec2 center=min(xy-local+(n+1)/2,textureSize(src,0)-1);
  ivec3 c=ivec3(round(texelFetch(src,center,0).rgb*255.));
  ivec3 rgb=code(0,row)==1 ? ivec3(code(1,0),code(2,0),code(3,0))
    : ivec3(code(c.r,row),code(c.g,row),code(c.b,row));
  pixel=vec4(vec3(rgb),255.)/255.;
}
