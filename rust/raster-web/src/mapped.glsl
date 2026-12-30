#version 300 es
precision highp float;
precision highp int;
uniform highp sampler2D src;
uniform highp usampler2D params;
out vec4 pixel;
int code(int x,int y){return int(texelFetch(params,ivec2(x,y),0).r);}
int signedOffset(int i){return code(i,0)+256*code(i,1)-32768;}
int reflectIndex(int a,int size){
  int end=size-1,n=max(1,end*2);
  int t=a+n*(1+abs(a)/n);
  return end-abs(t%n-end);
}
void main(){
  ivec2 xy=ivec2(gl_FragCoord.xy), size=textureSize(src,0);
  int n=code(0,2)+256*code(1,2), count=code(2,2);
  int slot=2*((xy.x/n+xy.y/n*((size.x+n-1)/n))%count);
  ivec2 shifted=ivec2(reflectIndex(xy.x+signedOffset(slot),size.x),reflectIndex(xy.y+signedOffset(slot+1),size.y));
  ivec2 d=min(min(xy%n,ivec2(n-1)-xy%n),size-1-xy);
  int i=min(d.x,d.y), k=code(3,2);
  ivec4 c=ivec4(round(texelFetch(src,shifted,0)*255.));
  if(i<k)c.rgb=ivec3(code(4,2),code(5,2),code(6,2));
  if(i==k)c.rgb=ivec3(code(c.r,3),code(c.g,4),code(c.b,5));
  pixel=vec4(c)/255.;
}
