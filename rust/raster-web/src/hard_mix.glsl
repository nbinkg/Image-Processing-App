#version 300 es
precision highp float;
precision highp int;
uniform highp sampler2D src;
uniform highp usampler2D field;
uniform highp usampler2D gates;
out vec4 pixel;

void main(){
  ivec2 p=ivec2(gl_FragCoord.xy);
  ivec3 a=ivec3(round(texelFetch(src,p,0).rgb*255.));
  ivec4 t=ivec4(texelFetch(field,p,0));
  int row=t.a;
  if(row!=0){
    row+=255*(t.r>>4);
    t.r &= 15;
  }
  ivec3 d=ivec3(255)-a;
  bool nearWhite=all(lessThan(d,ivec3(4,2,9)));
  int base=18*d.r+9*d.g+d.b;
  uvec3 outCode;
  for(int c=0;c<3;c++){
    int code=nearWhite ? base+72*c : a[c];
    uvec4 options=texelFetch(gates,ivec2(code,row),0);
    outCode[c]=options[(nearWhite?2:0)+(a[c]>=t[c]?1:0)];
  }
  pixel=vec4(vec3(outCode)/255.,1.);
}
