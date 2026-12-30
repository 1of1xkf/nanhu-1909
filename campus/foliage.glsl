// Type codes are assigned in plantkind.py. Values below multiply linear
// luminance, preserving the original contrast of sunlit and shaded leaves.
// No solar time or weather phase enters this blend.
uniform float autumn;
uniform vec4 rootShade[12];
vec3 grassDye(vec3 c,vec3 p,float range){
  float wave=sin(.53*p.x+.69*p.y)+.71*sin(1.23*p.y-.57*p.x)+.36*cos(2.17*p.x+.18*p.y);
  float dry=smoothstep(-.83,1.12,wave);
  vec3 warm=mix(vec3(.986,.976,1.025),vec3(1.115,.982,.908),dry);
  c*=mix(warm,warm*vec3(1.17,.906,.84),autumn);
  if(range>=15.)return c;
  float rr=1.;
  for(int i=0;i<12;i++){
    vec4 tree=rootShade[i];
    if(tree.w==0.)break;
    vec3 d=p-tree.xyz;
    rr=min(rr,(dot(d.xy,d.xy)+d.z*d.z*.39)*tree.w);
  }
  float breakup=.217*cos(9.1*p.x+4.36*p.y)+.118*sin(15.7*p.y-.28*p.x)+.078*sin(32.*p.x+14.*p.y);
  float moisture=(1.-smoothstep(.046,.574,rr*(1.+breakup)))*(1.-smoothstep(9.,15.,range));
  return mix(c,c*vec3(.931,.478,.582),moisture);
}
vec3 aquaticDye(vec3 c,vec3 p){
  float aging=.74+.17*sin(1.27*p.x+.813*p.y)+.082*cos(p.y*4.79);
  float lumen=dot(c,vec3(.232,.694,.074));
  vec3 faded=vec3(1.28,.739,.288)*min(lumen,.243);
  return mix(c,faded,autumn*max(aging,smoothstep(.031,.22,c.r-c.g)));
}
const vec4 senescence[20]=vec4[20](
 vec4(1.,1.,1.,0.),       // auxiliary ornament or flowers
 vec4(1.60,.91,.29,.55),   // mixed canopy
 vec4(2.03,.85,.26,.83),   // plane and other broad street trees
 vec4(1.,1.,1.,0.),        // camphor
 vec4(1.91,1.04,.19,.75),  // elm
 vec4(2.45,.48,.18,.77),   // purple poplar
 vec4(2.68,.37,.112,.97),  // sweet gum
 vec4(2.62,1.39,.125,1.),  // ginkgo
 vec4(1.,1.,1.,0.),vec4(1.,1.,1.,0.),vec4(1.,1.,1.,0.), // cedar, pine, juniper
 vec4(2.08,.836,.294,.89),  // dawn redwood
 vec4(1.61,1.,.26,.47),    // willow
 vec4(2.31,.71,.18,.78),
 vec4(1.91,1.03,.25,.81),   // golden rain tree
 vec4(1.,1.,1.,0.),vec4(2.33,.58,.23,.37),
 vec4(1.41,.95,.44,.15),vec4(1.56,.87,.39,.36),vec4(1.87,.94,.39,.67));
vec3 foliarDye(vec3 c,int code,float seed,float zone,bool distant){
  float v=seed-.5;
  // Linked prototypes share a mesh. Per-plant lightness and carotenoid
  // variation remain stable in the lake reflection and the billboard LOD.
  c*=vec3(.956+.223*v,.973+.104*v,1.098-.074*v);
  if(autumn<.0001 || code<=0)return c;
  vec4 t=senescence[clamp(code,0,19)];
  float y=dot(c,vec3(.234,.684,.082));
  if(t.w==0.)return c*mix(vec3(1.),vec3(.96,.913,.958),autumn);
  float peak=smoothstep(.72,.99,t.w);
  float delay=(.91-.68*peak)*v+.218*zone;
  float amount=clamp(t.w+delay,0.,1.);
  vec3 warm=t.rgb*vec3(1.+v*.127,1.-v*.47+.223*zone,1.+v*.31);
  if(code==14 || code==2)warm.g*=1.-.183*smoothstep(.51,.926,seed);
  if(code==6)warm.g*=.92+.61*smoothstep(-.31,.4,zone);
  // Baked trunks have little green chroma, so keep them grey-brown.
  if(distant && code!=5 && code!=16)amount*=smoothstep(-.048,.065,(c.g-c.r)/max(.061,y));
  return mix(c,warm*y,amount*autumn);
}
