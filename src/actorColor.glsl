precision highp sampler2DShadow;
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
uniform sampler2D costumes;
uniform sampler2D signs;
uniform sampler2D behind;
uniform float hasMirror;
uniform float wet;

out vec4 pixel;
float strandNoise(vec2 p){
 return fract(52.982*fract(dot(p,vec2(.06711056,.00583715))));
}
void main(){
 #ifndef NANHU_NEAR
 gl_FragDepth=log2(max(.00001,vdepth))*logK;
 #endif
 if(reflection>.5&&worldP.z<lakeZ-.044)discard;
 if(reflection<.5&&dissolve<-.5){
  vec3 d=worldP-cameraPosition;
  float close=dot(d,d);
  if(bindPoint.z>1.299||close<.064||(bindPoint.z>1.033&&abs(bindPoint.x)<.14))discard;
 }
 if(reflection<.5&&dissolve>0.&&strandNoise(gl_FragCoord.xy)<dissolve)discard;
 int k=int(tag+.35);
 vec3 p=worldP,ray=p-cameraPosition;
 float range=max(.001,length(ray));ray/=range;
 vec3 n=normalize(worldN);
 if(dot(n,ray)>0.)n=-n;
 vec3 R=reflect(ray,n);
 float fres=pow(1.-sat(dot(-ray,n)),3.);
 float frost=0.;
 float rough=.68,spec=.026,metal=0.,lit=0.,alpha=1.;
 vec3 c=albedo0;
 if(k==30)k=8;
 if(k==8&&dynamics.z<1.19&&bindPoint.z>.897&&bindPoint.z<1.19)discard;
 if((k>=1&&k<=9)||k==39){
  vec4 sample0=texture(costumes,uv0);
  vec3 rgb=sample0.rgb;
  float l=dot(rgb,vec3(.29,.59,.12));
  if(k==1||k==8){
   c=complexion(rgb,bindPoint,smoothstep(4.,10.,range));
   c*=mix(1.,.881,dynamics.w);spec=.035;rough=.592;
   if(k==1&&range<3.7){
    // Fine pore contrast is attached to the unposed mesh, never screen noise.
    float size=max(length(dFdx(bindPoint)),length(dFdy(bindPoint)));
    float grain=(strandNoise(floor(uv0*13200.))-.5)*(1.-smoothstep(.00034,.00143,size));
    c*=1.+grain*.053;
    float lip=oval(vec2(bindPoint.x,bindPoint.z),vec2(0.,identity.x>=4.?1.587:1.582),vec2(.024,.009));
    if(bindPoint.y>.089)rough-=.114*lip;
   }
  }else if(k==2){
   if(sample0.a<.45)discard;
   c=iris(uv0,range);rough=.157;spec=.115;
   lit=.172*(1.-scattering.y*.68);
   // Broad skylight catchlight on the upper cornea, even in open shade.
   float pin=pow(max(0.,dot(R,normalize(vec3(.43,.23,.84)))),84.);
   c+=vec3(.19,.21,.22)*pin;
  }else if(k==3||k==39){
   if(k==39){
    if(sample0.a<.457)discard;
    c=hairTint*1.51+vec3(.092,.054,.041);
   }else{
    if(sample0.a<.115)discard;
    float tone=smoothstep(.019,.798,sample0.a);
    vec3 skin=(identity.x>=4.?vec3(.88,.686,.582):vec3(.791,.598,.49))*mix(1.,.881,dynamics.w);
    vec3 fibre=hairTint*.982+vec3(.067,.052,.043);
    c=mix(skin,fibre,.221+.756*sqrt(tone));
   }
   rough=.73;spec=.015;
  }else if(k==4||k==9){
   if(sample0.a<.30)discard;
   c=hairTint*clamp(.48+2.39*l,.4,2.32)+vec3(.014,.012,.012);
   rough=.591;spec=.048;
  }else if(k==7){
   c=rgb*1.01;
  }else{
   c*=min(1.39,(k==5?2.34:1.91)*l+.106);
   if(k==5&&dynamics.z>.5)c=albedo0*clamp(l*1.19+.18,.45,1.32);
   // Screen-printed on the knit in bind space so the ink follows the cloth.
   if(k==5&&dynamics.z>1.18&&bindPoint.y<-.036){
    vec2 q=vec2(bindPoint.x,bindPoint.z-1.359);
    float back=(1.-smoothstep(.142,.184,abs(q.x)))*(1.-smoothstep(.068,.149,abs(q.y)));
    c=mix(c,albedo0*(.984+.061*l),back);
    if(dynamics.z<1.49&&dynamics.y<.5){
     vec2 u=vec2(q.x,-q.y)/vec2(.227,.137)+.5;
     if(all(lessThan(abs(u-.5),vec2(.496)))){
      vec3 ink=dot(topTint,vec3(.29,.56,.15))>.618?vec3(.147,.213,.24):vec3(.952,.925,.811);
      float printMask=texture(signs,vec2(.515,.94)+u*vec2(.224,.06)).r;
      c=mix(c,ink,printMask*.884);
     }
    }
   }
   if(dynamics.z>1.5){
    vec3 ink=dot(topTint,vec3(.29,.56,.15))>.657?vec3(.133,.211,.269):vec3(.934,.933,.876);
    c*=k==6?vec3(.862,.884,.947):vec3(.98,1.,.999);
    float side=abs(bindPoint.x);
    float h=bindPoint.z;
    // Knit hem, contrast side tape and varsity type on the open back.
    if(k==6){
     float stripe=1.-smoothstep(.006,.009,abs(h-.675));
     float trim=smoothstep(.154,.172,side)*(1.-smoothstep(.014,.019,abs(bindPoint.y-.007)));
     c=mix(c,ink,.84*max(stripe,trim));
    }else{
     float stripe=smoothstep(.177,.198,side)*(1.-smoothstep(.004,.009,abs(h-1.345)));
     c=mix(c,ink,.887*stripe);
     vec2 x=vec2(bindPoint.x,1.378-h)/vec2(.204,.070)+.5;
     if(bindPoint.y<-.031&&dynamics.y<.5&&all(lessThan(abs(x-.5),vec2(.495)))){
      c=mix(c,ink,texture(signs,vec2(.75,.25)+x*vec2(.25,.125)).r*.922);
     }
     if(dynamics.x>.5&&dynamics.y<.5&&bindPoint.y<-.032){
      x=vec2(bindPoint.x,1.243-h)/vec2(.283,.185)+.5;
      if(all(lessThan(abs(x-.5),vec2(.495)))){
       vec2 off=vec2(mod(dynamics.x,10.),floor(dynamics.x*.1));
       float mask=texture(signs,vec2(.25,.375)+(off+x*.962+.019)*vec2(.0625,.03125)).r;
       c=mix(c,ink,smoothstep(.14,.94,mask));
      }
     }
    }
   }
   rough=.872;spec=.011;
   float collar=1.-smoothstep(.066,.127,length(vec2(bindPoint.x,bindPoint.z-1.526)));
   if(k==5)c*=1.-.164*collar;
  }
 }else if(k==31){
  float h=bindPoint.z;
  float band=1.-smoothstep(.002,.003,abs(abs(h-.243)-.009));
  vec3 sock=mix(vec3(.87,.896,.91),vec3(.22,.31,.395),band);
  vec3 tan=mix(vec3(.806,.631,.535),vec3(.675,.46,.392),dynamics.w);
  float knee=1.-smoothstep(.023,.072,abs(h-.52));
  c=mix(sock,tan*vec3(1.,1.-.069*knee,1.-.053*knee),smoothstep(.268,.27,h));
  c*=mix(1.,.738,smoothstep(.562,.657,h));
  rough=.79;spec=.024;
 }else if(k==10){
  rough=.22;spec=.094;metal=.21;
 }else if(k==14){
  rough=.16;spec=.23;metal=.42;
 }else if(k==15){
  rough=.89;spec=.016;
 }else if(k==16||k==37||k==38){
  rough=.07;spec=.27;metal=.49;
  alpha=(hasMirror>.5&&range<2.41?.122:.245)+.408*fres;
  if(wet>.016&&range<3.6){
   frost=wet*wetPane(k,bindPoint,sweepCycle,phase)*(1.-smoothstep(1.56,3.42,range));
   alpha+=.32*frost;
  }
 }else if(k==17){
  lit=2.4*dynamics.x;
 }else if(k==18){
  lit=.9*dynamics.x+.78*dynamics.y;
 }else if(k==19){
  lit=dynamics.y*2.;
 }else if(k==20||k==21){
  vec4 ink=texture(signs,uv0);
  if(ink.a<.44)discard;
  c*=ink.rgb;
  if(k==21)lit=.82;
 }else if(k==32){
  float row=clamp(dynamics.w,0.,12.);
  vec2 uv=vec2(uv0.x*.247+.0015,.75+row*.019+uv0.y*.0182+.0004);
  c=texture(signs,uv).rgb;spec=.021;lit=1.312;
 }else if(k==33){
  float row=clamp(dynamics.w,0.,12.);
  vec2 uv=vec2(.877+uv0.x*.121,.375+row*.024+uv0.y*.023+.0005);
  c=texture(signs,uv).rgb;spec=.019;lit=.558;
 }else if(k>=34&&k<=36){
   if(hasMirror>.5&&range<3.25&&reflection<.5){
    vec2 q=uv0-.5;
    float side=float(k-35);
    vec2 extent=k==35?vec2(.459,.302):vec2(.419,.547);
    if(k!=35&&bindPoint.y>2.)extent=vec2(.156,.651);
    vec2 t=vec2(.5-.19*side,.497)+vec2(-q.x,q.y)*extent*(.952+.118*dot(q,q));
    vec3 back=texture(behind,t).rgb;
    float vignette=1.-.185*dot(q,q);
    pixel=vec4(back*vec3(.814,.864,.907)*vignette+vec3(.021,.031,.038),1.);
    return;
   }
   rough=.122;metal=.51;spec=.122;
 }else if(k==29){
  float digit=clamp(abs(dynamics.z),0.,99.);
  vec2 shift=vec2(mod(digit,10.),floor(digit*.1));
  c=vec3(.067,.168,.193);
  vec2 u=(uv0-.5)/vec2(.642,.864)+.5;
  if(all(lessThan(abs(u-.5),vec2(.49))))c=texture(signs,vec2(.25,.375)+(shift+u*.97+.015)*vec2(.0625,.03125)).rgb;
  u=(uv0-vec2(.126,.514))/vec2(.181,.381)+.5;
  float gear=dynamics.z<-.1?1.:(dynamics.z>.1?0.:2.);
  if(all(lessThan(abs(u-.5),vec2(.488))))c=texture(signs,vec2(.836+gear*.053,.943)+u*vec2(.053,.047)).rgb;
  u=(uv0-vec2(.851,.568))/vec2(.241,.313)+.5;
  if(all(lessThan(abs(u-.5),vec2(.491))))c=texture(signs,vec2(.75,.943)+u*vec2(.084,.047)).rgb;
  if(uv0.y>.915&&abs(uv0.y-.946)<.012)c=uv0.x<digit*.019?vec3(.518,.989,.875):vec3(.105,.225,.236);
  lit=.811;
 }else if(k==22){
  lit=1.4;
 }else if(k==23){
  rough=.32;spec=.067;
 }else if(k==24){
  rough=.64;spec=.016;
 }else if(k==25){
  alpha=(1.-smoothstep(.0,.5,length(uv0-.5)))*dynamics.x;
  if(alpha<.003)discard;
  pixel=vec4(.036,.039,.053,alpha);return;
 }else if(k==26){
  lit=1.2*dynamics.x;
  alpha=.22+.35*dynamics.x;
 }else if(k==28){
  c*=topTint;spec=.014;
 }else if(k==40){
  float u=uv0.x*139.+1.215*sin(uv0.y*8.1+uv0.x*10.1);
  float a=1.-smoothstep(.73,4.65,fwidth(u));
  float grain=.126*sin(u)+.088*sin(u*1.487)+.073*cos(2.31*u);
  float ribbon=sin(uv0.x*6.8+sin(uv0.y*4.01))*.136;
  c*=hairTint*(1.15+ribbon+grain*a)+vec3(.015,.012,.012);
  spec=.041;rough=.571;
 }else if(k==27){
  c*=hairTint;
 }else if(k==41){
  vec3 q=bindPoint;
  float stripe=abs(n.z)>.72?q.y:q.z;
  float grain=297.*stripe+sin(q.x*6.7+q.y*3.2+stripe*31.)*1.84+sin(stripe*91.);
  float fade=1.-smoothstep(.55,4.,fwidth(grain));
  c*=1.+.048*sin(grain*.21)+fade*(.051*sin(grain)+.026*sin(grain*2.17));
  c*=.79+.21*smoothstep(.05,.34,q.z);
  spec=.019;rough=.84;
 }else if(k==42){
  rough=.769;spec=.018;
  float quill=(uv0.x*117.+3.*sin(uv0.y*5.1));
  c*=1.+.035*sin(quill)*(1.-smoothstep(.45,3.,fwidth(quill)));
  c*=.76+.24*smoothstep(-.005,.16,bindPoint.z);
 }else if(k==43){
  lit=illum*2.01;
 }
 if((k==5||k==6||k==13||k==28)&&range<8.){
   // Warp and weft in garment coordinates. Filter each axis before it can alias.
   vec2 thread=(k==13||k==28)?vec2(bindPoint.x+.45*bindPoint.y,bindPoint.z)*1550.:uv0*vec2(3220.,3770.);
   vec2 fade=1.-smoothstep(vec2(.63),vec2(3.1),fwidth(thread));
   vec2 weave=sin(thread+vec2(.25,.49)*sin(thread.yx))*fade;
   float yarn=(.029*weave.x+.022*weave.y+.021*weave.x*weave.y);
   float nap=sin(thread.x*.155+sin(thread.y*.093))*.012;
   c*=1.+(yarn+nap*(1.-smoothstep(.66,3.,fwidth(thread.x*.155))))*(1.-smoothstep(3.2,7.9,range));
   c=mix(c,sqrt(c),.091*fres);
   rough=.86;spec=.013;
 }
 float nl=dot(n,sunDir);
 float visible=sunlight(p,n,nl);
 float ao=mix(.63,1.,n.z*.45+.55);
 vec3 ambient=skyColor*(.93*ao+.04);
 vec3 light=sunColor*visible;
 float diffuse=sat(nl)*.95;
 if(k==1||k==8){
   ambient+=vec3(.114,.081,.061)*(1.-scattering.y);
   diffuse=.965*sat((nl+.263)/1.263);
   // A warm, soft terminator for the ears, nose, chin and neck.
   ambient+=sunColor*(.035+.02*visible)*vec3(1.,.59,.39)*(1.-sat(abs(nl)*1.65));
   if(k==1&&bindPoint.z<1.565){
    float throat=1.-smoothstep(1.527,1.574,bindPoint.z);
    ambient*=1.-.206*throat;
   }
 }
 vec3 lamps=spots(p,n,range,0.);
 vec3 fill=mix(vec3(.025,.02,.018),vec3(.49,.389,.26),inside)*(.79+.21*illum);
 vec3 color=decode(c)*(ambient+light*diffuse+lamps+fill+beams(p,n)+lit);
 vec3 tint=mix(vec3(1.),c,metal);
 float specAngle=sat(dot(R,sunDir));
 float shininess=mix(250.,9.,rough*rough);
 color+=light*tint*(pow(specAngle,shininess)*spec*(.84+3.6*fres));
 if(k==1||k==8||k==5||k==6||k==4||k==9||k==13){
    float rim=pow(sat(dot(ray,sunDir)),3.);
    color+=fres*(.015+.053*rim)*light+skyColor*.019*fres;
 }
 if(rough<.4||k==10){
   float a=smoothstep(-.15,.26,R.z);
   vec3 env=mix(vec3(.09,.087,.085),mix(hazeColor,skyColor,.64),a);
   env=mix(env,clouds(R),.42*sat(R.z*2.));
   color+=env*(fres*(.28+metal*.73)+.34*spec)*tint+lamps*spec*.19;
 }
 if(k==42)color+=skyColor*.028*fres;
 if(k==4||k==9||k==27||k==40){
  // Broad tinted sheen along the tangent, deliberately dim in open shade.
  float silk=pow(sat(1.-abs(n.z-.34+ray.z*.37)),6.3);
  color+=skyColor*(.016+.019*fres)*silk*vec3(1.,.89,.87);
 }
 if(portraitLight>.002){
  vec3 key=normalize(vec3(-.67,.57,.65));
  float rim=pow(1.-sat(-dot(ray,n)),2.55);
  float strength=(k==1||k==8)?.447:.312;
  vec3 bounce=decode(c)*vec3(1.01,.961,.921)*(.619+.68*sat(dot(n,key)));
  color=mix(color,bounce,portraitLight*strength);
  if(k==1||k==4||k==9||k==27||k==40)color+=vec3(.042,.035,.028)*portraitLight*rim;
 }
 if(frost>.0)color=mix(color,vec3(.471,.591,.666)*(.851-.611*illum),frost);
 if(inside>.1)color+=decode(c)*inside*vec3(.128,.106,.092);
 color+=decode(c)*spec*.08*(1.-scattering.y);
 pixel=vec4(grade(mist(color,ray,range,p.z)),alpha);
}
