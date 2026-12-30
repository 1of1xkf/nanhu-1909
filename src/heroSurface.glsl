// Linear-light BRDF for the player only. Uses the campus sun, sky,
// building and vehicle light grids, wetness, reflection and exposure.
in vec2 uv0;
in vec3 albedo0;
in vec3 worldN;
in vec3 worldP;
in vec3 bindPoint;
in float vdepth;
flat in float tag;
flat in vec4 dynamics;
flat in float inside;
flat in float sweepCycle;
flat in float dissolve;
flat in vec3 hairTint;
flat in vec3 topTint;
flat in vec3 bagTint;
flat in vec2 identity;
uniform sampler2D costumes;
uniform sampler2D signs;
uniform float wet;
uniform float portraitLight;
uniform vec4 heroMotion;
uniform vec4 heroPose;
uniform vec4 heroEye;
uniform highp sampler2DShadow localSun;
uniform mat4 localVP;
uniform vec3 localScale;
out vec4 pixel;
float contactSun(vec3 p,vec3 n){
 if(localScale.z<.001)return 1.;
 float bias=localScale.y;
 float d=dot(n,sunDir);
 vec3 offset=n*(.64+.81*(1.-max(d,.0)))+sunDir*.351;
 vec3 q=(localVP*vec4(p+offset*bias,1.)).xyz;
 float w=localScale.z*smoothstep(.026,.291,d)*(1.-smoothstep(.768,.961,max(abs(q.x),abs(q.y))));
 if(w<.001)return 1.;
 q=q*.5+.5;
 vec3 dx=vec3(.942,.544,0.)*localScale.x,dy=vec3(-dx.y,dx.x,0.);
 float a=texture(localSun,q+dx)+texture(localSun,q-dx);
 a+=texture(localSun,q+dy)+texture(localSun,q-dy);
 return mix(1.,.057+.23575*a,w);
}
float heroFade(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711056,.00583715))));}
// @parts
float fifth(float t){float r=t*t;return r*r*t;}
// GGX reflection, energy bounded for the small sun disc at mobile precision.
vec3 directSpec(vec3 n,vec3 v,vec3 l,vec3 f0,float rough){
 float nl=sat(dot(n,l)),nv=max(.029,dot(n,v));
 vec3 h=normalize(v+l);
 float nh=sat(dot(n,h)),vh=sat(dot(v,h));
 float aa=max(.0016,rough*rough*rough*rough);
 float d=nh*nh*(aa-1.)+1.;
 float shape=aa/(d*d+.000001);
 float k=.5*sqrt(aa);
 float g=.25*nl/((nv*(1.-k)+k)*(nl*(1.-k)+k));
 return (f0+(1.-f0)*fifth(1.-vh))*min(6.5,g*shape);
}
void main(){
 #ifndef NANHU_NEAR
 gl_FragDepth=log2(max(.00001,vdepth))*logK;
 #endif
 if(reflection>.5&&worldP.z<lakeZ-.044)discard;
 vec3 p=worldP,ray=p-cameraPosition;
 float range=max(.0001,length(ray));ray/=range;
 int k=int(tag+.35);
 if(reflection<.5){
  if(dissolve<-.5){
   bool arm=k==81||((k==50||k==51||k==53||k==58||k==69)&&uv0.y<.692&&abs(bindPoint.x)>.093);
   if(bindPoint.z>(arm?1.384:1.299)||range<.249||(!arm&&bindPoint.z>1.033&&abs(bindPoint.x)<.14))discard;
  }
  if(dissolve>0.&&heroFade(gl_FragCoord.xy)<dissolve)discard;
 }
 bool hair=(k>=70&&k<80)||k==4||k==9||k==40;
 bool skin=k==1||k==8||k==30||k==31||k==80||k==81||k==85;
 bool eyes=k==2||k==82;
 vec3 n=normalize(worldN);
 if(dot(n,ray)>0.)n=-n;
 vec3 geom=n,v=-ray;
 vec3 c=albedo0;
 float rough=.62,spec=.028,metal=0.,ao=1.;
 vec3 sheen=vec3(0.);
 if(k>=90){
  rough=k==91?.269:k==90?.34:.529;
  metal=k==91?.86:k==90?.224:.038;
  spec=k==91?.074:.037;
  if(k==94){rough=.322;spec=.042;metal=.013;}
  if(k==95){rough=.784;spec=.017;metal=.00;ao=.86;}
 }else if(hair)shadeHair(k,c,n,rough,spec,ao,sheen,range);
 else if(k>=80||skin||eyes||k==3||k==39)shadeSkin(k,c,n,rough,spec,ao,sheen,range);
 else shadeWear(k,c,n,rough,spec,metal,ao,range);
 n=normalize(n);ao=sat(ao);
 float rain=sat(wet*(1.-inside))*(.5+.5*sat(geom.z));
 if(!eyes){
  rough=mix(rough,rough*.71,rain);
  c*=1.-rain*(hair?.074:skin?.027:.118);
 }
 vec3 albedo=decode(max(c,vec3(0.)));
 float gv=sat(dot(geom,v)),nl=dot(n,sunDir),nv=sat(dot(n,v));
 float visible=sunlight(p,geom,dot(geom,sunDir));
 float nearShade=mix(1.,contactSun(p,geom),skin?.817:.934);
 visible=min(visible,nearShade);
 ao*=mix(skin?.905:.948,1.,nearShade);
 vec3 sun=visible*sunColor;
 float skyWeight=.70+.30*(n.z*.5+.5);
 vec3 skyLight=skyColor*skyWeight;
 vec3 bounce=vec3(.078,.062,.047)*(1.-scattering.y)*(.9-.42*n.z);
 vec3 fill=mix(vec3(.018,.018,.020),vec3(.51,.437,.355),inside)*(.83+.17*illum);
 vec3 local=spots(p,n,range,0.)+beams(p,n);
 // Warm, diffuse return from the illuminated ground mixes with the cool
 // night sky. Reduce the return indoors and next to strong point lights.
 float dusk=scattering.y*(1.-.91*inside)*max(.0,1.-1.65*dot(local,vec3(.29,.59,.12)));
 float upward=.475+.525*sat(.5-.5*n.z);
 bounce+=vec3(.062,.048,.035)*dusk*upward;
 vec3 indirect=skyLight+bounce+fill;
 // The sky fills a shaded figure from above. Preserve the light from
 // ground bounce and nearby lamps when the windscreen masks the sun.
 float aperture=.67*n.z+.33*dot(n,normalize(vec3(sunDir.xy,.88)));
 float skylobe=k==81?.53:k==80?.207:hair?.116:.151;
 vec3 irradiance=(indirect+(skyLight+.57*fill)*(aperture-.139)*skylobe+local)*ao;
 vec3 direct=vec3(sat(nl));
 if(skin){
  // Wavelength-dependent wrap and a thin, backlit outer ear.
  vec3 wrap=vec3(.318,.198,.14);
  direct=clamp((nl+wrap)/(1.+wrap),0.,1.);
  float ear=smoothstep(.062,.076,abs(bindPoint.x))*(1.-smoothstep(.023,.051,abs(bindPoint.y)))*smoothstep(1.571,1.609,bindPoint.z);
  direct+=vec3(.28,.056,.016)*ear*pow(sat(-nl),1.3);
  irradiance+=vec3(.043,.028,.021)*ao*(1.-scattering.y);
 }
 vec3 f0=mix(vec3(spec),albedo,metal);
 vec3 radiance=irradiance+sun*direct*mix(.50,1.,ao);
 vec3 diffuse=albedo*(1.-metal)*radiance;
 vec3 reflected=directSpec(n,v,sunDir,f0,rough)*sun*ao;
 vec3 r=reflect(ray,n);
 vec3 env=mix(bounce+fill,mix(hazeColor,skyColor,.66),smoothstep(-.28,.34,r.z));
 vec3 fr=f0+(max(vec3(1.-rough),f0)-f0)*fifth(1.-nv);
 reflected+=((.50+.48*(1.-rough))*env+local*.12)*fr*ao;
 if(skin){
  reflected*=.52*ao*(.18+.82*smoothstep(.10,.65,nv));
  // Local crevices receive broad, low-energy specular and soft bounce.
  diffuse+=albedo*skyLight*.088*(1.-.56*nv)*ao;
 }
 if(eyes)reflected*=.34;
 if(hair)reflected*=.27;
 if(!skin&&!eyes&&!hair&&rough>.52)reflected+=sqrt(albedo)*skyLight*.081*fifth(1.-gv)*ao;
 vec3 color=diffuse+reflected+sheen*mix(.28,1.,visible);
 if(k==80){
  vec3 tone=mix(vec3(.343,.151,.128),vec3(.527,.279,.248),smoothstep(.012,.022,abs(bindPoint.x)));
  color=mix(color,decode(tone)*mix(indirect,irradiance,.31),smoothstep(.738,.999,albedo0.b));
 }
 if(portraitLight>.001){
  // Open sky fill for the wardrobe. Preserve directional modelling.
  vec3 key=normalize(vec3(-.61,.71,.52));
  vec3 soft=albedo*vec3(1.,.981,.953)*(.56+.55*sat(dot(n,key)))*ao;
  color+=portraitLight*(soft-diffuse)*(skin?.38:.27);
 }
 pixel=vec4(grade(mist(color,ray,range,p.z)),hair?groomCoverage:((reflection<.5&&((k>=80&&k<=89)||(k>=50&&k<=69)||k==6||k==11))?0.:1.));
}
