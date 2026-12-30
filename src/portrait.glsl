// Close portrait material. Mesh coordinates are metres in bind space.
flat in vec2 identity;
uniform float portraitLight;
float oval(vec2 p,vec2 q,vec2 halfWidth){
 vec2 a=(p-q)/halfWidth;
 return max(0.,1.-dot(a,a));
}
vec3 complexion(vec3 src,vec3 point,float distant){
 bool fem=identity.x>=4.;
 float j=mod(identity.x,4.);
 // Keep the scanned colour variation in the midtones. Limit deep baked
 // eye shadows, as the game also computes directional occlusion.
 vec3 base=fem?vec3(.896,.715,.627):vec3(.852,.672,.569);
 vec3 tone=j<.5?vec3(1.):j<1.5?vec3(1.,.978,.962):j<2.5?vec3(1.021,1.034,1.043):vec3(.951,.936,.929);
 vec3 col=mix(base,src*vec3(1.026,1.038,1.042),.807)*tone;
 vec2 p=vec2(abs(point.x),point.z)*1000.;
 float front=smoothstep(.026,.086,point.y);
 if(p.y<1521.||front<.008||distant>.998)return col;
 float socket=oval(p,vec2(31.,1646.),vec2(23.,17.))*front;
 float cheek=oval(p,vec2(44.,1625.),vec2(31.,19.))*front;
 float lip=clamp((src.r-src.g-.197)*4.4,0.,1.)*oval(p,vec2(0.,fem?1586.:1582.),vec2(29.,16.))*front;
 float chin=oval(p,vec2(0.,fem?1564.:1557.),vec2(44.,21.))*front;
 col=mix(col,base*tone,(.161*socket+.127*chin+.122*cheek)*(1.-lip));
 col+=cheek*(fem?vec3(.045,-.009,-.007):vec3(.027,-.004,-.005));
 col+=lip*(fem?vec3(.021,-.041,-.026):vec3(.006,.006,.015));
 float corner=oval(p,vec2(25.,fem?1582.:1578.),vec2(9.,19.))*front;
 col=mix(col,base*tone,corner*(1.-lip)*.24);
 return col;
}
vec3 iris(vec2 tc,float range){
 // The paired eye shells have two UV islands. Use an iris annulus in UV
 // space so the pupil can track independently of the static white.
 vec2 st=(tc*4096.-vec2(3588.,4.))/504.;
 vec2 centre=st.x<.5?vec2(.2922,.7072):vec2(.7055,.2975);
 vec2 u=(st-centre)/.1126;
 float id=mod(identity.x,4.);
 u.x+=identity.y*1.5+sign(st.x-.5)*.084;
 u.y+=.013+identity.y*(st.x<.5?.146:-.146);
 float d=length(u);
 float aa=clamp(.52*fwidth(d),.014,.41);
 float phase=atan(u.y,u.x);
 float fibre=(sin(phase*49.+5.*d)+sin(phase*91.-12.*d))*.5;
 vec3 irisColor=id<.5?vec3(.286,.183,.127):id<1.5?vec3(.321,.216,.147):id<2.5?vec3(.247,.157,.115):vec3(.213,.161,.135);
 vec3 brown=mix(vec3(.092,.067,.062),irisColor,smoothstep(.13,.68,d));
 brown*=clamp(.95+u.y*.32,.63,1.34)+fibre*.116;
 brown=mix(brown,vec3(.071,.044,.042),smoothstep(.74-aa,.936+aa,d)*.935);
 brown=mix(vec3(.043,.033,.033),brown,smoothstep(.465-aa,.477+aa,d));
 vec3 sclera=vec3(.868,.812,.769)*mix(.67,.974,smoothstep(-.48,.376,u.y));
 sclera*=1.-.119*smoothstep(.86,1.99,abs(u.x));
 vec3 c=mix(brown,sclera,smoothstep(.948-aa,1.006+aa,d));
 // One broad window and a weaker reflected point below the limbus.
 float light=1.-smoothstep(.078-aa,.173+aa,length(u-vec2(-.315,-.32)));
 light+=.49*(1.-smoothstep(.029-aa*.34,.087+aa*.59,length(u-vec2(-.126,-.397))));
 light+=.23*(1.-smoothstep(.02,.157+aa,length(u-vec2(.403,.47))));
 c=mix(c,vec3(1.16,1.13,1.08),clamp(light,0.,1.)*(1.-smoothstep(1.2,4.5,range)));
 return c;
}
