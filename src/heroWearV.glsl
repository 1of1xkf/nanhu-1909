#ifndef GROOM_HELMET_DECLARED
#define GROOM_HELMET_DECLARED
uniform float groomHelmet;
#endif
// Small local slack on the hem, cord and elastic. The pack itself hangs
// from joint 17, while the shoulder straps follow the upper chest.
void moveWear(int k,inout vec3 p,inout vec3 n){
 // The fitted sports cap shares one joint with the head. The scooter
 // replaces it with the safety helmet even in first person.
 if(k==65&&groomHelmet>.5&&groomHelmet<1.5){
    p=vec3(0.,0.,1.7);
    return;
 }
 // A bend corrective local to the knee and elbow preserves the volume of
 // outer folds lost by linear skinning. Only two matrix columns are fetched.
 bool knee=k==6&&p.z>.417&&p.z<.62;
 bool elbow=(k==51||k==58||k==69)&&art.y<.68&&p.z>1.044&&p.z<1.247&&abs(p.x)>.142&&abs(p.y)<.089;
 if(knee||elbow){
  int upper=(p.x<0.?4:10)+(elbow?3:0);
  vec3 a=normalize(texel(4*upper+2).xyz),b=normalize(texel(4*upper+6).xyz);
  float angle=clamp(1.-dot(a,b),0.,1.3);
  float center=elbow?1.146:.52;
  float mask=1.-smoothstep(.014,.100,abs(p.z-center));
  float direction=elbow?-1.:1.;
  float outward=smoothstep(-.015,.046,p.y*direction);
  float restore=(elbow?.013:.021)*outward;
  p.y+=mask*mask*direction*angle*restore;
  float side=sign(p.x),axis=side*(elbow?.185:.099);
  p.x+=(p.x-axis)*(.082*angle*mask);
 }
 float phaseW=6.2831853*heroMotion.z;
 float motionW=heroMotion.y;
 if(heroEye.w<.5&&(k==54||k==14)&&p.y>.119&&p.z>1.212&&abs(p.x)<.079){
   float freeEnd=smoothstep(.0,.177,1.454-p.z);
   float sway=(sin(phaseW+.23*sign(p.x))*.018-.019*heroMotion.w)*motionW;
   float bounce=.009*heroPose.y+.012*heroPose.z;
   p.x+=freeEnd*(sway+.002*sin(heroMotion.x*2.12));
   p.y+=freeEnd*((.012+.012*cos(phaseW*2.+.6))*motionW+bounce);
   p.z+=freeEnd*(.006*motionW*(1.+sin(phaseW*2.+.18))+bounce);
 }
 if(k==56&&p.y>.092&&p.z<1.23){
   float play=(1.-smoothstep(1.153,1.216,p.z))*motionW;
   p.y+=play*.005*(.53+.47*cos(phaseW*2.));
   p.x+=play*.003*sin(phaseW+.44);
 }
 bool trim=(k==14||k==57||k==66)&&p.y>.029&&p.z>.913;
 if((k==50||k==51||k==53||k==58||k==69||k==63||trim)&&p.z<1.173&&abs(p.x)<.195){
   float slack=(1.-smoothstep(.928,1.173,p.z))*(1.-smoothstep(.175,.193,abs(p.x)));
   slack*=max(smoothstep(.071,.117,abs(p.y)),1.-smoothstep(.10,.139,abs(p.x)));
   float drag=slack*(.0018+.0029*motionW*sin(phaseW*2.+p.x*13.)+.0042*heroPose.z);
   p.z+=drag;
   p.y+=sign(p.y)*drag*.44;
 }
}
