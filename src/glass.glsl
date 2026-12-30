// Tiny highlights in the glass's rest frame, including the two swept arcs.
// Each carriage has its own cycle, synchronised to the two moving blades.
float clearArc(vec2 p,float r,float cycle){
 float l=length(p);
 if(l>r||l<.196*r)return 1.;
 float theta=atan(p.y,-p.x);
 if(theta<.07||theta>1.635)return 1.;
 float up=acos(clamp(1.-(theta-.071)/.782,-1.,1.))*.79/(2.*PI);
 float age=min(fract(cycle-up),fract(cycle-.79+up));
 return .053+.947*smoothstep(.025,1.035,age);
}
float beads(vec2 uv,float temporal,float density,float fresh){
 vec2 r=vec2(density,density*.851)*uv;
 vec2 cell=floor(r);
 float seed=hash21(cell+13.62);
 float t=fract(.167*temporal+seed*5.);
 vec2 centre=vec2(.27+.46*fract(seed*31.9),.337+.433*fract(seed*77.1));
 centre.y-=.18*t*t;
 vec2 local=(fract(r)-centre)*vec2(1.,.929);
 float d=length(local),sz=.058+.118*fract(seed*57.19);
 float fade=smoothstep(0.,.15,t)*(1.-smoothstep(.877,1.,t));
 float rim=1.-smoothstep(.0,.079,abs(d-sz));
 float cap=1.-smoothstep(.016,.098,length(local-vec2(-.044,.35*sz)));
 return (.412*rim+cap*.644)*fresh*fade*smoothstep(.352,.539,seed);
}
float wetPane(int k,vec3 pos,float cycle,float t){
 float layer=1.;
 vec2 uv=vec2(pos.y,pos.z);
 if(k==37||k==38){
  bool bus=k==38;
  uv=vec2(pos.x,(pos.z-(bus?1.018:.825))/(bus?.97334:.59966));
  if(cycle>=0.){
   float first=clearArc(uv+vec2(.05,0.),bus?.83:.683,cycle);
   float second=clearArc(uv-vec2(bus?.758:.596,0.),bus?.79:.643,cycle);
   layer=min(first,second);
  }
 }else if(pos.y< -1.42)uv.x=pos.x;
 return beads(uv,t,64.,layer)+beads(uv+1.63,t,27.,layer)*.719;
}
