uniform vec3 eyeInWorld;
uniform mat3 orientation;
uniform float wet;
uniform float phase;
uniform float exposureRain;
float signedWave(vec2 p){
 float n=sin(dot(p,vec2(.78,.66))+phase*.61);
 n+=.6*sin(dot(p,vec2(-1.03,.65))+phase*.94);
 return n;
}
// Trace short, slightly broken reflections on rain-soaked horizontal ground.
// The sky response takes over at screen edges and when a hit is ambiguous.
vec3 puddle(vec3 p,vec3 base){
 if(wet<.015||exposureRain<.01||p.z< -48.||p.z> -1.2)return base;
 vec3 wp=orientation*p;
 if(wp.z>-.48||wp.z< -7.4)return base;
 vec3 dx=narrow(locate(tc+vec2(texel.x,0.)),locate(tc-vec2(texel.x,0.)),p);
 vec3 dy=narrow(locate(tc+vec2(0.,texel.y)),locate(tc-vec2(0.,texel.y)),p);
 vec3 n=normalize(orientation*cross(dx,dy));
 if(abs(n.z)<.95)return base;
 vec2 ground=(eyeInWorld+wp).xy;
 float pigment=smoothstep(-.21,.29,base.r-base.g+.237);
 float pooling=.56+.2*signedWave(ground*.926);
 float ripple=signedWave(ground*39.)*.007;
 vec3 normal=normalize(vec3(ripple,.009*signedWave(ground*25.),1.));
 vec3 r=transpose(orientation)*reflect(normalize(wp),normal);
 vec3 hit=vec3(.0);
 float distance0=.12,reflection=0.;
 int steps=quality>1?16:10;
 for(int i=0;i<16;i++){
  if(i>=steps)break;
  distance0=distance0*1.33+.149;
  vec3 q=p+r*distance0;
  vec2 uv=q.xy/(-q.z*halfLens)*.5+.5;
  if(uv.y>=.997||uv.y<.002||uv.x<.005||uv.x>.995||q.z>=-.06)break;
  float diff=-q.z-depthAt(uv);
  if(diff>.00&&diff<min(3.5,.022+distance0*.39)){
   vec2 fade=smoothstep(vec2(0.),vec2(.073),min(uv,1.-uv));
   reflection=fade.x*fade.y;
   hit=texture(source,uv).rgb;
   break;
  }
 }
 float fresnel=pow(1.-abs(normalize(wp).z),2.);
 vec3 sky=mix(vec3(.558,.61,.67),vec3(.165,.192,.24),illum);
 vec3 gloss=mix(sky,hit,reflection*.81);
 float a=clamp(exposureRain*wet*(.28+pooling)*pigment,0.,1.);
 return mix(base,base*.791+gloss*(.174+.235*fresnel),a*(1.-smoothstep(21.,48.,-p.z)));
}
