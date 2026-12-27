// Shift 0, Repeat 1. Each stop table bin is exactly 255/256 encoded
// luma units, i.e. 1020 units of the high limb. Clamp white to bin 255.
void main(){
  ivec4 p=ivec4(round(texelFetch(src,ivec2(gl_FragCoord.xy),0)*255.));
  ivec3 sum=add64(add64(product(0,p.r),product(1,p.g)),product(2,p.b));
  pixel=vec4(vec3(product(3,min(255,sum.x/1020))),float(p.a))/255.;
}
