uniform sampler2D groomTexture;
uniform float groomLayer;
in vec3 groomAxis;
float groomCoverage=1.;
// Two shifted, anisotropic lobes follow the local fibre, not the camera.
// The packed atlas is linear data: pigment, fibre offset, glint, coverage.
void shadeHair(int k,inout vec3 c,inout vec3 n,inout float rough,inout float spec,inout float ao,inout vec3 sheen,float range){
 if(groomLayer>1.5&&(k<70||k==79))discard;
 if(k<70){
  if(k==4||k==9){
   vec4 tx=texture(costumes,uv0);
   if(tx.a<.3)discard;
   float l=dot(tx.rgb,vec3(.29,.59,.12));
   c=hairTint*clamp(.48+2.39*l,.4,2.32)+vec3(.014,.012,.012);
  }else c*=hairTint;
  rough=.591;spec=.026;
  return;
 }
 if(k==79){
  c*=.91+.11*sin(uv0.x*144.5);rough=.767;spec=.018;ao*=.73;
  return;
 }
 if(k>=75)k-=4;
 float brown=dot(hairTint,vec3(.284,.603,.113));
 vec3 pigment=mix(hairTint,vec3(brown)*vec3(1.025,.99,.968),.68);
 pigment+=vec3(.019,.016,.015)*(.66+.82*max(0.,n.z));
 float part=step(4.,identity.x)*(1.-smoothstep(.016,.039,abs(bindPoint.x+.005)))*
       smoothstep(.066,.079,bindPoint.y)*(1.-smoothstep(.092,.104,bindPoint.y))*
       smoothstep(1.7,1.715,bindPoint.z)*(1.-smoothstep(1.736,1.747,bindPoint.z));
 float hairline=1.7318+.0018*sin(882.*bindPoint.x)+.00094*sin(1983.*bindPoint.x);
 float down=part*(1.-smoothstep(hairline-.006,hairline+.0045,bindPoint.z));
 if(k==70){
  // Fade only the mesh boundary. The light scatter and strokes below
  // the fringe now follow the fitted hairline, including the ear inset.
  float root=c.b;
  float fibre=sin(3534.*bindPoint.y+1732.*bindPoint.x+1.57*sin(148.*bindPoint.z));
  float soft=smoothstep(-.04,.768,root+.094*fibre)*(1.-.944*down);
  if(groomLayer>.5&&reflection<.5){
   if(groomLayer>1.5){
    if(soft<.036||soft>=.851)discard;
    groomCoverage=soft;
   }else if(soft<.851)discard;
  }else if(quality>0&&reflection<.5){
   groomCoverage=soft;
   if(soft<.096)discard;
  }else if(soft<.354)discard;
  c=pigment*(.799+.058*fibre);rough=.844;spec=.009;ao*=.645;
  c=mix(c,vec3(.529,.381,.318),.415*(1.-soft));
  float fade=(1.-smoothstep(1.722,1.737,bindPoint.z))*smoothstep(.079,.092,bindPoint.y);
  c=mix(c,vec3(.529,.381,.318),fade*.536);
  return;
 }
 vec4 strand=texture(groomTexture,uv0,-.79);
 vec3 T=normalize(groomAxis);
 if(k==74)strand=vec4(.54,.49,.59,.62);
 float taper=(1.-smoothstep(1.564,1.619,bindPoint.z))*(1.-smoothstep(-.047,-.005,bindPoint.y))*float(identity.x<4.);
 strand.a*=1.-.884*down;
 strand.a*=1.-taper*(k==71?.34:.266);
 float temple=smoothstep(.042,.073,abs(bindPoint.x))*(1.-smoothstep(1.593,1.666,bindPoint.z));
 float wisps=temple*smoothstep(-.024,.031,bindPoint.y)*step(4.,identity.x);
 strand.a*=1.-wisps*(k==71?.146:k==72?.239:.357);
 float clipLevel=mix(.421,.264,smoothstep(.84,4.1,range));
 vec2 lockUV=fract(uv0*vec2(8.,2.));
 // Resolve fine streaks over the atlas with screen-space filtering. They
 // disappear well before individual fibres become a source of shimmer.
 float bundle=uv0.x*(k==71?84.:k==72?57.:27.)+.137*sin(lockUV.y*6.82+uv0.x*12.1);
 float grain=(sin(6.283*bundle)+.61*sin(bundle*9.581+lockUV.y*2.6))*(1.-smoothstep(.136,.517,fwidth(bundle)));
 // Split wide glints across the shaft. Sub-pixel detail fades towards
 // the existing mipmaps as the third-person camera pulls back.
 float detail=1.-smoothstep(.861,1.974,range);
 float shaft=6.28318*(lockUV.x*(k==71?5.17:3.58)+.036*sin(10.31*lockUV.y+uv0.x*33.));
 float thread=sin(shaft+.213*sin(2.579*shaft))*(1.-smoothstep(.74,3.16,fwidth(shaft)))*detail;
 float wispy=smoothstep(.082,.104,bindPoint.y)*(1.-smoothstep(1.675,1.742,bindPoint.z));
 strand.a*=1.-wispy*.249*smoothstep(.511,.963,lockUV.y);
 // The campus target already has two or four multisamples. Convert
 // partial coverage into samples on that target, keeping depth writes.
 if(groomLayer>.5&&reflection<.5){
  // A tiny wisp covers much less than one pixel even at portrait range.
  // The clear edge pass tests against the solid core without writing depth.
  float coverage=k==74?.368-.156*wisps:pow(smoothstep(.024,.923,strand.a),1.13);
  if(groomLayer>1.5){
   if(coverage<.035||coverage>=.826)discard;
   groomCoverage=coverage*(k==73?.79:k==74?.68:.899);
  }else if(coverage<.826)discard;
 }else if(quality>0&&reflection<.5){
  groomCoverage=k==74?.81:smoothstep(clipLevel-.21,clipLevel+.247,strand.a);
  if(groomCoverage<.096)discard;
 }else if(strand.a<clipLevel)discard;
 vec3 V=normalize(cameraPosition-worldP);
 vec3 H=sunDir+V;
 H*=inversesqrt(max(1.e-6,dot(H,H)));
 float shift=strand.g-.5;
 vec3 across=cross(n,T);
 n=normalize(n+across*(shift*.386+.043*thread));
 float facing=clamp(dot(V,n),.0,1.);
 float nl=dot(n,sunDir);
 float az=dot(n,H);
 float wrap=clamp(.362+.68*nl,.03,1.);
 float wt=clamp(wet*(1.-inside),0.,1.);
 float nd=dot(T,H)+shift*.094+thread*.012;
 float s1=nd+az*.063;
 float s2=nd-az*.164;
 float glint=exp2(-s1*s1*(106.+67.*wt));
 float warm=exp2(-s2*s2*38.);
 float luster=.163+1.892*strand.b+.201*grain+.114*thread;
 float mass=(.737+.43*strand.a)*c.g;
 float thickness=mix(.617,1.,smoothstep(.234,.699,strand.a));
 float tintVar=(.239+1.566*strand.r+.125*grain+.047*thread)*c.r*1.77;
 c=pigment*tintVar*(1.-.158*wt)*mix(1.26,1.,thickness);
 // Warm transmission is strongest in the few fibres backed by skin.
 float margin=1.-smoothstep(1.66,1.716,bindPoint.z);
 float feather=(.44*smoothstep(.62,.974,lockUV.y)+.56*(1.-smoothstep(.35,.875,strand.a)));
 float thin=k==74?.86:k==73?.57:k==72?.26:.18;
 if(k==74)c=mix(c,vec3(.368,.319,.287),.18+.183*max(0.,n.z));
 float edge=margin*thin*feather*smoothstep(.17,.69,facing);
 float fringe=wispy;
 float scattered=smoothstep(.006,.089,bindPoint.y)*(1.-smoothstep(1.615,1.668,bindPoint.z));
 edge+=thin*(.184*fringe+.12*scattered);
 c=mix(c,vec3(.637,.463,.39),min(.78,edge*.451+.149*taper+.168*wisps+.51*down));
 float velvet=.5+.5*sin(31.*bindPoint.x+64.*bindPoint.z+17.*bindPoint.y);
 luster*=.91+.286*velvet;
 rough=.635-.109*wt-.114*strand.b;
 spec=.008+.006*strand.b;
 ao*=mass;
 vec3 sunGloss=vec3(.034,.034,.037)*glint+vec3(.021,.017,.014)*warm;
 float skyTheta=dot(T,V)+.57*T.z;
 float shine=exp2(-6.35*skyTheta*skyTheta);
 float rim=pow(max(.0,1.-facing),3.);
 vec3 skyGloss=skyColor*((.030+.025*rim)*shine+.0068+.017*rim);
 float crossLight=dot(T,normalize(vec3(-.56,-.23,.746)+V*.665));
 skyGloss+=skyColor*exp2(-11.*crossLight*crossLight)*(.007+.009*velvet)*smoothstep(-.17,.42,n.z);
 float back=pow(max(.0,-dot(V,sunDir)),4.);
 vec3 through=sunColor*back*vec3(.052,.047,.041)*(.33+rim*.59)*(1.15-.59*thickness);
 sheen+=(skyGloss+sunColor*wrap*sunGloss*(1.+.37*wt)+through)*luster*mass;
}
