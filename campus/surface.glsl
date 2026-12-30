precision highp sampler2DArray;
precision highp sampler2DShadow;
in vec3 relative;
#ifndef UNDERGROWTH
in vec3 softSurface;
#endif
in vec2 card;
flat in vec4 base;
flat in vec4 props;
flat in vec4 extra;
flat in vec4 finishData;
in float depth;
out vec4 pixel;
#ifdef GLAZING
uniform sampler2D glassImage;
uniform vec4 glassPlane;
uniform mat4 glassVP;
#endif
uniform sampler2D slidePage;
uniform vec4 screens;
uniform sampler2DArray day;
uniform sampler2DArray norm;
uniform sampler2DArray distant;
uniform sampler2D shadowCaster;
uniform vec3 shadeObserver;
uniform sampler2D ambient;
uniform sampler2D floorContact;
uniform sampler2D leafField;
uniform sampler2D night;
uniform sampler2D lakeImage;
uniform sampler2DShadow shade0;
uniform sampler2DShadow shade1;
uniform mat4 sun0;
uniform mat4 sun1;
uniform mat4 sunM;
uniform vec3 shadowStep;
uniform vec3 shadowGrid;
uniform vec4 shadowMap0;
uniform vec4 shadowMapM;
uniform mat4 lakeVP;
uniform float reflection;
uniform float isLake;
uniform float lakeZ;
uniform float polish;
uniform float logK;
uniform int quality;
uniform highp usampler2D tileLights;
uniform highp sampler2D pal;
uniform int lampRow;
float levelAt(ivec2 i){
 int addr=i.y*295+i.x;
 vec4 elevations=texelFetch(pal,ivec2((addr>>2)&4095,4+(addr>>14)),0);
 return elevations[addr&3];
}
float terrain(vec2 p){
 vec2 q=clamp((p+1176.)*.125,vec2(0),vec2(293.9999));
 ivec2 i=ivec2(floor(q)); vec2 t=fract(q);
 float a=levelAt(i),d=levelAt(i+ivec2(1,1));
 float m=t.x>t.y ? levelAt(i+ivec2(1,0)) : levelAt(i+ivec2(0,1));
 return a*(1.-max(t.x,t.y))+m*abs(t.x-t.y)+d*min(t.x,t.y);
}
// Each cascade covers its own square of light space. Hardware PCF smooths
// the individual taps. The blend margins keep every tap within its square.
float shadePCF(sampler2DShadow sm,vec3 at,vec2 pitch,float radius,bool nearField){
   vec2 a=vec2(.832,.277)*pitch*radius,b=vec2(-.277,.832)*pitch*radius;
   float s=texture(sm,vec3(at.xy+a,at.z))+texture(sm,vec3(at.xy-a,at.z))
          +texture(sm,vec3(at.xy+b,at.z))+texture(sm,vec3(at.xy-b,at.z));
   if(quality==2 && nearField){
      vec2 c=vec2(.425,-.198)*pitch*radius,d=vec2(.198,.425)*pitch*radius;
      s+=texture(sm,vec3(at.xy+c,at.z))+texture(sm,vec3(at.xy-c,at.z))
        +texture(sm,vec3(at.xy+d,at.z))+texture(sm,vec3(at.xy-d,at.z));
      s*=.5;
   }
   return s*.25;
}
float sunlight(vec3 p,vec3 n,float d){
 if(skyAlt< -1.5)return .74;
 float c=dot(n,sunDir);
 // Bias expressed in metres per shadow texel. Moving along the receiver
 // normal avoids detached dark fringes at steps, drain covers and bench feet.
 vec3 offset=n*((c<0.?-1.:1.)*(.30+.96*(1.-abs(c))))+sunDir*(.18+.085*abs(c));
 vec3 pt=(sun0*vec4(p+offset*shadowGrid.x,1.)).xyz;
 // Keep cross-fades relative to the actual viewer, including reflections.
 // The bands end before the edge of the cached area, even after the largest step.
 float travel=length(p-shadeObserver);
 float nearEdge=max(max(abs(pt.x),max(abs(pt.y),abs(pt.z))),travel*(.99/21.));
 float s=1.;
 if(nearEdge>.77){
    vec3 mt=(sunM*vec4(p+offset*shadowGrid.y,1.)).xyz;
    float midEdge=max(max(abs(mt.x),max(abs(mt.y),abs(mt.z))),travel*(.991/80.));
    if(midEdge>.811){
      vec3 st=(sun1*vec4(p+offset*shadowGrid.z,1.)).xyz;
      float outside=max(abs(st.x),max(abs(st.y),abs(st.z)));
      if(outside<.997){
        float wide=shadePCF(shade1,st*.5+.5,shadowStep.zz,.81,false);
        s=mix(wide,1.,smoothstep(.934,.997,outside));
      }
    }
    if(midEdge<.991){
      mt=mt*.5+.5;
      mt.xy=mt.xy*shadowMapM.xy+shadowMapM.zw;
      float bridge=shadePCF(shade0,mt,shadowStep.xy,.83,false);
      s=mix(bridge,s,smoothstep(.811,.991,midEdge));
    }
 }
 if(nearEdge<.99){
    pt=pt*.5+.5;
    pt.xy=pt.xy*shadowMap0.xy+shadowMap0.zw;
    float radius=.79;
    if(quality>0){
      vec3 hit=texture(shadowCaster,pt.xy).rgb;
      float z0=dot(hit.gb,vec2(1.,1./255.));
      float gap=max(0.,(pt.z-z0)*319.75);
      // A small, correlated wind displacement is restricted to samples
      // actually cast by moving leaves. Masonry and branch shadows stay put.
      vec2 drift=vec2(.022,.008)*sin(phase*1.45+dot(p.xy,vec2(.66,.767)));
      drift+=vec2(.012,-.014)*sin(phase*2.31+dot(p.xy,vec2(1.92,-.83)));
      vec2 v=drift*shadowStep.xy/shadowGrid.x;
      float canopy=hit.r*smoothstep(.2,1.75,gap);
      if(quality==2){
        vec3 side=texture(shadowCaster,pt.xy+v).rgb;
        float gap1=max(0.,(pt.z-dot(side.gb,vec2(1.,1./255.)))*319.75);
        canopy=max(canopy,side.r*smoothstep(.2,1.75,gap1));
      }
      pt.xy+=v*smoothstep(.07,.93,canopy);
      radius+=smoothstep(.1,7.,gap)*(.42+.32*canopy);
    }
    float nearS=shadePCF(shade0,pt,shadowStep.xy,radius,true);
    s=mix(nearS,s,smoothstep(.77,.99,nearEdge));
 }
 return s;
}
// @finishes
vec3 spots(vec3 wp,vec3 n,float range,float nearGround){
 if(range>1840.||max(abs(wp.x),abs(wp.y))>=1024.||wp.z>80.)return vec3(0);
 int slice=wp.z<0.?0:wp.z<4.8?1:wp.z<10.?2:wp.z<18.?3:wp.z<30.?4:5;
 ivec2 cell=ivec2((wp.xy+1024.)*.125);
 cell=ivec2(cell.x*4,cell.y+slice*256);
 vec3 sum=vec3(0.);
 uvec4 entry=uvec4(0);
 int count=quality==0?7:16;
 for(int i=0;i<16;i++){
   if(i>=count)break;
   if((i&3)==0)entry=texelFetch(tileLights,cell+ivec2(i>>2,0),0);
   uint packedID=entry[i&3];
   if(packedID==0u||(illum<.001 && packedID<32768u))break;
   int key=int(packedID&32767u)-1;
   int width=textureSize(pal,0).x>>2;
   ivec2 at=ivec2((key%width)<<2,lampRow+key/width);
   vec4 lamp=texelFetch(pal,at,0);
   vec3 dp=lamp.xyz-wp;
   float d2=dot(dp,dp);
   float falloff=1.-d2*lamp.w;
   if(falloff<=0.)continue;
   vec4 cone=texelFetch(pal,at+ivec2(2,0),0);
   vec3 l=normalize(dp);
   float flux=smoothstep(cone.w,min(1.,cone.w+.22),dot(cone.xyz,-l));
   if(flux<.0001)continue;
   vec4 energy=texelFetch(pal,at+ivec2(1,0),0);
   vec4 params=texelFetch(pal,at+ivec2(3,0),0);
   float r=mix(energy.w,1.,illum)*(1.-nearGround*params.x*illum);
   float ndl=.119+.881*sat(dot(n,l));
   if(params.x<.5)ndl*=1.-.66*smoothstep(.46,1.,-n.z);
   sum+=energy.rgb*(r*flux*ndl*square(falloff)/(d2+1.68));
 }
 return min(sum,vec3(4.));
}
// Standing and slow-moving water. Wavelengths live in world metres.
// The two travelling maps use independent headings and no screen-space phase.
vec3 lakeColor(vec3 p,vec3 ray,vec3 d,float r,float layer,float shade){
 vec2 u=vec2(.838,-.546),v=vec2(-u.y,u.x);
 vec2 j=vec2(.362,-.932),k=vec2(-j.y,j.x);
 vec2 st=vec2(dot(p.xy,v),dot(p.xy,u))*vec2(.074,.078)-vec2(.002,.016)*phase;
 vec2 su=vec2(dot(p.xy,k),dot(p.xy,j))*vec2(.051,.041)-vec2(-.0015,.008)*phase;
 vec2 a=texture(norm,vec3(st,layer)).rg*2.-.996;
 vec2 b=texture(norm,vec3(su,layer)).rg*2.-.996;
 float pixelSpan=max(length(dFdx(p)),length(dFdy(p)));
 vec2 slope=(v*a.x*.16+u*a.y*.225)*(1.-smoothstep(.11,.68,pixelSpan));
 slope+=(k*b.x*.127+j*b.y*.148)*(1.-smoothstep(.27,1.4,pixelSpan));
 float local=1.-smoothstep(102.,292.,r);
 float optical=quality>0?waterDepth(p.xy,pixelSpan):1.62;
 // Shorter waves in the shallows, two long headings out in the fetch.
 vec2 breeze=vec2(.66,.75);
 float bank=1.-smoothstep(.19,.878,optical);
 float ripple=sin(dot(p.xy,breeze)*31.-phase*3.76+a.x*2.6);
 slope*=.89+.14*smoothstep(.25,1.45,optical);
 slope+=breeze*bank*.011*ripple*(1.-smoothstep(.026,.124,pixelSpan));
 vec3 N=normalize(vec3(slope,1.));
 vec3 R=reflect(ray,N);
 float facing=sat(-dot(N,ray));
 float fres=.05+.863*pow(1.-facing,4.4);
 float lee=smoothstep(.031,.81,optical);
 float deep=smoothstep(.59,1.88,optical);
 vec3 tint=d*skyColor*mix(vec3(2.18,.564,.366),vec3(1.61,.445,.386),deep);
 tint+=mix(vec3(.046,.058,.023),vec3(.025,.044,.026),deep)*(.095+.905*shade)*sunColor;
 tint+=(1.-scattering.w)*shade*vec3(.001,.010,.012);
 tint*=.79+.21*lee;
 if(quality>0&&optical<1.53&&local>.0){
   vec3 bed=stillBed(p,ray,N,optical,pixelSpan,shade,tint,facing);
   tint=mix(tint,bed,local*(1.-smoothstep(.99,1.53,optical)));
 }
 if(illum>.04&&local>.001)tint+=illum*spots(p,vec3(0.,0.,1.),r,.0)*vec3(.031,.043,.027)*local;
 float spec=sat(dot(R,sunDir));
 float lobe=pow(spec,183.)*.272+pow(spec,1250.)*1.92;
 vec3 glint=sunColor*lobe*shade*mix(.63,1.,smoothstep(.018,.20,facing));
 vec3 result=mix(tint,clouds(R),fres*.84)+glint;
 float lake=1.-smoothstep(.025,.8,abs(p.z-lakeZ));
 if(isLake>.5&&lake>0.){
   vec4 clip=lakeVP*vec4(p.xy,lakeZ,1.);
   vec2 q=.5+.5*clip.xy/max(.001,clip.w);
   float edge=max(abs(q.x-.5),abs(q.y-.5))*2.;
   if(edge<1.&&clip.w>0.){
     vec4 baseRay=texture(lakeImage,q);
     float travel=baseRay.a;
     vec3 flatRay=vec3(ray.xy,-ray.z);
     // A waterline hit ends the ray immediately. A sky ray follows
     // the full perturbation in the mirror's own perspective.
     vec4 clipR=lakeVP*vec4(mix(flatRay,R,travel*(.76+.17*illum)),0.);
     vec2 s=.5+.5*clipR.xy/max(.001,clipR.w);
     vec2 delta=clamp(s-q,vec2(-.028),vec2(.028));
     vec2 uv=q+delta;
     vec3 mirror;
     if(quality>0){
       vec2 texel=(.71+.31*illum+.15*travel)/vec2(textureSize(lakeImage,0));
       vec3 blur=texture(lakeImage,uv+texel*vec2(0.,1.12)).rgb;
       blur+=texture(lakeImage,uv+texel*vec2(.85,-.56)).rgb;
       blur+=texture(lakeImage,uv+texel*vec2(-.85,-.56)).rgb;
       mirror=unravelHighlight(blur*(1./3.));
       if(illum>.17){
         // A long vertical footprint of small lights in low-angle views.
         vec2 span=vec2(0.,texel.y*(1.42+1.5*travel));
         vec3 broad=unravelHighlight(texture(lakeImage,uv+span).rgb);
         broad+=unravelHighlight(texture(lakeImage,uv-span).rgb);
         mirror+=max(vec3(0.),.5*broad-mirror)*illum*.33;
       }
     }else{
       vec2 offset=vec2(.31,.51)/vec2(textureSize(lakeImage,0));
       mirror=decode(.5*(texture(lakeImage,uv-offset).rgb+texture(lakeImage,uv+offset).rgb));
     }
     float contact=(1.-smoothstep(.04,.62,r*travel))*(1.-smoothstep(35.,125.,r));
     vec3 localTint=tint;
     localTint+=(1.-scattering.w)*smoothstep(.12,.59,mirror.b)*shade*vec3(-.003,.008,.012);
     float sheen=mix(.067,.13,lee)+illum*.048;
     vec3 c=mix(localTint,mirror,sat(fres+sheen))*(1.-.265*contact)+glint;
     result=mix(result,c,lake*(1.-smoothstep(.99,1.,edge)));
   }
 }
 return result;
}


vec3 poolColor(vec3 p,vec3 ray,vec3 d,float r,float layer,float shade){
 vec2 uv=p.xy*vec2(.118,.227);
 vec2 speed=vec2(.036,.017)*phase;
 vec3 a=texture(norm,vec3(uv+speed,layer)).rgb*2.-1.;
 vec3 b=texture(norm,vec3(uv.yx*.57-speed,layer)).rgb*2.-1.;
 vec2 wave=a.xy+.7*b.yx+vec2(sin(dot(p.xy,vec2(.84,-2.0))+phase),cos(p.y*3.1-phase*.88))*.13;
 vec3 N=normalize(vec3(wave*.21,1.));
 vec3 R=reflect(ray,N);
 float fres=.15+.77*pow(1.-sat(-dot(N,ray)),3.8);
 vec3 above=clouds(R);
 vec3 tint=d*(skyColor+sunColor*.52*shade);
 float spec=pow(sat(dot(R,sunDir)),144.);
 vec3 glint=sunColor*spec*1.7*shade;
 vec3 c=mix(tint,above,fres*.81)+glint;
 return c;
}
// Project the reversed camera onto the exact storey plane. Blend a narrow,
// vertically elongated lobe on waxed wood and smooth stone. Using projected
// coordinates keeps chairs and doors anchored when walking or changing lens.
vec3 softMirror(vec3 p,vec3 color,vec3 ray,vec3 N,float rough,float range){
 vec4 clip=lakeVP*vec4(p.xy,lakeZ,1.);
 if(clip.w<=0.)return color;
 vec2 uv=.5+.5*clip.xy/clip.w;
 float edge=max(abs(uv.x-.5),abs(uv.y-.5))*2.;
 if(edge>.998)return color;
 float gloss=1.-smoothstep(.24,.86,rough);
 float fres=pow(1.-sat(-ray.z),3.38);
 vec2 width=vec2(.0027,.0055)*(.72+rough*1.7)*(1.+.16*smoothstep(1.,12.,range));
 uv+=width*clamp(N.xy*1.28,vec2(-.86),vec2(.86));
 vec3 light=texture(lakeImage,uv).rgb;
 if(quality>0){
   vec2 d=vec2(width.x,-width.y);
   light=light*.32+.17*(texture(lakeImage,uv+width).rgb+texture(lakeImage,uv-width).rgb
                        +texture(lakeImage,uv+d).rgb+texture(lakeImage,uv-d).rgb);
 }
 vec3 mirror=decode(light);
 // Approximate the inverse highlight shoulder before mixing in linear space.
 // This preserves the yellow reflection of lamps without whitening dark joints.
 vec3 cap=max(vec3(0.),mirror-.59);
 mirror=min(vec3(.59),mirror)+.41*cap/max(vec3(.11),vec3(.41)-cap);
 float transmit=(1.-smoothstep(.91,1.,edge))*(1.-smoothstep(42.,68.,range))*gloss;
 return mix(color,mirror*1.08,transmit*(.088+.332*fres));
}
// The substrate under the clipped twigs uses the procedural hedge map
// in three projections. Preserve the continuous leaf scale around corners.
void clippedCrown(vec3 p,vec3 n,float range,float layer,inout vec3 albedo,inout vec3 N){
  vec3 weights=abs(n)*abs(n);
  vec3 q=p*(.82+.14*extra.x);
  vec3 a=texture(day,vec3(q.yz,layer)).rgb;
  vec3 b=texture(day,vec3(q.xz+vec2(.27,.43),layer)).rgb;
  vec3 c=texture(day,vec3(q.xy+vec2(.31,.36),layer)).rgb;
  vec3 grain=a*weights.x+b*weights.y+c*weights.z;
  float d=.36*sin(6.34*p.x+3.57*p.z)+.52*cos(4.24*p.y+5.16*p.x)+.29*sin(9.36*p.y+15.4*p.z);
  float age=grain.g*.61+grain.r*.39;
  float key=clamp(1.+(age-.699)*2.8+.11*d,.21,1.72);
  float light=smoothstep(-.37,.81,n.z);
  float fade=1.-smoothstep(11.,33.,range);
  // Interior leaves are markedly darker. Sun-facing new growth has a
  // warmer red or yellow cast, with a separate response for the gold strokes.
  float warm=extra.z==-4.?1.:.27;
  float gold=extra.z==-7.?1.:0.;
  vec3 pores=vec3(1.+.81*(grain.r-grain.g),1.,1.+.44*(grain.b-grain.g));
  vec3 tint=mix(vec3(1.),vec3(.78,.63,.54),warm*(1.-smoothstep(.51,.82,age))*.85);
  albedo*=key*pores*tint*(.41+.49*light+.069*gold)*(.88+.14*(1.-fade));
  vec2 slopes=clamp(vec2(dFdx(age),dFdy(age)),vec2(-.23),vec2(.23));
  N=normalize(n+vec3(slopes.x,slopes.y,slopes.y*.74+.055*d)*fade*1.21);
}
/* GLASS_FUNCTIONS */
void main(){
 vec3 p=cameraPosition+relative;
 if(reflection>.5 && p.z < lakeZ+(polish>.5?.045:-.03))discard;
 #ifndef NANHU_NEAR
  gl_FragDepth=log2(max(.00001,depth))*logK;
  #endif
 float range=length(relative);
 vec3 ray=relative/max(range,.00001);
 vec3 albedo=base.rgb;
 #ifdef WATER_ONLY
 float skyLight=sunlight(p,vec3(0,0,1),sunDir.z);
 vec3 water=lakeColor(p,ray,albedo,range,0.,skyLight);
 pixel=vec4(grade(mist(water,ray,range,p.z)),1.);
 #else
 if(extra.w<-.5){
   albedo*=2.*decode(texture(leafField,vec2(.5)+p.xy*vec2(1.,-1.)*(1./8192.)).rgb);
   albedo=grassDye(albedo,p,range);
 }
 if(extra.z==-1.)albedo=aquaticDye(albedo,p);
 float opacity=props.y;
 #ifdef IMPOSTOR
 const int kind=6;
 #elif defined(UNDERGROWTH)
 const int kind=12;
 #else
 int kind=int(extra.y+.5);
 #endif
 vec3 n=normalize(cross(dFdx(relative),dFdy(relative)));
 if(dot(n,ray)>0.)n=-n;
 vec3 N=n;
 float metal=props.x,rough=base.w,microAO=1.;
 if(kind==12 && extra.z< -2.5 && card.y> -1.2){
   float outline=4.*card.x*(1.-card.x)*(1.19-.48*card.x);
   if(card.y*card.y>outline)discard;
   float rib=1.-smoothstep(.012,.094,abs(card.y));
   float vein=1.-smoothstep(.013,.132,abs(fract(card.x*5.4-abs(card.y)*1.24)-.5));
   albedo*=.722+.421*card.x+(.27*rib+.119*vein-.195*card.y)*(1.-smoothstep(1.,6.,range));
 }
 float layer=props.w;
 #ifdef PASS_ALPHA
 bool leaf=false;
 #else
 bool leaf=kind==2||kind==6;
 #endif
 float transmission=.46;
 float ao=1.,groundK=0.;vec3 pools=vec3(0.);
 vec2 soil=vec2(1024.+p.x,1024.-p.y)*(1./2048.);
 if(abs(p.x)<1024. && abs(p.y)<1024. && p.z<33. && kind!=4 && kind!=5){
   float h=p.z-terrain(p.xy);
   groundK=1.-smoothstep(.2,1.8,max(0.,h));
   if(groundK>.001){
      ao=mix(1.,texture(ambient,soil).r,groundK);
      if(illum>.001)pools=decode(texture(night,soil).rgb)*(1.35*illum*groundK);
   }
 }
 #if !defined(PASS_ALPHA) && !defined(UNDERGROWTH)
 #ifdef IMPOSTOR
 if(kind==6){
   vec4 it=texture(distant,vec3(card,layer));
   if(it.a<.35)discard;
   albedo*=decode(it.rgb/max(.82,.86+.14*it.a));
 }else
 #endif
 if(kind==0 && extra.z< -2.5){
   clippedCrown(p,n,range,layer,albedo,N);
 }else if(kind==2 && layer>.1){
   vec4 it=texture(day,vec3(card,layer),-.26);
   vec3 ink=min(vec3(1.),it.rgb/max(.79,.60+.40*it.a));
   vec2 slope=clamp(vec2(dFdx(ink.g),dFdy(ink.g)),vec2(-.29),vec2(.29));
   // Suppress the dark streak produced by a shoot seen lengthwise. Let
   // the cutout recede to its rachis gradually at grazing incidence.
   float edgeAngle=extra.z==15.||extra.z==16.?.435:.259;
   float grazing=(1.-smoothstep(.012,edgeAngle,abs(dot(n,ray))))*(1.-smoothstep(9.,32.,range));
   if(it.a<.37+grazing*(.52+.29*ink.g))discard;
   albedo*=decode(ink);
   transmission=.13+.72*ink.g;
   // A local normal variation from leaf values keeps a whole shoot from
   // reflecting like one sheet. Fade it on distant mip levels.
   float relief=.57*(1.-smoothstep(7.,26.,range));
   N=normalize(N+relief*vec3(slope,slope.y*.63));
 }else if(kind==5){
   float skyLight=sunlight(p,vec3(0,0,1),sunDir.z);
   vec3 color=poolColor(p,ray,albedo,range,1.,skyLight);
   if(kind==5&&illum>.001)color+=spots(p,vec3(0.,0.,1.),range,0.)*.129;
   pixel=vec4(grade(mist(color,ray,range,p.z)),1.);
   return;
 }else if(kind==10){
   if(screens.w>0. && any(lessThan(abs(screens.xyz-layer),vec3(.25)))){
     float ratio=(abs(screens.x-layer)<.25?5.342/3.388:16./9.)/screens.w;
     vec2 uv=(card-.5)*max(vec2(1.),vec2(ratio,1./ratio))+.5;
     vec3 projected=decode(texture(slidePage,clamp(uv,vec2(0.),vec2(1.))).rgb);
     albedo=max(abs(uv.x-.5),abs(uv.y-.5))>.5?vec3(.004,.007,.012):projected;
   }else albedo=decode(texture(day,vec3(clamp(card,vec2(.002),vec2(.998)),layer)).rgb);
 }else if(kind==11){
   // Riftsawn timber. Thin grain follows the lecture hall frame, not world XY.
   vec2 d=p.xy+vec2(286.83,242.19);
   float u=dot(d,vec2(-.7313537,.6819984));
   float v=dot(d,vec2(-.6819984,-.7313537));
   bool horizontal=abs(n.z)>.64;
   float a=horizontal?v:(abs(dot(n.xy,vec2(-.7313537,.6819984)))>.65?v:u);
   float b=horizontal?u:p.z;
   float grain=67.*a+.33*sin(8.3*a+2.1*b)+.19*sin(2.3*a-7.4*b);
   float fade=1.-smoothstep(.28,2.82,fwidth(grain));
   albedo*=.995+fade*(.022*sin(grain)+.015*sin(1.69*grain+.21*sin(b*1.2))+.011*cos(6.3*grain+.7*a));
 }else if(finishData.w>.1){
   surfaceDetail(p,n,range,groundK,albedo,N,rough,metal,microAO);
 }else if(layer>.1){
   bool roof=abs(n.z)>.648;
   vec3 tangent=roof ? vec3(1.,0.,0.) : (abs(n.x)>abs(n.y)?vec3(0.,1.,0.):vec3(1.,0.,0.));
   vec3 bitangent=roof?vec3(0.,1.,0.):vec3(0.,0.,1.);
   vec2 uv=vec2(dot(p,tangent),dot(p,bitangent))*extra.x;
   vec4 it=texture(day,vec3(uv,layer));
   if(kind==3 && it.a<.44)discard;
   albedo*=decode(it.rgb);
 }
 #endif
 #if !defined(UNDERGROWTH) && !defined(PASS_ALPHA) && !defined(IMPOSTOR)
 if((extra.z==-1. || kind==13 || kind==14 || kind==15)&&dot(softSurface,softSurface)>.0004){
   vec3 plane=normalize(softSurface);
   if(dot(plane,n)<0.)plane=-plane;
   N=normalize(N+(plane-n)*(kind==13?.722:.914));
   if(kind==15){
     // Contrasting smooth carved transitions and crisp chiselled planes.
     float edge=smoothstep(.712,.965,dot(plane,n));
     N=normalize(mix(n,N,.08+.89*edge));
     microAO*=1.-.78*card.x;
     if(rough>.5){
       // Solid stone rather than a tiling paving page. Two non-parallel cuts
       // into the same continuous field keep quartz attached to the geometry.
       vec3 q=p-vec3(343.,539.,-2.);
       vec2 a=q.xy+vec2(.618,.842)*q.z;
       vec2 b=q.zy+vec2(-.653,.414)*q.x;
       float fade=1.-smoothstep(.002,.012,max(length(dFdx(q)),length(dFdy(q))));
       float grain=seamlessVariation(214.*a)*.58+.42*seamlessVariation(153.*b);
       float mineral=seamlessVariation(42.*b+9.*a);
       float hue=seamlessVariation(5.7*a-3.2*b);
       float fleck=(grain-.5)*.38+smoothstep(.746,.901,grain)*.112-.115*(1.-smoothstep(.11,.24,grain));
       albedo*=(1.+.128*(mineral-.5)+mix(.103,.66,fade)*fleck)*mix(vec3(.953,.952,.971),vec3(1.069,1.049,1.035),hue);
       float mica=(mineral-.5)*.036+fade*fleck*.179;
       N=normalize(N+mica*(vec3(.8,.41,-.6)-N*dot(N,vec3(.8,.41,-.6))));
       rough=clamp(rough+.16*(grain-.5),.51,.93);
     }
   }
   if(kind==14){
     // The plaza castings have cool patina in recesses and rubbed warm
     // exposed planes. Keep sharp keyboard edges instead of rounding boxes.
     float fidelity=smoothstep(.69,.944,dot(plane,n));
     N=normalize(mix(n,N,.21+.76*fidelity));
     vec2 grain=p.xy+vec2(.61,.872)*p.z;
     float oxide=.61*seamlessVariation(6.57*grain)+.39*seamlessVariation(26.1*(grain+vec2(p.z*.69,0.)));
     float ageing=smoothstep(.598,.862,oxide)*(.64+.31*N.z);
     albedo=mix(albedo*(.85+.26*oxide),vec3(.059,.106,.094),ageing*.83);
     rough=clamp(rough+.12*ageing-.035*N.z,.275,.84);
     metal*=1.-.36*ageing;
   }
   if(kind==13){
     // At this island the upstream water plane is z=1.55 m ENU. A wet
     // gradient reflects the local controlled level, not the camera's mirror.
     float stain=seamlessVariation(3.1*p.xy+p.z*vec2(2.46,4.63));
     float wet=1.-smoothstep(1.56,1.74,p.z-.11*stain);
     float moss=smoothstep(.45,.87,stain)*(.29+.71*smoothstep(-.21,.6,N.z));
     albedo*=mix(vec3(.855,.863,.891),vec3(.54,.66,.385),moss)*(1.-.42*wet)*(.94+.13*stain);
     rough=mix(rough,.318,wet);
   }
 }
 #endif
 float ndl=dot(N,sunDir);
 float occlusion=sunlight(p,n,ndl);
 vec3 color;
 if(extra.z==-1.){
   float flower=smoothstep(.42,.47,extra.w);
   float trans=.34+.14*flower;
   float back=trans*max(-ndl,0.)+.16*pow(sat(dot(ray,sunDir)),5.);
   vec3 through=vec3(1.12,1.08,.71)*back;
   vec3 direct=sunColor*(vec3(.084+.83*max(ndl,0.))+through)*(.086+.914*occlusion);
   float wax=pow(sat(dot(reflect(ray,N),sunDir)),52.);
   float edge=pow(1.-sat(-dot(N,ray)),4.);
   color=albedo*(ao*(skyColor*(.6+.15*N.z)+direct)+pools+spots(p,N,range,groundK));
   color+=sunColor*wax*.051*occlusion+skyColor*edge*.041;
 }else if(extra.z< -2.5 && (kind==0||kind==12)){
   float seasonal=extra.z==-4.?.50:.18;
   albedo*=mix(vec3(1.),vec3(1.18,.962,.846),autumn*seasonal);
   float through=.19*pow(sat(dot(ray,sunDir)),4.);
   float incident=max(ndl,0.)+.317*max(-ndl,0.)+through;
   float tip=kind==12?smoothstep(.06,.92,card.x):.43;
   vec3 ambience=skyColor*(.68+.14*tip);
   color=albedo*(ao*(ambience+sunColor*(.127+.754*incident)*occlusion)+pools+spots(p,N,range,groundK));
   if(kind==12 && range<18.){
     float shine=pow(sat(dot(reflect(ray,N),sunDir)),22.);
     color+=sunColor*.019*shine*tip*occlusion;
   }
 }else if(kind==12){
   bool fallen=extra.x<0.;
   float top=fallen?1.:smoothstep(.0,.86,card.x);
   if(fallen&&range<5.2){
     float grace=1.-smoothstep(1.,5.2,range);
     float rib=1.-smoothstep(.004,.028,abs(card.y));
     float small=abs(fract(5.91*card.x-3.64*abs(card.y))-.5);
     if(extra.x==-7.)small=abs(fract(atan(card.y,card.x+.34)*5.7)-.5);
     albedo*=1.+grace*(.16*rib+.10*(1.-smoothstep(.018,.117,small))-.19*length(card));
   }
   vec3 leafNormal=normalize(mix(N,vec3(0,0,1),.61));
   float front=.31+.5*abs(dot(leafNormal,sunDir));
   color=albedo*(skyColor*.74+front*sunColor*occlusion)*ao;
   color+=albedo*(pools+spots(p,leafNormal,range,groundK));
   color*=.68+.63*top;
 }else if(leaf){
   float seed=extra.w*(1./.49);
   float colourZone=sin(dot(p,vec3(.791,.619,1.174)))*.37+.17*cos(p.z*2.1-p.y*.93);
   albedo=foliarDye(albedo,int(extra.z+.5),seed,colourZone,kind==6);
   float through=pow(sat(dot(ray,sunDir)),3.6);
   float back=max(0.,-ndl);
   float diffuse=.263+.51*max(0.,ndl)+(.245+.288*transmission)*back;
   if(kind==6)diffuse=.585;
   vec3 key=sunColor*diffuse*(.118+.882*occlusion);
   vec3 ambientLeaf=skyColor*vec3(.737,.766,.808);
   color=albedo*((ambientLeaf+key)*ao+pools+spots(p,N,range,groundK));
   float rim=(.045+.62*occlusion)*through*transmission*(.66+.60*back);
   color+=albedo*sunColor*vec3(1.14,1.07,.69)*rim;
   if(kind==2 && range<35.){
     float shine=pow(sat(dot(reflect(ray,N),sunDir)),27.);
     color+=sunColor*(.016*shine*occlusion*transmission);
   }
 }else{
   float k=.72+.28*N.z;
   vec3 skyTint=mix(vec3(1.03,.91,.78),vec3(.97,1.,1.08),.5+.5*N.z);
   vec2 probe=skyAccess(p,n,range);
   float visible=probe.x;
   // The diffuse ground return is warmer than open sky. Obstructed areas
   // retain scattered daylight without carrying over any solar shadow.
   float daylight=.315+.744*sqrt(visible);
   vec3 diffuseGain=mix(vec3(1.08,1.01,.957),vec3(.97,1.,1.04),visible);
   vec3 ambientLight=skyColor*skyTint*diffuseGain*(k*daylight)*(.90+.10*occlusion)*ao;
   vec3 sunLight=sunColor*max(ndl,0.)*occlusion*(.32+.68*ao);
   vec3 artificial=pools+spots(p,N,range,groundK)*(1.+.08*(1.-visible)*(1.-illum));
   vec3 cct=mix(vec3(1.05,.99,.919),vec3(1.119,.954,.803),illum);
   artificial+=cct*probe.y*(.772+.23*n.z)*(.946+.165*illum);
   color=albedo*(sunLight*(.82+.18*microAO)+(ambientLight+artificial)*microAO);
   float facing=sat(-dot(N,ray));
   float edge=pow(1.-facing,4.);
   vec3 R=reflect(ray,N);
   float shine=pow(max(0.,dot(R,sunDir)),mix(178.,7.,rough*rough));
   if(kind==7||kind==8){
     // Aerated water scatters both up-light and skylight through the film.
     vec3 lamp=illum>.001?spots(p,vec3(0.,0.,-1.),range,0.):vec3(0.);
     float flash=square(.5+.5*sin(p.z*34.+dot(p.xy,vec2(18.,-13.))+phase*12.));
     vec3 soft=skyColor*.77+sunColor*(.27+.27*occlusion)*(.55+.40*abs(ndl));
     color=albedo*(.34*soft+.49*ambientLight+.36*sunLight+lamp*(.49+.18*flash));
     color+=sunColor*(.31*occlusion*edge+shine*.91)+skyColor*(flash*.33+edge*.55);
     opacity=min(1.,opacity*(.88+.12*flash)+.26*edge);
   }else if(kind==1){
     #ifdef GLAZING
     if(quality>0&&reflection<.5&&polish<.5&&opacity>.998&&extra.w==0.&&abs(n.z)<.066){
       facadeLight(p,n,ray,R,range,facing,rough,metal,occlusion,shine,color,albedo);
     }else
     #endif
     {
       vec3 env=R.z>-.02 ? clouds(R) : (.051+.07*max(0.,1.+R.z))*skyColor*vec3(.49,.83,.85);
       float amount=.071+.076*metal+.35*edge;
       color=mix(color,env,amount*mix(.55,1.,occlusion));
       color+=sunColor*occlusion*shine*(.19+.41*metal);
     }
     if(opacity<.99)opacity=min(1.,opacity+edge*.26);
   #ifndef PASS_ALPHA
   }else if((finishData.w>.1||kind==11||kind==15)&&quality>0){
     color=microfacet(albedo,N,ray,facing,ndl,rough,metal,visible,occlusion,microAO,ambientLight,artificial,color);
   #endif
   }else if(rough<.79||metal>.51){
     color+=(.041+.16*metal)*square(1.-rough)*skyColor*(.13+edge);
     color+=sunColor*max(ndl,0.)*occlusion*shine*(.066+metal*.41)*square(1.-rough);
   }
   // A finite-radius, static visibility term. Leave the mirror lobe,
   // glass and emissive elements alone. Bound the mip footprint at grazing angles.
   #ifndef PASS_ALPHA
   if(extra.w>1.5 && n.z>.987 && reflection<.5 && range<62.){
     float lod=clamp(log2(max(.01,range*.045*inversesqrt(max(.035,-ray.z)))),0.,3.);
     float contact=textureLod(floorContact,card,lod).r;
     color*=1.-.84*contact*(1.-smoothstep(38.,62.,range));
   }
   if(kind==9 && polish>.5 && reflection<.5 && n.z>.987 && abs(p.z-lakeZ)<.032 && range<68.)
     color=softMirror(p,color,ray,N,rough,range);
   #endif
   float glow=mix(max(0.,extra.z),props.z,illum);
   if(extra.w>.5)color+=glow*vec3(1.06,.915,.554)*smoothstep(10.5,48.,range);
   else if(glow>0.)color+=glow*mix(albedo,albedo*vec3(1.32,1.14,.86),illum)*1.19;
 }
 color=mist(color,ray,range,p.z);
 // The opaque part of the exterior mirror stores the fraction of the
 // reflected path beyond the plane. Sky already writes one. Nothing
 // samples this metadata for indoor mirrors or the main colour pass.
 if(reflection>.5&&isLake>.5&&opacity>.998)
   opacity=sat((p.z-lakeZ)/max(.01,p.z-cameraPosition.z));
 pixel=vec4(grade(color),opacity);
 #endif
}
