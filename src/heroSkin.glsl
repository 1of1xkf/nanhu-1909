in vec3 dermal;
uniform sampler2D skinA;
uniform vec2 handCurl;
uniform sampler2D skinB;
uniform sampler2D skinMicro;
uniform sampler2D handMap;
float bell(float d,float width){d/=width;return exp2(-1.442695*d*d);}
float pad2(vec2 p,vec2 center,vec2 radius){
 vec2 a=(p-center)/radius;
 return exp2(-1.442695*dot(a,a));
}
// Cotangent frame constructed in camera-relative space. UV scale and orientation
// can be different on either side of a texture seam.
vec3 dermalMap(vec3 n,vec3 viewPos,vec2 st,vec2 bump){
 vec3 a=dFdx(viewPos),b=dFdy(viewPos);
 vec2 u=dFdx(st),v=dFdy(st);
 vec3 bx=cross(b,n),ax=cross(n,a);
 vec3 x=bx*u.x+ax*v.x,y=bx*u.y+ax*v.y;
 float factor=inversesqrt(max(1.e-26,max(dot(x,x),dot(y,y))));
 return normalize(n+(bump.x*x+bump.y*y)*factor);
}
vec3 cornealColor(vec3 n,float range,inout vec3 sheen){
 // The lid aperture limits the spherical iris. The optical centre and the
 // direction of the catchlight are independent of the lid closure.
 vec2 xy=(uv0-.5)*vec2(40.,20.);
 xy.x*=sign(bindPoint.x);
 vec3 v=normalize(cameraPosition-worldP);
 float side=sign(bindPoint.x);
 vec2 u=xy/vec2(5.87,5.89);
 u.y+=.025;
 u.x-=clamp(identity.y,-.4,.4)*1.19-.024*side;
 u.y-=clamp(heroEye.x,-.17,.18)*1.77;
 float r=length(u);
 float phase0=atan(u.y,u.x);
 float aa=clamp(fwidth(r)*.62,.014,.35);
 float striae=.104*sin(43.*phase0+6.*r)+.093*sin(91.*phase0-8.*r)+.071*sin(136.*phase0+12.*r);
 float closeup=1.-smoothstep(.59,1.95,range);
 float crypts=sin(23.*phase0+1.8*sin(5.*phase0)+11.*r);
 float fib=1.+closeup*(.751*striae+.108*crypts*bell(r-.54,.185));
 vec3 brown=mix(vec3(.144,.092,.068),vec3(.287,.183,.126),smoothstep(.36,.65,r))*(1.-.137*u.y)*fib;
 brown=mix(brown,vec3(.103,.069,.051),smoothstep(.755-aa,.982+aa,r));
 float pupil=.397+.128*illum;
 brown=mix(vec3(.061,.038,.035),brown,smoothstep(pupil-aa,pupil+aa,r));
 float tone=smoothstep(.76,1.58,abs(u.x));
 vec3 white=mix(vec3(.764,.72,.692),vec3(.651,.546,.52),tone);
 // Capillaries converge toward the corners behind the inner tear duct.
 // Fade subpixel detail with distance to keep iris motion stable.
 float veinY=u.y-.077*sin(7.*u.x+side)-.027*sin(22.*u.x+u.y*11.);
 float vessel=bell(veinY+.36,.029)+.53*bell(veinY+.28*u.x-.39,.046);
 white+=vec3(.024,-.048,-.046)*vessel*tone*closeup;
 float inner=1.-smoothstep(.017,.116,albedo0.y);
 vec3 c=mix(brown,white,smoothstep(.958-aa,1.044+aa,r));
 c=mix(c,vec3(.707,.431,.397),inner*.89);
 c*=.56+.437*smoothstep(.0,.564,albedo0.x);
 c*=1.-.099*smoothstep(.803,1.,albedo0.x);
 // A broad reflection of the sky strip on the cornea, a tight key glint,
 // and sparse brighter specks along the lower meniscus.
 vec3 refl=reflect(-v,n);
 float skyBand=smoothstep(.02,.54,refl.z)*(1.-smoothstep(.74,.99,refl.z));
 float day=1.-.82*scattering.y;
 float clear=1.-smoothstep(1.1,3.,range);
 // A highlight tracks the sphere as the eye looks away. It must not
 // follow the pupil as if painted on the iris.
 vec2 glint=u+.78*vec2(identity.y*1.19,heroEye.x*1.77);
 glint.y+=.156*(refl.z-.17);
 vec2 direction=vec2(dot(v,vec3(.601,-.795,.092)),refl.z);
 glint+=vec2(.106,.081)*direction;
 vec2 hi=glint-vec2(.205+.038*side,.307+.016*side);
 float windowGlow=bell(hi.y+.022*hi.x,.057)*bell(hi.x,.409);
 float dark=1.-smoothstep(.72,1.11,r);
 sheen+=vec3(.058,.068,.089)*windowGlow*dark*clear*day;
 // The broad corneal reflection moves with the environment rather than
 // the iris. The upper lid cuts off most of the reflected sky.
 float arch=bell(refl.z-.047-.083*refl.x,.171)*smoothstep(.015,.196,albedo0.x);
 sheen+=vec3(.019,.027,.033)*arch*clear*day;
 sheen+=vec3(.086,.096,.104)*clear*day*bell(albedo0.x-.958,.036)*bell(u.x-.016,.619);
 sheen+=vec3(.024,.037,.044)*dark*bell(u.y-.19,.364)*skyBand;
 float spot1=1.-smoothstep(.036,.137+aa*.29,length(hi*vec2(1.,1.18)));
 float spot2=1.-smoothstep(.011,.049+aa*.18,length(glint-vec2(-.025,.275)));
 float crescent=bell(albedo0.x-.938,.031)*bell(u.x+.28,.43);
 sheen+=(vec3(.028,.035,.047)*skyBand+vec3(.53,.59,.63)*(spot1+.45*spot2+.13*crescent)*clear)*day;
 return c;
}
void shadeSkin(int k,inout vec3 c,inout vec3 n,inout float rough,inout float spec,inout float ao,inout vec3 sheen,float range){
 if(k==89){
  c=mix(vec3(.426,.177,.153),vec3(.584,.316,.259),smoothstep(.013,.0221,abs(bindPoint.x)));
  rough=.867;ao=.89;spec=.002;return;
 }
 if(k==82){c=cornealColor(n,range,sheen);rough=.243;spec=.027;ao=.86;return;}
 if(k==83){c=vec3(.68,.408,.367);rough=.241;spec=.04;ao=.91;return;}
 if(k==84){
  c=mix(vec3(.572,.346,.261),hairTint*.93,smoothstep(.0,.634,albedo0.x));
  rough=.791;spec=.004;ao=.88;return;
 }
 if(k<80){
  vec4 old=texture(costumes,uv0);
  if(k==2||k==3||k==39){if(old.a<.38)discard;c=old.rgb;return;}
  c=mix(vec3(.829,.614,.521),old.rgb,.63);
  if(k==31)c=bindPoint.z<.26?vec3(.84):vec3(.792,.577,.49);
  return;
 }
 bool fem=identity.x>=4.;
 vec3 p=bindPoint*1000.;
 vec2 xz=vec2(abs(p.x),p.z);
 float id=mod(identity.x,4.);
 vec3 tintId=id<.5?vec3(1.):id<1.5?vec3(1.024,.989,.976):id<2.5?vec3(1.013,1.026,1.036):vec3(.928,.914,.901);
 vec3 skin=fem?vec3(.88,.694,.609):vec3(.827,.633,.541);
 ao*=albedo0.r;
 float detail=1.-smoothstep(1.15,3.2,range);
 float front=smoothstep(45.,82.,p.y);
 vec2 st=vec2(p.x+.49*p.y,-p.z+.235*p.y)/46.;
 vec3 grain=texture(skinMicro,st).rgb-.5;
 vec2 grainN=grain.xy;
 float warm=0.;
 if(k==80){
  vec3 sample0=texture(costumes,dermal.xy).rgb;
  vec3 base=mix(skin,sample0*vec3(1.04,1.063,1.094),.47);
  vec3 natural=fem?texture(skinB,uv0,-.32).rgb:texture(skinA,uv0,-.32).rgb;
  float lip=pad2(xz,vec2(0.,fem?1587.:1582.),vec2(24.,10.))*front;
  float nose=pad2(xz,vec2(0,1619),vec2(16,24))*front;
  float cheek=pad2(xz,vec2(41.,1624.),vec2(25,22))*front;
  float brow=pad2(xz,vec2(33.,1671.),vec2(26.,8.))*front;
  float temple=smoothstep(51.,72.,abs(p.x))*smoothstep(1624.,1693.,p.z);
  float edge=smoothstep(1672.,1728.,p.z);
  float ear=smoothstep(64.,76.,abs(p.x))*(1.-smoothstep(19.,51.,abs(p.y)))*smoothstep(1578.,1603.,p.z);
  float neck=1.-smoothstep(1517.,1574.,p.z);
  float lid=pad2(xz,vec2(32.,1652.),vec2(19.,9.))*front;
  float outline=1.-.187*temple-.182*edge;
  float rootContact=(1.-dermal.z)*(.84+.16*front);
  ao*=outline*(1.-.34*neck)*(1.-.667*rootContact);
  // Short shadowed hairs taper gently into the nape and temple.
  float back=1.-smoothstep(-41.,12.,p.y);
  float fuzz=back*(1.-smoothstep(1576.,1639.,p.z))+.44*temple;
  skin*=1.-.113*fuzz*rootContact;
  ao*=1.-.24*ear*(1.-smoothstep(.0,.94,albedo0.r))-.088*ear;
  ao*=1.-.26*pad2(xz,vec2(0.,1534.),vec2(57.,23.))*smoothstep(24.,72.,p.y);
  ao*=1.-.153*pad2(xz,vec2(0.,1510.),vec2(62.,33.))*smoothstep(3.,56.,p.y);
  ao=mix(ao,1.,.19*lid+.24*lip);
  float corner=pad2(xz,vec2(22.,fem?1588.:1583.),vec2(10.,9.))*front;
  natural=mix(natural,skin,(.117*lip+.172*corner+.165*lid+.059*cheek));
  c=mix(base,natural*vec3(.987,.993,.998),albedo0.g);
  c+=ear*vec3(.041,-.021,-.02)+cheek*vec3(.007,-.001,-.002);
  c*=1.-neck*.037-.075*rootContact;
  c*=1.-rootContact*fuzz*(.29+.27*grain.r);
  float commissure=smoothstep(13.,21.8,xz.x);
  c=mix(c,mix(vec3(.397,.173,.153),vec3(.621,.334,.269),commissure),(.864-.33*commissure)*albedo0.b);
  ao=mix(ao,.858,.322*commissure*albedo0.b);
  // The natural neck grain is continuous into the side of the jaw.
  vec2 collar=vec2(.554+.000975*p.x,.854+.000953*(p.z-1510.)-.00015*p.y);
  vec3 warmGrain=texture(handMap,collar).rgb/vec3(.871,.7,.589);
  vec2 lateral=vec2(.543+.00089*p.y+.00028*abs(p.x),.858+.00063*(p.z-1583.));
  vec3 flank=texture(handMap,lateral).rgb/vec3(.865,.688,.582);
  float sides=smoothstep(31.,65.,abs(p.x))*(1.-smoothstep(49.,84.,p.y));
  float bare=(1.-albedo0.g)*max(sides,neck);
  vec3 pores=mix(warmGrain,flank,sides);
  c*=mix(vec3(1.),clamp(pores,vec3(.872),vec3(1.112)),bare*.711);
  float inEar=pad2(p.yz,vec2(fem?8.71:1.11,1632.8),vec2(5.2,4.1))*ear;
  c+=ear*vec3(.014,-.027,-.032)*bell(p.z-1616.,9.);
  ao*=1.-.337*inEar;
  float tendon=abs(p.x)-18.4-.421*(p.z-1493.);
  ao*=1.-.106*neck*smoothstep(1.,24.,p.y)*bell(tendon+12.4,11.);
  c*=1.-.051*neck*bell(p.z-1501.-.08*abs(p.x),2.7);
  ao*=1.-.235*albedo0.b;
  warm=.31*ear+.29*lip+.36*cheek+.26*nose;
  float oil=.43*nose+.14*cheek+.18*smoothstep(1670.,1701.,p.z);
  rough=clamp(.59-.182*lip-.189*oil+.107*brow-.035*lid+grain.b*.29,.3,.77);
  spec=(.027+.005*oil+.005*lip-.011*brow)*(1.-.93*albedo0.b);
  grainN*=(.306+.081*nose+.109*bare)*(1.-.53*lid);
 }else{
  // Bent knuckles and finger pads are warmer than the forearm.
  c=skin*vec3(.998,.982,.974);
  warm=albedo0.b;
  rough=.634+grain.z*.26;spec=.026;grainN*=.238;
  if(k==81){
   float palm=(1.-smoothstep(134.,187.,abs(p.x)))*smoothstep(903.,944.,1807.-p.z);
   float soft=pad2(vec2(p.y,p.z),vec2(4.,850.),vec2(47.,49.));
   c+=vec3(.031,.017,.016)*palm+vec3(.019,-.008,-.014)*soft;
   c*=1.-.04*bell(p.z-882.,1.63)*(1.-soft);
   ao*=1.-.29*smoothstep(893.,928.,p.z)*(1.-smoothstep(932.,970.,p.z))*(heroEye.w==0.||heroEye.w>2.5?1.:0.);
   float grip=p.x>0.?handCurl.y:handCurl.x;
   ao*=1.-.225*grip*palm;
   ao*=1.-.46*smoothstep(.5,.954,grip)*(1.-smoothstep(.017,.036,dermal.z));
   // Each distal nail bed is oriented by its own terminal phalanx.
   vec3 blood=texture(handMap,uv0,-.37).rgb;
   // Let the hand chart meet continuous, neutral wrist pigmentation on
   // the thumb web and on the edge between the dorsal and palmar sides.
   vec2 bed=vec2(.542+.00122*p.y+.00059*(abs(p.x)-176.),.859+.00079*(p.z-829.)-.00052*abs(p.x-185.*sign(p.x)));
   vec3 undertone=texture(handMap,bed).rgb/vec3(.86,.69,.573);
   float dorsal=smoothstep(-.19,.836,dermal.x);
   float chroma=smoothstep(.112,.246,blood.r-blood.b);
   float paint=dorsal*chroma*(1.-smoothstep(897.,941.,p.z));
   vec3 dyed=blood/vec3(.849,.671,.562);
   vec3 backColor=skin*clamp(dyed,vec3(.843,.805,.792),vec3(1.15,1.17,1.22));
   c*=mix(vec3(1.),clamp(undertone,vec3(.87),vec3(1.135)),.565*(1.-smoothstep(927.,1007.,p.z)));
   float nail=smoothstep(.46,.645,albedo0.g)*smoothstep(.0,.41,dermal.x);
   c=mix(c,backColor*.979,paint*.837);
   c+=vec3(.019,-.005,-.014)*smoothstep(.61,.99,albedo0.b)*bell(p.z-803.,38.);
   c*=1.-.082*bell(albedo0.g-.473,.089);
   // Pigment contrast at the metacarpal heads is strongest during flexion.
   c+=detail*paint*vec3(.013,-.003,-.015)*grip*bell(p.z-792.,20.);
   c*=.979-.058*nail-.018*grip;
   rough=mix(rough,.381,nail);spec+=.011*nail;
   float muscle=bell(p.z-815.,116.)*dorsal;
   float ridge=(.66*sin(.289*(p.y+.12*(p.z-835.)))+.31*sin(.397*p.y));
   grainN=grainN*1.24*(1.-.76*nail)+vec2(ridge*.073*(.42+.58*grip)*muscle,0.);
   warm*=1.-nail;
  }else if(k==85){
   float sock=1.-smoothstep(245.,246.8,p.z);
   float angle=atan(p.y+16.,abs(p.x)-99.);
   float rib=.5+.5*cos(84.*angle);
   float stripe=bell(p.z-226.,2.5)+.84*bell(p.z-234.,1.48);
   vec3 yarn=mix(vec3(.834,.834,.799),vec3(.163,.195,.237),stripe);
   c=mix(c,yarn*(.946+(.052*rib+.041*grain.x)*detail),sock);
   ao*=1.-.079*bell(p.z-245.,4.6);
   grainN+=sock*vec2(.026*sin(84.*angle),0.);
   rough=mix(rough,.83,sock);spec=mix(spec,.015,sock);
  }
 }
 c*=tintId;
 c+=warm*vec3(.016,-.011,-.014);
 c*=1.+detail*(.026*grain.b+.043*grain.r);
 n=dermalMap(n,worldP-cameraPosition,st,detail*grainN);
 float fuzz=pow(1.-sat(dot(n,normalize(cameraPosition-worldP))),3.);
 sheen+=skyColor*vec3(.027,.022,.017)*fuzz*ao*ao;
}
