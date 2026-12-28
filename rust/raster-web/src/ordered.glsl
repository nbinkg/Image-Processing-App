#version 300 es
precision highp float;
precision highp int;
uniform highp sampler2D src;
uniform highp isampler2D params;
out vec4 pixel;

// Per-channel squared distances are nonnegative binary64 values, high
// word first. Keep the JS order and round after BOTH additions. This only
// handles zero and finite normal positive values from the distance table.
bool less64(uvec2 a, uvec2 b) {
  return a.x < b.x || (a.x == b.x && a.y < b.y);
}
uvec2 significand(uvec2 a) {
  return uvec2((((a.x & 0xfffffu) | 0x100000u) << 3u) | (a.y >> 29u), a.y << 3u);
}
// Align mantissas with guard, round and sticky bits. No shifts by 32.
uvec2 alignRight(uvec2 a, uint n) {
  if (n == 0u) return a;
  if (n == 32u) return uvec2(0u, a.x | uint(a.y != 0u));
  if (n > 32u) return uvec2(0u, (a.x >> (n - 32u)) |
      uint(((a.x << (64u - n)) | a.y) != 0u));
  return uvec2(a.x >> n, (a.y >> n) | (a.x << (32u - n)) |
      uint((a.y << (32u - n)) != 0u));
}
uvec2 add64(uvec2 a, uvec2 b) {
  if (less64(a,b)) { uvec2 tmp=a; a=b; b=tmp; }
  uint exponent=a.x >> 20u;
  uint gap=exponent - (b.x >> 20u);
  if (b.x == 0u || gap > 53u) return a;
  uvec2 x=significand(a), s=x + alignRight(significand(b),gap);
  s.x+=uint(s.y < x.y);
  if (s.x >= 0x1000000u) {
    s=alignRight(s,1u);
    exponent++;
  }
  uint tail=s.y & 7u;
  uvec2 outBits=uvec2(((exponent-1u)<<20u)+(s.x>>3u), (s.x<<29u)|(s.y>>3u));
  if (tail > 4u || (tail == 4u && (outBits.y & 1u) != 0u)) {
    outBits.y++;
    outBits.x+=uint(outBits.y==0u);
  }
  return outBits;
}
ivec3 tap(ivec2 p) {
  return ivec3(round(texelFetch(src,min(p,textureSize(src,0)-1),0).rgb*255.));
}
uvec4 terms(int phase,int k,int pair,int code) {
  int row=((phase*3+k)*2+pair)*4+(code>>8);
  return uvec4(texelFetch(params,ivec2(code&255,row),0));
}
void main(){
  ivec2 cell=ivec2(gl_FragCoord.xy)/4;
  ivec2 c=cell*4+1;
  ivec3 sums=tap(c)+tap(c+ivec2(1,0))+tap(c+ivec2(0,1))+tap(c+ivec2(1,1));
  int phase=(cell.x&3)+4*(cell.y&3);
  int index=0;
  uvec2 best=uvec2(0x7ff00000u,0u);
  for(int i=0;i<2;i++){
    uvec4 r=terms(phase,0,i,sums.r),g=terms(phase,1,i,sums.g),b=terms(phase,2,i,sums.b);
    uvec2 a=add64(add64(r.xy,g.xy),b.xy);
    uvec2 d=add64(add64(r.zw,g.zw),b.zw);
    if(less64(a,best)){index=2*i;best=a;}
    if(less64(d,best)){index=2*i+1;best=d;}
  }
  pixel=vec4(vec3(texelFetch(params,ivec2(index,384),0).rgb)/255.,1.);
}
