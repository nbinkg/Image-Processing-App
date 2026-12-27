#version 300 es
precision highp float;
precision highp int;
uniform highp sampler2D src;
uniform highp isampler2D params;
out vec4 pixel;
// Each coefficient * byte is pre-rounded in f64. Store as signed Q60
// (high integer in 1/1024, then two base-2^25 limbs). This covers every
// nonzero product for |coefficient| in [1/128,2], plus exact zero.
// Round the sum after EACH addition to the nearest binary64 value.
const int RADIX=33554432;
ivec3 carryDigits(ivec3 x){
  x.y+=x.z>>25; x.z&=RADIX-1;
  x.x+=x.y>>25; x.y&=RADIX-1;
  return x;
}
ivec3 add64(ivec3 a, ivec3 b){
  ivec3 t=carryDigits(a+b);
  int mag=t.x<0 ? -t.x-int(t.y!=0||t.z!=0) : t.x;
  // floor(log2(mag)) - 2 significant bits to discard. mag < 2^22.
  int bits=int(floatBitsToUint(float(mag))>>23u)-129;
  if(bits<=0) return t;
  int stepSize=1<<bits, tail=t.z&(stepSize-1);
  t.z-=tail;
  if(tail*2>stepSize || (tail*2==stepSize && (t.z&stepSize)!=0))
    t.z+=stepSize;
  return carryDigits(t);
}
ivec3 product(int row,int code){
  return texelFetch(params,ivec2(code,row),0).xyz;
}
float channel(int k, ivec3 c){
  ivec3 v=add64(product(9+k,255),product(k*3,c.r));
  v=add64(v,product(k*3+1,c.g));
  v=add64(v,product(k*3+2,c.b));
  int i=v.x>>10, t=v.x&1023;
  if(t>512 || (t==512 && (v.y!=0||v.z!=0||(i&1)==1))) i++;
  return float(clamp(i,0,255));
}
void main(){
  ivec4 p=ivec4(round(texelFetch(src,ivec2(gl_FragCoord.xy),0)*255.));
  pixel=vec4(channel(0,p.rgb),channel(1,p.rgb),channel(2,p.rgb),float(p.a))/255.;
}
