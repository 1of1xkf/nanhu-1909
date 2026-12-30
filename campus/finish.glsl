in vec2 tc;
out vec4 pixel;
uniform sampler2D source;
uniform sampler2D depths;
uniform float logK;
uniform vec2 texel;
uniform vec2 halfLens;
uniform float illum;
uniform int quality;
float depthAt(vec2 uv){
 #ifdef NANHU_NEAR
 return (NANHU_FAR*NANHU_NEAR)/(NANHU_NEAR+texture(depths,uv).r*(NANHU_FAR-NANHU_NEAR));
 #else
 return exp2(texture(depths,uv).r/logK)-1.;
 #endif
}
vec3 locate(vec2 uv){float d=depthAt(uv);return d*vec3((uv*2.-1.)*halfLens,-1.);}
vec3 narrow(vec3 a,vec3 b,vec3 p){return abs(a.z-p.z)<abs(p.z-b.z)?a-p:p-b;}
float contact(vec3 p){
 vec2 tx=vec2(texel.x,0),ty=vec2(0,texel.y);
 vec3 vx=narrow(locate(tc+tx),locate(tc-tx),p),vy=narrow(locate(tc+ty),locate(tc-ty),p);
 vec3 normal=normalize(cross(vx,vy));
 const float phi=2.399963;
 float radius=clamp(-p.z*.021,.39,2.36);
 vec2 spread=vec2(1.,texel.y/texel.x)*clamp(radius/(-p.z*2.*halfLens.x),texel.x*3.,texel.x*57.);
 int rays=quality>1?16:8;
 float stepR=1./float(rays);
 float sum=0.;
 for(int i=0;i<16;i++){
    if(i>=rays)break;
    float o=(float(i)+.85)*stepR;
    vec2 spiral=vec2(cos(phi*float(i)),sin(phi*float(i)));
    vec2 uv=tc+spread*spiral*(.065+.935*o*o);
    vec3 d=locate(uv)-p;
    float dd=length(d);
    float s=max(0.,dot(normal,d)/max(dd,.00002)-.085);
    sum+=s*(1.-smoothstep(0.,radius,dd));
 }
 return 1.-min(.47,sum*stepR*1.43)*(1.-smoothstep(115.,250.,-p.z));
}
void main(){
 vec3 color=texture(source,tc).rgb;
 vec3 p=locate(tc);
 if(quality>0 && p.z>-250.){
    float occ=contact(p);
    color*=mix(occ,1.,smoothstep(.70,.97,min(color.r,min(color.g,color.b))));
 }
 if(illum>.11){
    vec3 sparkle=vec3(0.);
    for(int i=0;i<8;i++){
       vec2 v=vec2(cos(float(i)*2.40),sin(float(i)*2.40));
       vec3 c=texture(source,tc+texel*v*(2.+float(i)*1.12)).rgb;
       sparkle+=c*smoothstep(.72,1.,max(c.r,c.b));
    }
    color+=sparkle*(illum*.022);
 }
 vec2 pos=(tc-.5)*2.;
 color*=1.018-.052*pow(dot(pos,pos)*.64,1.35);
 color=clamp((color-.39)*1.035+.39,0.,1.);
 pixel=vec4(color,1.);
}
