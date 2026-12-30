#version 300 es
precision highp float;
precision highp int;
uniform highp sampler2D src;
uniform int scale;
uniform int strength;
uniform int seed;
out vec4 pixel;
int shift(uvec2 p,uint s){
    uint a=p.x*1597334677u ^ p.y*3812015801u ^ (s+1u)*2798796415u;
    a=(a^(a>>16))*0x7feb352du;
    a=(a^(a>>15))*0x846ca68bu;
    a^=a>>16;
    // round((a / 2^32 - .5) * 2 * strength), using two 16-bit limbs.
    uint q=uint(strength)*2u;
    uint hi=(a>>16)*q+(((a&65535u)*q)>>16);
    return int((hi+32768u)>>16)-strength;
}
void main(){
    ivec2 xy=ivec2(gl_FragCoord.xy);
    uvec2 grid=uvec2(xy/scale);
    ivec2 d=ivec2(shift(grid,uint(seed)),shift(grid,uint(seed)+1u));
    pixel=texelFetch(src,clamp(xy+d,ivec2(0),textureSize(src,0)-1),0);
}
