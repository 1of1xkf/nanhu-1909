// Animal fibres respond to the same sky, sun, rain and dynamic shadow
// atlas as the player. Every pigment lives in the original sculpt's space.
in vec3 bindPoint;
in vec3 restN;
in vec3 collar;
in vec3 albedo0;
in vec3 worldN;
in vec3 worldP;
in vec4 part;
in vec2 uv0;
in float vdepth;
out vec4 pixel;
uniform vec4 yardRig;
uniform vec4 yardBody;
uniform sampler2D yardHair;
uniform sampler2D yardSpots;
uniform float wet;
uniform mat4 yardVP;
uniform vec4 yardResolution;
uniform highp sampler2DShadow yardShadow;
// @headShade
// @birdShade
float yard5(float x){return x*x*x*x*x;}
float yardBell(float x){return exp(-x*x);}
float yardMicroShadow(vec3 p,vec3 n,float sun){
 if(yardResolution.z<.001)return sun;
 float a=sat(dot(n,sunDir));
 vec3 q=(yardVP*vec4(p+yardResolution.y*(n*(.54+.73*(1.-a))+sunDir*.31),1.)).xyz;
 float f=yardResolution.z*(1.-smoothstep(.72,.96,max(abs(q.x),abs(q.y))));
 if(f<=0.)return sun;
 vec2 d=vec2(yardResolution.x);
 float s=shadePCF(yardShadow,.5*q+.5,d,1.27,true);
 return min(sun,mix(1.,.033+.967*s,f));
}
void sikaMaterial(inout vec3 c,inout vec3 n,inout float ao,inout float rough,inout float sheen){
 vec3 b=bindPoint,X=normalize(restN);
 float id=yardRig.x,g=yardRig.w,k=yardBody.x;
 float x=b.x,y=abs(b.y),z=b.z,side=sign(b.y);
 float stag=max(0.,k),fawn=max(0.,-k);
 bool claw=abs(part.x-2.)<.48,tail=abs(part.x-3.)<.49;
 float neck=mix(smoothstep(.268,.43,x)*smoothstep(.876,1.193,z),smoothstep(.431,.68,x),g);
 float shin=(1.-smoothstep(.447,.72,z))*(1.-neck);
 // Project the growth field in three planes. On the chest it runs down
 // from the throat, over the ribs it curls back, then down the hind legs.
 float flow=mix(1.026,-1.004,g);
 float a=cos(flow),u=sin(flow);
 vec3 w=pow(abs(X),vec3(3.));
 w/=max(.00001,w.x+w.y+w.z);
 vec2 offset=vec2(.136,.311)*id;
 // No normalisation by a screen-space pixel size: trilinear mipmaps keep
 // fine hairs stable in a pan and on the far side of the yard.
 vec2 axis=mat2(a,-u,u,a)*b.xz;
 vec2 along=vec2(b.x+.324*b.z,b.z-.332*x-.112*x*x+.38*square(z-.796));
 vec4 ribs=texture(yardHair,along*vec2(2.21,2.94)+offset);
 vec4 collarTex=texture(yardHair,axis*vec2(2.04,2.76)+offset);
 vec4 legTex=texture(yardHair,b.zx*vec2(2.63,3.13)+offset);
 vec4 l0=mix(mix(ribs,legTex,tail?1.:shin),collarTex,neck);
 vec4 l1=texture(yardHair,b.zy*vec2(2.18,2.84)-offset);
 vec4 l2=texture(yardHair,b.xy*vec2(2.08,2.84)+offset);
 vec4 f=l0*w.y+l1*w.x+l2*w.z-.5;
 vec4 fleck=texture(yardHair,(b.xz+vec2(.41,-.38)*b.y)*1.07+offset)-.5;
 float fibre=.88*f.r+.48*f.a+.33*fleck.r;
 float tuft=f.b*.63+fleck.b*.58;
 float jitter=.0076*fibre+.013*tuft;
 vec3 lateral=normalize(vec3(-n.y,n.x,.001));
 vec3 vertical=cross(n,lateral);
 vec3 gNormal=f.g*(.36*lateral+.52*vertical)+fleck.a*(.16*lateral-.11*vertical);
 n=normalize(n+.82*gNormal);
 ao=min(1.,part.y+.025);
 if(claw){
  float ridge=sin(715.*z+tuft*1.34+2.14*part.z);
  float heel=smoothstep(.024,.071,z+.65*jitter);
  c=mix(vec3(.035,.024,.017),vec3(.103,.066,.042),heel);
  c*=.902+.124*ridge+.37*tuft;
  c+=vec3(.073,.062,.048)*yardBell((z-.007+tuft*.003)/.005);
  rough=.49+f.r*.19;sheen=.011;ao*=.75+.25*smoothstep(.01,.073,z);
  return;
 }
 float dz=z-.837-.042*smoothstep(.056,.453,x)-.051*smoothstep(.169,.51,-x);
 float arc=.231*atan(dz,max(.0001,y));
 float h=arc+jitter;
 float back=smoothstep(.238,.34,h);
 float topline=smoothstep(.88,1.065,z)*(.79+.21*smoothstep(.02,.51,-x));
 // The near-black dorsal trace diverges to frame the white rump.
 float rumpD=length(vec2((z-.865)*.84,y*.83));
 float rump=1.-smoothstep(.133,.167,rumpD+.55*jitter+max(0.,x+.58)*.94);
 rump*=smoothstep(.414,.561,-x);
 float tailEdge=yardBell((rumpD+.55*jitter+max(0.,x+.58)*.94-.163)/.023);
 tailEdge*=smoothstep(.411,.562,-x);
 float line=topline*yardBell((y+.003*fibre)/(.032+.025*stag+.009*tuft));
 // Cinnamon coat with dark tips and warmer fawns. The rump, belly and
 // throat are built separately to avoid a mechanically repeated gradient.
 vec3 middle=mix(vec3(.431,.137,.047),vec3(.284,.084,.036),stag);
 middle=mix(middle,vec3(.491,.189,.059),fawn);
 middle*=mix(vec3(.92,.891,.872),vec3(1.09,1.108,1.12),yardBody.w);
 c=mix(middle,middle*vec3(.653,.744,.863),back*.79);
 c*=1.+.36*tuft+.083*sin(x*18.+z*7.+tuft)*(.4+.6*max(0.,-x));
 float warm=smoothstep(-.014,.18,-h)*(1.-shin);
 c=mix(c,vec3(.605,.323,.159),warm*.85);
 vec3 pale=vec3(.781,.655,.488);
 float belly=smoothstep(.153,.233,-h+.016*sin(x*26.))*(1.-smoothstep(.214,.401,abs(x+.043)));
 c=mix(c,pale,belly*.98);
 // Body pigmentation merges into a grizzled collar, with a cream throat patch.
 float chest=mix(smoothstep(.371,.567,x)*smoothstep(.611,.836,z),neck,g);
 float brow=mix(smoothstep(.316,.65,x+jitter),smoothstep(.41,.85,x),g);
 float legTone=.5-.5*X.x;
 vec3 cinnamon=mix(vec3(.365,.157,.062),vec3(.19,.075,.033),stag);
 float belowNeck=mix(smoothstep(.452,.634,x-.49*(z-1.19)+jitter),
                     1.-smoothstep(.529,.616,x+.50*(z-.728)+jitter),g);
 vec3 ruff=mix(cinnamon*vec3(.768,.749,.735),vec3(.483,.239,.116),.638*belowNeck);
 ruff*=1.-.345*stag;
 float bib=belowNeck*mix(smoothstep(.988,1.339,z+.031*tuft),1.-smoothstep(.261,.524,z),g);
 ruff=mix(ruff,vec3(.701,.517,.309),bib*(.77-.23*stag));
 ruff=mix(ruff,vec3(.368,.139,.056),.349*smoothstep(.31,.63,brow));
 c=mix(c,ruff,max(chest*.884,neck));
 float inner=1.-smoothstep(.071,.123,y+jitter);
 vec3 leg=mix(vec3(.292,.121,.050),vec3(.569,.32,.169),.18+legTone*.45);
 leg=mix(leg,vec3(.695,.46,.259),.87*inner);
 leg*=1.-.211*yardBell((z-.326)/.042);
 leg*=1.-.246*smoothstep(.179,.245,.34-z);
 c=mix(c,leg,shin);
 c=mix(c,vec3(.119,.052,.028),max(tailEdge,line)*.939);
 // Adjacent sides and siblings do not share masks; small registration
 // drifts are sampled in the comb field, including on silhouette hairs.
 int skin=int(mod(id+step(0.,side)*1.+floor(id*.75),4.));
 vec2 spotCoord=vec2((x+.68+.019*sin(id*9.714+.414)+jitter)/1.24,(h+.23+.006*sin(x*29.+id))/.652);
 spotCoord.x+=.003*sin(h*62.+id);
 float spot=texture(yardSpots,spotCoord)[skin];
 spot=smoothstep(.035,.854,spot)*(.897+.102*fawn-.162*stag);
 spot*=1.-smoothstep(.331,.432,x);
 spot*=1.-smoothstep(.947,1.148,z)*neck;
 c=mix(c,pale*vec3(1.069,1.067,1.123),sat(spot*(1.+.31*tuft)));
 c=mix(c,pale*1.092,rump);
 if(tail)c=mix(vec3(.766,.655,.482),vec3(.143,.058,.027),
   1.-smoothstep(-.46,.22,part.z+jitter*8.));
 float mean=1.+fibre*.81+.32*tuft;
 if(part.x>3.5)mean*=part.z*(1.+.071*part.w);
 c*=max(.235,mean);
 sheen=.621+.18*f.a;rough=.799+.177*f.g;
 ao*=1.-.105*sat(-X.z)*smoothstep(.483,.745,z);
}
void main(){
 #ifndef NANHU_NEAR
 gl_FragDepth=log2(max(.00001,vdepth))*logK;
 #endif
 if(reflection>.5&&worldP.z<lakeZ-.044)discard;
 vec3 p=worldP,ray=p-cameraPosition;
 float range=max(.0001,length(ray));ray/=range;
 vec3 n=normalize(worldN),v=-ray;
 if(dot(n,ray)>0.)n=-n;
 vec3 geom=n,c=albedo0;
 float rough=.733,sheen=.18,ao=1.;
 bool bird=yardBody.x>1.5,head=!bird&&part.x>10.;
 bool eye=bird?abs(part.x-2.)<.49:abs(part.x-12.)<.49;
 if(part.x>59.5){ao=part.y;sheen=.221;rough=.871;}
 else if(bird)birdMaterial(part,uv0,bindPoint,albedo0,geom,v,c,rough,sheen);
 else if(head)headMaterial(part,uv0,bindPoint,albedo0,geom,v,c,rough,sheen);
 else sikaMaterial(c,n,ao,rough,sheen);
 // Share a small band of pigment and soften the contact below the jaw.
 if(!bird&&(!head||abs(part.x-11.)<.49||abs(part.x-18.)<.49)){
  vec3 axis=mix(vec3(.455,0.,.89),vec3(.483,0.,-.876),yardRig.w);
  float along=dot(collar,axis);
  float transition=1.-smoothstep(.009,.138,abs(along+.079));
  float width=length(collar-along*axis);
  transition*=1.-smoothstep(.086,.134,width);
  if(head)transition*=1.-smoothstep(.024,.081,bindPoint.x);
  vec2 st=vec2(along,collar.x*axis.z-collar.z*axis.x+abs(collar.y)*.396);
  vec4 hairs=texture(yardHair,st*vec2(2.044,3.11)+.181*yardRig.x)-.5;
  vec3 sharedTint=mix(vec3(.371,.139,.052),vec3(.234,.078,.033),sat(yardBody.x));
  sharedTint*=max(.32,1.+.62*hairs.r+.49*hairs.a+.211*hairs.b);
  c=mix(c,sharedTint,transition*.93);
  ao*=1.-.112*transition;
 }
 float nv=sat(dot(n,v)),nl=dot(n,sunDir),rim=1.-nv;
 float rain=wet*step(.16,rough)*(.66+.34*max(.0,n.z));
 c*=1.-rain*.153;rough=clamp(rough*(1.-rain*.32),.112,.971);
 float vis=yardMicroShadow(p,geom,sunlight(p,geom,dot(sunDir,geom)));
 vec3 sun=vis*sunColor;
 vec3 skyA=skyColor*(.787+.213*n.z);
 float nightMix=scattering.y;
 vec3 bounce=mix(vec3(.132,.092,.057),vec3(.028,.023,.019),nightMix)*(.71-.45*n.z);
 vec3 localLight=spots(p,n,range,0.)+beams(p,n);
 vec3 ambientLight=skyA+bounce+vec3(.017,.016,.017)+localLight;
 vec3 hemi=mix(bounce,mix(hazeColor,skyColor,.59),smoothstep(-.25,.35,reflect(ray,n).z));
 float diffuse=sat((nl+.149*sheen)/(1.+.149*sheen));
 vec3 light=ambientLight*ao+sun*diffuse*(.32+.68*ao);
 float thin=(!bird&&abs(part.x-20.)<.51)?1.:0.;
 light+=vec3(.543,.103,.041)*thin*sun*sat(-nl);
 vec3 color=max(vec3(0.),c)*light;
 vec3 halfRay=normalize(v+sunDir);
 float nh=sat(dot(n,halfRay)),vh=sat(dot(v,halfRay));
 float aa=max(.000354,rough*rough*rough*rough);
 float shape=aa/(square(nh*nh*(aa-1.)+1.)+.00000014);
 float m=.51*sqrt(aa);
 float geomTerm=.25*sat(nl)/((nv*(1.-m)+m)*(sat(nl)*(1.-m)+m));
 float f0=eye?.024:mix(.026,.0065,sheen);
 float fres=f0+(1.-f0)*yard5(1.-vh);
 color+=sun*ao*min(1.69,fres*geomTerm*shape);
 float envReflection=f0+(max(1.-rough,f0)-f0)*yard5(rim);
 color+=hemi*envReflection*ao*(eye?.432:(.38+.45*(1.-rough)));
 vec3 fibreLight=skyA*.47+sunColor*vis*(.20+.54*sat(nl+.37));
 color+=sqrt(max(vec3(0.),c))*fibreLight*ao*sheen*rim*rim*(.293+.417*rim);
 if(eye){
  vec3 r=reflect(ray,n);
  float d=sat(dot(r,normalize(vec3(.42,-.38,.81))));
  color+=(.087*pow(d,44.)+.38*pow(d,301.))*skyColor;
 }
 // Restrict the broad architectural contact filter on the face and fur.
 pixel=vec4(grade(mist(color,ray,range,p.z)),0.);
}
