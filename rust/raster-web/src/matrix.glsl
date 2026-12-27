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
