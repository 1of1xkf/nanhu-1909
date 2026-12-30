// Instanced skinning. Each texel row stores affine joint matrices followed
// by a palette. Dynamic people, rigid vehicles and moving doors share a draw path.
uniform highp sampler2D skeletons;
in float poseRow;
in vec4 bones;
in vec4 influence;
in vec3 art;
in vec3 tint;
out vec2 uv0;
out vec3 albedo0;
out vec3 worldN;
out vec3 worldP;
out vec3 bindPoint;
out float vdepth;
flat out float tag;
flat out vec4 dynamics;
flat out vec3 hairTint;
flat out float inside;
flat out float sweepCycle;
flat out float dissolve;
flat out vec3 topTint;
flat out vec2 identity;
vec4 texel(int col){
 return texelFetch(skeletons,ivec2(col,int(poseRow)),0);
}
mat4 joint(int j){
 int i=j*4;
 return mat4(texel(i),texel(i+1),texel(i+2),texel(i+3));
}
void main(){
 vec4 wt=influence/max(.001,dot(influence,vec4(1)));
 mat4 m=joint(int(bones.x))*wt.x;
 if(wt.y>0.)m+=joint(int(bones.y))*wt.y;
 if(wt.z>0.)m+=joint(int(bones.z))*wt.z;
 if(wt.w>0.)m+=joint(int(bones.w))*wt.w;
 tag=art.z;uv0=art.xy;
 vec3 localP=position,localN=normal;
 vec4 extra=texel(102);
 float grip=extra.y<0.?(position.x>0.?-extra.y:0.):extra.y;
 dissolve=extra.z;sweepCycle=extra.y;
 float variety=extra.w;
 vec4 expressions=texel(103);
 identity=expressions.zw;
 // Keep skin, brow and hair registered while varying face length, jaw and
 // temples. Eye and lid vertices close around the same centre line.
 if(position.z>1.426&&abs(position.x)<.134){
    float h=smoothstep(1.426,1.545,position.z);
    float lower=(1.-smoothstep(1.565,1.643,position.z))*h;
    localP.x*=1.+variety*(.046*h+.103*lower);
    localP.y*=1.-variety*.068*lower;
    localP.z+=(position.z-1.655)*h*variety*.041;
    if(tag==1.||tag==2.||tag==39.){
     vec2 face=expressions.xy;
     float x=abs(position.x);
     float eye=(1.-smoothstep(.012,.022,abs(x-.032)))*(1.-smoothstep(.005,.016,abs(position.z-1.653)))*smoothstep(.058,.076,position.y);
     if(tag==2.||tag==39.)eye=1.;
     // Lids close down to the waterline. Keep the iris spherical until
     // the last part of the blink, when it disappears behind both lids.
     float pivot=1.6503+step(4.,identity.x)*.00064;
     float blink=tag==2.?smoothstep(.55,1.,face.x):face.x;
     localP.z-=blink*eye*(localP.z-pivot)*.996;
     if(tag==2.)localP.y-=blink*.006;
     else localP.y+=eye*face.x*.00068;
     localP.x+=sign(position.x)*eye*.0012*variety;
     float seam=identity.x>=4.?1.5859:1.5778;
     float mouth=(1.-smoothstep(.008,.029,abs(position.z-seam)))*(1.-smoothstep(.012,.033,x))*smoothstep(.062,.087,position.y);
     localP.z-=.0049*face.y*mouth*(1.-smoothstep(seam-.004,seam+.004,position.z));
     localP.y+=.0018*face.y*mouth;
    }
 }else if((tag==5.||tag==6.||tag==28.)&&position.z>.90){
    localP.x*=1.+.055*variety*smoothstep(.9,1.18,position.z)*(1.-smoothstep(.14,.219,abs(position.x)));
 }
 if((tag==8.||tag==30.)&&grip>.001&&position.z<.88){
   float side=sign(position.x);
   float u=.88-position.z;
   float bend=smoothstep(.025,.093,u);
   float x=side*position.x-.185;
   if(tag==30.){
     localP.y*=1.-.57*bend;
     localP.x+=side*.012*bend;
     localP.z+=.026*bend;
   }else{
     float t=max(0.,u-.067)/.029;
     float rad=.030+x+.005*bend+.026*smoothstep(.081,.158,u);
     localP.x=side*(.185+rad*cos(t)-.030);
     localP.z=.88-min(.067,u)-rad*sin(t);
     localP.y=position.y*(1.+.20*bend);
     localN.x=cos(t)*normal.x+side*sin(t)*normal.z;
     localN.z=-side*sin(t)*normal.x+cos(t)*normal.z;
   }
   localP=mix(position,localP,grip);
   localN=mix(normal,localN,grip);
 }
 bindPoint=position.xyz;
 worldN=normalize(mat3(m)*localN);
 worldP=(m*vec4(localP,1.)).xyz;
 vec3 c=tint;
 dynamics=texel(101);
 inside=texel(102).x;
 hairTint=texel(100).xyz;
 topTint=texel(96).xyz;
 int k=int(tag+.2);
 if(k==5||k==10)c*=topTint;
 if(k==6||k==11)c*=texel(97).xyz;
 if(k==12)c*=texel(98).xyz;
 if(k==13)c*=texel(99).xyz;
 albedo0=c;
 gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*(worldP-cameraPosition),1.);
 #if defined(NANHU_NEAR) && !defined(ACTOR_DEPTH)
 gl_Position.z=(NANHU_FAR-gl_Position.w)*(NANHU_NEAR/(NANHU_FAR-NANHU_NEAR));
 #endif
 vdepth=1.+gl_Position.w;
}
