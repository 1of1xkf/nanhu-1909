// Each strand is rooted in the head frame. The swing joint moves the
// ponytail as one mass; the final centimetres retain a small independent lag.
out vec3 groomAxis;
#ifndef GROOM_HELMET_DECLARED
#define GROOM_HELMET_DECLARED
uniform float groomHelmet;
#endif
uniform float groomPack;
// The crown and carry loop use joint 17. Coordinates are measured from
// the actual pack cross-sections, in its rest frame (metres).
float packHeight(vec2 q){
 q.y+=.185;
 float handle=(1.-smoothstep(.034,.078,abs(q.x)))*(1.-smoothstep(.016,.05,abs(q.y)));
 return 1.429-2.78*q.x*q.x-5.31*q.y*q.y+.023*handle+min(.009,410.*q.x*q.x*q.y*q.y);
}
void moveHair(int k,inout vec3 p,inout vec3 n,mat4 skin){
 // Compress the entire front layer beneath the electric-bike visor.
 if(groomHelmet>1.5&&k>=70&&k<=74){
  // Match the measured inner profile of the cap, leaving a 4 mm lining.
  float rise=smoothstep(1.635,1.675,p.z);
  p.y-=.019*smoothstep(.022,.059,p.y)*(1.-smoothstep(1.634,1.686,p.z));
  p.z-=.018*smoothstep(1.646,1.771,p.z);
  vec3 d=mix(vec3(.084,.113,.12),vec3(.08,.106,.103),smoothstep(1.701,1.741,p.z));
  d=mix(d,vec3(.068,.087,.081),smoothstep(1.738,1.762,p.z));
  d=mix(d,vec3(.047,.063,.058),smoothstep(1.761,1.778,p.z));
  float r=length(p.xy/(vec2(d.x,p.y>=0.?d.y:d.z)-.00545));
  p.xy*=mix(1.,1./max(1.,r),rise);
 }else if(groomHelmet>.5&&k>=70&&k<=74){
  float rise=smoothstep(1.633,1.694,p.z);
  float brow=smoothstep(.033,.084,p.y);
  float stray=smoothstep(.023,.056,p.y)*(1.-smoothstep(1.64,1.676,p.z));
  p.y-=.029*rise*brow+.026*stray;
  p.x*=1.+.061*stray-.103*rise-.076*smoothstep(.02,.049,p.y)*(1.-smoothstep(.049,.068,p.y))*smoothstep(1.638,1.668,p.z);
  p.z-=.011*rise;
  float rimX=max(.028,.086-6.75*max(0.,p.y)*max(0.,p.y));
  p.x-=sign(p.x)*max(0.,abs(p.x)-rimX)*smoothstep(1.624,1.644,p.z)*smoothstep(-.005,.019,p.y);
  p.y-=max(0.,p.y+5.7*p.x*p.x-.075)*smoothstep(1.661,1.685,p.z)*smoothstep(.005,.046,p.y);
  // Compress the volume of a bob just under the shell, letting the hair
  // fall back to its uncompressed shape level with the lower jaw.
  vec2 rim=p.xy+vec2(0.,.019);
  float shell=length(rim/vec2(.09,.096));
  float tuck=smoothstep(1.581,1.621,p.z)*(1.-smoothstep(.025,.064,p.y))*(1.-smoothstep(1.666,1.711,p.z));
  p.xy-=rim*(tuck*(1.-1./max(1.,shell)));
 }
 if(groomHelmet>.5&&identity.x>=4.&&heroEye.z>.5&&k>=70&&k<=74){
  // Tuck loose front strands into the temple. A monotone compression keeps
  // their roots continuous as they pass underneath the hat's lower edge.
  float forward=max(0.,p.y-(groomHelmet>1.5?.017:.009));
  float curl=forward*(groomHelmet>1.5?62.:94.);
  p.y-=forward*curl/(1.+curl)*(1.-smoothstep(1.651,1.694,p.z));
 }
 bool pony=k>=75&&k<=79;
 if(pony){
  if(groomHelmet>1.5){
   // The tie emerges through the opening above the cap's rear strap.
   p.y-=.011*smoothstep(.088,.115,-p.y);
   p.z+=.003*smoothstep(.085,.115,-p.y);
  }else if(groomHelmet>.5){
   // When riding, tuck the tie under the lower rim. The tip stays clear
   // of the rider's backpack rather than translating the whole ponytail.
   float collar=smoothstep(.110,.17,-p.y);
   p.z-=.096*smoothstep(1.447,1.634,p.z);
   p.y+=.028*(1.-collar)-.038*smoothstep(.146,.204,-p.y);
  }
 }
 if(k<71||k>78)return;
 vec2 oct=floor(art.xy)*(2./255.)-1.;
 uv0=fract(art.xy);
 vec3 axis=vec3(oct,1.-abs(oct.x)-abs(oct.y));
 axis.xy+=mix(vec2(1.),vec2(-1.),step(vec2(0.),axis.xy))*max(.0,-axis.z);
 groomAxis=normalize(mat3(skin)*axis);
 float tips=tint.b;
 float t=heroMotion.x;
 float run=heroMotion.y;
 float gait=6.2831853*heroMotion.z;
 float drag=heroMotion.w;
 float offset=p.x*14.1+p.y*7.4-6.5*(p.z-1.65);
 float breeze=sin(1.94*t+offset)*.49+sin(4.17*t+offset*1.86)*.29+
              sin(6.41*t+offset*3.26)*.14;
 float lag=sin(gait-1.41-.43*tips);
 float bob=sin(2.*gait-.59-.83*tips);
 vec3 sway=vec3(.00068*breeze+.00116*lag*run-.00194*drag,
                -.00163*run-.00051*breeze,
                .00039*breeze+.00142*bob*run);
 if(pony)sway*=vec3(3.17,2.39,2.08);
 p+=tips*sway*(pony?1.:1.-.77*min(1.,groomHelmet));
 n+=tips*26.*sway;
 if(p.z<1.542&&p.y<-.03){
  if(groomPack>.5){
   // Slide along the top first, then lift any remaining overlap. This is
   // evaluated only on loose ends and follows the moving pack every frame.
   mat4 pack=joint(17);
   mat3 basis=mat3(pack);
   vec3 d=mat3(skin)*p+(skin[3].xyz-pack[3].xyz);
   vec3 q=transpose(basis)*d/max(.1,dot(basis[0],basis[0]));
   float contact=smoothstep(.046,.127,-q.y)*(1.-smoothstep(.12,.165,abs(q.x)));
   float depth=packHeight(q.xy)-q.z;
   float slide=.69*.5*(depth+sqrt(depth*depth+.000072));
   vec2 curved=q.xy+vec2(.87*q.x*slide,-slide);
   float overlap=packHeight(curved)-q.z;
   float lift=.5*(overlap+sqrt(overlap*overlap+.000049));
   vec3 shift=basis*vec3(curved-q.xy,lift);
   p+=contact*transpose(mat3(skin))*shift/max(.21,dot(skin[2].xyz,skin[2].xyz));
  }else if(!pony){
   float reach=1.-smoothstep(1.36,1.542,p.z);
   p.y+=reach*(heroEye.w<.5?.019:.069);
  }
 }
}

