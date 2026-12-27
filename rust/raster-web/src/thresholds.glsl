// Rows 0..2 store signed products. Rows 3..5 store the smallest
// representable sum that reaches each output code, in ascending order.
int lookupCode(ivec3 sum,int row){
  int code=0;
  for(int bit=128;bit>0;bit>>=1){
    ivec3 d=carryDigits(sum-product(row,code+bit));
    if(d.x>=0) code+=bit;
  }
  return code;
}
void main(){
  ivec4 p=ivec4(round(texelFetch(src,ivec2(gl_FragCoord.xy),0)*255.));
  ivec3 sum=add64(add64(product(0,p.r),product(1,p.g)),product(2,p.b));
  ivec3 v=ivec3(lookupCode(sum,3),lookupCode(sum,4),lookupCode(sum,5));
  pixel=vec4(vec3(v),float(p.a))/255.;
}
