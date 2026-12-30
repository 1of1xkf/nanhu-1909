// PBR pages, authored in metres (src/finishes.py). Packed in one texture
// array to avoid adding fragment samplers on 16-unit WebGL2 implementations.
float seamlessVariation(vec2 tc){
  vec2 i=floor(tc),f=fract(tc);
  f=f*f*(3.-2.*f);
  vec2 a=vec2(hash21(i),hash21(i+vec2(0,1)));
  vec2 b=vec2(hash21(i+vec2(1,0)),hash21(i+vec2(1,1)));
  vec2 r=mix(a,b,f.x);
  return mix(r.x,r.y,f.y);
}
void surfaceDetail(vec3 p,vec3 n,float range,float groundK,inout vec3 albedo,inout vec3 N,inout float rough,inout float metal,inout float microAO){
  bool flatTop=abs(n.z)>.648;
  vec3 t=flatTop?vec3(1,0,0):(abs(n.x)>abs(n.y)?vec3(0,1,0):vec3(1,0,0));
  vec3 b=flatTop?vec3(0,1,0):vec3(0,0,1);
  vec2 grid=vec2(dot(p,t),dot(p,b));
  vec2 uv=grid*extra.x;
  int m=int(finishData.w+.5);
  bool granular=(m==1||m==2||m==11||m==12||m==22||m>=24);
  // Keep actual grain, brick bonds, grout pitch and cladding orientation fixed.
  // Two offset, rotated phases and a much slower field hide organic repeats.
  float page=finishData.w*2.;
  vec4 col=texture(norm,vec3(uv,page));
  float damp=1.-smoothstep(74.,166.,range);
  vec4 orm=vec4(.5,.5,.5,1.);
  if(range<167.&&quality>0)orm=texture(norm,vec3(uv,page+1.));
  float mottling=0.;
  if(range<350.&&quality>0){
    bool wall=!flatTop&&(m==3||m==4||m==5||m==6||m==10||m==23||m==24);
    vec2 drift=grid*vec2(.156,wall?.069:.156);
    float slow=seamlessVariation(drift);
    float blendAmount=1.-smoothstep(185.,350.,range);
    if(granular){
      float mask=seamlessVariation(grid*.742+vec2(49.832,711.9));
      float w=smoothstep(.143,.82,mask)*.83;
      mat2 rot=mat2(.633295,.773911,-.773911,.633295);
      vec2 alt=rot*(uv*.811)+vec2(.241,.618);
      col=mix(col,texture(norm,vec3(alt,page)),w);
      if(range<167.){
        vec4 h=texture(norm,vec3(alt,page+1.));
        h.xy=transpose(rot)*(h.xy-.5)+.5;
        orm=mix(orm,h,w);
      }
      mottling=((slow-.5)*(m==1?.242:.137)+(mask-.5)*(m==1?.14:.073))*blendAmount;
    }else if(wall){
      // Sparse, vertical, gentle runoff and dust at contact with grade.
      float runoff=seamlessVariation(grid*vec2(5.4,.481)+16.6);
      float fade=1.-smoothstep(.25,1.32,max(fwidth(grid.x),.04)*5.4);
      float line=smoothstep(.51,.94,runoff)*smoothstep(.35,.91,slow)*fade;
      mottling=(.052*(slow-.5)-.058*line-(.044+.055*slow)*groundK)*blendAmount;
      rough+=line*.045;
    }else{
      mottling=(slow-.5)*(m==21?.047:.062)*blendAmount;
    }
  }
  // A tint correction is measured per image in linear light.
  albedo*=finishData.rgb*decode(col.rgb)*(1.+mottling);
  metal*=col.a;
  microAO=mix(1.,orm.a,damp);
  rough=clamp(rough+(orm.b-.5)*damp+.017*(.5-mottling),.17,.995);
  // Reproject the normal perturbation into the tangent plane of the
  // actual triangle. Retain only the geometric normal for shadow offsets.
  vec3 dn=(t*(orm.r-.5)+b*(orm.g-.5))*2.;
  float d=dot(n,dn);
  float strength=m==1?.66:m==6?.8:1.;
  N=normalize(n+(dn-n*d)*damp*strength);
}

// Isotropic Trowbridge-Reitz distribution, Schlick Fresnel and correlated
// Smith visibility. Light intensity is calibrated to a unit Lambert surface.
// Broad environment and light culling do not require any screen-space history.
vec3 microfacet(vec3 albedo,vec3 N,vec3 ray,float cosV,float nl,float rough,float metal,
                float vis, float occlusion,float microAO,vec3 ambientLight,vec3 artificial,vec3 diffuse){
  vec3 F0=mix(vec3(.037),clamp(albedo,vec3(.044),vec3(.93)),metal);
  float v=max(.041,cosV);
  float alpha=max(.049,rough*rough),a2=square(alpha);
  vec3 R=reflect(ray,N);
  float dome=smoothstep(-.29,.42,R.z);
  vec3 sky=mix(skyColor*vec3(.30,.265,.213),skyColor*vec3(.844,.994,1.16),dome);
  vec3 rad=mix(ambientLight,sky,vis*(.78-.41*alpha))+artificial*(.31+.12*alpha);
  float f=pow(1.-v,5.);
  vec3 envF=F0+max(vec3(0.),vec3(1.-.78*rough)-F0)*f;
  vec3 spec=rad*envF*(.89-.35*rough)*microAO;
  if(nl>.0001&&occlusion>.0001){
    vec3 H=normalize(sunDir-ray);
    float nh=sat(dot(N,H));
    float F=pow(1.-sat(dot(H,sunDir)),5.);
    vec3 fres=mix(F0,vec3(1.),F);
    float div=nh*nh*(a2-1.)+1.;
    float D=a2/max(div*div,.00003);
    float V=.5/max(.0001,nl*sqrt(v*v*(1.-a2)+a2)+v*sqrt(nl*nl*(1.-a2)+a2));
    vec3 stress=fres*(D*V*nl);
    // Limit unresolved glints on the smallest wires and chamfers.
    spec+=sunColor*min(stress,vec3(3.12))*occlusion*(.66+.34*microAO);
  }
  return diffuse*(.981-.66*metal)*(1.-.18*f*(1.-rough))+spec;
}
