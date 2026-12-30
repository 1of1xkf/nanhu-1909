// The controls deform actual vertices in bind space, before skinning.
in vec3 skinChart;
in vec4 rootLight;
in vec3 fistMm;
in vec3 fistNormal;
uniform vec4 heroAction;
in vec3 morphMm;
in vec3 endNormal;
out vec3 dermal;
uniform vec2 handCurl;
void moveSkin(int k,inout vec3 p,inout vec3 n){
 dermal=skinChart;
 if(k==80)dermal.z=rootLight[int(heroEye.z+.1)&3];
 if(k<80||k>=90)return;
 bool hand=k==81||k==87;
 vec4 ex=texel(103);
 float amount=hand?(p.x>0.?handCurl.y:handCurl.x):ex.x;
 amount=clamp(amount,0.,1.);
 p+=morphMm*(amount/130000.);
 if(hand){
  float back=sign(p.x)*n.x;
  float thumb=smoothstep(.028,.056,position.y)*(1.-smoothstep(.843,.877,position.z));
  dermal=vec3(mix(back,n.y+.12*back,thumb),thumb,0.);
  // Correct the middle of each phalanx arc. Rotate the normal halfway
  // round the cylinder before interpolating the small anatomical residual.
  p.xz+=(skinChart.xy-.5)*.704*amount*(1.-amount);
  p+=n*max(0.,tint.g-.42)*.00052;
  float running=heroAction.x;
  // A relaxed athletic fist has a smaller palm hollow than a grip on
  // handlebars. This secondary target is zero for all object interactions.
  p+=fistMm*(running*.0005);
  // Local Y is the handle axis after flexion. Recompute the gap from
  // the deformed vertices before rotating the wrist into world space.
  dermal.z=length(vec2(abs(p.x)-.153,p.z-.813));
  float a=sign(p.x)*skinChart.z*2.03,cs=cos(a),sn=sin(a);
  vec3 h=n;
  h.xz=mat2(cs,-sn,sn,cs)*n.xz;
  n=normalize(amount<.5?mix(n,h,2.*amount):mix(h,endNormal,2.*amount-1.));
  n=normalize(mix(n,fistNormal,running));
 }else n=normalize(mix(n,endNormal,amount));
 if(k==82){
  // Select the point on the exposed cornea after the lids have moved.
  uv0.y+=morphMm.z*amount/2600.;
  bindPoint=p;
 }
 if(k==80||k==89){
  float line=identity.x>=4.?1.587:1.582;
  float d=abs(p.x),forward=smoothstep(.052,.09,p.y);
  float upper=(1.-smoothstep(.005,.043,abs(line+.009-p.z)))*forward;
  float corner=smoothstep(.002,.023,d)*(1.-smoothstep(.024,.048,d));
  float crease=heroAction.z*upper*corner;
  p.z+=.00217*crease*(p.x>0.?1.:.82);
  p.x+=sign(p.x)*.00151*crease;
  p.y+=.00074*crease;
 }
 if(k==80&&ex.y>.0){
  float line=identity.x>=4.?1.587:1.582;
  float lip=(1.-smoothstep(.007,.025,abs(p.z-line)))*(1.-smoothstep(.014,.035,abs(p.x)))*smoothstep(.074,.092,p.y);
  p.z-=lip*ex.y*.004*(1.-smoothstep(line-.004,line+.003,p.z));
  p.y+=lip*ex.y*.001;
 }
}
