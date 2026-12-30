uniform sampler2D sky;
uniform vec3 sunDir;
uniform vec3 sunColor;
uniform vec3 skyColor;
uniform vec3 hazeColor;
uniform float mode;
uniform float illum;
uniform float fogPower;
uniform float phase;
uniform float focus;
const float PI=3.14159265359;
float sat(float a){return clamp(a,0.,1.);}
float square(float a){return a*a;}
float cube(float a){return a*a*a;}
vec3 decode(vec3 c){return c*c*(.775+.225*c);}
vec3 grade(vec3 color){
 vec3 c=max(color,vec3(0));
 vec3 t=max(vec3(0),c-.59);
 c=min(c,vec3(.59))+.41*t/(t+.41);
 c=pow(c,vec3(.465));
 return clamp(c*1.015-.008,vec3(0.),vec3(1.));
}
float hash21(vec2 p){
 vec3 z=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
 z+=dot(z,z.yzx+33.33);
 return fract((z.x+z.y)*z.z);
}
uniform vec3 sunPath;
uniform vec3 moonPath;
uniform vec4 scattering;
uniform float skyAlt;
// Stored as 64 slices of 128 azimuths by 64 elevations. The horizon
// has extra resolution; the second row of slices begins above 10 degrees.
vec3 clearSample(float plane,vec2 offset){
 vec2 edge=vec2(mod(plane,32.)*128.,896.+64.*floor(plane/32.));
 vec3 u=textureLod(sky,(edge+offset)*vec2(1./4096.,1./1024.),0.).rgb;
 vec3 y=u*u;
 return y*.68/max(vec3(.012),1.-y);
}
vec3 molecular(vec3 rd){
 float cosA=dot(rd.xy,sunPath.xy)/sqrt(max(.0000001,dot(rd.xy,rd.xy)*dot(sunPath.xy,sunPath.xy)));
 vec2 coord=.5+vec2((127./PI)*acos(clamp(cosA,-1.,1.)),63.*sqrt(sat(rd.z)));
 float k=floor(scattering.x);
 return mix(clearSample(k,coord),clearSample(k+1.,coord),fract(scattering.x));
}
vec3 clouds(vec3 rd){
 float high=smoothstep(.0,.168,rd.z);
 if(rd.z<-.01)return hazeColor;
 float sun=sat(dot(sunPath,rd)),moon=sat(dot(moonPath,rd));
 float u=scattering.y,twilight=scattering.z,warm=scattering.w;
 float h=max(.0,rd.z);
 float up=smoothstep(.0,.67,h);
 float toward=pow(sun,4.);
 float daytime=smoothstep(-1.,8.,skyAlt);
 float disc=smoothstep(-1.08,-.26,skyAlt);
 vec3 lit=molecular(rd)*vec3(.934,1.00,1.138);
 // Bounded secondary sky fill; single scattering alone goes nearly
 // black at civil twilight. The underside of the sky meets the aerial haze.
 vec3 deep=vec3(.047,.09,.197);
 vec3 fill=mix(vec3(.074,.116,.202),deep,up);
 vec3 late=mix(vec3(.428,.246,.217),vec3(.793,.321,.156),toward);
 vec3 lower=mix(vec3(.151,.214,.382),late,toward);
 vec3 skyReturn=mix(lower,deep,up);
 vec3 attenuation=vec3(.15,.18,.21)+vec3(.076,.085,.112)*toward;
 lit=lit/(1.+lit*attenuation)+fill*(.35+.19*daytime);
 // Large optical depth at low sun, particularly in the circumsolar lobe.
 float red=warm*smoothstep(-2.2,3.3,skyAlt)*(.17+.83*toward)*(1.-.88*up);
 lit*=vec3(1.,1.-red*.25,1.-red*.45);
 lit=mix(lit,lit/(1.+lit*vec3(.23,.67,1.45)),red);
 lit+=twilight*skyReturn;
 lit+=warm*toward*vec3(.402,.115,.021)*(1.-up)*smoothstep(-5.,1.,skyAlt);
 vec3 blue=mix(vec3(.036,.066,.131),vec3(.008,.015,.042),up);
 lit=mix(lit,blue,u);
 vec3 cloudView=normalize(vec3(rd.xy+vec2(.00043,-.00026)*phase*h,rd.z));
 vec2 st=vec2(.778-atan(cloudView.y,cloudView.x)*.159154943,
           (.5+891.*(.5-asin(clamp(cloudView.z,0.,1.))/PI)*2.)/1024.);
 vec3 cc=textureLod(sky,st,.57).rgb;
 float body=smoothstep(.08,.96,cc.r)*(.73+.263*cc.g);
 float detail=.46+.688*cc.g+.282*(cc.b-.50);
 vec3 puff=mix(vec3(.835,.949,1.062),vec3(1.021,1.03,1.04),toward);
 puff*=detail*(.93+.24*toward);
 vec3 eveningCloud=mix(vec3(.321,.332,.428),vec3(1.177,.573,.234),.17+.83*toward);
 eveningCloud+=vec3(.58,.295,.114)*toward*(1.-smoothstep(.09,.48,h));
 puff=mix(puff,eveningCloud*detail,warm);
 puff=mix(puff,mix(vec3(.132,.164,.302),vec3(.866,.319,.17),toward*(1.-.46*up))*detail,
           1.-smoothstep(-5.8,2.96,skyAlt));
 puff=mix(puff,blue*(1.21+.95*cc.g)+vec3(.079,.088,.123)*pow(moon,8.),u);
 vec3 x=mix(lit,puff,body*(.85-.32*u));
 float open=1.-.706*body;
 x=mix(hazeColor,x,high);
 vec3 disk=mix(vec3(1.,.869,.622),vec3(1.,.39,.124),1.-smoothstep(0.,26.,skyAlt));
 float limb=smoothstep(.999973,.999989,sun);
 float nearSun=pow(sun,560.);
 x+=disk*disc*open*(.169*pow(sun,35.)+nearSun*.454+pow(sun,3850.)*.66+10.64*limb);
 x+=u*open*vec3(.53,.67,.897)*(.056*pow(moon,46.)+.136*pow(moon,419.)+1.91*smoothstep(.99995,.999987,moon));
 return x;
}
vec3 mist(vec3 color,vec3 dir,float range,float height){
 float forward=max(0.,dot(dir,sunDir));
 float heightFade=exp(-max(height,0.)*.0063);
 float k=fogPower*max(range-12.,0.)*(.51+.49*heightFade)/(1.+max(cameraPosition.z,0.)*.00104);
 float f=1.-exp(-k*(1.+k*.38));
 vec3 fog=hazeColor+sunColor*pow(forward,6.)*.129;
 return mix(color,fog,min(.997,f));
}
