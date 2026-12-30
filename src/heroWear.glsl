uniform sampler2D wearTile;
// Widths below are measured on the unposed cut. Filter both the stitch and
// its spacing so the needlework fades into a stable seam in the chase view.
float wLine(float d,float width){
 float aa=max(.000012,fwidth(d));
 return (1.-smoothstep(width-.45*min(aa,width),width+.68*aa,abs(d)))*min(1.,width*2./aa);
}
float wThread(float d,float lengthAlong){
 float s=lengthAlong*298.;
 return wLine(d,.00057)*(.76+.24*cos(s*6.283185)*(1.-smoothstep(.08,.56,fwidth(s))));
}
float wEdge(vec2 uv){return min(min(uv.x,uv.y),min(1.-uv.x,1.-uv.y));}
vec3 wBump(vec2 uv,vec3 n,vec2 normalXY,float gain){
 vec3 dx=dFdx(worldP),dy=dFdy(worldP);
 vec2 tx=dFdx(uv),ty=dFdy(uv);
 vec3 a=cross(dy,n),b=cross(n,dx);
 vec3 tangent=a*tx.x+b*ty.x;
 vec3 bitangent=a*tx.y+b*ty.y;
 float scale=inversesqrt(max(1.e-25,max(dot(tangent,tangent),dot(bitangent,bitangent))));
 return normalize(n+gain*scale*(normalXY.x*tangent+normalXY.y*bitangent));
}
// Yarn-dyed flannel in the unrolled pattern, with the cuff cut on bias.
vec3 wCheck(vec2 st,vec3 base){
 vec2 p=st/.069;
 vec2 a=(1.-smoothstep(vec2(.14),vec2(.173),abs(fract(p)-.5)))*(1.-smoothstep(vec2(.20),vec2(.64),fwidth(p)));
 vec2 line=(abs(fract(p+.5)-.5)-.079)*.069;
 float warp=.227*a.x+.204*a.y;
 vec3 cloud=mix(base,vec3(.123,.162,.209),warp);
 cloud=mix(cloud,vec3(.891,.874,.802),.389*max(wLine(line.x,.00111),wLine(line.y,.00111)));
 cloud*=1.-.249*wLine((fract(p.y+.071)-.5)*.069,.00134);
 return cloud;
}
void wAthletics(int k,vec3 q,inout vec3 c){
 vec3 ink=dot(topTint,vec3(.29,.56,.15))>.628?vec3(.133,.211,.269):vec3(.934,.933,.876);
 bool sports=dynamics.z>1.5;
 float side=abs(q.x);
 if(sports&&k==6){
   c*=vec3(.884,.914,.951);
   float stripe=wLine(q.z-.668,.0031)+.74*wLine(q.z-.656,.0021);
   float panel=smoothstep(.161,.187,side);
   float trim=panel*(1.-smoothstep(.011,.015,abs(q.y-.011)));
   c=mix(c,ink,.79*min(1.,stripe+trim));
   c*=1.-.103*wLine(q.z-.648,.0019);
   return;
 }
 if(k==53&&sports&&q.z>1.442){
   c=mix(c,ink,.88);
   return;
 }
 if(k!=50)return;
 if(sports){
   bool team=dynamics.x>.5;
   bool sleeve=uv0.y<.85;
   float cuff=q.z-(identity.x<4.?1.259:1.270);
   float stripe=sleeve?max(wLine(cuff,.0046),wLine(cuff-.014,.0024)):0.;
   float arch=(q.z-1.370+1.61*(side-.158))*.527;
   float trim=sleeve?0.:wLine(arch,.006)*smoothstep(.104,.131,side)*smoothstep(1.276,1.313,q.z);
   float panel=sleeve?0.:smoothstep(.126,.161,side)*(1.-smoothstep(1.23,1.385,q.z));
   c*=1.-.23*panel;
   c=mix(c,ink,.859*max(stripe,trim));
   if(q.y>.074&&q.z>1.182&&side<.134){
      vec2 uv=team?vec2(-q.x,1.36-q.z)/vec2(.183,.063)+.5:vec2(.07-q.x,1.354-q.z)/vec2(.085,.032)+.5;
      if(all(lessThan(abs(uv-.5),vec2(.495))))c=mix(c,ink,.91*texture(signs,vec2(.75,.25)+uv*vec2(.25,.125)).r);
      if(team){
       vec2 u=vec2(-q.x,1.259-q.z)/vec2(.186,.122)+.5;
       if(all(lessThan(abs(u-.5),vec2(.495)))){
         vec2 off=vec2(mod(dynamics.x,10.),floor(dynamics.x*.1));
         c=mix(c,ink,smoothstep(.15,.93,texture(signs,vec2(.25,.375)+(off+u*.962+.019)*vec2(.0625,.03125)).r));
       }
      }
   }
 }else if(q.y>.083&&q.x>.034&&q.x<.127){
    vec2 u=vec2(.077-q.x,1.341-q.z)/vec2(.077,.046)+.5;
    if(all(lessThan(abs(u-.5),vec2(.493))))c=mix(c,ink,.902*texture(signs,vec2(.515,.94)+u*vec2(.224,.06)).r);
 }
 if(q.y>-.036||dynamics.y>.5)return;
 if(!sports){
    vec2 u=vec2(q.x,1.359-q.z)/vec2(.227,.137)+.5;
    if(all(lessThan(abs(u-.5),vec2(.496))))c=mix(c,ink,texture(signs,vec2(.515,.94)+u*vec2(.224,.06)).r*.884);
 }else{
    vec2 u=vec2(q.x,1.378-q.z)/vec2(.204,.070)+.5;
    if(all(lessThan(abs(u-.5),vec2(.495))))c=mix(c,ink,texture(signs,vec2(.75,.25)+u*vec2(.25,.125)).r*.922);
    if(dynamics.x>.5){
      u=vec2(q.x,1.243-q.z)/vec2(.283,.185)+.5;
      if(all(lessThan(abs(u-.5),vec2(.495)))){
       vec2 off=vec2(mod(dynamics.x,10.),floor(dynamics.x*.1));
       float mask=texture(signs,vec2(.25,.375)+(off+u*.962+.019)*vec2(.0625,.03125)).r;
       c=mix(c,ink,smoothstep(.14,.94,mask));
      }
    }
 }
}
void shadeWear(int k,inout vec3 c,inout vec3 n,inout float rough,inout float spec,inout float metal,inout float ao,float range){
 vec3 q=bindPoint;
 vec2 uv=uv0;
 bool cloth=(k>=50&&k<=53)||k==55||k==56||k==58||k==63||k==67||k==68||k==69;
 bool bag=k==55||k==56||k==67;
 bool shorts=k==6&&dynamics.z>1.5;
 bool denim=(k==6||k==11)&&!shorts;
 
 rough=.76;spec=.023;
 if(cloth){
   float d=c.r;
   // Contact under both padded straps is present only while the bag is worn.
   ao=pow(max(.10,mix(c.g,c.b,step(.5,dynamics.y))),1.21);
   if(bag){
     c=bagTint*d*vec3(1.094,1.092,1.084);
     c*=k==56?.926:1.;
     if(k==56){
        uv*=vec2(.06,1.);
        float seam=abs(uv0.x-.5)-.371;
        c*=1.-.167*wLine(seam,.048);
        c*=1.+.271*wThread(seam*.06,uv.y);
     }
     if(k==55){
       float lip=wLine(q.z-1.021-.0025*cos(q.x*41.),.0021);
       c*=1.-.16*(lip+1.-smoothstep(1.013,1.025,q.z));
       float corner=1.-smoothstep(.006,.022,abs(abs(q.x)-.113));
       float raised=step(.998,q.z)*step(q.z,1.226)*step(q.y,-.292);
       c*=1.-.076*corner*raised;
       float panel=step(q.y,-.316);
       float hem=1.-smoothstep(.005,.021,abs(q.z-1.06));
       float crimp=abs(q.x)-.109+.007*cos(q.z*31.);
       c*=1.-panel*(.08*hem+.089*wLine(crimp,.0018));
       c*=1.+panel*.12*wThread(crimp-.004,q.z);
     }
     rough=.839;
   }else{
     vec3 dye=topTint;
     // Dark indigo colourway, neutral response for light and saturated options.
     float indigo=1.-smoothstep(.01,.082,distance(dye,vec3(.19216,.32941,.46667)));
     dye=mix(dye,vec3(.145,.211,.333),indigo);
     c=dye*d;
     if(k==58){
       vec2 pat=uv;
       if(q.z<.942&&abs(q.x)>.162)pat=mat2(.707,.707,-.707,.707)*pat;
       c=wCheck(pat,c);
     }
     if(k==68)c=vec3(.812,.803,.757)*d;
     if(k==69){
        float arc=q.z-1.384+.193*abs(q.x);
        float yoke=smoothstep(-.003,.003,arc);
        c*=.916+.139*yoke;
        c*=1.-.25*wLine(arc,.0024)+.32*wThread(arc-.004,q.x);
        c*=1.+.127*wThread(abs(q.x)-.014,q.z)*smoothstep(.058,.1,q.y);
     }
     if(k==50){
       float sleeve=smoothstep(.136,.189,abs(q.x));
       float turn=q.z-(identity.x<4.?1.246:1.257);
       c*=1.-sleeve*.123*wLine(turn,.0026)+sleeve*.141*wThread(turn+.003,uv.x);
       c*=1.-.112*wLine(q.z-.946,.0016)+.149*wThread(q.z-.949,q.x);
     }
     if(k==50||k==53)wAthletics(k,q,c);
     if((k==50||k==51||k==58||k==69)&&q.z>1.265){
       // A twin needle follows the angled armhole round the sleeve cap.
       float dArm=(q.z-1.393-1.94*(abs(q.x)-.184)+.13*q.y)*.458;
       float line=smoothstep(1.282,1.361,q.z);
       float edge=wLine(dArm,.0026);
       float s=q.z-.34*q.y;
       float stitch=wThread(abs(dArm)-.0045,s);
       float lip=wLine(dArm-.0032,.0022)-wLine(dArm+.0032,.0022);
       c*=1.+line*(.20*stitch-.21*edge+.047*lip);
       n=wBump(vec2(dArm,s),n,vec2(lip,0.),line*.143);
     }
     if(k==53){
       float rib=uv.x*348.;
       c*=.891+.066*sin(rib*6.2831)*(1.-smoothstep(.16,.64,fwidth(rib)));
       uv*=vec2(1.23,.72);
     }
     if(k==63){
       uv*=vec2(.269,.162);
       float opening=(abs(uv0.x-.5)-.467)*.249;
       c*=1.-.117*wLine(opening,.0046);
       c*=1.+.194*wThread(opening,uv.y);
     }
     if((k==51||k==52)&&heroEye.w<.5&&q.y>.08&&abs(q.x)<.096&&q.z>1.217){
       // Contact follows the free end of each cord, including the unequal
       // metal tips. A wider penumbra forms as the string lifts off the knit.
       float side=sign(q.x),phase=6.2831853*heroMotion.z;
       float freeEnd=smoothstep(.0,.177,1.454-q.z);
       float sway=(sin(phase+.23*side)*.018-.019*heroMotion.w)*heroMotion.y;
       float arc=mix(.037,.046,smoothstep(.0,.103,1.455-q.z))+.0016*side;
       float center=side*arc+freeEnd*(sway+.002*sin(heroMotion.x*2.12));
       float gap=clamp(.15-q.y+.016*freeEnd*heroMotion.y,.002,.057);
       float penumbra=.005+gap*.384;
       float lengthMask=smoothstep(1.239+.009*side,1.258+.009*side,q.z)*(1.-smoothstep(1.429,1.458,q.z));
       float contact=(1.-smoothstep(.0,penumbra,abs(q.x-center)))*lengthMask;
       ao*=1.-contact*.343*(1.-smoothstep(.006,.046,gap));
     }
     if(k==52){
       float rim=wLine(uv.y-.097,.0024);
       c*=1.+.061*rim;
       c*=1.-.271*smoothstep(.114,.168,uv.y);
     }
     rough=k==69?.639:k==50&&dynamics.z>1.5?.762:.865;
   }
 }else if(shorts){
   wAthletics(k,q,c);
   rough=.778;
 }else if(denim){
   vec3 seamColor=vec3(.745,.623,.429);
   float seam=0.;
   if(k==11){
     float d=min((.5-abs(uv.x-.5))*.098,min(uv.y*.12,(1.-uv.y)*.134));
     float s=uv.y*.124+uv.x*.095;
     c*=1.-.25*wLine(d,.0024)-.19*wLine((1.-uv.y)*.14-.013,.0023);
     seam=wThread(d-.004,s)+wThread(d-.007,s)+wThread((1.-uv.y)*.134-.012,s);
     c*=.971;
     uv*=vec2(.099,.142);
   }else{
     if(q.y>.013&&q.z>.76){
        float rise=smoothstep(.768,.844,q.z);
        float front=q.x-.002-.006*sin(q.z*31.)-.003*exp(-square((q.z-.849)*33.));
        float fly=front-.019*smoothstep(.789,.841,q.z);
        float hand=abs(q.x)-.164+.046*smoothstep(.84,.937,q.z);
        c*=1.-rise*(.243*wLine(front,.0027)+.138*wLine(hand,.0045)+.077*wLine(fly,.0027));
        seam+=rise*(.79*wThread(fly-.001,q.z)+.61*wThread(hand-.0031,q.z));
     }
     if(q.y<-.034&&q.z>.776){
       float fly=abs(q.x)-.0033;
       c*=1.-.18*wLine(q.x,.0045);
       seam+=wThread(fly,q.z);
     }
     float side=q.y+.006+.018*exp(-square((q.z-.374)/.212));
     if(abs(q.x)>.129) {
        c*=1.-.20*wLine(side,.0025);
        seam+=.62*wThread(abs(side)-.003,q.z);
     }
     c*=.929+.054*cos(uv.y*54.+q.x*36.+q.y*32.);
     // A faded fold remembers the needle line just inside each hem.
     float hem=q.z-.119-.004*cos(uv.x*26.);
     c*=1.-.204*wLine(hem,.0025);
     seam+=.74*wThread(hem+.003,uv.x);
     float whiskers=q.z*184.+q.x*31.+q.y*52.+2.2*cos(q.x*66.+q.z*14.);
     c*=1.+(.047*cos(whiskers)+.026*cos(whiskers*1.573+.4))*smoothstep(.639,.826,q.z)*smoothstep(-.06,.07,q.y);
   }
   float cool=1.-smoothstep(.04,.16,abs(c.b-c.g));
   c=mix(c,c*vec3(.973,.899,.97),cool*.79);
   c=mix(c,seamColor,min(.71,.63*seam));
   uv=mat2(.87,.49,-.49,.87)*uv;
   rough=.81;
 }else if(k==14){
   rough=.331;metal=.815;spec=.056;
 }else if(k==15){
   rough=.633;spec=.029;
 }else if(k==20){
   c*=texture(signs,clamp(uv,vec2(.014),vec2(.986))*vec2(.25,.125)).rgb;
   float d=min(min(uv.x,1.-uv.x)*.108,min(uv.y,1.-uv.y)*.045);
   c*=1.-.159*wThread(d-.003,uv.x*.108+uv.y*.045);
   uv*=vec2(.108,.045);rough=.79;
 }else if(k==28){
   // A smoked glass face with a standby indicator and a fine scale.
   vec2 xy=uv-.5;
   float radial=length(xy);
   float ticks=atan(xy.y,xy.x+.000001)*1.9098593;
   float marks=wLine((fract(ticks+.5)-.5)*.181,.012)*wLine(radial-.381,.047);
   c=mix(c,vec3(.56,.657,.663),marks*.818);
   c=mix(c,vec3(.27,.65,.627),wLine(radial-.216,.018)*smoothstep(-.106,.076,xy.y));
   rough=.197;spec=.045;
 }else if(k==57){
   float tooth=uv.y*401.;
   float slot=abs(uv.x-.5);
   float line=smoothstep(.018,.078,slot)*(1.-smoothstep(.143,.243,slot));
   c=mix(c,vec3(.337,.343,.331),line*(.66+.31*cos(tooth*6.2831)*(1.-smoothstep(.18,.66,fwidth(tooth)))));
   c*=1.-.47*wLine(slot,.044);
   rough=.603;spec=.031;
 }else if(k==54||k==59){
   float braid=(uv.y+.63*uv.x)*412.;
   c*=1.+.094*sin(braid*6.2831)*(1.-smoothstep(.24,.72,fwidth(braid)));
   rough=.875;
 }else if(k==64){
   float star=1.-smoothstep(.039,.117,length(uv-vec2(.35,.66)));
   c=mix(c,vec3(.97,.939,.89),star*.81);
   rough=.278;spec=.052;
 }else if(k==65){
   if(uv.y<.14){
    float radial=abs(fract(uv.x/.10471975)-.5)*.10471975;
    float seam=abs(radial-.05236);
    float unroll=smoothstep(.004,.021,abs(uv.x));
    c*=1.-.124*wLine(seam,.0014)*unroll+.084*wThread(seam-.003,uv.y);
    c*=1.-.125*wLine(uv.y-.014,.0012)+.081*wThread(uv.y-.016,uv.x);
   }else if(uv.y>.996&&uv.y<1.08){
    for(int i=0;i<4;++i)c*=1.-.107*wThread(uv.y-1.067+float(i)*.0051,uv.x);
   }
   rough=.794;
 }else if(k==66){
   float holes=1.-smoothstep(.041,.095,length(vec2(abs(uv.x-.5)-.164,uv.y-.5)));
   c*=1.-.74*holes;
   rough=.519;spec=.038;
 }else if(k==60){
   if(dynamics.z>1.5)c=mix(c,topTint,.7*smoothstep(.041,.071,abs(uv.x))*(1.-smoothstep(.09,.126,uv.y)));
   float band=abs(uv.x)-.054;
   float tape=wLine(band,.0038)*smoothstep(-.012,.007,q.y)*(1.-smoothstep(.129,.16,q.y));
   float toe=.134+.014*pow(abs(uv.x)*11.,2.);
   c*=1.-.16*tape-.15*wLine(uv.y-toe,.0015);
   c*=1.+.10*wThread(band,uv.y);
   float panel=smoothstep(.047,.053,abs(uv.x))*(1.-smoothstep(.097,.119,uv.y));
   float channel=abs(uv.x)-.067+.006*sin(uv.y*31.);
   c*=1.-.257*panel-.145*wLine(channel,.0023);
   rough=.634;spec=.034;
 }else if(k==61){
   c*=1.-.37*wLine(uv.y-.0126,.0012);
   c*=.91+.06*sin(uv.x*52.+.6);
   rough=.777;spec=.025;
 }else if(k==62){
   float t=uv.y+.024*abs(uv.x)-.009*smoothstep(.5,.88,abs(uv.x));
   float stripe=abs(fract(t*94.)-.5);
   float lug=smoothstep(.11,.22,stripe);
   c*=.69+lug*.31;
   c*=1.-.44*wLine(abs(uv.x)-.726,.053)-.26*wLine(uv.x,.051);
   rough=.893;spec=.02;
 }else if(k==5){
   float l=dot(texture(costumes,uv0).rgb,vec3(.295,.596,.109));
   c*=clamp(l*1.5+.24,.53,1.26);
 }else if(k==7)c=texture(costumes,uv0).rgb;
 if(cloth||denim||shorts){
   float upness=clamp(.51+n.z*.72,.0,1.);
   ao*=.766+.254*upness;
   c*=.94+.167*upness;
 }
 if((cloth||denim||shorts||k==65||k==60||k==61||k==20||k==54)&&range<8.){
   float tiling=bag?5.96:denim?7.64:8.61;
   vec2 pt=uv*tiling;
   vec4 tex=texture(wearTile,pt);
   float value=tex.b-.5;
   float strength=bag?.743:denim?.851:.687;
   float high=1.-smoothstep(3.2,8.,range);
   vec2 n0=tex.rg-.5;
   if(k!=20&&k!=54){
     vec4 fine=texture(wearTile,mat2(.227,.115,-.115,.227)*pt+.21);
     value+=(fine.b-.5)*(denim?.496:.197);
     if(denim){
       // The alternating long slubs and pale wear patches break up flat
       // indigo between ridges. Both are stationary in the bind pose.
       vec2 fibres=vec2(q.x+.316*q.y,q.z)*vec2(3.47,.76);
       vec4 wear=texture(wearTile,fibres);
       value+=(wear.b-.5)*.421+(wear.a-.64)*.607;
     }
     n0+=(fine.rg-.5)*.29;
   }
   n=wBump(uv,n,n0,high*(bag?.84:.71));
   c*=1.+value*strength*high;
   rough=clamp(rough+(tex.a-.64)*.65,.24,.99);
 }
}
