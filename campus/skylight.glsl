precision highp sampler3D;
uniform sampler3D dome;
uniform int regions;
uniform float probeWeight;
uniform vec4 zone[4];
uniform vec2 page[4];
uniform float fixtureWeight;
vec2 skyAccess(vec3 p,vec3 n,float d){
 if(regions<0||probeWeight<=.001||d>1900.||p.z>63.5||p.z< -15.||max(abs(p.x),abs(p.y))>=895.)return vec2(1.,0.);
 vec3 scale=vec3(1./896.,1./896.,1./120.);
 vec3 grid=((p-vec3(-896.,-896.,-16.))*.5+.59*n);
 vec3 uv=vec3(grid.xy,clamp(grid.z,.501,39.499))*scale;
 float s=textureLod(dome,uv,0.).r;
 float lamps=0.;
 float groundFade=smoothstep(0.,8.,min(min(63.5-p.z,p.z+15.),895.-max(abs(p.x),abs(p.y))));
 if(d<187.){
   for(int i=0;i<4;i++){
     if(i>=regions)break;
     vec3 v=(p-zone[i].xyz)*zone[i].w+.67*n;
     vec3 edge=min(v,vec3(224.,224.,page[i].y)-v);
     if(min(edge.x,min(edge.y,edge.z))<.501)continue;
     float layer=floor((v.z-.5)/38.);
     layer=min(layer,floor(page[i].y/38.)-1.);
     float index=page[i].x+layer;
     vec2 lo=vec2(mod(index,4.),floor(index*.25))*224.;
     vec3 coord=vec3(v.xy+lo,v.z-layer*38.+40.)*scale;
     float w=smoothstep(.51,5.,min(edge.x,min(edge.y,edge.z)))*(1.-smoothstep(110.,186.,d));
     s=mix(s,textureLod(dome,coord,0.).r,w);
     lamps=textureLod(dome,coord+vec3(0.,0.,1./3.),0.).r*w;
     break;
   }
 }
 float k=clamp((s-.025)/.918,0.,1.04);
 return vec2(mix(1.,k,probeWeight*groundFade*(1.-smoothstep(900.,1900.,d))),lamps*fixtureWeight);
}
