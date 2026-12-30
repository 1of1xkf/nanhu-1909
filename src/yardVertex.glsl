in vec2 uv;
in vec3 color;
in vec4 detail;
uniform mat4 modelMatrix;
uniform float phase;
// seed, base yaw of head, stance half width in x, grazing weight
uniform vec4 yardRig;
// age / sex (-1 juvenile, 0 doe, 1 stag, 2 peacock, 3 ostrich), slope in world, variation
uniform vec4 yardBody;
uniform vec4 strideA;
uniform vec4 strideB;
uniform vec4 stanceA[4];
uniform vec4 stanceB[4];
uniform vec4 stanceC[4];
out vec3 bindPoint;
out vec3 restN;
out vec3 collar;
out vec3 albedo0;
out vec3 worldN;
out vec3 worldP;
out vec4 part;
out vec2 uv0;
out float vdepth;

// @headAnim
// @birdAnim

mat2 ySpin(float q){float c=cos(q),s=sin(q);return mat2(c,s,-s,c);}
void articulatedLeg(inout vec3 p,inout vec3 n){
 bool front=p.x>0.;
 float side=sign(p.y);
 int i=(front?0:2)+(p.y>0.?0:1);
 vec4 heel=stanceA[i],cannon=stanceB[i],curl=stanceC[i];
 vec3 pivot=vec3(front?.368:-.452,(front?.119:.14)*side,.026);
 float h=p.z,axle=front?.350:.386,elbow=front?.585:.631;
 float lower=smoothstep(.08,axle,h);
 float upper=smoothstep(axle,elbow,h);
 float blend=smoothstep(elbow,.917,h);
 float shin=clamp((h-.094)/(axle-.094),0.,1.);
 float bone=clamp((h-axle)/(elbow-axle),0.,1.);
 vec3 m=p-pivot;
 mat2 turn=ySpin(heel.w*(1.-upper)),tilt=ySpin(curl.x*(1.-lower));
 m.xz=tilt*m.xz;m.xy=turn*m.xy;
 vec2 hock=cannon.xy;
 vec2 wrist=mix(heel.xz,hock,mix(shin,lower,.31));
 vec2 elbowDelta=mix(wrist,cannon.zw,mix(bone,upper,.44));
 float muscle=smoothstep(.011,.286,abs(p.x))*smoothstep(.008,.212,abs(p.y));
 float mask=1.-blend;
 if(h>.282)mask*=mix(1.,muscle,smoothstep(.282,.534,h));
 vec3 delta=vec3(elbowDelta.x,heel.y*(1.-smoothstep(.063,.667,h)),elbowDelta.y);
 delta+=(m+pivot-p)*(1.-lower);
 p+=mask*delta;
 // The upper portion of the limb pulls the skin of the shoulder with it.
 float pressure=muscle*smoothstep(.393,.673,h)*(1.-smoothstep(.799,1.072,h));
 p.y+=side*pressure*(.017*curl.z+.016*abs(heel.x));
 p.z+=.013*pressure*curl.y;
 n.xy=turn*n.xy;
 n.xz=tilt*n.xz;
 float legAngle=mix(heel.x-hock.x,hock.x-cannon.z,upper);
 n.xz=ySpin(mask*3.12*legAngle*smoothstep(.066,.196,h))*n.xz;
}
void main(){
 vec3 p=position,n=normal;
 float t=phase,id=yardRig.x,g=yardRig.w;
 collar=vec3(0.);
 bindPoint=p;restN=n;part=detail;uv0=uv;albedo0=color;
 if(detail.x>59.5){
  // Loose cuttings rest on the heightfield and have no skeletal parent.
 }else if(yardBody.x>1.5){
  vec3 m=birdMove(p,detail,t,id);
  if(detail.y>.006){
   vec3 np=birdMove(p+.006*n,detail,t,id);
   n=normalize(np-m);
  }
  p=m;
 }else{
  float stag=max(0.,yardBody.x),fawn=max(0.,-yardBody.x);
  float k=t*(1.+.054*sin(1.9*id))+id*4.76;
  float breath=sin(2.12*k+.18*sin(.78*k));
  float sense=sin(.736*k+.19*sin(1.43*k))+.41*sin(1.731*k+.31);
  float focus=.5+.5*tanh(3.9*sin(k*.646+1.47));
  float swivel=yardRig.y+mix(.137*sense+.241*(focus-.5),.1*sense,g);
  float pitch=mix(.036*sin(.914*k+.41)+.027*sin(1.936*k)+.025*breath-.038,
                   -.682+.033*sin(2.42*k)+.012*sin(5.63*k),g);
  float bank=.031*sin(1.052*k+.87)+.035*(focus-.5);
  pitch+=strideA.w-.029*strideB.x;
  bank-=strideA.z*.50;
  vec3 anchor=mix(vec3(.597,0.,1.402+.031*stag),vec3(.806,0.,.267),g);
  vec3 offset=vec3(.011*sense,.052*swivel+.013*sin(.86*k),
     mix(.011*sin(.928*k)+.006*breath,.004*sin(2.42*k)+.004,g));
  offset.z+=strideA.x*.684+strideA.w*.496-.014*strideB.x;
  offset.y+=.84*strideA.y+.008*strideB.y;
  offset.x+=.017*strideB.z+.012*strideB.x;
  if(detail.x>10.){
   vec3 h=p;
   p=headMove(h,detail,t,id);
   if(abs(detail.x-20.5)<.98)n=normalize(headMove(h+.004*n,detail,t,id)-p);
   p*=1.+.097*fawn;
   mat2 a=ySpin(bank),b=ySpin(pitch),c=ySpin(swivel);
   p.yz=a*p.yz;n.yz=a*n.yz;
   p.xz=b*p.xz;n.xz=b*n.xz;
   p.xy=c*p.xy;n.xy=c*n.xy;
   p+=anchor+offset;
  }else{
   float fore=step(0.,p.x),leg=(1.-smoothstep(.08,.734,p.z))*
    (1.-g*smoothstep(.49,.635,p.x));
   float str=yardRig.z*sign(p.y)*(1.-2.*fore);
   if(strideB.w>.5){if(p.z<1.072)articulatedLeg(p,n);}
   else p.x+=str*leg*mix(1.,smoothstep(.011,.286,abs(p.x))*smoothstep(.008,.212,abs(p.y)),smoothstep(.282,.50,p.z));
   float high=mix(smoothstep(.95,1.404,p.z),smoothstep(.466,.805,p.x),g);
   if(g>.5)high*=smoothstep(.116,.238,p.z)*(1.-smoothstep(.466,.811,p.z));
   p.z+=.031*stag*high;
   p+=offset*high;
   // Twist the nape into the cheek and deform the profile of each sex.
   float chest=smoothstep(.04,.304,p.x)*(1.-g);
   p.y*=1.+(.122*stag-.156*fawn)*(.59+.41*chest)*(1.-.55*high)*smoothstep(.269,.651,p.z);
   float centerWeight=smoothstep(.386,.857,p.z)*(1.-high);
   p.y+=strideA.y*centerWeight;
   p.z+=(strideA.x+p.y*strideA.z)*centerWeight;
   p.z+=fawn*(.88-p.z)*.18*smoothstep(.25,.612,p.z)*(1.-high);
   p.y+=.0041*breath*clamp(p.y/.119,-1.,1.)*smoothstep(.57,.813,p.z)*
        (1.-smoothstep(.12,.505,abs(p.x)));
   p.z+=.0039*breath*smoothstep(.475,.87,p.z)*(1.-high);
   if(detail.x>2.5&&detail.x<3.5){
    float fly=smoothstep(.78,.998,sin(k*.993+1.8));
    float weight=1.-smoothstep(.817,1.032,p.z);
    p.y+=weight*(.013*sin(k*1.73)+.082*fly*sin(k*11.77));
    p.x-=weight*.036*fly;
    p.z+=weight*.029*fly;
   }
  }
  collar=p-anchor-offset;
 }
 // Retain submillimetre detail on the far side of campus before camera projection.
 vec3 localShift=mat3(modelMatrix)*p;
 if(detail.x<59.5&&(yardBody.x>1.5||strideB.w<.5))localShift.z+=dot(yardBody.yz,localShift.xy)*(1.-smoothstep(.08,.61,p.z));
 worldP=modelMatrix[3].xyz+localShift;worldN=normalize(mat3(modelMatrix)*n);
 gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*((modelMatrix[3].xyz-cameraPosition)+localShift),1.);
 #ifdef NANHU_NEAR
 gl_Position.z=(NANHU_FAR-gl_Position.w)*(NANHU_NEAR/(NANHU_FAR-NANHU_NEAR));
 #endif
 vdepth=1.+gl_Position.w;
}
