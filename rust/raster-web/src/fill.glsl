#version 300 es
precision highp float;
precision highp int;
uniform highp sampler2D src;
uniform highp usampler2D params;
out vec4 pixel;
int code(int x,int y){return int(texelFetch(params,ivec2(x,y),0).r);}
void main(){
  ivec4 c=ivec4(round(texelFetch(src,ivec2(gl_FragCoord.xy),0)*255.));
  int cut=code(c.r,c.g)+256*code(c.r,c.g+256);
  int row=c.b<cut?512:515;
  pixel=vec4(code(c.r,row),code(c.g,row+1),code(c.b,row+2),c.a)/255.;
}
