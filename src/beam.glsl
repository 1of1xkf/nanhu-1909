// Low beams. Resolve the nearest cab per lamp as an oriented blocker.
// This prevents a car queue lighting the aisle through the tail panel.
uniform vec3 headOrigin[4];
uniform vec3 headAim[4];
uniform vec4 headBody[4];
uniform vec4 headAxis[4];

float beamVisibility(int index, vec3 ray) {
 vec4 hull=headBody[index];
 if(hull.z<=0.)return 1.;
 vec4 axes=headAxis[index];
 mat2 local=mat2(axes.x,axes.y,-axes.y,axes.x);
 vec3 D=vec3(local*ray.xy,ray.z);
 vec2 C=local*hull.xy;
 vec3 A=vec3(C-hull.zw,axes.z);
 vec3 B=vec3(C+hull.zw,axes.w);
 vec3 invD=(step(vec3(0.),D)*2.-1.)/max(abs(D),vec3(.0001));
 vec3 nearP=min(A*invD,B*invD),farP=max(A*invD,B*invD);
 float front=max(0.,max(nearP.x,max(nearP.y,nearP.z)));
 float back=min(1.,min(farP.x,min(farP.y,farP.z)));
 return 1.-.983*smoothstep(.0,.035,back-front);
}
vec3 beams(vec3 p,vec3 n){
 vec3 c=vec3(0.);
 if(dot(headAim[0],headAim[0])<.01)return c;
 for(int i=0;i<4;i++){
   vec3 direction=headAim[i];
   float power=length(direction);
   if(power<.01)break;
   vec3 L=p-headOrigin[i];
   float d2=dot(L,L);
   if(d2>625.)continue;
   vec3 F=direction/power;
   float z=dot(L,F);
   if(z<=0.)continue;
   // Asymmetric dip and wide penumbra at ground level, with an upper cutoff.
   float h=abs(dot(L.xy,vec2(F.y,-F.x)));
   float v=L.z-z*F.z;
   float beam=(1.-smoothstep(.173*z+.225,.497*z+.446,h))*
      (1.-smoothstep(-.034*z+.033,.123*z+.193,v))*smoothstep(-.41*z-.119,-.153*z+.01,v);
   if(beam<.001)continue;
   float vis=beamVisibility(i,L);
   float d=sqrt(d2);
   float flux=(.243+.757*sat(-dot(n,L)/(.001+d)))*beam*power;
   c+=vec3(1.,.957,.845)*flux*vis*(1.-smoothstep(12.,25.,d))*4.86/(d2*.021+1.);
 }
 return c;
}

